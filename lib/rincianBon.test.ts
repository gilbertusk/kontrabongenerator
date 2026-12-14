import { describe, expect, it } from "vitest";
import { MAX_RINCIAN_ITEMS, formatRincian, parseAngka, parseRincian } from "./rincianBon";

describe("parseAngka", () => {
  it.each([
    ["45,100", 45100],
    ["45.100", 45100],
    ["1,028,000", 1028000],
    ["1.028.000", 1028000],
    ["8,477.07", 8477.07],
    ["8.477,07", 8477.07],
    ["147.7", 147.7],
    ["39,15", 39.15],
    ["12", 12],
    ["Rp 200.000", 200000],
    ["Rp45.100", 45100],
    ["0.500", 0.5],
  ])("%s -> %d", (text, expected) => {
    expect(parseAngka(text)).toBe(expected);
  });

  it.each(["", "abc", "-5", "1,2,3.4.5"])("menolak %s", (text) => {
    expect(parseAngka(text)).toBeNull();
  });
});

describe("parseRincian", () => {
  it("sel kosong = tanpa rincian", () => {
    expect(parseRincian("")).toEqual({ ok: true, items: [] });
    expect(parseRincian("   ")).toEqual({ ok: true, items: [] });
  });

  it("membaca 'Nama (qty x harga)' dipisah titik koma atau baris baru", () => {
    const result = parseRincian(
      "Nero Saklar Casa X2 (Saklar 2 Gang) (1 x 45,100);  Nero Saklar 1 Gang (1 x 31.980)\nFlinkote Shell No. 3 (galon) (2 x 200.000)"
    );
    expect(result).toEqual({
      ok: true,
      items: [
        { nama: "Nero Saklar Casa X2 (Saklar 2 Gang)", qty: 1, harga: 45100 },
        { nama: "Nero Saklar 1 Gang", qty: 1, harga: 31980 },
        { nama: "Flinkote Shell No. 3 (galon)", qty: 2, harga: 200000 },
      ],
    });
  });

  it("qty desimal, tanda × atau X, dan 'Rp' di harga", () => {
    expect(parseRincian("Karton (kg) (147.7 × Rp 2.500); Holo 30x60x1,8 mm (20 X 127,000)")).toEqual({
      ok: true,
      items: [
        { nama: "Karton (kg)", qty: 147.7, harga: 2500 },
        { nama: "Holo 30x60x1,8 mm", qty: 20, harga: 127000 },
      ],
    });
  });

  it("menolak baris tanpa (qty x harga) atau dengan harga negatif", () => {
    const noQty = parseRincian("Semen Tiga Roda (zak) (30 x 59,000); Ongkos kirim");
    expect(noQty.ok).toBe(false);
    if (!noQty.ok) expect(noQty.error).toContain('"Ongkos kirim"');

    const negative = parseRincian("Diskon (1 x -10,000)");
    expect(negative.ok).toBe(false);
  });

  it("menolak qty 0 dan rincian yang terlalu panjang", () => {
    expect(parseRincian("Semen (0 x 59,000)").ok).toBe(false);
    // qty yang jadi 0 setelah dibulatkan 2 desimal
    expect(parseRincian("Semen (0.001 x 59,000)").ok).toBe(false);
    // jumlah melebihi batas nominal
    expect(parseRincian("Semen (1,000,000 x 999,999,999,999)").ok).toBe(false);
    const many = Array.from({ length: MAX_RINCIAN_ITEMS + 1 }, (_, i) => `Barang ${i} (1 x 1,000)`).join("; ");
    const result = parseRincian(many);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(String(MAX_RINCIAN_ITEMS));
  });
});

describe("formatRincian", () => {
  it("menulis kembali dengan koma ribuan dan bisa dibaca ulang", () => {
    const items = [
      { nama: "Flinkote (galon)", qty: 2, harga: 200000 },
      { nama: "Lakban Bening (roll)", qty: 12, harga: 8477.07 },
      { nama: "Karton (kg)", qty: 147.7, harga: 2500 },
    ];
    const text = formatRincian(items);
    expect(text).toBe("Flinkote (galon) (2 x 200,000); Lakban Bening (roll) (12 x 8,477.07); Karton (kg) (147.7 x 2,500)");
    expect(parseRincian(text)).toEqual({ ok: true, items });
  });
});
