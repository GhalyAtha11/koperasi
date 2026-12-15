import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Layers,
  FileDown,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { exportLaporanPdf } from '../utils/exportPdf';
import { formatRupiah, formatTitik } from '../utils/format';

const BULAN_ANGKA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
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
const BULAN_SINGKAT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
const PERSEN_SHU = 5;

export default function Menu6CatatanPokokWajib({ refreshKey }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarWajib, setDaftarWajib] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');
  const [sedangExportCard1, setSedangExportCard1] = useState(false);
  const [sedangExportCard2, setSedangExportCard2] = useState(false);

  // State Card 1 (Bulanan)
  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang));
  const [sorotBulan, setSorotBulan] = useState('');
  const [rtCard1, setRtCard1] = useState('');
  const [namaCard1, setNamaCard1] = useState('');

  // State Card 2 (Multi-Tahun)
  const [dariTahun, setDariTahun] = useState(String(tahunSekarang));
  const [sampaiTahun, setSampaiTahun] = useState(String(tahunSekarang + 1));
  const [rtCard2, setRtCard2] = useState('');
  const [namaCard2, setNamaCard2] = useState('');

  async function muatData() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resWajib] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase.from('simpanan_wajib').select('*'),
    ]);

    if (resWarga.error || resWajib.error) {
      setPesanError(
        `Gagal memuat data: ${resWarga.error?.message || resWajib.error?.message}`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarWajib(resWajib.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatData();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarWajib.forEach((w) => {
      if (w.tahun) setThn.add(Number(w.tahun));
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarWajib, tahunSekarang]);

  // Data Card 1: Rekap Bulanan per Tahun
  const rowsCard1 = useMemo(() => {
    const thnAngka = Number(periodeTahun) || tahunSekarang;

    return daftarWarga
      .filter((w) => {
        const cocokRt = rtCard1 === '' || Number(w.rt) === Number(rtCard1);
        const cocokNama =
          !namaCard1.trim() ||
          w.nama.toLowerCase().includes(namaCard1.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const pokok = Number(warga.simpanan_pokok) || 0;
        const wajibTahun = daftarWajib.filter(
          (sw) =>
            String(sw.warga_id) === String(warga.id) &&
            Number(sw.tahun) === thnAngka
        );

        const perBulan = {};
        for (let b = 1; b <= 12; b++) {
          perBulan[b] = wajibTahun
            .filter((sw) => Number(sw.bulan) === b)
            .reduce((sum, sw) => sum + (Number(sw.nominal) || 0), 0);
        }

        const totalWajib = Object.values(perBulan).reduce((s, v) => s + v, 0);
        const total = pokok + totalWajib;
        const shu = (total * PERSEN_SHU) / 100;

        return { warga, pokok, perBulan, total, shu };
      });
  }, [daftarWarga, daftarWajib, periodeTahun, tahunSekarang, rtCard1, namaCard1]);

  const totalCard1 = useMemo(() => {
    const pokok = rowsCard1.reduce((s, r) => s + r.pokok, 0);
    const perBulan = {};
    for (let b = 1; b <= 12; b++) {
      perBulan[b] = rowsCard1.reduce((s, r) => s + (r.perBulan[b] || 0), 0);
    }
    const total = rowsCard1.reduce((s, r) => s + r.total, 0);
    const shu = rowsCard1.reduce((s, r) => s + r.shu, 0);
    return { pokok, perBulan, total, shu };
  }, [rowsCard1]);

  // Data Card 2: Rekap Multi-Tahun
  const rentangTahun = useMemo(() => {
    let awal = Number(dariTahun) || tahunSekarang;
    let akhir = Number(sampaiTahun) || awal;
    if (awal > akhir) {
      const temp = awal;
      awal = akhir;
      akhir = temp;
    }
    const list = [];
    for (let t = awal; t <= akhir; t++) {
      list.push(t);
    }
    return list;
  }, [dariTahun, sampaiTahun, tahunSekarang]);

  const rowsCard2 = useMemo(() => {
    return daftarWarga
      .filter((w) => {
        const cocokRt = rtCard2 === '' || Number(w.rt) === Number(rtCard2);
        const cocokNama =
          !namaCard2.trim() ||
          w.nama.toLowerCase().includes(namaCard2.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const pokok = Number(warga.simpanan_pokok) || 0;
        const perTahun = {};
        let totalWajibRentang = 0;

        rentangTahun.forEach((thn) => {
          const sumThn = daftarWajib
            .filter(
              (sw) =>
                String(sw.warga_id) === String(warga.id) &&
                Number(sw.tahun) === Number(thn)
            )
            .reduce((sum, sw) => sum + (Number(sw.nominal) || 0), 0);
          perTahun[thn] = sumThn;
          totalWajibRentang += sumThn;
        });

        const total = pokok + totalWajibRentang;
        const shu = (total * PERSEN_SHU) / 100;

        return { warga, pokok, perTahun, total, shu };
      });
  }, [daftarWarga, daftarWajib, rentangTahun, rtCard2, namaCard2]);

  const totalCard2 = useMemo(() => {
    const pokok = rowsCard2.reduce((s, r) => s + r.pokok, 0);
    const perTahun = {};
    rentangTahun.forEach((thn) => {
      perTahun[thn] = rowsCard2.reduce((s, r) => s + (r.perTahun[thn] || 0), 0);
    });
    const total = rowsCard2.reduce((s, r) => s + r.total, 0);
    const shu = rowsCard2.reduce((s, r) => s + r.shu, 0);
    return { pokok, perTahun, total, shu };
  }, [rowsCard2, rentangTahun]);

  const exportCard1Pdf = async () => {
    setSedangExportCard1(true);
    try {
      const head = [
        [
          'No',
          'Nama',
          'RT',
          'Pokok',
          ...BULAN_SINGKAT,
          'Total',
          'SHU 5%',
        ],
      ];

      const body = [
        ...rowsCard1.map((r, idx) => [
          idx + 1,
          r.warga.nama,
          `RT ${r.warga.rt}`,
          formatTitik(r.pokok),
          ...BULAN_ANGKA.map((b) => formatTitik(r.perBulan[b] || 0)),
          formatTitik(r.total),
          formatTitik(r.shu),
        ]),
        [
          '',
          'TOTAL',
          '',
          formatTitik(totalCard1.pokok),
          ...BULAN_ANGKA.map((b) => formatTitik(totalCard1.perBulan[b] || 0)),
          formatTitik(totalCard1.total),
          formatTitik(totalCard1.shu),
        ],
      ];

      const columnStyles = {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 12 },
      };
      for (let col = 3; col <= 16; col++) {
        columnStyles[col] = { halign: 'right' };
      }

      await exportLaporanPdf({
        judulLaporan: 'Rekapitulasi Simpanan Pokok & Wajib Bulanan',
        namaMenu: 'pokok-wajib-bulanan',
        rtFilter: rtCard1,
        bulan: sorotBulan || 'semua',
        tahun: periodeTahun,
        orientation: 'landscape',
        head,
        body,
        columnStyles,
      });
    } finally {
      setSedangExportCard1(false);
    }
  };

  const exportCard2Pdf = async () => {
    setSedangExportCard2(true);
    try {
      const labelRentang = `${rentangTahun[0]}-${
        rentangTahun[rentangTahun.length - 1]
      }`;

      const head = [
        [
          'No',
          'Nama',
          'RT',
          'Pokok',
          ...rentangTahun.map((t) => `${t}`),
          'Total',
          'SHU 5%',
        ],
      ];

      const body = [
        ...rowsCard2.map((r, idx) => [
          idx + 1,
          r.warga.nama,
          `RT ${r.warga.rt}`,
          formatTitik(r.pokok),
          ...rentangTahun.map((t) => formatTitik(r.perTahun[t] || 0)),
          formatTitik(r.total),
          formatTitik(r.shu),
        ]),
        [
          '',
          'TOTAL',
          '',
          formatTitik(totalCard2.pokok),
          ...rentangTahun.map((t) => formatTitik(totalCard2.perTahun[t] || 0)),
          formatTitik(totalCard2.total),
          formatTitik(totalCard2.shu),
        ],
      ];

      const totalCols = 4 + rentangTahun.length + 2;
      const columnStyles = {
        0: { halign: 'center', cellWidth: 8 },
        1: { halign: 'left' },
        2: { halign: 'center', cellWidth: 12 },
      };
      for (let col = 3; col < totalCols; col++) {
        columnStyles[col] = { halign: 'right' };
      }

      await exportLaporanPdf({
        judulLaporan: 'Rekapitulasi Simpanan Pokok & Wajib Multi-Tahun',
        namaMenu: 'pokok-wajib-multitahun',
        rtFilter: rtCard2,
        bulan: 'semua',
        tahun: labelRentang,
        orientation: 'landscape',
        head,
        body,
        columnStyles,
      });
    } finally {
      setSedangExportCard2(false);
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

      {/* CARD 1: BULANAN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              Card 1 — Bulanan
            </h2>
          </div>

          <button
            type="button"
            disabled={sedangExportCard1}
            onClick={exportCard1Pdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{sedangExportCard1 ? 'Mengekspor...' : 'Eksport PDF'}</span>
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Periode Tahun
            </label>
            <select
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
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
              Sorot Bulan
            </label>
            <select
              value={sorotBulan}
              onChange={(e) => setSorotBulan(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua Bulan</option>
              {NAMA_BULAN.map((bln, i) => (
                <option key={bln} value={i + 1}>
                  {bln}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              RT
            </label>
            <select
              value={rtCard1}
              onChange={(e) => setRtCard1(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua RT</option>
              {[1, 2, 3, 4, 5, 6].map((no) => (
                <option key={no} value={no}>
                  RT {no}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cari Nama
            </label>
            <input
              type="text"
              value={namaCard1}
              onChange={(e) => setNamaCard1(e.target.value)}
              placeholder="Nama warga..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setSorotBulan('');
                setRtCard1('');
                setNamaCard1('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2.5 transition"
            >
              Reset Filter
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : rowsCard1.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada data warga.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Nama</th>
                  <th className="py-2.5 px-2 text-center">RT</th>
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                    Pokok
                  </th>
                  {BULAN_ANGKA.map((b, idx) => (
                    <th
                      key={b}
                      className={`py-2.5 px-2 text-right whitespace-nowrap ${
                        Number(sorotBulan) === b
                          ? 'bg-indigo-100/80 text-indigo-800'
                          : ''
                      }`}
                    >
                      {BULAN_SINGKAT[idx]}
                    </th>
                  ))}
                  <th className="py-2.5 px-2.5 text-right whitespace-nowrap">
                    Total
                  </th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    SHU 5%
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rowsCard1.map((row) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td
                      title={row.warga.nama}
                      className="py-2.5 px-3 font-medium text-slate-900 max-w-[170px] truncate"
                    >
                      {row.warga.nama}
                    </td>
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-medium text-slate-800 angka-tabular whitespace-nowrap">
                      {formatTitik(row.pokok)}
                    </td>
                    {BULAN_ANGKA.map((b) => {
                      const val = row.perBulan[b] || 0;
                      const disorot = Number(sorotBulan) === b;
                      return (
                        <td
                          key={b}
                          className={`py-2.5 px-2 text-right angka-tabular whitespace-nowrap ${
                            disorot
                              ? 'bg-indigo-50/90 font-semibold text-indigo-900'
                              : val > 0
                              ? 'text-slate-800 font-medium'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatTitik(val)}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-2.5 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.total)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.shu)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-2.5 px-3">Total</td>
                  <td className="py-2.5 px-2 text-center">-</td>
                  <td className="py-2.5 px-2.5 text-right text-xs angka-tabular whitespace-nowrap">
                    {formatTitik(totalCard1.pokok)}
                  </td>
                  {BULAN_ANGKA.map((b) => (
                    <td
                      key={b}
                      className="py-2.5 px-2 text-right text-xs angka-tabular whitespace-nowrap"
                    >
                      {formatTitik(totalCard1.perBulan[b] || 0)}
                    </td>
                  ))}
                  <td className="py-2.5 px-2.5 text-right angka-tabular whitespace-nowrap">
                    {formatRupiah(totalCard1.total)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-700 angka-tabular whitespace-nowrap">
                    {formatRupiah(totalCard1.shu)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* CARD 2: MULTI-TAHUN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              Card 2 — Multi-Tahun
            </h2>
          </div>

          <button
            type="button"
            disabled={sedangExportCard2}
            onClick={exportCard2Pdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{sedangExportCard2 ? 'Mengekspor...' : 'Eksport PDF'}</span>
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Dari Tahun
            </label>
            <select
              value={dariTahun}
              onChange={(e) => setDariTahun(e.target.value)}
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
              Sampai Tahun
            </label>
            <select
              value={sampaiTahun}
              onChange={(e) => setSampaiTahun(e.target.value)}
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
              RT
            </label>
            <select
              value={rtCard2}
              onChange={(e) => setRtCard2(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua RT</option>
              {[1, 2, 3, 4, 5, 6].map((no) => (
                <option key={no} value={no}>
                  RT {no}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cari Nama
            </label>
            <input
              type="text"
              value={namaCard2}
              onChange={(e) => setNamaCard2(e.target.value)}
              placeholder="Nama warga..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setRtCard2('');
                setNamaCard2('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2.5 transition"
            >
              Reset Filter
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : rowsCard2.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada data warga.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Nama</th>
                  <th className="py-2.5 px-2 text-center">RT</th>
                  <th className="py-2.5 px-3 text-right">Pokok</th>
                  {rentangTahun.map((thn) => (
                    <th key={thn} className="py-2.5 px-3 text-right">
                      {thn}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-right">SHU 5%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rowsCard2.map((row) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td
                      title={row.warga.nama}
                      className="py-2.5 px-3 font-medium text-slate-900 max-w-[170px] truncate"
                    >
                      {row.warga.nama}
                    </td>
                    <td className="py-2.5 px-2 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-800 angka-tabular whitespace-nowrap">
                      {formatTitik(row.pokok)}
                    </td>
                    {rentangTahun.map((thn) => (
                      <td
                        key={thn}
                        className="py-2.5 px-3 text-right text-slate-800 angka-tabular whitespace-nowrap"
                      >
                        {formatTitik(row.perTahun[thn] || 0)}
                      </td>
                    ))}
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.total)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.shu)}
                    </td>
                  </tr>
                ))}

                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-2.5 px-3">Total</td>
                  <td className="py-2.5 px-2 text-center">-</td>
                  <td className="py-2.5 px-3 text-right text-xs angka-tabular whitespace-nowrap">
                    {formatTitik(totalCard2.pokok)}
                  </td>
                  {rentangTahun.map((thn) => (
                    <td
                      key={thn}
                      className="py-2.5 px-3 text-right text-xs angka-tabular whitespace-nowrap"
                    >
                      {formatTitik(totalCard2.perTahun[thn] || 0)}
                    </td>
                  ))}
                  <td className="py-2.5 px-3 text-right angka-tabular whitespace-nowrap">
                    {formatRupiah(totalCard2.total)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-700 angka-tabular whitespace-nowrap">
                    {formatRupiah(totalCard2.shu)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}