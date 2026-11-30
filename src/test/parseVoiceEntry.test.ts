import { describe, expect, it } from "vitest";
import { LANGS } from "../lib/i18n";
import { parseVoiceEntry } from "../lib/parseVoiceEntry";

const customers = [
  { id: "r", name: "Ramesh Bhai" },
  { id: "s", name: "Sunita Ji" },
  { id: "sh", name: "Sharma Uncle" },
  { id: "p", name: "Priya" },
];
const expected: Record<string, [number, number, number]> = {
  hi: [180, 300, 220], raj: [180, 300, 220], pa: [180, 300, 220], mr: [220, 300, 150],
  te: [180, 300, 220], ta: [180, 300, 220], en: [180, 300, 220],
};

describe("sample chips", () => {
  for (const l of LANGS) {
    it(`${l.code}: credit to Ramesh, payment from Sunita, new customer Manoj`, () => {
      const [a, b, c] = l.samples.map((s) => parseVoiceEntry(s, customers));
      const e = expected[l.code]!;
      expect(a).toMatchObject({ customerId: "r", type: "CREDIT", amount: e[0] });
      expect(b).toMatchObject({ customerId: "s", type: "PAYMENT", amount: e[1] });
      expect(c).toMatchObject({ customerName: "Manoj", isNew: true, type: "CREDIT", amount: e[2] });
    });
  }
});

describe("parser rules", () => {
  it("matches native scripts and honorifics", () => {
    expect(parseVoiceEntry("रमेश को 50 रुपये", customers).customerId).toBe("r");
    expect(parseVoiceEntry("ਸੁਨੀਤਾ 100 ਰੁਪਏ ਜਮ੍ਹਾਂ", customers)).toMatchObject({ customerId: "s", type: "PAYMENT" });
    expect(parseVoiceEntry("సునీత 100", customers).customerId).toBe("s");
    expect(parseVoiceEntry("ரமேஷ் 100", customers).customerId).toBe("r");
  });
  it("never yields NaN or zero amounts", () => {
    expect(parseVoiceEntry("Ramesh bhai doodh", customers).amount).toBeNull();
    expect(parseVoiceEntry("Ramesh 0 rupaye", customers).amount).toBeNull();
  });
  it("normalizes units", () => {
    expect(parseVoiceEntry(LANGS[0]!.samples[0], customers).items).toEqual(["Dal · 1.25 kg", "Milk · 2 packets"]);
    expect(parseVoiceEntry(LANGS[0]!.samples[2], customers).items).toEqual(["Paneer · 250g", "Sugar · 500g"]);
    expect(parseVoiceEntry("arai kilo paruppu 50", customers).items).toEqual(["Dal · 500g"]);
  });
  it("reads ₹ digits", () => {
    expect(parseVoiceEntry("Priya ₹300", customers).amount).toBe(300);
  });
});
