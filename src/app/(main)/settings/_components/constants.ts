export interface CategoryItem {
  id: number;
  name: string;
  defaultType: "fixed" | "variable";
  color: string | null;
  sortOrder: number;
  createdAt?: string;
}

export type PaymentKind = "upi" | "debit" | "credit" | "cash";

export interface PaymentMethodItem {
  id: number;
  name: string;
  issuer: string | null;
  kind: PaymentKind;
  color: string | null;
  statementDay: number | null;
  dueDay: number | null;
  paymentMonthOffset?: number;
  sortOrder: number;
  active: boolean;
}

export const PAYMENT_KINDS: { label: string; value: PaymentKind }[] = [
  { label: "UPI", value: "upi" },
  { label: "Debit", value: "debit" },
  { label: "Credit", value: "credit" },
  { label: "Cash", value: "cash" },
];

export interface PaletteSwatch {
  label: string;
  hex: string;
}

export const CATEGORY_PALETTE_GROUPS: {
  label: string;
  swatches: PaletteSwatch[];
}[] = [
  {
    label: "Core",
    swatches: [
      { label: "Indigo", hex: "#4F46E5" },
      { label: "Cobalt", hex: "#2563EB" },
      { label: "Cerulean", hex: "#0284C7" },
      { label: "Ochre", hex: "#CA8A04" },
      { label: "Coral", hex: "#E9713C" },
      { label: "Terracotta", hex: "#B45309" },
    ],
  },
  {
    label: "Accents",
    swatches: [
      { label: "Violet", hex: "#7C3AED" },
      { label: "Orchid", hex: "#A855F7" },
      { label: "Berry", hex: "#DB2777" },
      { label: "Pink", hex: "#EC4899" },
      { label: "Rose", hex: "#E11D48" },
      { label: "Teal", hex: "#0D9488" },
    ],
  },
  {
    label: "Flow & Neutral",
    swatches: [
      { label: "Cyan", hex: "#0891B2" },
      { label: "Soft Indigo", hex: "#6366F1" },
      { label: "Mint", hex: "#10B981" },
      { label: "Taupe", hex: "#78716C" },
      { label: "Slate", hex: "#64748B" },
      { label: "Stone", hex: "#94A3B8" },
    ],
  },
];

export const CATEGORY_PALETTE: PaletteSwatch[] =
  CATEGORY_PALETTE_GROUPS.flatMap((group) => group.swatches);

export const STARTER_CATEGORIES = [
  { name: "Groceries", defaultType: "variable" as const, color: "#CA8A04" },
  {
    name: "Bills & Utilities",
    defaultType: "fixed" as const,
    color: "#2563EB",
  },
  { name: "Rent & Housing", defaultType: "fixed" as const, color: "#4F46E5" },
  {
    name: "Transport & Fuel",
    defaultType: "variable" as const,
    color: "#0284C7",
  },
  { name: "Dining & Food", defaultType: "variable" as const, color: "#E9713C" },
  { name: "Entertainment", defaultType: "variable" as const, color: "#EC4899" },
  { name: "Shopping", defaultType: "variable" as const, color: "#A855F7" },
  {
    name: "Investments & SIP",
    defaultType: "fixed" as const,
    color: "#6366F1",
  },
  { name: "Miscellaneous", defaultType: "variable" as const, color: "#64748B" },
];
