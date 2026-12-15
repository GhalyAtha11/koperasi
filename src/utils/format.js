export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const DAFTAR_RT = [1, 2, 3, 4, 5, 6];

/**
 * Mengubah angka menjadi format Rupiah tanpa desimal (contoh: 100000 -> "Rp 100.000")
 */
export function formatRupiah(angka, denganPrefix = true) {
  const nilai = Number(angka) || 0;
  const terformat = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(nilai));

  return denganPrefix ? `Rp ${terformat}` : terformat;
}

/**
 * Memformat angka dengan pemisah titik ribuan (contoh: 1500000 -> "1.500.000")
 */
export function formatTitik(angka) {
  const nilai = Number(angka) || 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(nilai));
}

/**
 * Mengurai input teks bertitik (seperti "2.500.000" atau "2500000") menjadi Number
 */
export function parseNominalTitik(inputString) {
  if (typeof inputString === 'number') return inputString;
  if (!inputString) return 0;
  const angkaSaja = String(inputString).replace(/\D/g, '');
  return angkaSaja ? Number(angkaSaja) : 0;
}

/**
 * Mengambil tanggal hari ini dalam format YYYY-MM-DD sesuai waktu lokal
 */
export function getTanggalHariIni() {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, '0');
  const hari = String(sekarang.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/**
 * Memformat tanggal YYYY-MM-DD ke format Indonesia (contoh: "15 Des 2026")
 */
export function formatTanggalIndo(tanggalStr) {
  if (!tanggalStr) return '-';
  const bagian = String(tanggalStr).split('-');
  if (bagian.length !== 3) return tanggalStr;
  const tahun = Number(bagian[0]);
  const bulanIndex = Number(bagian[1]) - 1;
  const hari = Number(bagian[2]);
  const namaBulanSingkat = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${hari} ${namaBulanSingkat[bulanIndex] || ''} ${tahun}`;
}

/**
 * Aturan tenor pinjaman:
 * - Di bawah Rp 3.000.000 (< 3JT): maksimal tenor 5 bulan (1..5)
 * - Rp 3.000.000 ke atas (>= 3JT): maksimal tenor 10 bulan (1..10)
 */
export function getMaxTenorPinjaman(nominalPinjaman) {
  const pokok = Number(nominalPinjaman) || 0;
  if (pokok <= 0) return 5;
  return pokok < 3000000 ? 5 : 10;
}

/**
 * Menghitung rincian pinjaman:
 * - Bunga/Jasa Pinjaman = 1% * Tenor (dari nominal pinjaman), dipotong di awal
 * - Nominal Cair = Nominal Pinjaman - Potongan Jasa Awal
 * - Cicilan per Bulan = Nominal Pinjaman / Tenor (dihitung dari pokok utuh, bukan yang sudah dipotong)
 */
export function hitungRincianPinjaman(nominalPinjaman, tenor, persenJasaPerTenor = 1) {
  const pokok = Number(nominalPinjaman) || 0;
  const jumlahTenor = Math.max(1, Number(tenor) || 1);
  const totalPersenJasa = Number(persenJasaPerTenor) * jumlahTenor;
  const potonganJasaAwal = (pokok * totalPersenJasa) / 100;
  const nominalCair = Math.max(0, pokok - potonganJasaAwal);
  const cicilanPerBulan = pokok / jumlahTenor;

  return {
    pokok,
    tenor: jumlahTenor,
    persenJasaPerTenor: Number(persenJasaPerTenor),
    totalPersenJasa,
    potonganJasaAwal,
    nominalCair,
    cicilanPerBulan,
  };
}