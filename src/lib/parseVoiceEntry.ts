export type TxnType = "CREDIT" | "PAYMENT";

export interface CustomerRef {
  id: string;
  name: string;
}

export interface ParsedEntry {
  raw: string;
  customerId: string | null;
  customerName: string | null;
  isNew: boolean;
  type: TxnType;
  amount: number | null;
  items: string[];
}

// ---------- number words ----------
const NUM: Record<string, number> = {
  // Hindi / Rajasthani / Punjabi / Marathi (roman)
  ek: 1, ikk: 1, ik: 1, do: 2, don: 2, dono: 2, teen: 3, tinn: 3, tin: 3, char: 4, chaar: 4, chār: 4,
  paanch: 5, panch: 5, pach: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, dus: 10, pandrah: 15,
  bees: 20, veeh: 20, vees: 20, vis: 20, pachchis: 25, tees: 30, tis: 30, chalis: 40, chaalis: 40,
  pachas: 50, pachaas: 50, pannas: 50, saath: 60, sattar: 70, assi: 80, ainshi: 80, nabbe: 90,
  // Telugu
  okati: 1, rendu: 2, moodu: 3, mudu: 3, naalugu: 4, aidu: 5, padi: 10, iravai: 20, yabhai: 50,
  enabhai: 80, enabai: 80, noota: 100, nooru: 100,
  // Tamil
  onnu: 1, onru: 1, moonu: 3, naalu: 4, anju: 5, pathu: 10, irupathu: 20, aimbathu: 50, enbathu: 80,
  nootri: 100, irunooru: 200, munooru: 300, naanooru: 400, ainooru: 500,
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  // Native scripts
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "दस": 10, "बीस": 20, "वीस": 20,
  "पचास": 50, "पन्नास": 50, "अस्सी": 80, "दोनशे": 200, "तीनशे": 300,
  "ਇੱਕ": 1, "ਦੋ": 2, "ਤਿੰਨ": 3, "ਵੀਹ": 20, "ਪੰਜਾਹ": 50, "ਅੱਸੀ": 80,
  "ఒకటి": 1, "రెండు": 2, "మూడు": 3, "ఇరవై": 20, "యాభై": 50, "ఎనభై": 80, "నూట": 100, "నూరు": 100,
  "ரெண்டு": 2, "இரண்டு": 2, "மூணு": 3, "இருபது": 20, "ஐம்பது": 50, "எண்பது": 80, "நூற்று": 100,
  "நூறு": 100, "இருநூறு": 200, "முன்னூறு": 300,
};
const HUNDRED = new Set(["sau", "sow", "she", "hundred", "vandala", "vanda", "सौ", "ਸੌ", "शे", "వందల", "వంద"]);
const THOUSAND = new Set(["hazaar", "hazar", "hajar", "thousand", "हज़ार", "हजार", "ਹਜ਼ਾਰ"]);
const CURRENCY = new Set([
  "rupaye", "rupaiye", "rupay", "rupee", "rupees", "rupa", "rupiya", "rupiye", "rs", "₹", "rubai", "rupayalu",
  "रुपये", "रुपए", "रुपया", "रुपय", "ਰੁਪਏ", "ਰੁਪਈਏ", "రూపాయలు", "ரூபாய்",
]);

function tokenValue(t: string): { kind: "num"; v: number } | { kind: "mul"; v: number } | null {
  if (/^\d+(\.\d+)?$/.test(t)) return { kind: "num", v: parseFloat(t) };
  if (HUNDRED.has(t)) return { kind: "mul", v: 100 };
  if (THOUSAND.has(t)) return { kind: "mul", v: 1000 };
  const n = NUM[t];
  if (n !== undefined) return { kind: "num", v: n };
  // glued Marathi forms: "donshe", "tinshe", "दोनशे"
  for (const suf of ["she", "शे"]) {
    if (t.length > suf.length && t.endsWith(suf)) {
      const base = NUM[t.slice(0, -suf.length)];
      if (base !== undefined) return { kind: "num", v: base * 100 };
    }
  }
  return null;
}

export function singleNumber(t: string): number | null {
  const v = tokenValue(t);
  return v && v.kind === "num" ? v.v : null;
}

const DIGIT_BASES = [0x0966, 0x0a66, 0x0c66, 0x0be6, 0x09e6, 0x0ae6];
export function normalize(text: string): string[] {
  let s = text.toLowerCase();
  s = s.replace(/[\u0966-\u096f\u0a66-\u0a6f\u0c66-\u0c6f\u0be6-\u0bef\u09e6-\u09ef\u0ae6-\u0aef]/g, (c) => {
    const code = c.charCodeAt(0);
    for (const b of DIGIT_BASES) if (code >= b && code <= b + 9) return String(code - b);
    return c;
  });
  s = s.replace(/₹/g, " ₹ ").replace(/(\d),(\d)/g, "$1$2").replace(/(\d)(rs|rupees?)\b/g, "$1 $2");
  s = s.replace(/[-–—,.!?;:'"()।/]/g, " ");
  return s.split(/\s+/).filter(Boolean);
}

export function extractAmount(tokens: string[]): number | null {
  interface Span { start: number; end: number; value: number }
  const spans: Span[] = [];
  let i = 0;
  while (i < tokens.length) {
    const tv = tokenValue(tokens[i]!);
    if (!tv) { i++; continue; }
    const start = i;
    let total = 0, current = 0;
    while (i < tokens.length) {
      const v = tokenValue(tokens[i]!);
      if (!v) break;
      if (v.kind === "mul" && v.v === 100) current = (current || 1) * 100;
      else if (v.kind === "mul") { total += (current || 1) * v.v; current = 0; }
      else current += v.v;
      i++;
    }
    spans.push({ start, end: i - 1, value: total + current });
  }
  const valid = spans.filter((s) => Number.isFinite(s.value) && s.value > 0);
  if (!valid.length) return null;
  const beforeCur = valid.filter((s) => CURRENCY.has(tokens[s.end + 1] ?? ""));
  if (beforeCur.length) return beforeCur[beforeCur.length - 1]!.value;
  const afterRupee = valid.find((s) => tokens[s.start - 1] === "₹");
  if (afterRupee) return afterRupee.value;
  return Math.max(...valid.map((s) => s.value));
}

// ---------- transaction type ----------
const PAYMENT_WORDS = new Set([
  "jama", "nakad", "paid", "pay", "received", "varavu", "vechanga", "जमा", "नकद", "ਜਮ੍ਹਾਂ", "ਜਮਾਂ", "ਜਮਾ", "జమ", "జమా", "வரவு",
]);
export function detectType(tokens: string[]): TxnType {
  return tokens.some((t) => PAYMENT_WORDS.has(t)) ? "PAYMENT" : "CREDIT";
}

// ---------- customers ----------
const NATIVE_NAMES: Record<string, string[]> = {
  ramesh: ["रमेश", "ਰਮੇਸ਼", "రమేష్", "రమేశ్", "ரமேஷ்"],
  sunita: ["सुनीता", "सुनिता", "ਸੁਨੀਤਾ", "సునీత", "சுனிதா"],
  sharma: ["शर्मा", "ਸ਼ਰਮਾ", "శర్మ", "ஷர்மா", "சர்மா"],
  priya: ["प्रिया", "ਪ੍ਰਿਯਾ", "ప్రియ", "பிரியா"],
  manoj: ["मनोज", "ਮਨੋਜ", "మనోజ్", "மனோஜ்"],
};
const NEW_CUSTOMER = [
  "naya grahak", "nava grahak", "navo grahak", "navin grahak", "naveen grahak", "kotha customer",
  "pudhu customer", "puthu customer", "new customer", "नया ग्राहक", "नवीन ग्राहक", "ਨਵਾਂ ਗਾਹਕ", "కొత్త కస్టమర్", "புது கஸ்டமர்",
];
const FILLER = new Set(["ji", "ka", "ke", "ki", "hai", "name", "naam", "called"]);

function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

const firstKey = (name: string) => (name.trim().split(/\s+/)[0] ?? "").toLowerCase();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function matchCustomer<C extends CustomerRef>(tokens: string[], customers: C[]): C | null {
  for (const c of customers) {
    const key = firstKey(c.name);
    if (!key) continue;
    const aliases = [key, ...(NATIVE_NAMES[key] ?? [])];
    for (const t of tokens) {
      if (aliases.some((a) => t === a || (a.length >= 3 && t.startsWith(a)))) return c;
      if (key.length >= 5 && /^[a-z]+$/.test(t) && Math.abs(t.length - key.length) <= 1 && lev(t, key) <= 1) return c;
    }
  }
  return null;
}

function romanize(t: string): string {
  for (const [k, list] of Object.entries(NATIVE_NAMES)) if (list.includes(t)) return cap(k);
  return /^[a-z]/.test(t) ? cap(t) : t;
}

// ---------- items & units ----------
const ITEMS: Record<string, string> = {
  daal: "Dal", dal: "Dal", dhal: "Dal", pappu: "Dal", paruppu: "Dal", "दाल": "Dal",
  doodh: "Milk", dudh: "Milk", milk: "Milk", paalu: "Milk", paal: "Milk", "दूध": "Milk",
  paneer: "Paneer", "पनीर": "Paneer",
  cheeni: "Sugar", chini: "Sugar", sugar: "Sugar", khand: "Sugar", sakhar: "Sugar", "चीनी": "Sugar",
  tandul: "Rice", chawal: "Rice", rice: "Rice", biyyam: "Rice", arisi: "Rice", "चावल": "Rice",
  tel: "Oil", oil: "Oil", ennai: "Oil", nune: "Oil", "तेल": "Oil",
  atta: "Atta", aata: "Atta", ata: "Atta", flour: "Atta",
};
const QUARTER = new Set(["paav", "pav", "pao", "pavsher", "paavu", "kaal", "quarter"]);
const HALF = new Set(["aadha", "adha", "addha", "ardha", "ara", "arai", "half"]);
const PACKET = new Set(["packet", "packets", "packetlu", "pkt"]);
const KILO = new Set(["kilo", "kg", "kilos"]);
const GRAM = new Set(["gram", "grams", "g", "gm"]);
const CONJ = new Set(["aur", "and", "te", "ani", "mattu", "matrum", "or"]);

function unitFor(tokens: string[], i: number): string | null {
  const w: string[] = [];
  for (let j = i - 1; j >= 0 && w.length < 5; j--) {
    const t = tokens[j]!;
    if (CONJ.has(t) || ITEMS[t] !== undefined) break;
    w.unshift(t);
  }
  if (w.includes("sawa") || (w.includes("quarter") && w.includes("one"))) return "1.25 kg";
  if (w.some((t) => QUARTER.has(t))) return "250g";
  if (w.some((t) => HALF.has(t))) return "500g";
  for (let j = w.length - 1; j >= 1; j--) {
    const n = singleNumber(w[j - 1]!);
    const u = w[j]!;
    if (!n) continue;
    if (PACKET.has(u)) return `${n} packet${n > 1 ? "s" : ""}`;
    if (KILO.has(u)) return `${n} kg`;
    if (GRAM.has(u)) return `${n}g`;
  }
  return null;
}

export function extractItems(tokens: string[]): string[] {
  const out: string[] = [];
  tokens.forEach((t, i) => {
    const label = ITEMS[t];
    if (!label) return;
    const unit = unitFor(tokens, i);
    out.push(unit ? `${label} · ${unit}` : label);
  });
  return out;
}

// ---------- main ----------
export function parseVoiceEntry<C extends CustomerRef>(raw: string, customers: C[]): ParsedEntry {
  const tokens = normalize(raw);
  const joined = tokens.join(" ");
  let customerId: string | null = null;
  let customerName: string | null = null;
  let isNew = false;

  const kw = NEW_CUSTOMER.find((k) => joined.includes(k));
  if (kw) {
    const after = joined.slice(joined.indexOf(kw) + kw.length).trim().split(" ");
    const nameTok = after.find((t) => t && !FILLER.has(t) && !tokenValue(t));
    if (nameTok) {
      const name = romanize(nameTok);
      const existing = matchCustomer([name.toLowerCase(), nameTok], customers);
      if (existing) { customerId = existing.id; customerName = existing.name; }
      else { customerName = name; isNew = true; }
    }
  }
  if (!customerName) {
    const c = matchCustomer(tokens, customers);
    if (c) { customerId = c.id; customerName = c.name; }
  }

  const amount = extractAmount(tokens);
  return {
    raw,
    customerId,
    customerName,
    isNew,
    type: detectType(tokens),
    amount: amount !== null && Number.isFinite(amount) && amount > 0 ? amount : null,
    items: extractItems(tokens),
  };
}
