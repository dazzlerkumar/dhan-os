import fs from "node:fs";

const SECRET_PATTERNS = [
  /\bDATABASE_URL\b/,
  /\bSESSION_SECRET\b/i,
  /\bAUTH_SECRET\b/i,
  /NEXT_PUBLIC_[A-Z0-9_]*(DATABASE|SECRET|TOKEN|PASSWORD|PRIVATE_KEY)\b/i,
  /postgresql:\/\/[^/\s]+:[^@\s]+@/i,
];

const CLIENT_PATH_PATTERN = /(^|\/)(src\/components|public)\//;
const APP_CLIENT_PATH_PATTERN = /(^|\/)src\/app\/(?!api\/)/;
const SCHEMA_PATH_PATTERN = /(^|\/)(src\/db\/schema\.ts|drizzle\/)/;
const PACKAGE_JSON_PATTERN = /(^|\/)package\.json$/;
const ENV_PATH_PATTERN = /(^|\/)\.env(\.[^/]+)?$/;

const GATED_COMMAND_PATTERNS = [
  {
    regex: /\bgit\s+push\b/,
    reason: "Release gate: git push requires explicit user approval.",
  },
  {
    regex: /\bgit\s+tag\b/,
    reason: "Release gate: git tag requires explicit user approval.",
  },
  {
    regex: /\bgit\s+reset\s+--hard\b/,
    reason: "Safety gate: destructive git reset requires user approval.",
  },
  {
    regex: /\b(drizzle-kit|npm\s+run\s+db:)\s*(push|migrate)\b/,
    reason:
      "Architecture gate: database schema push or migration requires approval.",
  },
  {
    regex: /\bvercel\s+(deploy|--prod)\b/,
    reason: "Release gate: production deploy requires explicit user approval.",
  },
];

function respond(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function collectWrittenText(args) {
  if (!args || typeof args !== "object") return "";
  const parts = [];
  if (typeof args.Content === "string") parts.push(args.Content);
  if (typeof args.Replacement === "string") parts.push(args.Replacement);
  if (Array.isArray(args.Edits)) {
    for (const edit of args.Edits) {
      if (edit && typeof edit.Replacement === "string") {
        parts.push(edit.Replacement);
      }
    }
  }
  return parts.join("\n");
}

function evaluate() {
  const raw = fs.readFileSync(0, "utf8").trim();
  if (!raw) {
    respond({ decision: "allow" });
    return;
  }

  const input = JSON.parse(raw);
  const toolName = input?.toolCall?.name || "";
  const args = input?.toolCall?.args || {};

  if (toolName === "edit_file" || toolName === "write_file") {
    const targetPath =
      typeof args.Path === "string" ? args.Path.replace(/\\/g, "/") : "";
    const writtenText = collectWrittenText(args);
    const isClientPath =
      CLIENT_PATH_PATTERN.test(targetPath) ||
      APP_CLIENT_PATH_PATTERN.test(targetPath);

    if (
      writtenText &&
      (isClientPath ||
        /NEXT_PUBLIC_[A-Z0-9_]*(DATABASE|SECRET|TOKEN|PASSWORD|PRIVATE_KEY)\b/i.test(
          writtenText,
        )) &&
      SECRET_PATTERNS.some((pattern) => pattern.test(writtenText))
    ) {
      respond({
        decision: "deny",
        reason:
          "Blocked: potential database URL, secret, or token exposure in client-accessible path.",
      });
      return;
    }

    if (ENV_PATH_PATTERN.test(targetPath) && !targetPath.endsWith(".example")) {
      respond({
        decision: "force_ask",
        reason: "Security gate: modifying .env files requires user approval.",
      });
      return;
    }

    if (SCHEMA_PATH_PATTERN.test(targetPath)) {
      respond({
        decision: "force_ask",
        reason:
          "Architecture gate: modifying Drizzle schema or migrations requires user approval.",
      });
      return;
    }

    if (PACKAGE_JSON_PATTERN.test(targetPath)) {
      respond({
        decision: "force_ask",
        reason:
          "Architecture gate: modifying package.json dependencies or scripts requires user approval.",
      });
      return;
    }
  }

  if (toolName === "run_command") {
    const command =
      typeof args.CommandLine === "string" ? args.CommandLine : "";
    for (const gate of GATED_COMMAND_PATTERNS) {
      if (gate.regex.test(command)) {
        respond({ decision: "force_ask", reason: gate.reason });
        return;
      }
    }
  }

  respond({ decision: "allow" });
}

try {
  evaluate();
} catch {
  respond({});
}
