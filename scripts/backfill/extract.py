import datetime
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

XLSX_PATH = Path("data/backfill/Balance Sheet (3).xlsx")
MAPPING_PATH = Path("data/backfill/mapping.json")
OUT_JSON_PATH = Path("data/backfill/normalized.json")
OUT_REPORT_PATH = Path("data/backfill/report.md")

NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}

MONTH_NUM = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "sept": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
    "dev": 12,
}

SKIP_TABS = {"MAIN", "Jan 27", "Alag"}


def col_to_idx(ref: str) -> int:
    m = re.match(r"([A-Z]+)", ref)
    if not m:
        return 0
    idx = 0
    for ch in m.group(1):
        idx = idx * 26 + (ord(ch) - 64)
    return idx


def tab_to_ym(name: str) -> tuple[int, int] | None:
    clean = name.strip().lower()
    if clean in MONTH_NUM:
        return (2022, MONTH_NUM[clean])
    m = re.match(r"^([a-z]{3,4})\s*(\d{2})$", clean)
    if m and m.group(1) in MONTH_NUM:
        return (2000 + int(m.group(2)), MONTH_NUM[m.group(1)])
    return None


def shift_ym(year: int, month: int, delta: int) -> tuple[int, int]:
    total = year * 12 + (month - 1) + delta
    return (total // 12, total % 12 + 1)


def to_paise(raw: str) -> int | None:
    cleaned = raw.strip().replace("₹", "").replace(",", "").replace(" ", "")
    if not cleaned or cleaned in {"-", "—", "–"}:
        return None
    try:
        dec = Decimal(cleaned)
    except InvalidOperation:
        return None
    if not dec.is_finite():
        return None
    return int((dec * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def from_paise(paise: int) -> str:
    sign = "-" if paise < 0 else ""
    abs_p = abs(paise)
    return f"{sign}{abs_p // 100}.{abs_p % 100:02d}"


def clamp_date(year: int, month: int, day: int) -> datetime.date:
    if month == 12:
        last_day = 31
    else:
        last_day = (datetime.date(year, month + 1, 1) - datetime.timedelta(days=1)).day
    return datetime.date(year, month, min(max(1, day), last_day))


def resolve_date(raw: str, tab_year: int, tab_month: int, overrides: dict, tab_name: str, row_num: int) -> tuple[str, str]:
    override_key = f"{tab_name}:R{row_num}"
    if override_key in overrides:
        return overrides[override_key], "override"

    text = raw.strip()
    if not text or text in {"-", "—", "–", "0", "0.0"}:
        return f"{tab_year:04d}-{tab_month:02d}-01", "blank_default"

    if re.match(r"^\d{1,2}(\.0+)?$", text):
        day = int(float(text))
        if 1 <= day <= 31:
            return clamp_date(tab_year, tab_month, day).isoformat(), "day_only"

    try:
        num = float(text)
        if 40000 <= num <= 55000:
            dt = datetime.date(1899, 12, 30) + datetime.timedelta(days=int(round(num)))
            tab_dt = datetime.date(tab_year, tab_month, 1)
            diff = (dt - tab_dt).days
            if diff > 40:
                if dt.month > tab_month:
                    fixed = clamp_date(dt.year - 1, dt.month, dt.day)
                    if -110 <= (fixed - tab_dt).days <= 35:
                        return fixed.isoformat(), f"year_fix:{dt.isoformat()}"
                if dt.day <= 12:
                    swapped = clamp_date(dt.year, dt.day, dt.month)
                    if -95 <= (swapped - tab_dt).days <= 35:
                        return swapped.isoformat(), f"dmy_swap:{dt.isoformat()}"
            elif diff < -95 and dt.day <= 12:
                swapped = clamp_date(dt.year, dt.day, dt.month)
                if -95 <= (swapped - tab_dt).days <= 35:
                    return swapped.isoformat(), f"dmy_swap:{dt.isoformat()}"
            return dt.isoformat(), "excel_serial"
    except ValueError:
        pass

    m_full = re.match(r"^(\d{1,2})[-/\s]([a-zA-Z]{3,4})[-/\s](\d{2,4})$", text)
    if m_full and m_full.group(2).lower() in MONTH_NUM:
        day = int(m_full.group(1))
        mon = MONTH_NUM[m_full.group(2).lower()]
        yr = int(m_full.group(3))
        if yr < 100:
            yr += 2000
        return clamp_date(yr, mon, day).isoformat(), f"text_full:{text}"

    m_dm = re.match(r"^(\d{1,2})[-/\s]([a-zA-Z]{3,4})$", text)
    if m_dm and m_dm.group(2).lower() in MONTH_NUM:
        day = int(m_dm.group(1))
        mon = MONTH_NUM[m_dm.group(2).lower()]
        yr = tab_year - 1 if mon > tab_month else tab_year
        return clamp_date(yr, mon, day).isoformat(), f"text_dm:{text}"

    m_slash = re.match(r"^(\d{1,2})/(\d{1,2})$", text)
    if m_slash:
        day = int(m_slash.group(1))
        mon = int(m_slash.group(2))
        if 1 <= mon <= 12 and 1 <= day <= 31:
            yr = tab_year - 1 if mon > tab_month else tab_year
            return clamp_date(yr, mon, day).isoformat(), f"text_slash:{text}"

    return f"{tab_year:04d}-{tab_month:02d}-01", f"unparsed_fallback:{text}"


def resolve_optional_paid_date(raw: str, tab_year: int, tab_month: int) -> str | None:
    text = raw.strip()
    if not text or text in {"-", "—", "–", "0", "0.0"}:
        return None
    date_str, kind = resolve_date(text, tab_year, tab_month, {}, "", 0)
    if kind.startswith("unparsed_fallback") or kind == "blank_default":
        return None
    return date_str


def load_shared_strings(z: zipfile.ZipFile) -> list[str]:
    if "xl/sharedStrings.xml" not in z.namelist():
        return []
    root = ET.fromstring(z.read("xl/sharedStrings.xml"))
    return ["".join(t.text or "" for t in si.findall(".//m:t", NS)) for si in root.findall("m:si", NS)]


def read_sheet_rows(z: zipfile.ZipFile, target: str, ss: list[str]) -> dict[int, dict[str, str]]:
    root = ET.fromstring(z.read(target))
    rows: dict[int, dict[str, str]] = {}
    for row_el in root.findall(".//m:sheetData/m:row", NS):
        r = int(row_el.attrib["r"])
        vals: dict[str, str] = {}
        for c in row_el.findall("m:c", NS):
            ref = c.attrib.get("r", "")
            m = re.match(r"([A-Z]+)", ref)
            if not m:
                continue
            col = m.group(1)
            t = c.attrib.get("t", "")
            v = c.find("m:v", NS)
            is_el = c.find("m:is", NS)
            val = ""
            if t == "s" and v is not None and v.text is not None:
                val = ss[int(v.text)]
            elif t == "inlineStr" and is_el is not None:
                val = "".join(x.text or "" for x in is_el.findall(".//m:t", NS))
            elif v is not None and v.text is not None:
                val = v.text
            val = val.strip().replace("\n", " ")
            if val != "":
                vals[col] = val
        if vals:
            rows[r] = vals
    return rows


def parse_summary_and_cc(rows: dict[int, dict[str, str]], ver: str, tab_year: int, tab_month: int, card_aliases: dict[str, str]) -> tuple[dict[str, int], list[dict]]:
    summary: dict[str, int] = {}
    statements: list[dict] = []
    if ver == "v1":
        return summary, statements

    label_col = "J" if ver == "v2" else "K"
    val_col = "K" if ver == "v2" else "L"

    summary_map = {
        "credit spends": "creditSpendPaise",
        "debit spends": "debitSpendPaise",
        "total income per month": "incomePaise",
        "total fixed expenses": "fixedPaise",
        "total voluntary expenses": "variablePaise",
        "cashbacks/rewards": "cashbacksPaise",
        "total savings": "savingsPaise",
    }

    in_cc = False
    for r in sorted(rows):
        rd = rows[r]
        lbl = rd.get(label_col, "").strip()
        lbl_low = lbl.lower()
        if lbl_low in summary_map:
            p = to_paise(rd.get(val_col, ""))
            if p is not None:
                summary[summary_map[lbl_low]] = p
        if lbl_low == "credit cards":
            in_cc = True
            continue
        if in_cc:
            if not lbl or lbl_low in {"total", "wedding balance"}:
                if not lbl:
                    in_cc = False
                continue
            canonical_card = card_aliases.get(lbl, lbl)
            if ver == "v2":
                gen_p = to_paise(rd.get("K", ""))
                paid_date = resolve_optional_paid_date(rd.get("L", ""), tab_year, tab_month)
                if gen_p is None and paid_date is None:
                    continue
                statements.append({
                    "ledgerMonth": f"{tab_year:04d}-{tab_month:02d}",
                    "sheetCardLabel": lbl,
                    "cardName": canonical_card,
                    "spendPaise": None,
                    "generatedPaise": gen_p if gen_p is not None else 0,
                    "paidDate": paid_date,
                    "rewardsPaise": 0,
                    "hasRewardsColumn": False,
                    "row": r,
                })
            else:
                spend_p = to_paise(rd.get("L", ""))
                gen_p = to_paise(rd.get("M", ""))
                paid_date = resolve_optional_paid_date(rd.get("N", ""), tab_year, tab_month)
                has_rewards = "O" in rd
                rew_p = to_paise(rd.get("O", ""))
                if spend_p is None and gen_p is None and paid_date is None and rew_p is None:
                    continue
                statements.append({
                    "ledgerMonth": f"{tab_year:04d}-{tab_month:02d}",
                    "sheetCardLabel": lbl,
                    "cardName": canonical_card,
                    "spendPaise": spend_p,
                    "generatedPaise": gen_p if gen_p is not None else (spend_p or 0),
                    "paidDate": paid_date,
                    "rewardsPaise": max(0, rew_p) if rew_p is not None else 0,
                    "hasRewardsColumn": has_rewards,
                    "row": r,
                })
    return summary, statements


def main() -> None:
    if not XLSX_PATH.exists():
        raise FileNotFoundError(f"Missing {XLSX_PATH}")
    mapping = json.loads(MAPPING_PATH.read_text(encoding="utf-8"))
    cat_aliases: dict[str, str] = mapping.get("categoryAliases", {})
    cat_overrides: dict[str, str] = mapping.get("categoryOverrides", {})
    invest_cats = {c.lower() for c in mapping.get("investCategories", [])}
    card_aliases: dict[str, str] = mapping.get("bankAliases", {})
    v2_cc_aliases: dict[str, str] = mapping.get("v2CcAliases", {})
    date_overrides: dict[str, str] = mapping.get("dateOverrides", {})
    default_debit_method: str = mapping.get("defaultDebitMethod", "UPI")
    default_credit_method: str = mapping.get("defaultCreditMethod", "Credit (Unspecified)")

    transactions: list[dict] = []
    statements: list[dict] = []
    month_reports: list[dict] = []
    skipped_rows: list[dict] = []
    date_notes: list[dict] = []
    unmapped_categories: Counter[str] = Counter()
    unmapped_banks: Counter[str] = Counter()

    with zipfile.ZipFile(XLSX_PATH) as z:
        ss = load_shared_strings(z)
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}

        tab_entries = []
        for sh in wb.findall(".//m:sheets/m:sheet", NS):
            name = sh.attrib["name"]
            if name in SKIP_TABS:
                continue
            ym = tab_to_ym(name)
            if ym is None:
                continue
            ym_str = f"{ym[0]:04d}-{ym[1]:02d}"
            if ym_str < "2022-08" or ym_str > "2026-12":
                continue
            rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            target = rel_map[rid]
            if not target.startswith("xl/"):
                target = "xl/" + target.lstrip("/")
            tab_entries.append((ym_str, ym[0], ym[1], name, target))

        tab_entries.sort(key=lambda item: item[0])

        for ym_str, year, month, tab_name, target in tab_entries:
            rows = read_sheet_rows(z, target, ss)
            if ym_str <= "2025-08":
                ver = "v1"
                start_r = 2
                dcol, xcol, acol, ccol, mcol, bcol = "A", "B", "C", "D", "E", None
            elif ym_str <= "2026-03":
                ver = "v2"
                start_r = 3
                dcol, xcol, acol, ccol, mcol, bcol = "C", "D", "E", "F", "G", None
            else:
                ver = "v3"
                start_r = 3
                dcol, xcol, acol, ccol, mcol, bcol = "C", "D", "E", "F", "G", "H"

            cc_map = v2_cc_aliases if ver == "v2" else card_aliases
            summary, tab_stmts = parse_summary_and_cc(rows, ver, year, month, cc_map)
            statements.extend(tab_stmts)

            section_is_fixed = False
            tab_txs: list[dict] = []
            for r in sorted(rows):
                if r < start_r:
                    continue
                rd = rows[r]
                if ver in {"v2", "v3"}:
                    sec = rd.get("B", "").strip().upper()
                    if sec == "FIXED":
                        section_is_fixed = True
                    elif sec == "VARIABLE":
                        section_is_fixed = False

                desc_raw = rd.get(xcol, "").strip()
                amt_raw = rd.get(acol, "").strip()
                raw_cat = rd.get(ccol, "").strip()
                raw_mode = rd.get(mcol, "").strip() if mcol else ""
                raw_bank = rd.get(bcol, "").strip() if bcol else ""

                if not amt_raw:
                    continue
                if ver == "v1" and not desc_raw and not raw_cat:
                    skipped_rows.append({"tab": tab_name, "row": r, "reason": "shifted_or_blank_non_tx", "rawAmt": amt_raw})
                    continue

                amt_paise = to_paise(amt_raw)
                if amt_paise is None:
                    skipped_rows.append({"tab": tab_name, "row": r, "reason": "non_numeric_amount", "rawAmt": amt_raw, "desc": desc_raw})
                    continue
                if amt_paise <= 0:
                    skipped_rows.append({"tab": tab_name, "row": r, "reason": "zero_or_negative_amount", "rawAmt": amt_raw, "desc": desc_raw})
                    continue

                desc = desc_raw if desc_raw else (raw_cat if raw_cat else "Unspecified")
                if not desc_raw:
                    date_notes.append({"tab": tab_name, "row": r, "kind": "blank_desc_filled", "value": desc})

                date_str, date_kind = resolve_date(rd.get(dcol, ""), year, month, date_overrides, tab_name, r)
                if date_kind not in {"day_only", "excel_serial"}:
                    date_notes.append({"tab": tab_name, "row": r, "kind": date_kind, "resolved": date_str})

                is_invest = raw_cat.lower() in invest_cats
                flow = "invest" if is_invest else "expense"

                client_id = f"gsheet_{ym_str.replace('-', '')}_r{r}"
                canonical_cat: str | None = None
                if client_id in cat_overrides:
                    canonical_cat = cat_overrides[client_id]
                elif raw_cat:
                    if raw_cat in cat_aliases:
                        canonical_cat = cat_aliases[raw_cat]
                    else:
                        canonical_cat = raw_cat
                        unmapped_categories[raw_cat] += 1

                mode_clean = raw_mode.lower()
                if mode_clean not in {"credit", "debit"}:
                    mode_clean = "debit"

                payment_method_name: str | None = None
                if raw_bank:
                    if raw_bank in card_aliases:
                        payment_method_name = card_aliases[raw_bank]
                    else:
                        payment_method_name = raw_bank
                        unmapped_banks[raw_bank] += 1
                elif mode_clean == "credit":
                    payment_method_name = default_credit_method
                else:
                    payment_method_name = default_debit_method

                is_fixed = (section_is_fixed and flow == "expense") if ver in {"v2", "v3"} else False

                tx = {
                    "clientId": client_id,
                    "date": date_str,
                    "ledgerMonth": ym_str,
                    "description": desc,
                    "amountPaise": amt_paise,
                    "amount": from_paise(amt_paise),
                    "flow": flow,
                    "isFixed": is_fixed,
                    "rawCategory": raw_cat or None,
                    "categoryName": canonical_cat,
                    "rawMode": raw_mode or None,
                    "inferredMode": mode_clean,
                    "rawBank": raw_bank or None,
                    "paymentMethodName": payment_method_name,
                    "source": "web",
                    "version": ver,
                    "sheetTab": tab_name,
                    "sheetRow": r,
                }
                tab_txs.append(tx)
                transactions.append(tx)

            expense_txs = [t for t in tab_txs if t["flow"] == "expense"]
            invest_txs = [t for t in tab_txs if t["flow"] == "invest"]
            parsed_fixed = sum(t["amountPaise"] for t in expense_txs if t["isFixed"])
            parsed_var = sum(t["amountPaise"] for t in expense_txs if not t["isFixed"])
            parsed_credit = sum(t["amountPaise"] for t in expense_txs if t["inferredMode"] == "credit")
            parsed_debit = sum(t["amountPaise"] for t in expense_txs if t["inferredMode"] == "debit")
            parsed_invest = sum(t["amountPaise"] for t in invest_txs)
            parsed_total_exp = parsed_fixed + parsed_var
            parsed_rewards = sum(s["rewardsPaise"] for s in tab_stmts)

            diffs = {}
            if summary:
                sheet_total = summary.get("fixedPaise", 0) + summary.get("variablePaise", 0)
                if "fixedPaise" in summary:
                    diffs["fixedDiff"] = parsed_fixed - summary["fixedPaise"]
                if "variablePaise" in summary:
                    diffs["variableDiff"] = parsed_var - summary["variablePaise"]
                if "creditSpendPaise" in summary:
                    diffs["creditDiff"] = parsed_credit - summary["creditSpendPaise"]
                if "debitSpendPaise" in summary:
                    diffs["debitDiff"] = parsed_debit - summary["debitSpendPaise"]
                if "cashbacksPaise" in summary:
                    diffs["rewardsDiff"] = parsed_rewards - summary["cashbacksPaise"]
                if sheet_total:
                    diffs["totalExpDiff"] = parsed_total_exp - sheet_total

            month_reports.append({
                "month": ym_str,
                "tab": tab_name,
                "version": ver,
                "txCount": len(tab_txs),
                "expensePaise": parsed_total_exp,
                "fixedPaise": parsed_fixed,
                "variablePaise": parsed_var,
                "creditPaise": parsed_credit,
                "debitPaise": parsed_debit,
                "investPaise": parsed_invest,
                "rewardsPaise": parsed_rewards,
                "statementCount": len(tab_stmts),
                "sheetSummary": summary,
                "diffs": diffs,
            })

    rewards_gaps = []
    for s in statements:
        if not s["hasRewardsColumn"] and s["spendPaise"] is not None and s["generatedPaise"] is not None:
            gap = s["spendPaise"] - s["generatedPaise"]
            if gap != 0:
                rewards_gaps.append({
                    "month": s["ledgerMonth"],
                    "card": s["cardName"],
                    "spend": from_paise(s["spendPaise"]),
                    "generated": from_paise(s["generatedPaise"]),
                    "gap": from_paise(gap),
                })

    payload = {
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "sourceFile": str(XLSX_PATH),
        "totals": {
            "months": len(month_reports),
            "transactions": len(transactions),
            "statements": len(statements),
            "skippedRows": len(skipped_rows),
            "dateNotes": len(date_notes),
        },
        "unmappedCategories": dict(unmapped_categories.most_common()),
        "unmappedBanks": dict(unmapped_banks.most_common()),
        "skippedRows": skipped_rows,
        "dateNotes": date_notes,
        "rewardsGapsWithoutColumn": rewards_gaps,
        "monthReports": month_reports,
        "transactions": transactions,
        "statements": statements,
    }

    OUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    lines = [
        "# Backfill Dry-Run Report",
        "",
        f"- Months: {len(month_reports)} (`{month_reports[0]['month']}` to `{month_reports[-1]['month']}`)",
        f"- Transactions: {len(transactions)}",
        f"- CC statements: {len(statements)}",
        f"- Skipped rows: {len(skipped_rows)}",
        f"- Date/desc notes: {len(date_notes)}",
        f"- Unmapped categories: {len(unmapped_categories)}",
        f"- Unmapped banks: {len(unmapped_banks)}",
        "",
        "## Monthly Summary & Sheet Parity",
        "",
        "| Month | Tab | Ver | Rows | Expense | Invest | Rewards | Exp Diff | Fixed Diff | Var Diff | Credit Diff | Debit Diff | Rew Diff |",
        "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for mr in month_reports:
        d = mr["diffs"]
        fmt_d = lambda k: "-" if k not in d else from_paise(d[k])
        lines.append(
            f"| {mr['month']} | {mr['tab']} | {mr['version']} | {mr['txCount']} | "
            f"{from_paise(mr['expensePaise'])} | {from_paise(mr['investPaise'])} | {from_paise(mr['rewardsPaise'])} | "
            f"{fmt_d('totalExpDiff')} | {fmt_d('fixedDiff')} | {fmt_d('variableDiff')} | "
            f"{fmt_d('creditDiff')} | {fmt_d('debitDiff')} | {fmt_d('rewardsDiff')} |"
        )

    lines.extend(["", "## Skipped Rows", ""])
    if skipped_rows:
        for s in skipped_rows:
            lines.append(f"- `{s['tab']}` R{s['row']}: {s['reason']} (rawAmt={s.get('rawAmt')!r})")
    else:
        lines.append("- None")

    lines.extend(["", "## Date / Description Adjustments", ""])
    for n in date_notes:
        lines.append(f"- `{n['tab']}` R{n['row']}: {n['kind']} -> {n.get('resolved', n.get('value'))}")

    lines.extend(["", "## v3 Months Without Rewards Column (Spend vs Generated Gaps)", ""])
    if rewards_gaps:
        for g in rewards_gaps:
            lines.append(f"- `{g['month']}` {g['card']}: spend={g['spend']}, generated={g['generated']}, gap={g['gap']}")
    else:
        lines.append("- None")

    lines.extend(["", "## Unmapped Categories", ""])
    if unmapped_categories:
        for k, v in unmapped_categories.most_common():
            lines.append(f"- `{k}`: {v}")
    else:
        lines.append("- None")

    lines.extend(["", "## Unmapped Banks", ""])
    if unmapped_banks:
        for k, v in unmapped_banks.most_common():
            lines.append(f"- `{k}`: {v}")
    else:
        lines.append("- None")

    OUT_REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_JSON_PATH} and {OUT_REPORT_PATH}")
    print(json.dumps(payload["totals"], indent=2))
    print("Unmapped categories:", len(unmapped_categories), "Unmapped banks:", len(unmapped_banks))


if __name__ == "__main__":
    main()
