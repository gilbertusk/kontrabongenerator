import { describe, expect, it } from "vitest";
import { terbilangAngka, terbilangUang } from "./terbilang";

describe("terbilangAngka (invoice JS: tanpa Rupiah, desimal dibaca Koma)", () => {
  it.each([
    [13000, "Tiga Belas Ribu"],
    [1000, "Seribu"],
    [101724.84, "Seratus Satu Ribu Tujuh Ratus Dua Puluh Empat Koma Delapan Empat"],
    [
      362073989.84,
      "Tiga Ratus Enam Puluh Dua Juta Tujuh Puluh Tiga Ribu Sembilan Ratus Delapan Puluh Sembilan Koma Delapan Empat",
    ],
    [1234.5, "Seribu Dua Ratus Tiga Puluh Empat Koma Lima"],
    [11.05, "Sebelas Koma Nol Lima"],
    [0, "Nol"],
  ])("%s", (amount, expected) => {
    expect(terbilangAngka(amount)).toBe(expected);
  });
});

describe("terbilangUang (kontrabon) tidak berubah", () => {
  it("gaya lama: tanda - antara puluhan dan satuan, Rupiah & Sen", () => {
    expect(terbilangUang(44587552.26)).toBe(
      "Empat Puluh-Empat Juta Lima Ratus Delapan Puluh-Tujuh Ribu Lima Ratus Lima Puluh-Dua Rupiah dan Dua Puluh-Enam Sen"
    );
  });
});
