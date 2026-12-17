# Kontrabon Generator — PT Berlian Artha Label

Website kecil untuk generate **kontrabon** (surat tanda terima faktur ke
customer) otomatis dari file **export ECOUNT (Sales List)**.

Alur pakai:

1. User membuka website, upload file hasil export ECOUNT (`.xlsx`).
2. Website membaca & menampilkan daftar invoice dari file itu (dengan
   checkbox untuk pilih invoice mana yang mau dimasukkan ke kontrabon ini).
3. User pilih **mata uang** (Rupiah atau USD), lalu isi No. Kontrabon,
   tanggal, dan nama customer (biasanya sudah terisi otomatis dari data).
4. Klik **Generate & Download Kontrabon** → file `.xlsx` kontrabon jadi,
   siap dikirim ke customer.

## Struktur project

```
app/
  page.tsx                -> menu Kontrabon (upload, pilih invoice, form)
  free-qty/page.tsx       -> menu Internal Use Free Qty
  free-qty/FreeQtyTable.tsx -> tabel item + free qty
  reject/page.tsx         -> menu Internal Use Reject
  reject/RejectTable.tsx  -> tabel reject (dipecah per kategori Reject 1-4)
  invoice-js/page.tsx     -> menu Invoice JS (rekap pengeluaran Shile -> invoice PDF)
  invoice-js/InvoiceJsTable.tsx -> tabel transaksi + nomor invoice
  invoice-js/PaymentFilter.tsx  -> centang per metode pembayaran
  invoice-js/SheetNotices.tsx   -> cek total sheet, tanggal dibalik, baris dilewati
  invoice-js/invoice-js.css     -> styling khusus menu Invoice JS
  lembur/page.tsx         -> menu Rekap Lembur (absensi -> Master, Normal, 4 Jam; semua di browser)
  lembur/useRekapLembur.ts      -> state: baca file, hari libur, koreksi jam, hasil rekap
  lembur/LemburTable.tsx        -> tabel karyawan x tanggal; klik / panah + Enter untuk koreksi
  lembur/LemburRow.tsx          -> satu baris karyawan + kotak isian jam
  lembur/LiburPicker.tsx        -> kalender hari libur (Minggu otomatis)
  lembur/KoreksiList.tsx        -> daftar koreksi jam + batal
  lembur/lembur.css             -> styling khusus menu Rekap Lembur
  _internal-use/          -> bagian tampilan yang sama di menu Free Qty, Reject
                             & Invoice JS (ringkasan, tombol, centang baris)
  AppTopbar.tsx           -> baris atas semua halaman (logo, menu, perusahaan)
  TopNav.tsx              -> menu: Kontrabon | Internal Use Free Qty | Internal Use Reject | Invoice JS | Rekap Lembur
  FileDrop.tsx            -> kotak upload/drag file .xlsx (dipakai kedua menu)
  DragHandle.tsx          -> pegangan ⠿ untuk menyeret baris invoice
  useRowDrag.ts           -> logika seret-lepas baris + tombol panah atas/bawah
  orderHelp.ts            -> teks penjelasan urutan invoice (Otomatis/Manual)
  downloadFile.ts         -> simpan file hasil API ke komputer user
  format.ts               -> format nominal tabel & tanggal (input date, dokumen)
  Intro.tsx               -> layar pembuka logo BAL 3D
  Help.tsx                -> asisten chat + lapor masalah ke WhatsApp
  layout.tsx              -> layout dasar + font IBM Plex Sans/Mono
  globals.css             -> seluruh styling aplikasi
  api/generate/route.ts   -> endpoint yang generate file kontrabon .xlsx
  api/internal-use/route.ts -> endpoint yang generate file upload Internal Use
  api/invoice-js/route.ts -> endpoint yang generate ZIP invoice JS (PDF)
  api/attachment.ts       -> header unduhan (nama file) untuk semua endpoint
public/
  logo-bal.png            -> logo perusahaan (dipakai di layar pembuka & kop)
lib/
  parseEcount.ts          -> baca & petakan kolom file export ECOUNT (Sales List)
  parseSalesStatus.ts     -> baca export ECOUNT "Sales Status Details"
  freeQty.ts              -> ambil free qty dari kolom Remarks/Ikatan
  parseGoodsReceipt.ts    -> baca export ECOUNT "Goods Receipt Status" + rincian reject
  internalUse.ts          -> nilai tetap, PIC, Seq. No., Usage Type reject
  internalUseRequest.ts   -> validasi body POST /api/internal-use
  buildInternalUse.ts     -> isi template upload Internal Use ECOUNT
  sheetParsing.ts         -> pembantu baca sel Excel (dipakai kedua parser)
  sheetXml.ts             -> pembantu tulis XML sheet (dipakai kedua builder)
  orderRows.ts            -> urutan invoice di kontrabon (otomatis, manual, seret-lepas)
  templates.ts            -> daftar template kontrabon (BAL, JOLIE, JULIUS) + aturan urutannya
  helpTopics.ts           -> isi jawaban asisten + pencocokan ketikan bebas
  buildKontrabon.ts       -> isi template kontrabon dengan data invoice
  parseRekapPengeluaran.ts -> baca rekap pengeluaran Shile (sheet per bulan)
  rincianBon.ts           -> baca/tulis kolom Rincian: "Nama barang (qty x harga)"
  bulan.ts                -> nama bulan Indonesia/Inggris ("Agust", "Sept", ...)
  invoiceJs.ts            -> aturan invoice JS: nomor, baris tabel, Gaji Tukang, tanggal, format Rp, nama file
  invoiceJsRequest.ts     -> validasi body POST /api/invoice-js
  invoiceJsPdf.ts         -> gambar halaman invoice JS (PDF, Letter, lanjut ke halaman baru kalau panjang)
  ringkasanJsPdf.ts       -> PDF ringkasan: total, rekap metode, daftar invoice
  rekapInvoiceJsXlsx.ts   -> Rekap Invoice JS (.xlsx): satu baris per invoice + TOTAL
  buildInvoiceJs.ts       -> rangkai semua PDF invoice JS jadi satu ZIP
  lembur.ts               -> aturan lembur: pembagian Normal / 4 Jam, periode, hari libur
  lemburKoreksi.ts        -> koreksi jam di tabel (isian, timpa data mesin, daftar koreksi)
  parseAbsensiLembur.ts   -> baca sheet Database (+ Index Data, MASTER LEMBUR) jadi jam lembur per karyawan
  rekapLemburXlsx.ts      -> Excel 3 sheet: MASTER LEMBUR, REKAP LEMBUR NORMAL, REKAP LEMBUR 4 JAM
  pdfDraw.ts              -> pembantu gambar PDF (teks, garis, bungkus baris)
  terbilang.ts            -> konversi nominal ke terbilang (Rupiah, USD, invoice JS)
  *.test.ts               -> tes otomatis (vitest)
  template/
    kontrabon-template.xlsx        -> template BAL Rupiah
    kontrabon-template-usd.xlsx    -> template BAL USD
    kontrabon-template-jolie.xlsx  -> template JOLIE (Luminor, Rupiah)
    kontrabon-template-julius.xlsx -> template JULIUS (Luminor, Rupiah)
    internal-use-template.xlsx     -> template upload ECOUNT "Internal Use"
```

## Menjalankan di komputer sendiri

Butuh [Node.js](https://nodejs.org) versi 18 atau lebih baru.

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

Tes otomatis (aturan free qty, parser, pembuat file Internal Use):

```bash
npm test
```

## Deploy ke Vercel

Cara paling mudah (tanpa command line):

1. Push folder project ini ke repo GitHub (bisa lewat GitHub Desktop atau
   upload manual di github.com/new).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih
   repo tersebut → klik **Deploy**. Vercel otomatis mendeteksi ini project
   Next.js, tidak perlu setting tambahan.
3. Setelah selesai (1-2 menit), Vercel memberi URL seperti
   `https://kontrabon-generator-xxxx.vercel.app` yang bisa langsung dibuka
   dan dipakai.

Atau lewat terminal, dari dalam folder project:

```bash
npm install -g vercel
vercel login
vercel --prod
```

## Tampilan

Satu layar kerja, tanpa menu navigasi:

- **Baris atas** — nama aplikasi & nama perusahaan.
- **Kolom kiri (330px)** — sumber file Excel, pilihan mata uang, form detail
  kontrabon, dan kotak **Ringkasan** di bawah yang menunjukkan status
  "Siap" / "Belum lengkap" beserta alasannya.
- **Kolom kanan** — tabel invoice setinggi layar dengan scroll sendiri.
  Kolom nilai yang sedang dipakai (Rp atau USD) diberi kotak di headernya.
- **Baris bawah** — jumlah invoice terpilih, total nilai, dan tombol generate.

Arah desainnya Swiss/utilitarian: struktur dibentuk garis rambut 1px dan
perataan, bukan bayangan atau gradasi. Semua angka (nominal, tanggal, no.
invoice, no. PO) memakai IBM Plex Mono dengan angka tabular supaya titik
desimalnya lurus ke bawah. Merah aksen (`#BA131A`, diambil langsung dari
logo BAL) hanya dipakai di 3 tempat: tombol utama, segmen mata uang aktif,
dan checkbox tercentang.

### Layar pembuka

`app/Intro.tsx` menampilkan logo BAL dengan efek 3D: gambar logo ditumpuk
26 lapis pada sumbu Z (± 44px ketebalan), lapisan belakang digelapkan, lalu
diputar perlahan. Tidak memakai library 3D apa pun — hanya CSS.

- Muncul **sekali per sesi browser**, supaya tidak mengganggu pemakaian
  harian. Untuk memunculkannya lagi, tutup tab lalu buka baru.
- Bisa dilewati kapan saja: klik di mana saja atau tekan tombol apa pun.
- Otomatis jadi fade biasa kalau OS diset "kurangi animasi".
- Kalau ingin selalu muncul tiap buka halaman: hapus pemakaian
  `SESSION_KEY` di `app/Intro.tsx` dan skrip kecil di `app/layout.tsx`.

## Asisten Kontrabon (chatbot bantuan)

Tombol **Bantuan** di kanan atas membuka laci percakapan. Bentuknya chat:
bot menyapa, user bisa menekan pilihan cepat atau mengetik pertanyaan bebas,
lalu jawabannya muncul sebagai gelembung satu per satu.

Ini **bukan chatbot AI**. Jawabannya sudah disiapkan di `lib/helpTopics.ts`,
jadi gratis, instan, tidak butuh API key, dan tidak bisa mati karena layanan
luar bermasalah. Kalau ada pertanyaan baru yang sering muncul, cukup tambah
satu entri di file itu -- tampilannya tidak perlu disentuh.

### Bagaimana ketikan bebas dicocokkan

`findTopics()` di `lib/helpTopics.ts` memberi skor tiap topik: judul dan kata
kunci berbobot lebih besar daripada isi jawaban. Dua pengaman supaya tidak
asal jawab:

- **Kata umum diabaikan** (`STOPWORDS`): tanpa ini, "bagaimana cuaca besok"
  akan dijawab soal urutan invoice hanya karena kata "bagaimana" ada di salah
  satu judul.
- **Ambang keyakinan** (`CONFIDENT_SCORE`): topik hanya dijawab langsung
  kalau skornya cukup tinggi. Kalau ragu, bot menawarkan beberapa pilihan;
  kalau tidak ada yang cocok sama sekali, bot mengaku tidak tahu dan
  menawarkan lapor ke WhatsApp.

Perilakunya sudah diuji: pertanyaan di luar topik dijawab "tidak tahu",
pertanyaan spesifik dijawab topik yang benar, dan satu kata ambigu seperti
"invoice" ditawarkan pilihan, bukan dijawab asal.

### Lapor masalah lewat WhatsApp

Pilih **Lapor masalah ke WhatsApp**, bot minta ceritanya, lalu menyusun pesan
yang sudah berisi data teknis: waktu, mata uang yang dipakai, nama file
ECOUNT, berapa invoice tercentang, pesan error terakhir, jenis browser, dan
ukuran layar.

Pesan lengkapnya **ditampilkan dulu di dalam percakapan** sebelum dikirim, dan
**nama customer serta nilai rupiah/dollar sengaja tidak disertakan** -- itu
data bisnis yang tidak perlu keluar hanya untuk melaporkan bug.

Tombolnya membuka WhatsApp dengan pesan sudah terisi; user yang menekan
kirim. Tidak ada pengiriman otomatis, jadi tidak perlu WhatsApp Business API
dan tidak ada biaya. Konsekuensinya: kalau user menutup WhatsApp tanpa
menekan kirim, laporannya tidak sampai.

Nomor tujuannya diatur lewat environment variable `NEXT_PUBLIC_WA_NUMBER`
(lihat `.env.example`). Di Vercel diisi lewat *Project Settings -> Environment
Variables*, jadi ganti nomor tidak perlu ubah kode.

## Bagaimana file kontrabon dibuat

Website ini **tidak menggambar ulang** layout kontrabon dari nol. Yang
dilakukan: file template di `lib/template/` dibuka, lalu data invoice
dan nilai-nilainya diisikan ke sel yang sudah disediakan.

Template-nya adalah file kontrabon yang sudah dipakai selama ini, hanya
data invoice dan rumusnya yang dikosongkan. Jadi logo, kop "Contact Us",
lebar kolom, kolom tersembunyi, garis tabel, tinggi baris, sampai
pengaturan cetak (A4, margin, skala) persis sama seperti aslinya.

## Pilihan template: BAL, JOLIE, JULIUS

Pilihan **Template Kontrabon** + **Mata Uang** di website menentukan file
template mana yang dipakai:

| Template | Rupiah                           | USD                           | Keterangan |
| -------- | -------------------------------- | ----------------------------- | ---------- |
| BAL      | `kontrabon-template.xlsx`        | `kontrabon-template-usd.xlsx` | PT Berlian Artha Label |
| JOLIE    | `kontrabon-template-jolie.xlsx`  | -                             | Luminor, rekening a.n. Jolie Yang & Julius Suripto |
| JULIUS   | `kontrabon-template-julius.xlsx` | -                             | Luminor, rekening a.n. Julius Suripto atau Liris Limar |

JOLIE & JULIUS hanya punya versi Rupiah, jadi tombol Dollar (USD) dikunci
saat salah satunya dipilih (API juga menolak kombinasi itu).

Template JOLIE & JULIUS dipakai persis seperti file aslinya dari Excel.
Baris contoh di bawah header tabel (nomor 1..40 + nama customer contoh),
rumus lama yang sudah `#REF!` (F8, F29), dan `calcChain.xml` dibersihkan
otomatis setiap kali generate. Jadi kalau template itu diubah di Excel,
file barunya cukup ditaruh ulang di `lib/template/`.

### Template BAL: Rupiah & USD

| Pilihan      | Template                      | Diambil dari kolom ECOUNT       | Dari contoh                            |
| ------------ | ----------------------------- | ------------------------------- | -------------------------------------- |
| Rupiah (Rp)  | `kontrabon-template.xlsx`     | `Total Amount`                  | `26.0911 BAL-2609027 PT SANSAN ...`    |
| Dollar (USD) | `kontrabon-template-usd.xlsx` | `Total Foreign Currency Amount` | `26.0911 BAL-2609050 PT MULIA ...`     |

Beda isi kedua template (mengikuti dokumen aslinya):

- **Rupiah** — total ditulis `Rp 101,759,543.04`, terbilang berakhiran
  "... Rupiah dan ... Sen", blok rekening tanpa Swift Code.
- **USD** — total ditulis `$ 3,958.04`, terbilang berakhiran
  "... U.S Dollar dan ... Cents", blok rekening pakai rekening USD
  (8650890885) + baris **Swift Code : CENAIDJA** + **Mata Uang : USD**.

Invoice yang kolom `Total Foreign Currency Amount`-nya kosong tidak
dicentang otomatis saat mode USD (ditampilkan redup + ada peringatan),
supaya tidak ada invoice Rupiah yang nyasar tanpa sengaja. Kalau memang
perlu ikut, invoice itu bisa dicentang manual; kolom JUMLAH ($)-nya ditulis 0.

Sel yang diisi otomatis oleh website:

| Isi                                    | BAL Rupiah | BAL USD | JOLIE / JULIUS |
| -------------------------------------- | ---------- | ------- | -------------- |
| tanggal kontrabon                      | C2         | C2      | C2             |
| No. kontrabon                          | C3         | C3      | C3             |
| nama customer                          | C5         | C5      | C5             |
| jumlah lembar faktur                   | E7         | F7      | E7             |
| total nilai                            | E8         | F8      | E8             |
| terbilang                              | B11        | B11     | B11            |
| Kembali Tanggal (bila diisi)           | B13        | B13     | B13            |
| nama customer (di atas "Tanda Terima") | E26        | F25     | E25            |
| tabel rincian invoice                  | mulai baris 32 | mulai baris 32 | mulai baris 31 |

### Urutan invoice

- **Otomatis** (default), aturannya per template (`orderRule` di
  `lib/templates.ts`, dijalankan `orderRows` di `lib/orderRows.ts`):
  - **BAL** (`tanggal-po`): tanggal lama ke baru, invoice ber-No. PO sama
    dikumpulkan jadi satu blok.
  - **JOLIE & JULIUS** (`tanggal-flight`): murni tanggal lama ke baru;
    tanggal sama diurut menurut Flight Number (angka dibaca sebagai angka,
    jadi KLL10/1064 sebelum KLL11/0164; kosong di belakang). Tanpa blok PO.
- **Seret baris**: setiap baris punya pegangan ⠿ di paling kiri. Seret ke
  posisi baru (garis hitam menunjukkan tempat lepasnya), atau fokus ke
  pegangannya lalu tekan panah atas/bawah. Begitu ada baris yang
  dipindah, urutan otomatis berganti ke **Manual** dan nomor urut 1..n
  mengikuti posisi barunya. Baris yang tidak dicentang ikut pindah tapi
  tetap tidak ikut di-export.
- **Manual**: checklist dan kolom No. jadi satu kotak nomor yang bisa
  diketik langsung. Setelah kotaknya ditinggal, nomor dirapatkan lagi jadi
  1..n (sama dengan nomor di file), kecuali masih ada nomor dobel. Kalau
  nomor yang diketik tidak sama dengan urutan baris di layar, seret-lepas
  berikutnya tetap menghormati nomor itu (`alignToExportOrder`).
- Ganti file, customer, atau mata uang mengembalikan urutan ke Otomatis.

### Catatan pengingat di file hasil

Dua baris di bawah tabel invoice, file hasil selalu berisi catatan merah:

> **PERIKSA KEMBALI SEBELUM DIKIRIM**
> File ini dibuat otomatis dari hasil export ECOUNT. Cocokkan dulu nomor
> invoice, tanggal, jumlah lembar, dan nominalnya dengan faktur asli.
> Jangan dipakai mentah-mentah tanpa diperiksa.

Catatan ini sengaja ditaruh **di luar area cetak**. Jadi orang yang membuka
filenya pasti melihatnya di Excel, tapi baris itu tidak ikut saat dicetak
maupun di-PDF-kan — kontrabon yang sampai ke customer tetap bersih. Teksnya
ada di konstanta `WARNING_HEADING` / `WARNING_LINES` pada
`lib/buildKontrabon.ts`.

## Yang perlu disesuaikan bila ada perubahan

Kalau ada perubahan rekening bank, nama penandatangan "Hormat Kami",
nomor WhatsApp, logo, lebar kolom, atau apa pun soal tampilan:

1. Buka file template yang bersangkutan di `lib/template/` **langsung
   di Excel** (yang Rupiah dan yang USD terpisah, ubah keduanya bila
   perlu).
2. Ubah seperlunya, lalu **Save** (tetap format `.xlsx`).
3. Selesai. Tidak ada kode yang perlu diubah.

Syarat yang harus dijaga supaya generator tetap jalan:

- Sel yang ada di tabel "diisi otomatis" di atas harus tetap ada dan
  tetap di posisi itu (isinya boleh kosong).
- Baris header tabel tetap di posisinya (BAL: baris 31, data mulai 32;
  JOLIE/JULIUS: baris 30, data mulai 31). Semua isi di bawah header
  dibuang saat generate.
- Jangan menambah sheet baru; template hanya boleh punya 1 sheet.
- Jangan menaruh angka hasil ketik tangan di dalam text box — angka
  seperti itu tidak ikut ter-update dan akan salah di kontrabon
  berikutnya. (Dua text box semacam itu sudah dibuang dari template USD
  saat dibuat.)

## Catatan tentang pemetaan kolom

File export ECOUNT ("Sales List") dipetakan ke kolom kontrabon seperti ini:

| Kolom ECOUNT                  | Kolom Kontrabon      |
| ------------------------------ | --------------------- |
| Invoice / Receivable No.       | INVOICE                |
| No. SJ                          | INVOICE (pengganti, bila Receivable No. kosong) |
| Date                            | TANGGAL                |
| Total Amount                    | Jumlah (template Rupiah) |
| Total Foreign Currency Amount   | JUMLAH (template USD)  |
| No. PO Customer                 | NO. PO                 |
| Flight Number                   | Keterangan              |
| CUST.                           | Kepada / nama customer |
| Progress Status                 | tidak dicetak, hanya tampil di tabel |
| No. Kontra Bon                  | tidak dicetak, dipakai untuk menandai invoice yang sudah ditagih |

Kedua nilai (Rupiah & USD) selalu ditulis ke file hasil; yang tidak
sesuai mata uang yang dipilih masuk ke kolom yang disembunyikan, persis
seperti dokumen aslinya. Kolom "Number" dari ECOUNT tidak dipakai.

### Dua bentuk export ECOUNT yang didukung

| | Kolom |
| --- | --- |
| Bentuk lama (8 kolom) | Number, **Invoice**, Date, Total Amount, Total Foreign Currency Amount, No. PO Customer, Flight Number, CUST. |
| Bentuk baru (11 kolom) | Number, **Receivable No.**, **No. SJ**, Date, Total Amount, Total Foreign Currency Amount, No. PO Customer, Flight Number, CUST., **Progress Status**, **No. Kontra Bon** |

Di bentuk baru, kolom `Invoice` tidak ada lagi. Nomor yang dipakai di
kolom INVOICE kontrabon diambil dari `Receivable No.`; kalau kosong
(SJ yang belum jadi faktur, biasanya berstatus `Confirmed`), dipakai
`No. SJ` dan barisnya diberi label kecil "SJ" di tabel. Di data contoh,
kedua kolom itu isinya identik untuk hampir semua baris.

`No. Kontra Bon` yang sudah terisi (atau `Progress Status` bernilai
`KONTRA BON`) berarti invoice itu sudah pernah masuk kontrabon lain.
Baris seperti itu tetap tampil dengan latar berbeda, tapi **tidak
dicentang otomatis** supaya tidak tertagih dua kali -- lihat
`alreadyBilled` di `EcountRow`. Masih bisa dicentang manual, dan tombol
"Pilih yang belum ditagih" mengembalikan centang ke kondisi default.

Parser di `lib/parseEcount.ts` mendeteksi baris header secara otomatis
(mencari kolom "Date", "Total Amount", dan salah satu dari
"Invoice" / "Receivable No." / "No. SJ"), jadi cukup tahan kalau ada
sedikit perbedaan format export ECOUNT. Kalau suatu saat ECOUNT
mengganti nama kolom dan parser gagal mendeteksi, tambahkan alias nama
kolom itu di `HEADER_ALIASES` pada file yang sama. `ParseResult.available`
memberi tahu kolom opsional mana yang benar-benar ada di file, dipakai UI
untuk memutuskan kolom "Status" dan "No. Kontrabon" ditampilkan atau tidak.

## Menu Internal Use Free Qty

Menu kedua (`/free-qty`) membuat file upload ECOUNT **Internal Use** untuk
free qty, dari export ECOUNT **Sales Status Details**.

Alur pakai:

1. Upload file export "Sales Status Details" (`.xlsx`).
2. Website membaca semua baris item dan menghitung free qty dari kolom
   **Remarks/Ikatan**. Baris yang punya free langsung dicentang.
3. Isi **Tanggal Input** dan pilih **PIC** (wajib dipilih).
4. Klik **Generate & Download Internal Use**, lalu upload file itu ke ECOUNT.

### Cara membaca free qty dari Remarks/Ikatan

Aturannya sama dengan rumus Excel kolom "Quantity Free" yang dipakai
sebelumnya (sudah dicocokkan ke 376 baris file 30/09/2026, hasilnya sama
semua). Lihat `lib/freeQty.ts`.

| Remarks/Ikatan                            | Free | Keterangan |
| ----------------------------------------- | ---- | ---------- |
| `300-1 F200 (28X500+1X21)`                | 200  | |
| `300-15 F25 (1X300) L2F125 (2X500+1X420)` | 25   | hanya F yang pertama |
| `400-1 L1F176 L2F176(1X500+1X324)`        | 176  | layer 1 dihitung, layer 2 tidak |
| `400-4 D3 F32(2X500+1X71)`                | 32   | D3 diabaikan |
| `200-5 (25X250)`, `D001 [...]`, kosong    | -    | tidak ada free, tidak ikut |
| `200-6 FR20 (...)`                        | -    | "FR" bukan penanda free |

Baris tanpa free tetap tampil (redup) supaya bisa dicek, tapi tidak bisa
dicentang.

### Isi file upload Internal Use

Template-nya adalah file asli dari ECOUNT (`internal-use-template.xlsx`,
sheet "1_New Int. Use", 24 kolom). Generator hanya menambah baris data
mulai baris 2; header dan komentar petunjuk kolom dari ECOUNT tetap ada.

| Kolom             | Isi |
| ----------------- | --- |
| Date              | Tanggal Input yang dipilih di web, format `DDMMYYYY` |
| Seq. No.          | baris ke-1..1000 = 1, ke-1001..2000 = 2, dst. |
| Location-Out      | `00009` |
| PIC               | dipilih di web: Fajri `58`, Adi Kusuma `157`, Irfan `151` |
| Gross weight      | `0` |
| Koli Barang       | `0` |
| No. PO Customer   | `-` |
| Item Code         | Item Code dari Sales Status Details |
| Qty               | free qty |
| Usage Type        | `00026` |
| Remark            | Flight Number (kolom "FLIGHT NO.") dari Sales Status Details; kalau kosong, Remark juga kosong |
| kolom lainnya     | dikosongkan (Item Name dsb. diisi ECOUNT dari Item Code) |

Nilai tetap & daftar PIC ada di `lib/internalUse.ts`. Kalau ada PIC baru,
cukup tambah satu baris di `PIC_LIST`. Kalau ECOUNT mengganti template,
taruh file barunya di `lib/template/internal-use-template.xlsx`; generator
memeriksa judul kolom yang diisi (Date, Seq. No., Location-Out, ...) dan
menolak membuat file kalau posisinya bergeser.

## Menu Internal Use Reject

Menu ketiga (`/reject`) membuat file upload ECOUNT **Internal Use** untuk
barang reject, dari export ECOUNT **Goods Receipt Status**. Template dan
kolomnya sama dengan Free Qty (Remark juga = Flight Number); yang berbeda
hanya **Usage Type**.

Alur pakai:

1. Upload file export "Goods Receipt Status" (`.xlsx`).
2. Website menampilkan baris yang punya reject, dipecah per kategori. Satu
   baris laporan bisa jadi beberapa baris file, misalnya Qty. Reject 150 =
   Reject 1 (100) + Reject 3 (50) menjadi 2 baris. Semua langsung dicentang.
3. Isi **Tanggal Input** dan pilih **PIC**, lalu klik
   **Generate & Download Internal Use**.

| Kolom laporan                          | Usage Type | Nama di ECOUNT |
| -------------------------------------- | ---------- | -------------- |
| Reject 1 (Material/Setting/Sambungan)  | `00035`    | Reject 1 |
| Reject 2 (Slitting/Sonic)              | `00036`    | Reject 2 |
| Reject 3 (Printing)                    | `00037`    | Reject 3 |
| Reject 4 (Cut&Fold)                    | `00038`    | Reject 4 |

- **Remark** = Flight Number dari baris laporan.
- **Qty. Reject tanpa rincian**: kalau "Qty. Reject" terisi tapi kolom
  Reject 1-4 kosong (atau jumlahnya kurang), sisanya dimasukkan ke
  **Reject 1**. Barisnya diberi tanda "TANPA RINCIAN" di tabel. Lihat
  `rejectBreakdown` di `lib/parseGoodsReceipt.ts`.
- Kolom lain (Date, Seq. No., Location-Out `00009`, PIC, Gross weight `0`,
  Koli `0`, No. PO Customer `-`) sama persis dengan Free Qty.

Browser hanya mengirim kategori (1-4) dan Flight Number. Kode Usage Type
dipetakan di server (`REJECT_CATEGORIES` di `lib/internalUse.ts`), jadi kalau
kode di ECOUNT berubah, cukup ubah di sana.

Diuji dengan file Goods Receipt Status 21-23/11/2026: 575 baris, 102 punya
reject, menjadi 105 baris file (Reject 1 = 11.902, Reject 2 = 100,
Reject 3 = 1.101). Totalnya 13.103, sama dengan baris Total di laporan
ECOUNT.

## Menu Invoice JS

Menu keempat (`/invoice-js`) membuat **invoice PDF dari JS ke SHILE
BALLAD** dari file rekap pengeluaran Shile (mis. `Rekap Pengeluaran Shile
Agust - 31 Okt 2026 REVISI.xlsx`). Bentuk invoice-nya sama dengan PDF
contoh `Invoice_JS_November_2026_semua.pdf` (ukuran font, posisi teks, garis,
dan kotak diukur dari PDF itu).

Alur pakai:

1. Upload file rekap (`.xlsx`). Semua sheet bulanan terbaca; yang dipilih
   otomatis adalah bulan paling akhir. Sheet tanpa satu bulan yang jelas
   (mis. "Gabungan") dilewati.
2. Cek tabel transaksi. Semua langsung dicentang. Hilangkan centang per baris,
   atau per **metode pembayaran** di kolom kiri (mis. kalau transaksi
   "Transfer Rek Shille" tidak ditagihkan).
3. Isi **nomor urut awal** kalau penomoran bulan itu tidak mulai dari 001.
4. Klik **Generate & Download Invoice (ZIP)**.

Isi ZIP (contoh untuk November 2026):

| File | Isi |
| --- | --- |
| `Invoice JS - Shile Ballad Nov 2026.pdf` | semua invoice, tiap invoice mulai halaman baru |
| `Ringkasan Invoice JS - Shile Ballad Nov 2026.pdf` | total tagihan, rekap per metode pembayaran, daftar invoice, tanda tangan |
| `Rekap Invoice JS November 2026.xlsx` | satu baris per invoice: No. Invoice, Tanggal, Nama Toko, Deskripsi (rincian bon kalau ada), Nominal, Pembayaran, Baris Excel, File PDF, + TOTAL |
| `Invoice JS - Shile Ballad Nov 2026 per invoice/` | satu PDF per invoice, mis. `001_Shopee_01_nov.pdf` |

Aturan invoice (`lib/invoiceJs.ts`), mengikuti dokumen "Ringkasan Project
Invoice JS November 2026":

- 1 transaksi = 1 invoice. Nomor `INV/JS/MM/YYYY/NNN`: MM/YYYY dari bulan
  sheet, NNN mulai dari nomor urut awal. **Belanja dinomori dulu** sesuai
  urutan baris yang dicentang, **Gaji Tukang dapat nomor paling akhir**
  (Nov 2026: belanja 001-085, Gaji Tukang 086-089), sama seperti pola
  Oktober. Baris Gaji Tukang dikenali dari Nama Toko "Gaji Tukang" dan
  ditandai **GAJI** di tabel. Baris yang tidak dicentang tidak dapat nomor,
  jadi nomor tidak loncat.
- Tanggal invoice = kolom Tanggal ("1 November 2026"). Deskripsi = Nama
  Barang (nama toko tidak dicetak, sama seperti contoh).
- **Isi tabel = barang di bon** dari kolom **Rincian** (lihat di bawah):
  satu baris per barang dengan qty dan harga satuan asli di bon, misalnya
  Flinkote 2 x Rp 200,000. Diskon, voucher, biaya layanan/proteksi
  marketplace, PPN, ongkir, ongkos karungin, pembulatan, dan tip **tidak**
  ditulis sebagai baris.
- **Total Tagihan selalu = Nominal** di Excel (yang benar-benar dibayar,
  sudah termasuk diskon dan biaya), jadi bisa berbeda dari jumlah baris
  barang. Contoh Shopee 001: barang Rp 45,100 + Rp 31,980, Total Tagihan
  Rp 80,080 (termasuk biaya layanan Rp 3,000).
- Baris tanpa Rincian tetap 1 baris: Qty 1, Harga Satuan = Jumlah = Nominal.
- Kalau rincian tidak muat 1 halaman dengan baris biasa, barisnya dirapatkan
  (seperti INV 064 contoh, 12 barang). Kalau tetap tidak muat, rincian
  berlanjut ke halaman berikutnya ("No. Invoice: ... (lanjutan)"); barang
  terakhir, Total, terbilang, dan tanda tangan selalu di halaman terakhir.
- Gaji Tukang: selalu 1 baris (Rincian diabaikan), deskripsi dirapikan jadi
  "Gaji Tukang Periode 25 Sept 2026 - 02 Okt 2026" (bulan disingkat seperti
  nama sheet, tahun yang tidak ditulis diambil dari tanggal invoice), tanggal
  2 digit ("02 Oktober 2026"), terbilang diakhiri "Rupiah". Teks periode yang
  tidak bisa dibaca dibiarkan apa adanya.
- Angka memakai koma untuk ribuan dan titik untuk desimal, dengan dua spasi
  setelah "Rp" seperti contoh (`Rp  101,724.84`),
  terbilang belanja tanpa kata "Rupiah", desimal dibaca "Koma ..." per angka
  (`terbilangAngka` di `lib/terbilang.ts`).
- Nama file per invoice `NNN_NamaToko_TanggalBulan.pdf`; bagian dalam kurung
  dan tanda baca di nama toko dibuang (`Mitra 10 (PT ...)` -> `060_Mitra_10_18_nov.pdf`).
- Kertas Letter, font Helvetica bawaan PDF. Tanda tangan di contoh memakai
  Carlito; di sini Helvetica dengan ukuran dan posisi yang sama.

Cara membaca file rekap (`lib/parseRekapPengeluaran.ts`):

- Bulan & tahun diambil dari nama sheet ("Nov 2026", "Agust 2026"),
  kalau gagal dari judul di baris pertama.
- Kolom dicari dari nama header (Tanggal, Nama Toko/Nama, Nama Barang,
  Nominal, Pembayaran, Rincian), jadi sheet yang punya kolom tambahan seperti
  "No" atau "Status" tetap terbaca.
- **Kolom Rincian** (opsional, header diawali "Rincian"): barang di bon,
  satu barang per baris sel atau dipisah titik koma, dengan format
  `Nama barang (qty x harga)`, misalnya
  `Flinkote Shell No. 3 (galon) (2 x 200.000)`. Angka boleh memakai titik
  atau koma ribuan (`45.100`, `45,100`, `8,477.07`). Tulis hanya barangnya;
  diskon dan biaya tidak perlu. Sel yang tidak sesuai format disebutkan di
  peringatan dan invoice-nya dibuat 1 baris. Lihat `lib/rincianBon.ts`.
- **Peringatan Rincian** di atas tabel: kalau sheet tidak punya kolom
  Rincian, atau ada belanja yang Rincian-nya kosong/tidak terbaca, halaman
  menyebutkannya (beserta nomor baris Excel) karena invoice-nya akan 1 baris.
  Gaji Tukang tidak dihitung karena memang selalu 1 baris.
- **Tanggal yang tertukar**: di sheet Agust-Okt, sebagian sel tanggal
  bertipe Date tersimpan dengan hari & bulan tertukar (02/10/2026 tersimpan
  sebagai 10 Februari). Kalau harinya sama dengan bulan sheet, tanggal itu
  dibalik dan diberi tanda **DIBALIK** di tabel. Tanggal teks (`01/11/2026`)
  dibaca apa adanya sebagai hari/bulan/tahun.
- Teks Mandarin dalam kurung (`Gaji Tukang (工人工资)`) dibuang, karena font
  PDF bawaan tidak bisa mencetak huruf Mandarin.
- Baris Total dipakai untuk mengecek: kalau jumlah transaksi yang terbaca
  tidak sama dengan baris Total, muncul peringatan di atas tabel. Baris
  tanpa tanggal atau tanpa nominal dilewati dan disebutkan nomor barisnya.

File Excel dibaca di browser; yang dikirim ke server hanya transaksi yang
dicentang (tanggal, toko, barang, nominal, pembayaran, nomor baris Excel, rincian). Sekali generate
maksimal 400 invoice supaya ZIP tetap di bawah batas respons Vercel
(400 invoice dengan teks terpanjang = sekitar 1,6 MB).

Diuji dengan sheet Nov 2026: 89 transaksi, total Rp 362.073.989,84, sama
dengan baris Total di sheet. Setelah nominal 029, 030, 035, dan 074
dikoreksi sesuai bon (total Rp 361.703.499,84), ke-89 halaman PDF sama
dengan `Invoice_JS_November_2026_semua.pdf`: teks, posisi (selisih di bawah
0,15 pt), garis, dan kotak. Tanpa metode "Transfer Rek Shille" tersisa 53
invoice senilai Rp 22.773.247,84. Sheet Agust, Sept, dan Okt juga cocok
dengan baris Total-nya masing-masing (2, 39, dan 10 tanggal dibalik).

## Menu Rekap Lembur

Menu kelima (`/lembur`) menggantikan rumus di spreadsheet lembur
(Database -> sheet harian -> MASTER LEMBUR -> REKAP LEMBUR NORMAL & 4 JAM).
**Semua diproses di browser**: file absensi tidak dikirim ke server, dan
file Excel hasilnya juga dibuat di browser.

Alur pakai:

1. Upload spreadsheet absensi (`.xlsx`). Yang dibaca:
   - sheet **Database** (atau sheet lain dengan kolom `No. ID`, `Nama`,
     `Lembur`, dan `Periode` YYMMDD atau `Tanggal`): jam lembur per karyawan
     per hari. Kolom dicari dari nama header. `Lembur` boleh angka, `2,5`,
     atau `2:30`. Dua baris di tanggal yang sama dijumlah dan diberi tahu.
   - sheet **Index Data** (kalau ada): Nama & Dept. per `NO. MESIN`.
   - sheet **MASTER LEMBUR** (kalau ada): daftar dan urutan karyawan. Karyawan
     baru yang belum ada di Master ditambahkan di bawah (urut Dept., nama).
     Angka jam di Master yang **beda dari Database** (koreksi manual di kolom
     OT sheet harian) langsung dipakai sebagai koreksi: ditandai kuning, masuk
     daftar **Koreksi Jam** dengan tanda M, dan bisa dibatalkan. Sel error
     (`#N/A`) dilewati. Diberi peringatan (dan tidak dipakai): isi di atas
     24 jam, angka hari yang muncul dua kali di periode (> 31 hari), dan baris
     Master yang kosong semua padahal karyawannya punya jam di Database.
2. Periode diambil dari tanggal paling awal s.d. paling akhir (maks. 45 hari).
   **Hari Minggu otomatis jadi hari libur**; tanggal merah lain diklik di
   kalender kolom kiri.
3. Koreksi jam lain di tabel kalau perlu: klik angka (atau pindah dengan
   panah lalu Enter), ketik jam, Enter. Sel yang dikoreksi berwarna kuning dan
   tercatat di **Koreksi Jam** (bisa dibatalkan).
4. Klik **Generate & Download Rekap Lembur (Excel)**.

Aturan pembagian (sama dengan rumus di sheet rekap):

| Jam lembur | Hari kerja: Rekap Normal | Hari kerja: Rekap 4 Jam |
| --- | --- | --- |
| 1-3 jam | penuh | - |
| 4 jam | - | 4 |
| 5-7 jam | jam - 4 | 4 |
| 8 jam ke atas | - | penuh |

Hari libur masuk penuh ke Rekap Normal.

File hasil (`Rekap Lembur 24 Okt - 23 Nov 2026.xlsx`) berisi tiga sheet
dengan tata letak seperti spreadsheet lama: `Nik | Nama | Dept. |` tanggal
hari kerja `| Total |` (kosong) `|` tanggal hari libur `| Total`, lalu baris
TOTAL. REKAP LEMBUR 4 JAM hanya punya blok hari kerja. Isinya angka (bukan
rumus) dan jam 0 dibiarkan kosong, jadi tidak ada rumus yang perlu ditarik
ke bawah saat karyawan bertambah.

Diuji dengan spreadsheet lembur periode 24 Okt - 23 Nov 2026 (139 karyawan
di Database, 140 di Master): 12 koreksi manual di sheet harian langsung
terbaca dari MASTER LEMBUR saat upload, dan hasilnya sama persis dengan
ketiga sheet lama, sel per sel (urutan karyawan, Nama, dan jam), dengan total
hari kerja Normal 560 + 4 Jam 479 = 1.039 jam dan hari libur 112 jam. Data
mesin saja (tanpa koreksi) memberi Normal 549 + 4 Jam 475.

## Catatan tentang terbilang

Fungsi `terbilangUang` di `lib/terbilang.ts` menghasilkan gaya
penulisan yang sama dengan template kontrabon lama:

- Rupiah: "Empat Puluh-Empat Juta ... Rupiah dan Dua Puluh-Enam Sen"
- USD: "Tiga Ribu Sembilan Ratus Lima Puluh-Delapan U.S Dollar dan
  Empat Cents" (tepat 1 sen ditulis "Satu Cent", sesuai formula lama)

Dua bug kecil di formula Excel lama sudah diperbaiki:

- kata "Sen" yang dulu hilang di akhir kalimat saat nilainya punya sen,
- typo "sebeleas" → "sebelas".

Kalau ternyata perlu 100% sama seperti dokumen-dokumen lama (termasuk
bug-nya), tinggal bilang saja dan bagian itu bisa disesuaikan.

## Validasi yang sudah dilakukan

Logika pemetaan kolom & perhitungan total sudah diuji terhadap 2 file
contoh (`26.0911 BAL-2609027 ...xlsx` sebagai contoh output, dan
`I8FCD0GEDFFVF6U.xlsx` sebagai contoh tarikan ECOUNT): ke-20 invoice yang
ada di kontrabon contoh berhasil ditemukan & dicocokkan persis dari data
ECOUNT (nominal, No. PO, Flight Number sama semua), dan totalnya persis
sama dengan total di kontrabon contoh (Rp 44.587.552,26). Fungsi
terbilang juga sudah dites langsung dengan Node/TypeScript dan hasilnya
sesuai.

Hasil generate juga sudah dicek langsung di Microsoft Excel: file dari
41 invoice `I8FCD0GEDFFVF6U.xlsx` dibuka tanpa peringatan "repair",
dan tampilannya sama dengan template (logo, kop kontak, format
`Rp 101,759,543.04`, terbilang, kotak keterangan bank, tabel rincian
bergaris rapi sampai baris terakhir, kolom F dan I tetap tersembunyi,
area cetak ikut menyesuaikan jumlah baris). `npm run build` juga sudah
dijalankan dan lolos.

Template USD diuji dengan cara yang sama memakai ke-32 invoice dari
kontrabon contoh `26.0911 BAL-2609050 PT MULIA ...xlsx`: hasilnya
totalnya persis `$ 3,958.04`, terbilangnya persis "Tiga Ribu Sembilan
Ratus Lima Puluh-Delapan U.S Dollar dan Empat Cents", dan tampilannya
sama persis dengan dokumen aslinya saat dibuka di Excel.

Catatan "PERIKSA KEMBALI" sudah dites dua arah: ada di sheet Excel (merah,
baris 65 pada contoh USD) dan **tidak ada** di hasil PDF/cetak — dicek
dengan mengekspor file ke PDF lewat Excel lalu membaca teksnya.

Alur pilih mata uang di website juga sudah dites langsung di browser
memakai file ECOUNT campuran (32 invoice USD + 3 invoice Rupiah):
saat mode USD, 3 invoice Rupiah otomatis non-aktif, total berubah jadi
`$ 3.958,04`, dan tombol generate menghasilkan file dengan nama
`26.0911 BAL-2609050 PT MULIA CEMERLANG ABADI MULTI INDUSTRY.xlsx`.
