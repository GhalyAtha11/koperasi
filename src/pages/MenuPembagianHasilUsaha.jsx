import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  FileDown,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { exportLaporanPdf } from '../utils/exportPdf';
import { formatRupiah, formatTitik } from '../utils/format';

const DAFTAR_RT = [1, 2, 3, 4, 5, 6];
const NAMA_BULAN = [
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

export default function MenuPembagianHasilUsaha({ refreshKey }) {
  const sekarang = new Date();
  const tahunSekarang = sekarang.getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarPinjaman, setDaftarPinjaman] = useState([]);
  const [daftarCicilan, setDaftarCicilan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');
  const [sedangExport, setSedangExport] = useState(false);

  const [tahunFilter, setTahunFilter] = useState(String(tahunSekarang));
  const [bulanFilter, setBulanFilter] = useState('semua');
  const [rtSorot, setRtSorot] = useState('');

  async function muatData() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resPinjaman, resCicilan] = await Promise.all([
      supabase.from('warga').select('id, nama, rt'),
      supabase.from('pinjaman').select('*'),
      supabase.from('cicilan').select('*'),
    ]);

    if (resWarga.error || resPinjaman.error || resCicilan.error) {
      setPesanError(
        `Gagal memuat data: ${
          resWarga.error?.message ||
          resPinjaman.error?.message ||
          resCicilan.error?.message
        }`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarPinjaman(resPinjaman.data || []);
      setDaftarCicilan(resCicilan.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatData();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarCicilan.forEach((c) => {
      const tgl = c.tanggal ? new Date(c.tanggal) : null;
      if (tgl && !Number.isNaN(tgl.getTime())) {
        setThn.add(tgl.getFullYear());
      }
      if (c.tahun) setThn.add(Number(c.tahun));
    });
    daftarPinjaman.forEach((p) => {
      const tgl = p.tanggal_pinjam || p.tanggal;
      const d = tgl ? new Date(tgl) : null;
      if (d && !Number.isNaN(d.getTime())) {
        setThn.add(d.getFullYear());
      }
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarCicilan, daftarPinjaman, tahunSekarang]);

  // Hitung jasa pinjaman per RT (1..6) untuk periode terpilih
  // Catatan: denda telat tidak dimasukkan ke jasa pinjaman
  const jasaPerRt = useMemo(() => {
    const thnTarget = Number(tahunFilter) || tahunSekarang;
    const blnTarget = bulanFilter === 'semua' ? null : Number(bulanFilter);

    const wargaMap = new Map();
    daftarWarga.forEach((w) => wargaMap.set(String(w.id), w));

    const pinjamanMap = new Map();
    daftarPinjaman.forEach((p) => pinjamanMap.set(String(p.id), p));

    const hasil = {};
    DAFTAR_RT.forEach((rt) => {
      hasil[rt] = 0;
    });

    // Jika ada data cicilan dengan kolom jasa / bunga, hitung dari cicilan sesuai filter periode
    const cicilanTersaring = daftarCicilan.filter((c) => {
      let thn = c.tahun ? Number(c.tahun) : null;
      let bln = c.bulan ? Number(c.bulan) : null;

      if ((!thn || !bln) && c.tanggal) {
        const d = new Date(c.tanggal);
        if (!Number.isNaN(d.getTime())) {
          if (!thn) thn = d.getFullYear();
          if (!bln) bln = d.getMonth() + 1;
        }
      }

      const cocokTahun = thn === thnTarget;
      const cocokBulan = !blnTarget || bln === blnTarget;
      return cocokTahun && cocokBulan;
    });

    if (cicilanTersaring.length > 0) {
      cicilanTersaring.forEach((c) => {
        const nominalJasa =
          Number(c.jasa) ||
          Number(c.jasa_pinjaman) ||
          Number(c.bunga) ||
          0;
        if (nominalJasa <= 0) return;

        const pinjaman = pinjamanMap.get(String(c.pinjaman_id));
        const warga =
          wargaMap.get(String(c.warga_id || pinjaman?.warga_id || '')) || null;
        const rtAngka = Number(warga?.rt || pinjaman?.rt || 0);

        if (DAFTAR_RT.includes(rtAngka)) {
          hasil[rtAngka] += nominalJasa;
        }
      });
    } else {
      // Fallback jika cicilan kosong pada filter tersebut: cek total jasa pada pinjaman aktif/periode
      daftarPinjaman.forEach((p) => {
        const tglRaw = p.tanggal_pinjam || p.tanggal;
        if (tglRaw) {
          const d = new Date(tglRaw);
          if (!Number.isNaN(d.getTime())) {
            if (d.getFullYear() !== thnTarget) return;
            if (blnTarget && d.getMonth() + 1 !== blnTarget) return;
          }
        }

        const nominalJasa =
          Number(p.total_jasa) ||
          Number(p.jasa_pinjaman) ||
          Number(p.jasa) ||
          0;
        if (nominalJasa <= 0) return;

        const warga = wargaMap.get(String(p.warga_id || '')) || null;
        const rtAngka = Number(warga?.rt || p.rt || 0);
        if (DAFTAR_RT.includes(rtAngka)) {
          hasil[rtAngka] += nominalJasa;
        }
      });
    }

    return hasil;
  }, [daftarWarga, daftarPinjaman, daftarCicilan, tahunFilter, bulanFilter, tahunSekarang]);

  const totalJasaSemuaRt = useMemo(
    () => DAFTAR_RT.reduce((sum, rt) => sum + (jasaPerRt[rt] || 0), 0),
    [jasaPerRt]
  );

  // Rincian Pembagian Hasil Usaha (8 pos)
  const rincianPos = useMemo(() => {
    const total = totalJasaSemuaRt;
    const danaPengurusRt = total * 0.05;

    const proporsiPerRt = DAFTAR_RT.map((rt) => {
      const jasaRt = jasaPerRt[rt] || 0;
      const bobot =
        total > 0 ? jasaRt / total : 1 / DAFTAR_RT.length;
      const bagianPengurusRt = danaPengurusRt * bobot;
      const kasRt = total * 0.005; // 0,5% tiap RT (total 3% untuk 6 RT)
      return {
        rt,
        jasaRt,
        persenBobot: total > 0 ? (jasaRt / total) * 100 : 100 / DAFTAR_RT.length,
        bagianPengurusRt,
        kasRt,
      };
    });

    const pengurusInti = total * 0.15;
    const pengawasTotal = total * 0.06;
    const pengawasKetua = total * 0.03;
    const pengawasAnggota1 = total * 0.015;
    const pengawasAnggota2 = total * 0.015;
    const biayaOperasional = total * 0.14;
    const kasRw = total * 0.05;
    const kasRtTotal = total * 0.03;
    const ketuaRw = total * 0.01;
    const ketuaPkk = total * 0.01;

    const totalTerbagi =
      pengurusInti +
      pengawasTotal +
      danaPengurusRt +
      biayaOperasional +
      kasRw +
      kasRtTotal +
      ketuaRw +
      ketuaPkk;

    return {
      totalJasa: total,
      pengurusInti,
      pengawasTotal,
      pengawasKetua,
      pengawasAnggota1,
      pengawasAnggota2,
      danaPengurusRt,
      proporsiPerRt,
      biayaOperasional,
      kasRw,
      kasRtTotal,
      ketuaRw,
      ketuaPkk,
      totalTerbagi,
    };
  }, [totalJasaSemuaRt, jasaPerRt]);

  const daftarBarisPos = useMemo(
    () => [
      {
        no: 1,
        pos: 'Pengurus Inti',
        porsi: '15%',
        keterangan: '15% dari Total Jasa Pinjaman',
        nominal: rincianPos.pengurusInti,
      },
      {
        no: 2,
        pos: 'Pengawas',
        porsi: '6%',
        keterangan: `Ketua 3% (${formatRupiah(
          rincianPos.pengawasKetua
        )}) • 2 Anggota @1,5% (${formatRupiah(
          rincianPos.pengawasAnggota1
        )} / orang)`,
        nominal: rincianPos.pengawasTotal,
      },
      {
        no: 3,
        pos: 'Pengurus Koperasi tiap RT',
        porsi: '5%',
        keterangan:
          '5% dari Total Jasa Pinjaman keseluruhan RT, dibagi proporsional per RT',
        nominal: rincianPos.danaPengurusRt,
      },
      {
        no: 4,
        pos: 'Biaya Operasional',
        porsi: '14%',
        keterangan: '14% dari Total Jasa Pinjaman',
        nominal: rincianPos.biayaOperasional,
      },
      {
        no: 5,
        pos: 'Kas RW',
        porsi: '5%',
        keterangan: '5% dari Total Jasa Pinjaman',
        nominal: rincianPos.kasRw,
      },
      {
        no: 6,
        pos: 'Kas RT',
        porsi: '3%',
        keterangan: `3% dari Total Jasa Pinjaman (0,5% tiap RT = ${formatRupiah(
          rincianPos.totalJasa * 0.005
        )} / RT)`,
        nominal: rincianPos.kasRtTotal,
      },
      {
        no: 7,
        pos: 'Ketua RW',
        porsi: '1%',
        keterangan: '1% dari Total Jasa Pinjaman',
        nominal: rincianPos.ketuaRw,
      },
      {
        no: 8,
        pos: 'Ketua PKK',
        porsi: '1%',
        keterangan: '1% dari Total Jasa Pinjaman',
        nominal: rincianPos.ketuaPkk,
      },
    ],
    [rincianPos]
  );

  const handleExportPdf = async () => {
    setSedangExport(true);
    try {
      const head = [
        ['No', 'Pos Pembagian', 'Porsi', 'Rincian', 'Nominal (Rp)'],
      ];

      const body = [
        ...daftarBarisPos.map((item) => [
          String(item.no),
          item.pos,
          item.porsi,
          item.keterangan,
          formatTitik(item.nominal),
        ]),
        [
          '',
          'TOTAL PEMBAGIAN (50%)',
          '50%',
          `Dasar Total Jasa Pinjaman: ${formatRupiah(rincianPos.totalJasa)}`,
          formatTitik(rincianPos.totalTerbagi),
        ],
      ];

      await exportLaporanPdf({
        judulLaporan: 'Pembagian Hasil Usaha Koperasi',
        namaMenu: 'pembagian-hasil-usaha',
        rtFilter: rtSorot || '',
        bulan: bulanFilter,
        tahun: tahunFilter,
        orientation: 'landscape',
        head,
        body,
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { halign: 'left', cellWidth: 52 },
          2: { halign: 'center', cellWidth: 18 },
          3: { halign: 'left' },
          4: { halign: 'right', cellWidth: 34 },
        },
      });
    } finally {
      setSedangExport(false);
    }
  };

  return (
    <div className="space-y-4">
      {pesanError && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* FILTER & RINGKASAN UTAMA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pembagian Hasil Usaha
              </h2>
              <p className="text-xs text-slate-500">
                Perhitungan alokasi dari Total Jasa Pinjaman (denda telat terpisah di Kas Denda)
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sedangExport}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{sedangExport ? 'Mengekspor...' : 'Eksport PDF'}</span>
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun
            </label>
            <select
              value={tahunFilter}
              onChange={(e) => setTahunFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {opsiTahun.map((thn) => (
                <option key={thn} value={thn}>
                  {thn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Bulan
            </label>
            <select
              value={bulanFilter}
              onChange={(e) => setBulanFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="semua">Semua Bulan</option>
              {NAMA_BULAN.map((bln, idx) => (
                <option key={bln} value={idx + 1}>
                  {bln}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sorot RT (Rincian RT)
            </label>
            <select
              value={rtSorot}
              onChange={(e) => setRtSorot(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua RT (1–6)</option>
              {DAFTAR_RT.map((rt) => (
                <option key={rt} value={rt}>
                  RT {rt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setTahunFilter(String(tahunSekarang));
                setBulanFilter('semua');
                setRtSorot('');
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        </div>

        {/* RINGKASAN ANGKA UTAMA */}
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50/50">
          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-xs font-medium text-slate-500">
              Total Jasa Pinjaman (Semua RT)
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 angka-tabular">
              {formatRupiah(rincianPos.totalJasa)}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-xs font-medium text-slate-500">
              Total Dana Terbagi (50%)
            </div>
            <div className="mt-1 text-base font-bold text-indigo-700 angka-tabular">
              {formatRupiah(rincianPos.totalTerbagi)}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-3.5">
            <div className="text-xs font-medium text-slate-500">
              Dana Pengurus Koperasi tiap RT (5% Proporsional)
            </div>
            <div className="mt-1 text-base font-bold text-slate-900 angka-tabular">
              {formatRupiah(rincianPos.danaPengurusRt)}
            </div>
          </div>
        </div>
      </div>

      {/* TABEL 8 POS PEMBAGIAN HASIL USAHA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Rincian Pos Pembagian Hasil Usaha
          </h3>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3 w-12 text-center">No</th>
                  <th className="py-2.5 px-3">Pos Pembagian</th>
                  <th className="py-2.5 px-3 text-center">Porsi</th>
                  <th className="py-2.5 px-3">Keterangan</th>
                  <th className="py-2.5 px-4 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {daftarBarisPos.map((item) => (
                  <tr
                    key={item.no}
                    className="hover:bg-slate-50/80 transition"
                  >
                    <td className="py-2.5 px-3 text-center text-slate-500 angka-tabular">
                      {item.no}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                      {item.pos}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 angka-tabular">
                        {item.porsi}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {item.keterangan}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-2.5 px-3" />
                  <td className="py-2.5 px-3">Total Terbagi</td>
                  <td className="py-2.5 px-3 text-center angka-tabular">50%</td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    Akumulasi pos 1 s.d. 8 dari Total Jasa Pinjaman
                  </td>
                  <td className="py-2.5 px-4 text-right text-indigo-700 angka-tabular whitespace-nowrap">
                    {formatRupiah(rincianPos.totalTerbagi)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* RINCIAN PER RT (PENGURUS RT 5% PROPORSIONAL & KAS RT 3% / 0,5% PER RT) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-900">
            Rincian Bagian Pengurus RT (5% Proporsional) & Kas RT (0,5% / RT)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">Wilayah</th>
                <th className="py-2.5 px-3 text-right">Jasa Pinjaman RT</th>
                <th className="py-2.5 px-3 text-right">Bobot Proporsi</th>
                <th className="py-2.5 px-3 text-right">Pengurus RT (5% Prop.)</th>
                <th className="py-2.5 px-4 text-right">Kas RT (0,5%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {rincianPos.proporsiPerRt.map((row) => {
                const disorot = rtSorot !== '' && Number(rtSorot) === row.rt;
                return (
                  <tr
                    key={row.rt}
                    className={`transition ${
                      disorot
                        ? 'bg-indigo-50/70 font-medium'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                      RT {row.rt}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.jasaRt)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 angka-tabular whitespace-nowrap">
                      {row.persenBobot.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.bagianPengurusRt)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.kasRt)}
                    </td>
                  </tr>
                );
              })}

              <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                <td className="py-2.5 px-3">Total RT 1–6</td>
                <td className="py-2.5 px-3 text-right angka-tabular whitespace-nowrap">
                  {formatRupiah(rincianPos.totalJasa)}
                </td>
                <td className="py-2.5 px-3 text-right angka-tabular">100%</td>
                <td className="py-2.5 px-3 text-right text-indigo-700 angka-tabular whitespace-nowrap">
                  {formatRupiah(rincianPos.danaPengurusRt)}
                </td>
                <td className="py-2.5 px-4 text-right angka-tabular whitespace-nowrap">
                  {formatRupiah(rincianPos.kasRtTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}