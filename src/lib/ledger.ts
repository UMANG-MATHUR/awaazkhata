import type { TxnType } from "./parseVoiceEntry";

export interface Customer { id: string; name: string; createdAt: number }
export interface Txn { id: string; customerId: string; type: TxnType; amount: number; items: string[]; note: string; at: number }
export interface LedgerData { version: 2; customers: Customer[]; txns: Txn[] }

export const STORAGE_KEY = "awaazkhata_v2";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function seedData(now = Date.now()): LedgerData {
  const h = 3600_000, d = 24 * h;
  const customers: Customer[] = [
    { id: "c-ramesh", name: "Ramesh Bhai", createdAt: now - 30 * d },
    { id: "c-sunita", name: "Sunita Ji", createdAt: now - 25 * d },
    { id: "c-sharma", name: "Sharma Uncle", createdAt: now - 40 * d },
    { id: "c-priya", name: "Priya", createdAt: now - 10 * d },
  ];
  const t = (customerId: string, type: TxnType, amount: number, items: string[], note: string, at: number): Txn =>
    ({ id: uid(), customerId, type, amount, items, note, at });
  const txns: Txn[] = [
    t("c-ramesh", "CREDIT", 400, ["Atta · 5 kg", "Oil · 1 kg"], "Monthly ration", now - 5 * d),
    t("c-ramesh", "CREDIT", 250, ["Milk · 4 packets", "Sugar · 1 kg"], "Ramesh bhai ke udhaar mein", now - 3 * h),
    t("c-sunita", "CREDIT", 420, ["Rice · 5 kg", "Dal · 500g"], "Sunita ji udhaar", now - 2 * d),
    t("c-sharma", "CREDIT", 1500, ["Ghee · 1 kg", "Atta · 10 kg", "Dal · 2 kg"], "Sharma uncle month khata", now - 12 * d),
    t("c-sharma", "PAYMENT", 350, [], "Sharma uncle ne 350 jama kiye", now - 4 * d),
    t("c-priya", "CREDIT", 180, ["Paneer · 250g", "Milk · 2 packets"], "Priya udhaar", now - 6 * h),
  ];
  return { version: 2, customers, txns };
}

function isCustomer(x: unknown): x is Customer {
  const c = x as Customer;
  return !!c && typeof c.id === "string" && typeof c.name === "string" && typeof c.createdAt === "number";
}
function isTxn(x: unknown): x is Txn {
  const t = x as Txn;
  return !!t && typeof t.id === "string" && typeof t.customerId === "string" &&
    (t.type === "CREDIT" || t.type === "PAYMENT") && typeof t.amount === "number" && Number.isFinite(t.amount) &&
    t.amount > 0 && Array.isArray(t.items) && typeof t.at === "number";
}

export function validateLedger(raw: unknown): LedgerData | null {
  const d = raw as LedgerData;
  if (!d || d.version !== 2 || !Array.isArray(d.customers) || !Array.isArray(d.txns)) return null;
  if (!d.customers.every(isCustomer) || !d.txns.every(isTxn)) return null;
  return { version: 2, customers: d.customers, txns: d.txns.map((t) => ({ ...t, note: typeof t.note === "string" ? t.note : "" })) };
}

export function loadLedger(): LedgerData {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) { const v = validateLedger(JSON.parse(s)); if (v) return v; }
  } catch { /* corrupted storage falls through to seed */ }
  return seedData();
}

export function balanceOf(data: LedgerData, customerId: string): number {
  return data.txns.reduce((s, t) => t.customerId !== customerId ? s : s + (t.type === "CREDIT" ? t.amount : -t.amount), 0);
}

export function startOfToday(now = Date.now()): number {
  const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime();
}

export function todaysJama(data: LedgerData, now = Date.now()): number {
  const s = startOfToday(now);
  return data.txns.reduce((sum, t) => (t.type === "PAYMENT" && t.at >= s ? sum + t.amount : sum), 0);
}

export function totalUdhaar(data: LedgerData): number {
  return data.customers.reduce((s, c) => s + Math.max(0, balanceOf(data, c.id)), 0);
}

export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
