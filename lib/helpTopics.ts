/**
 * Isi panel Bantuan. Sengaja dipisah dari komponennya supaya kalau ada
 * pertanyaan baru yang sering ditanyakan, cukup tambah satu entri di sini
 * tanpa menyentuh kode tampilan.
 *
 * `keywords` dipakai supaya pencarian tetap ketemu walau user mengetik kata
 * yang tidak persis sama dengan judulnya (mis. "gabisa" untuk "tidak bisa").
 */
export interface HelpTopic {
  id: string;
  question: string;
  answer: string[];
  keywords?: string[];
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "file",
    question: "File apa yang harus di-upload?",
    answer: [
      'File hasil export ECOUNT berjudul "Sales List", format .xlsx.',
      "Ambil dari ECOUNT seperti biasa, lalu drag file-nya ke kotak di kiri atas, atau klik kotak itu untuk memilih file.",
      "Tidak perlu dirapikan dulu. Website ini mencari sendiri baris judul kolomnya, dan mengabaikan baris nama perusahaan di atas maupun baris jam cetak di bawah.",
      'Dua bentuk export ECOUNT sama-sama diterima: yang memakai kolom "Invoice", maupun yang lebih baru dengan kolom "Receivable No.", "No. SJ", "Progress Status", dan "No. Kontra Bon".',
    ],
    keywords: [
      "upload",
      "ecount",
      "excel",
      "xlsx",
      "sales list",
      "tarikan",
      "format baru",
      "receivable",
      "no. sj",
    ],
  },
  {
    id: "mata-uang",
    question: "Bedanya pilihan Rupiah dan Dollar (USD) apa?",
    answer: [
      'Rupiah memakai kolom "Total Amount" dari ECOUNT. Hasilnya memakai template Rupiah: total ditulis Rp, terbilang berakhiran "Rupiah dan ... Sen".',
      'Dollar (USD) memakai kolom "Total Foreign Currency Amount". Hasilnya memakai template USD: total ditulis $, terbilang berakhiran "U.S Dollar dan ... Cents", dan blok rekening memakai rekening USD lengkap dengan Swift Code.',
      "Pilih sesuai kesepakatan pembayaran dengan customer-nya, bukan sesuai isi file.",
    ],
    keywords: ["dollar", "rupiah", "usd", "idr", "valas", "mata uang", "swift"],
  },
  {
    id: "template",
    question: "Pilihan template BAL, JOLIE, dan JULIUS bedanya apa?",
    answer: [
      "BAL adalah kontrabon PT Berlian Artha Label, tersedia versi Rupiah dan Dollar (USD).",
      "JOLIE dan JULIUS adalah kontrabon Luminor. Bedanya hanya di blok rekening: JOLIE atas nama Jolie Yang & Julius Suripto, JULIUS atas nama Julius Suripto atau Liris Limar.",
      'JOLIE dan JULIUS hanya tersedia untuk Rupiah, jadi pilihan Dollar (USD) otomatis dikunci saat salah satunya dipilih.',
      "Isi data invoice, urutan, dan nama file hasilnya sama untuk ketiga template.",
    ],
    keywords: ["template", "bal", "jolie", "julius", "luminor", "lmn", "rekening", "pilih template"],
  },
  {
    id: "tidak-bisa-dicentang",
    question: "Kenapa ada invoice yang redup dan tidak tercentang?",
    answer: [
      "Itu terjadi saat mata uang dipilih Dollar (USD), dan invoice tersebut tidak punya nilai USD di file ECOUNT (kolom Total Foreign Currency Amount-nya kosong).",
      "Invoice seperti itu sengaja tidak dicentang otomatis, tapi tetap bisa dicentang manual kalau memang perlu ikut ke kontrabon USD. Kolom JUMLAH ($)-nya di Excel akan ditulis 0.",
      'Tombol "Pilih semua" ikut mencentang invoice tanpa nilai USD. Untuk kembali ke pilihan awal, pakai tombol "Pilih yang punya nilai USD" / "Pilih yang disarankan".',
    ],
    keywords: ["redup", "abu", "disabled", "usd kosong", "gabisa", "tidak aktif", "tidak bisa dicentang", "nilai usd"],
  },
  {
    id: "sudah-kontrabon",
    question: 'Kenapa ada invoice yang tidak dicentang otomatis?',
    answer: [
      'Kalau file ECOUNT-nya punya kolom "No. Kontra Bon", invoice yang nomornya sudah terisi berarti sudah pernah masuk kontrabon lain. Barisnya tetap ditampilkan, tapi tidak dicentang otomatis supaya tidak tertagih dua kali.',
      'Nomor kontrabon lamanya bisa dilihat di kolom "No. Kontrabon" paling kanan, dan statusnya di kolom "Status".',
      'Kalau memang perlu ditagih ulang, centang saja barisnya secara manual. Tombol "Pilih semua" juga ikut mencentang baris seperti ini, sedangkan "Pilih yang belum ditagih" hanya yang belum pernah masuk kontrabon.',
    ],
    keywords: [
      "kontra bon",
      "sudah ditagih",
      "dobel",
      "tidak dicentang",
      "status",
      "progress status",
    ],
  },
  {
    id: "penanda-sj",
    question: 'Ada label "SJ" kecil di sebelah nomor invoice, itu apa?',
    answer: [
      'Artinya baris itu belum punya nomor faktur ("Receivable No." di ECOUNT masih kosong), jadi yang dipakai adalah nomor surat jalannya ("No. SJ").',
      "Biasanya ini SJ yang statusnya masih Confirmed dan belum dibuat fakturnya. Barisnya tetap bisa ditagih, tapi periksa dulu apakah memang sudah boleh masuk kontrabon.",
      "Di file hasilnya, nomor yang tercetak di kolom INVOICE adalah nomor tersebut.",
    ],
    keywords: ["sj", "surat jalan", "receivable", "label", "badge", "faktur"],
  },
  {
    id: "tombol-mati",
    question: "Tombol Generate-nya mati / tidak bisa diklik",
    answer: [
      'Lihat kotak "Ringkasan" di bagian bawah kolom kiri. Di situ tertulis persis apa yang masih kurang.',
      "Empat syarat yang harus lengkap: file ECOUNT sudah dibaca, minimal satu invoice dicentang, No. Kontrabon sudah diisi, dan kolom Kepada sudah diisi.",
      'Kalau kotak itu sudah menulis "Siap" berwarna hijau, tombolnya pasti aktif.',
    ],
    keywords: ["generate", "tombol", "disabled", "abu", "belum lengkap", "ringkasan"],
  },
  {
    id: "file-tidak-terbaca",
    question: "File saya tidak terbaca / tidak ada invoice yang muncul",
    answer: [
      'Pastikan yang di-upload benar-benar export ECOUNT "Sales List", bukan jenis laporan lain dan bukan file kontrabon yang sudah jadi.',
      'Baris judul kolomnya minimal harus punya "Date", "Total Amount", dan salah satu dari "Invoice" / "Receivable No." / "No. SJ".',
      "Kalau ECOUNT-nya baru berganti nama kolom, website ini perlu disesuaikan. Laporkan lewat tombol WhatsApp di bawah, sertakan file ECOUNT-nya.",
    ],
    keywords: ["kosong", "error", "gagal baca", "tidak terbaca", "header"],
  },
  {
    id: "urutan",
    question: "Urutan invoice di file hasilnya bagaimana?",
    answer: [
      "Diurutkan otomatis berdasarkan tanggal, dari yang paling lama ke yang paling baru.",
      'Template BAL: invoice dengan No. PO yang sama dikumpulkan jadi satu blok berurutan, ditaruh di posisi invoice PO itu yang paling lama. Di layar barisnya disorot dan diberi tanda "PO SAMA".',
      "Template JOLIE dan JULIUS: murni urut tanggal (No. PO sama tidak dikumpulkan). Kalau tanggalnya sama, diurutkan menurut Flight Number dari yang terkecil, misalnya KLL11/0053 sebelum KLL11/0054.",
      'Kolom "No." di tabel menunjukkan nomor urut invoice itu di file Excel.',
      "Mau atur sendiri? Seret baris lewat pegangan ⠿ di paling kiri tabel ke posisi yang diinginkan (atau fokus ke pegangannya lalu tekan panah atas/bawah). Urutan otomatis pindah ke Manual dan nomornya ikut menyesuaikan.",
      'Di mode "Manual" checklist dan kolom "No." jadi satu kotak nomor yang bisa diketik langsung. Invoice yang kotaknya dikosongkan tidak ikut di-export, nomor yang sama tidak boleh dipakai dua kali, dan setelah kotaknya ditinggal nomornya dirapatkan lagi jadi 1, 2, 3, ... sesuai nomor di file.',
    ],
    keywords: [
      "urut",
      "sort",
      "tanggal",
      "nomor urut",
      "flight number",
      "flight",
      "jolie",
      "julius",
      "po",
      "po sama",
      "grup",
      "manual",
      "seret",
      "geser",
      "tarik",
      "pindah",
      "drag",
    ],
  },
  {
    id: "nama-file",
    question: "Nama file hasilnya jadi apa?",
    answer: [
      "Mengikuti kebiasaan arsip lama: tahun.tanggalbulan, lalu No. Kontrabon, lalu nama customer.",
      "Contoh: 26.0911 BAL-2609027 PT SANSAN SAUDARATEX JAYA.xlsx",
      'Tanggal yang dipakai adalah "Tanggal Dokumen" yang diisi di kolom kiri, bukan tanggal hari ini.',
    ],
    keywords: ["nama file", "filename", "judul", "simpan"],
  },
  {
    id: "catatan-merah",
    question: 'Di Excel ada tulisan merah "PERIKSA KEMBALI", itu apa?',
    answer: [
      "Itu pengingat yang sengaja ditaruh di bawah tabel invoice: file ini dibuat otomatis, jadi cocokkan dulu nomor invoice, tanggal, jumlah lembar, dan nominalnya dengan faktur asli.",
      "Catatan itu berada di luar area cetak. Jadi saat dicetak atau dijadikan PDF, catatan itu tidak ikut - kontrabon yang sampai ke customer tetap bersih.",
      "Jangan dihapus. Kalau ragu, coba Print Preview di Excel, catatan itu tidak akan kelihatan.",
    ],
    keywords: ["merah", "peringatan", "warning", "periksa kembali", "cetak", "print"],
  },
  {
    id: "kembali-tanggal",
    question: "Kolom Kembali Tanggal wajib diisi?",
    answer: [
      "Tidak wajib. Kosongkan saja kalau belum tahu kapan dokumennya kembali.",
      'Kalau diisi, tanggalnya muncul di dokumen sebagai "Kembali Tanggal : 25/09/2026".',
    ],
    keywords: ["kembali", "opsional", "wajib"],
  },
  {
    id: "ubah-template",
    question: "Mau ganti rekening / nama penandatangan / logo",
    answer: [
      "Semua itu tidak diatur dari website ini, melainkan dari file template Excel-nya.",
      "Perubahan template harus dilakukan oleh yang mengelola aplikasi ini, lalu di-deploy ulang supaya ikut terpakai.",
      "Hubungi lewat tombol WhatsApp di bawah, sebutkan apa yang mau diubah.",
    ],
    keywords: ["rekening", "bank", "herlina", "tanda tangan", "logo", "template", "ubah"],
  },
  {
    id: "invoice-js",
    question: "Bagaimana membuat invoice JS untuk Shile Ballad?",
    answer: [
      'Buka menu "Invoice JS" di baris atas, lalu upload file rekap pengeluaran Shile (.xlsx). Bulan paling akhir langsung dipilih; bulan lain bisa dipilih di "Sheet bulan".',
      "Setiap transaksi jadi satu invoice bernomor INV/JS/MM/YYYY/NNN. Belanja dinomori dulu sesuai urutan baris, Gaji Tukang dapat nomor paling akhir (ditandai GAJI). Hilangkan centang per baris atau per metode pembayaran kalau ada yang tidak ditagihkan; nomornya diurutkan ulang otomatis.",
      'Supaya isi invoice sama dengan bon, tambahkan kolom "Rincian" di Excel dan tulis barangnya satu per baris sel, misalnya "Flinkote (galon) (2 x 200.000)". Diskon, ongkir, dan biaya layanan tidak perlu ditulis; Total Tagihan tetap mengikuti Nominal yang dibayar. Kalau file tidak punya kolom Rincian (atau ada sel yang kosong), halaman memberi peringatan di atas tabel karena invoice-nya akan 1 baris.',
      "Hasilnya satu ZIP: PDF gabungan semua invoice, PDF ringkasan (total, rekap per metode pembayaran, daftar invoice), Rekap Invoice JS (.xlsx), dan folder berisi PDF per invoice dengan nama seperti 001_Shopee_01_nov.pdf.",
    ],
    keywords: ["invoice js", "shile", "ballad", "rekap pengeluaran", "pdf", "zip", "tagihan js", "gaji tukang", "rincian", "bon"],
  },
  {
    id: "rekap-lembur",
    question: "Bagaimana membuat rekap lembur (Normal & 4 Jam)?",
    answer: [
      'Buka menu "Rekap Lembur" di baris atas, lalu upload spreadsheet absensi (.xlsx) yang punya sheet "Database" (data mesin absen: No. ID, Nama, Tanggal/Periode, Lembur). Kalau ada sheet "Index Data" dan "MASTER LEMBUR", Nama, Dept., dan urutan karyawan diambil dari sana.',
      "Hari Minggu otomatis jadi hari libur; tanggal merah lain diklik di kalender kolom kiri. Hari kerja dibagi: 1-3 jam ke Normal, 4 jam ke 4 Jam, 5-7 jam = Normal (jam - 4) + 4 Jam 4, 8 jam ke atas penuh ke 4 Jam. Hari libur masuk penuh ke Normal.",
      "Kalau file punya sheet MASTER LEMBUR, angka jam di sana yang beda dari data mesin (koreksi manual di sheet harian) langsung dipakai sebagai koreksi, ditandai M di daftar Koreksi Jam. Jadi totalnya sama dengan sheet REKAP lama.",
      "Kalau jam dari mesin perlu dikoreksi lagi, klik angkanya di tabel lalu ketik jam yang benar (mis. 7, 2,5, atau 2:30; kosong = tidak lembur). Sel yang dikoreksi berwarna kuning dan tercatat di daftar Koreksi Jam, bisa dibatalkan satu per satu.",
      "Klik Generate untuk mengunduh satu file Excel berisi MASTER LEMBUR, REKAP LEMBUR NORMAL, dan REKAP LEMBUR 4 JAM. File absensi dibaca di browser saja, tidak dikirim ke server.",
    ],
    keywords: ["lembur", "overtime", "ot", "rekap lembur", "4 jam", "normal", "absensi", "absen", "master lembur", "hari libur", "karyawan"],
  },
  {
    id: "keamanan",
    question: "File ECOUNT saya ikut terkirim ke internet?",
    answer: [
      "Tidak. File ECOUNT dibaca langsung di dalam browser Bapak/Ibu, tidak pernah diunggah ke server.",
      "Yang dikirim ke server hanya baris invoice yang dicentang, untuk diisikan ke template. Daftar penjualan selebihnya tidak ikut ke mana-mana.",
      "Di menu Rekap Lembur, data absensi karyawan sama sekali tidak dikirim ke server; file Excel hasilnya juga dibuat di browser.",
    ],
    keywords: ["aman", "privasi", "data", "server", "upload", "internet"],
  },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Kata-kata yang terlalu umum untuk dijadikan penentu kecocokan. Tanpa daftar
 * ini, pertanyaan di luar topik seperti "bagaimana cuaca besok" akan dijawab
 * percaya diri hanya karena kata "bagaimana" kebetulan ada di salah satu judul.
 */
const STOPWORDS = new Set([
  "apa", "apakah", "bagaimana", "gimana", "kenapa", "mengapa", "kok", "yang",
  "untuk", "dari", "dengan", "saya", "aku", "kami", "itu", "ini", "bisa",
  "tidak", "tak", "gak", "nggak", "ada", "dan", "atau", "pada", "jika",
  "kalau", "saat", "sudah", "belum", "mau", "ingin", "tolong", "mohon",
  "cara", "harus", "akan", "juga", "saja", "lagi", "dong", "nya", "kah",
]);

export interface TopicMatch {
  topic: HelpTopic;
  score: number;
}

/**
 * Skor minimal supaya sebuah topik langsung dijawab tanpa bertanya balik.
 * Di bawah ini, kandidatnya hanya ditawarkan sebagai pilihan.
 */
export const CONFIDENT_SCORE = 6;

/**
 * Cari topik yang paling cocok dengan apa yang diketik user.
 *
 * Judul dan kata kunci diberi bobot lebih besar daripada isi jawaban, supaya
 * ketikan seperti "usd" tidak kalah oleh topik lain yang kebetulan menyebut
 * kata itu di tengah penjelasan. Hasilnya dibatasi 3 teratas, terurut dari
 * yang paling cocok.
 */
export function findTopics(query: string): TopicMatch[] {
  const q = normalize(query);
  if (!q) return [];
  const words = q
    .split(" ")
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

  // Bonus "seluruh kalimat cocok" hanya berlaku untuk ketikan dengan minimal
  // dua kata berarti. Kalau tidak, satu kata umum seperti "invoice" akan
  // dijawab percaya diri padahal cocok untuk banyak topik sekaligus.
  const phraseBonus = words.length >= 2;

  return HELP_TOPICS.map((topic) => {
    const head = normalize([topic.question, ...(topic.keywords ?? [])].join(" "));
    const body = normalize(topic.answer.join(" "));
    let score = 0;
    if (phraseBonus && head.includes(q)) score += 10;
    if (phraseBonus && body.includes(q)) score += 4;
    for (const w of words) {
      if (head.includes(w)) score += 3;
      if (body.includes(w)) score += 1;
    }
    return { topic, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
