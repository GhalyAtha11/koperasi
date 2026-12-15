import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  WalletCards,
  FileDown,
  CalendarRange,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import { formatRupiah, formatTitik } from '../utils/format';

const BULAN_ANGKA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function Menu6CatatanPokokWajib({ refreshKey }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarWajib, setDaftarWajib] = useState([]);
  const [persenShu, setPersenShu] = useState(5);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  // --- STATE CARD 1: BULANAN DALAM 1 TAHUN ---
  const [tahunCard1, setTahunCard1] = useState(String(tahunSekarang));
  const [bulanSorotCard1, setBulanSorotCard1] = useState(''); // '' = semua bulan 1..12, '1'..'12' = sorot bulan tertentu
  const [rtCard1, setRtCard1] = useState('');
  const [cariCard1, setCariCard1] = useState('');

  // --- STATE CARD 2: MULTI-TAHUN ---
  const [tahunMulaiCard2, setTahunMulaiCard2] = useState(String(tahunSekarang));
  const [tahunAkhirCard2, setTahunAkhirCard2] = useState(String(tahunSekarang + 1));
  const [rtCard2, setRtCard2] = useState('');
  const [cariCard2, setCariCard2] = useState('');

  async function muatDataPokokWajib() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resWajib, resPengaturan] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase.from('simpanan_wajib').select('*'),
      supabase
        .from('pengaturan_koperasi')
        .select('persen_shu_simpanan')
        .limit(1)
        .single(),
    ]);

    if (resWarga.error || resWajib.error) {
      setPesanError(
        `Gagal memuat data simpanan: ${
          resWarga.error?.message || resWajib.error?.message
        }`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarWajib(resWajib.data || []);
    }

    if (!resPengaturan.error && resPengaturan.data?.persen_shu_simpanan != null) {
      setPersenShu(Number(resPengaturan.data.persen_shu_simpanan));
    }

    setLoading(false);
  }

  useEffect(() => {
    muatDataPokokWajib();
  }, [refreshKey]);

  // Daftar opsi tahun yang tersedia
  const opsiTahunTersedia = useMemo(() => {
    const setThn = new Set([
      tahunSekarang - 1,
      tahunSekarang,
      tahunSekarang + 1,
      tahunSekarang + 2,
    ]);
    daftarWajib.forEach((w) => {
      if (w.tahun) setThn.add(Number(w.tahun));
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarWajib, tahunSekarang]);

  // ======================================================
  // DATA CARD 1: PER WARGA, KOLOM BULAN 1-12 DI TAHUN TERPILIH
  // ======================================================
  const rowsCard1 = useMemo(() => {
    const thnAngka = Number(tahunCard1) || tahunSekarang;
    const bulanFokus = bulanSorotCard1 ? Number(bulanSorotCard1) : null;

    return daftarWarga
      .filter((w) => {
        const cocokRt = rtCard1 === '' || Number(w.rt) === Number(rtCard1);
        const cocokNama =
          !cariCard1.trim() ||
          w.nama.toLowerCase().includes(cariCard1.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const wajibWargaTahunIni = daftarWajib.filter(
          (sw) => sw.warga_id === warga.id && Number(sw.tahun) === thnAngka
        );

        const perBulan = {};
        for (let b = 1; b <= 12; b++) {
          perBulan[b] = wajibWargaTahunIni
            .filter((sw) => Number(sw.bulan) === b)
            .reduce((sum, sw) => sum + (Number(sw.nominal) || 0), 0);
        }

        const totalWajibTahun = Object.values(perBulan).reduce(
          (sum, val) => sum + val,
          0
        );
        const pokok = Number(warga.simpanan_pokok) || 0;
        const totalKeseluruhan = pokok + totalWajibTahun;
        const shu = (totalKeseluruhan * persenShu) / 100;
        const nilaiBulanFokus = bulanFokus ? perBulan[bulanFokus] || 0 : null;

        return {
          warga,
          pokok,
          perBulan,
          totalWajibTahun,
          totalKeseluruhan,
          shu,
          nilaiBulanFokus,
        };
      });
  }, [
    daftarWarga,
    daftarWajib,
    tahunCard1,
    tahunSekarang,
    bulanSorotCard1,
    rtCard1,
    cariCard1,
    persenShu,
  ]);

  const ringkasanCard1 = useMemo(() => {
    const pokok = rowsCard1.reduce((s, r) => s + r.pokok, 0);
    const perBulan = {};
    for (let b = 1; b <= 12; b++) {
      perBulan[b] = rowsCard1.reduce((s, r) => s + (r.perBulan[b] || 0), 0);
    }
    const total = rowsCard1.reduce((s, r) => s + r.totalKeseluruhan, 0);
    const shu = rowsCard1.reduce((s, r) => s + r.shu, 0);
    return { pokok, perBulan, total, shu };
  }, [rowsCard1]);

  // ======================================================
  // DATA CARD 2: MULTI-TAHUN (2026, 2027, DST.)
  // ======================================================
  const daftarTahunCard2 = useMemo(() => {
    let awal = Number(tahunMulaiCard2) || tahunSekarang;
    let akhir = Number(tahunAkhirCard2) || awal;
    if (awal > akhir) {
      [awal, akhir] = [akhir, awal];
    }
    const hasil = [];
    for (let t = awal; t <= akhir; t++) {
      hasil.push(t);
    }
    return hasil;
  }, [tahunMulaiCard2, tahunAkhirCard2, tahunSekarang]);

  const rowsCard2 = useMemo(() => {
    return daftarWarga
      .filter((w) => {
        const cocokRt = rtCard2 === '' || Number(w.rt) === Number(rtCard2);
        const cocokNama =
          !cariCard2.trim() ||
          w.nama.toLowerCase().includes(cariCard2.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const wajibWarga = daftarWajib.filter((sw) => sw.warga_id === warga.id);
        const perTahun = {};
        let totalWajibRentang = 0;

        daftarTahunCard2.forEach((thn) => {
          const jumlahTahun = wajibWarga
            .filter((sw) => Number(sw.tahun) === Number(thn))
            .reduce((sum, sw) => sum + (Number(sw.nominal) || 0), 0);
          perTahun[thn] = jumlahTahun;
          totalWajibRentang += jumlahTahun;
        });

        const pokok = Number(warga.simpanan_pokok) || 0;
        const totalKeseluruhan = pokok + totalWajibRentang;
        const shu = (totalKeseluruhan * persenShu) / 100;

        return {
          warga,
          pokok,
          perTahun,
          totalKeseluruhan,
          shu,
        };
      });
  }, [daftarWarga, daftarWajib, daftarTahunCard2, rtCard2, cariCard2, persenShu]);

  const ringkasanCard2 = useMemo(() => {
    const pokok = rowsCard2.reduce((s, r) => s + r.pokok, 0);
    const perTahun = {};
    daftarTahunCard2.forEach((thn) => {
      perTahun[thn] = rowsCard2.reduce((s, r) => s + (r.perTahun[thn] || 0), 0);
    });
    const total = rowsCard2.reduce((s, r) => s + r.totalKeseluruhan, 0);
    const shu = rowsCard2.reduce((s, r) => s + r.shu, 0);
    return { pokok, perTahun, total, shu };
  }, [rowsCard2, daftarTahunCard2]);

  // ======================================================
  // EKSPOR PDF CARD 1 & CARD 2
  // ======================================================
  const handleExportPdfCard1 = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(13);
    doc.text(
      `Catatan Simpanan Pokok + Simpanan Wajib (Bulan 1-12) - Tahun ${tahunCard1}`,
      14,
      14
    );
    doc.setFontSize(9);
    doc.text(
      `SHU = ${persenShu}% x Total | Filter RT: ${rtCard1 ? `RT ${rtCard1}` : 'Semua RT'}`,
      14,
      20
    );

    const head = [
      [
        'No',
        'Nama',
        'RT',
        'Pokok',
        ...BULAN_ANGKA.map((b) => `Bln ${b}`),
        'Total',
        `SHU (${persenShu}%)`,
      ],
    ];

    const body = rowsCard1.map((r, i) => [
      i + 1,
      r.warga.nama,
      `RT ${r.warga.rt}`,
      formatTitik(r.pokok),
      ...BULAN_ANGKA.map((b) => formatTitik(r.perBulan[b] || 0)),
      formatTitik(r.totalKeseluruhan),
      formatTitik(r.shu),
    ]);

    body.push([
      '',
      'TOTAL',
      '',
      formatTitik(ringkasanCard1.pokok),
      ...BULAN_ANGKA.map((b) => formatTitik(ringkasanCard1.perBulan[b] || 0)),
      formatTitik(ringkasanCard1.total),
      formatTitik(ringkasanCard1.shu),
    ]);

    autoTable(doc, {
      head,
      body,
      startY: 24,
      styles: { fontSize: 7.5, cellPadding: 1.8 },
      headStyles: { fillColor: [37, 98, 92] },
    });

    doc.save(`simpanan-pokok-wajib-bulanan-${tahunCard1}.pdf`);
  };

  const handleExportPdfCard2 = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const labelRentang =
      daftarTahunCard2.length > 0
        ? `${daftarTahunCard2[0]} - ${daftarTahunCard2[daftarTahunCard2.length - 1]}`
        : String(tahunSekarang);

    doc.setFontSize(13);
    doc.text(
      `Catatan Simpanan Pokok + Simpanan Wajib Multi-Tahun (${labelRentang})`,
      14,
      14
    );
    doc.setFontSize(9);
    doc.text(
      `SHU = ${persenShu}% x Total | Filter RT: ${rtCard2 ? `RT ${rtCard2}` : 'Semua RT'}`,
      14,
      20
    );

    const head = [
      [
        'No',
        'Nama',
        'RT',
        'Pokok',
        ...daftarTahunCard2.map((thn) => `Wajib ${thn}`),
        'Total',
        `SHU (${persenShu}%)`,
      ],
    ];

    const body = rowsCard2.map((r, i) => [
      i + 1,
      r.warga.nama,
      `RT ${r.warga.rt}`,
      formatTitik(r.pokok),
      ...daftarTahunCard2.map((thn) => formatTitik(r.perTahun[thn] || 0)),
      formatTitik(r.totalKeseluruhan),
      formatTitik(r.shu),
    ]);

    body.push([
      '',
      'TOTAL',
      '',
      formatTitik(ringkasanCard2.pokok),
      ...daftarTahunCard2.map((thn) => formatTitik(ringkasanCard2.perTahun[thn] || 0)),
      formatTitik(ringkasanCard2.total),
      formatTitik(ringkasanCard2.shu),
    ]);

    autoTable(doc, {
      head,
      body,
      startY: 24,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59] },
    });

    doc.save(`simpanan-pokok-wajib-multitahun-${labelRentang}.pdf`);
  };

  return (
    <div className="space-y-6">
      {pesanError && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* ======================================================
          CARD 1: REKAP BULANAN (KOLOM BULAN 1-12) + SHU 5% + PDF
         ====================================================== */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <CalendarRange className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Card 1 — Rekap Simpanan Pokok + Wajib Bulanan (Kolom Bulan 1–12)
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan semua warga • Total = Pokok + Wajib Tahun Terpilih • SHU ={' '}
                {persenShu}% &times; Total
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportPdfCard1}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            Eksport PDF
          </button>
        </div>

        {/* Filter Card 1 */}
        <div className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label
                htmlFor="tahun-card-1"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Periode Tahun
              </label>
              <select
                id="tahun-card-1"
                value={tahunCard1}
                onChange={(e) => setTahunCard1(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {opsiTahunTersedia.map((thn) => (
                  <option key={thn} value={thn}>
                    {thn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bulan-sorot-1"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Sorot Bulan (Opsional)
              </label>
              <select
                id="bulan-sorot-1"
                value={bulanSorotCard1}
                onChange={(e) => setBulanSorotCard1(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                <option value="">Semua Bulan (1–12)</option>
                {BULAN_ANGKA.map((b) => (
                  <option key={b} value={b}>
                    Bulan {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <FilterWarga
                daftarWarga={daftarWarga}
                rtTerpilih={rtCard1}
                onChangeRt={setRtCard1}
                kataKunci={cariCard1}
                onChangeKataKunci={setCariCard1}
                tampilkanDropdownWarga={false}
              />
            </div>
          </div>
        </div>

        {/* Tabel Card 1 */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat rekap simpanan pokok & wajib bulanan...
            </div>
          ) : rowsCard1.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data warga yang sesuai filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 sticky left-0 bg-slate-50 z-10">Nama</th>
                  <th className="py-3 px-2.5 text-center">RT</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Simpanan Pokok</th>
                  {BULAN_ANGKA.map((b) => {
                    const disorot = bulanSorotCard1 && Number(bulanSorotCard1) === b;
                    return (
                      <th
                        key={b}
                        className={`py-3 px-2.5 text-right whitespace-nowrap ${
                          disorot ? 'bg-brand-100/70 text-brand-800' : ''
                        }`}
                      >
                        Bln {b}
                      </th>
                    );
                  })}
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    SHU ({persenShu}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rowsCard1.map((row) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap sticky left-0 bg-white">
                      {row.warga.nama}
                    </td>
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap">
                      {formatRupiah(row.pokok)}
                    </td>
                    {BULAN_ANGKA.map((b) => {
                      const nominalBln = row.perBulan[b] || 0;
                      const disorot = bulanSorotCard1 && Number(bulanSorotCard1) === b;
                      return (
                        <td
                          key={b}
                          className={`py-2.5 px-2.5 text-right whitespace-nowrap ${
                            disorot
                              ? 'bg-brand-50/70 font-semibold text-brand-800'
                              : nominalBln > 0
                              ? 'text-slate-800 font-medium'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatTitik(nominalBln)}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.totalKeseluruhan)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-brand-700 whitespace-nowrap">
                      {formatRupiah(row.shu)}
                    </td>
                  </tr>
                ))}

                {/* Baris Total Keseluruhan Card 1 */}
                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-3 px-3 sticky left-0 bg-slate-50">Total</td>
                  <td className="py-3 px-2.5 text-center">-</td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {formatRupiah(ringkasanCard1.pokok)}
                  </td>
                  {BULAN_ANGKA.map((b) => (
                    <td
                      key={b}
                      className="py-3 px-2.5 text-right text-xs whitespace-nowrap"
                    >
                      {formatTitik(ringkasanCard1.perBulan[b] || 0)}
                    </td>
                  ))}
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {formatRupiah(ringkasanCard1.total)}
                  </td>
                  <td className="py-3 px-3 text-right text-brand-700 whitespace-nowrap">
                    {formatRupiah(ringkasanCard1.shu)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ======================================================
          CARD 2: REKAP MULTI-TAHUN (2026, 2027, DST.) + SHU 5% + PDF
         ====================================================== */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Card 2 — Rekap Simpanan Pokok + Wajib Multi-Tahun
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan semua warga • Kolom per tahun (2026, 2027, dst.) • Total &amp; SHU{' '}
                {persenShu}%
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportPdfCard2}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            Eksport PDF
          </button>
        </div>

        {/* Filter Card 2 */}
        <div className="p-4 bg-slate-50/70 border-b border-slate-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div>
              <label
                htmlFor="tahun-mulai-2"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Dari Tahun
              </label>
              <select
                id="tahun-mulai-2"
                value={tahunMulaiCard2}
                onChange={(e) => setTahunMulaiCard2(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {opsiTahunTersedia.map((thn) => (
                  <option key={thn} value={thn}>
                    {thn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="tahun-akhir-2"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Sampai Tahun
              </label>
              <select
                id="tahun-akhir-2"
                value={tahunAkhirCard2}
                onChange={(e) => setTahunAkhirCard2(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              >
                {opsiTahunTersedia.map((thn) => (
                  <option key={thn} value={thn}>
                    {thn}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <FilterWarga
                daftarWarga={daftarWarga}
                rtTerpilih={rtCard2}
                onChangeRt={setRtCard2}
                kataKunci={cariCard2}
                onChangeKataKunci={setCariCard2}
                tampilkanDropdownWarga={false}
              />
            </div>
          </div>
        </div>

        {/* Tabel Card 2 */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat rekap simpanan pokok & wajib multi-tahun...
            </div>
          ) : rowsCard2.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data warga yang sesuai filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Nama</th>
                  <th className="py-3 px-3 text-center">RT</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Simpanan Pokok</th>
                  {daftarTahunCard2.map((thn) => (
                    <th
                      key={thn}
                      className="py-3 px-4 text-right whitespace-nowrap"
                    >
                      Wajib {thn}
                    </th>
                  ))}
                  <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    SHU ({persenShu}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rowsCard2.map((row) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.warga.nama}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 whitespace-nowrap">
                      {formatRupiah(row.pokok)}
                    </td>
                    {daftarTahunCard2.map((thn) => (
                      <td
                        key={thn}
                        className="py-3 px-4 text-right text-slate-800 whitespace-nowrap"
                      >
                        {formatRupiah(row.perTahun[thn] || 0)}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.totalKeseluruhan)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-brand-700 whitespace-nowrap">
                      {formatRupiah(row.shu)}
                    </td>
                  </tr>
                ))}

                {/* Baris Total Keseluruhan Card 2 */}
                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-3 px-4">Total</td>
                  <td className="py-3 px-3 text-center">-</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {formatRupiah(ringkasanCard2.pokok)}
                  </td>
                  {daftarTahunCard2.map((thn) => (
                    <td
                      key={thn}
                      className="py-3 px-4 text-right whitespace-nowrap"
                    >
                      {formatRupiah(ringkasanCard2.perTahun[thn] || 0)}
                    </td>
                  ))}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {formatRupiah(ringkasanCard2.total)}
                  </td>
                  <td className="py-3 px-4 text-right text-brand-700 whitespace-nowrap">
                    {formatRupiah(ringkasanCard2.shu)}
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