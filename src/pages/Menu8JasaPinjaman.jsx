import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Percent, FileDown, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import { formatRupiah, formatTitik } from '../utils/format';

const BULAN_ANGKA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PERSEN_JASA_PINJAMAN = 20; // Jasa Pinjaman = 20% x Total

export default function Menu8JasaPinjaman({ refreshKey }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarPinjaman, setDaftarPinjaman] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  // Filter utama
  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang));
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');

  async function muatDataJasaPinjaman() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resPinjaman] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase.from('pinjaman').select('*'),
    ]);

    if (resWarga.error || resPinjaman.error) {
      setPesanError(
        `Gagal memuat data jasa pinjaman: ${
          resWarga.error?.message || resPinjaman.error?.message
        }`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarPinjaman(resPinjaman.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatDataJasaPinjaman();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarPinjaman.forEach((p) => {
      if (p.tanggal_pinjam) {
        const thn = Number(String(p.tanggal_pinjam).split('-')[0]);
        if (thn) setThn.add(thn);
      }
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarPinjaman, tahunSekarang]);

  // Susun baris semua warga (difilter RT & Nama), kolom bulan 1..12, Total, dan Jasa Pinjaman (20% x Total)
  const rowsWarga = useMemo(() => {
    const thnAngka = Number(periodeTahun) || tahunSekarang;

    return daftarWarga
      .filter((w) => {
        const cocokRt = rtFilter === '' || Number(w.rt) === Number(rtFilter);
        const cocokNama =
          !cariNama.trim() ||
          w.nama.toLowerCase().includes(cariNama.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const pinjamanWargaTahunIni = daftarPinjaman.filter((p) => {
          if (p.warga_id !== warga.id || !p.tanggal_pinjam) return false;
          const [thnStr] = String(p.tanggal_pinjam).split('-');
          return Number(thnStr) === thnAngka;
        });

        const perBulan = {};
        for (let b = 1; b <= 12; b++) {
          perBulan[b] = pinjamanWargaTahunIni
            .filter((p) => {
              const [, blnStr] = String(p.tanggal_pinjam).split('-');
              return Number(blnStr) === b;
            })
            .reduce((sum, p) => sum + (Number(p.nominal_pinjaman) || 0), 0);
        }

        const total = Object.values(perBulan).reduce(
          (sum, val) => sum + val,
          0
        );
        const jasaPinjaman = (total * PERSEN_JASA_PINJAMAN) / 100;

        return {
          warga,
          perBulan,
          total,
          jasaPinjaman,
        };
      });
  }, [daftarWarga, daftarPinjaman, periodeTahun, tahunSekarang, rtFilter, cariNama]);

  const ringkasanTotal = useMemo(() => {
    const perBulan = {};
    for (let b = 1; b <= 12; b++) {
      perBulan[b] = rowsWarga.reduce((s, r) => s + (r.perBulan[b] || 0), 0);
    }
    const total = rowsWarga.reduce((s, r) => s + r.total, 0);
    const jasaPinjaman = rowsWarga.reduce((s, r) => s + r.jasaPinjaman, 0);

    return { perBulan, total, jasaPinjaman };
  }, [rowsWarga]);

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(13);
    doc.text(
      `Catatan Jasa Pinjaman (Bulan 1-12) - Tahun ${periodeTahun}`,
      14,
      14
    );
    doc.setFontSize(9);
    doc.text(
      `Jasa Pinjaman = ${PERSEN_JASA_PINJAMAN}% x Total | Filter RT: ${
        rtFilter ? `RT ${rtFilter}` : 'Semua RT (1-6)'
      }`,
      14,
      20
    );

    const head = [
      [
        'No',
        'Nama',
        'RT',
        ...BULAN_ANGKA.map((b) => `Bln ${b}`),
        'Total',
        `Jasa Pinjaman (${PERSEN_JASA_PINJAMAN}%)`,
      ],
    ];

    const body = rowsWarga.map((r, idx) => [
      idx + 1,
      r.warga.nama,
      `RT ${r.warga.rt}`,
      ...BULAN_ANGKA.map((b) => formatTitik(r.perBulan[b] || 0)),
      formatTitik(r.total),
      formatTitik(r.jasaPinjaman),
    ]);

    body.push([
      '',
      'TOTAL',
      '',
      ...BULAN_ANGKA.map((b) => formatTitik(ringkasanTotal.perBulan[b] || 0)),
      formatTitik(ringkasanTotal.total),
      formatTitik(ringkasanTotal.jasaPinjaman),
    ]);

    autoTable(doc, {
      head,
      body,
      startY: 24,
      styles: { fontSize: 7.5, cellPadding: 1.8 },
      headStyles: { fillColor: [37, 98, 92] },
    });

    doc.save(`catatan-jasa-pinjaman-${periodeTahun}.pdf`);
  };

  return (
    <div className="space-y-6">
      {pesanError && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* CARD FILTER & RINGKASAN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Catatan Jasa Pinjaman Warga
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan semua warga • Kolom bulan 1–12 • Jasa Pinjaman ={' '}
                {PERSEN_JASA_PINJAMAN}% &times; Total
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5" />
            Eksport PDF
          </button>
        </div>

        {/* 2 Kartu Metrik Utama */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200/90 px-4 py-3">
            <div className="text-[11px] font-medium text-slate-600">
              Total Pinjaman Tahun {periodeTahun}
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatRupiah(ringkasanTotal.total)}
            </div>
          </div>

          <div className="rounded-xl bg-brand-50/75 border border-brand-200/80 px-4 py-3">
            <div className="text-[11px] font-medium text-brand-700">
              Total Jasa Pinjaman ({PERSEN_JASA_PINJAMAN}% &times; Total)
            </div>
            <div className="text-base font-bold text-brand-800 mt-0.5">
              {formatRupiah(ringkasanTotal.jasaPinjaman)}
            </div>
          </div>
        </div>

        {/* Filter Periode Tahun, RT & Nama */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label
              htmlFor="periode-tahun-jasa"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Pilih Periode Tahun
            </label>
            <select
              id="periode-tahun-jasa"
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {opsiTahun.map((thn) => (
                <option key={thn} value={thn}>
                  {thn}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-1 lg:col-span-4">
            <FilterWarga
              daftarWarga={daftarWarga}
              rtTerpilih={rtFilter}
              onChangeRt={setRtFilter}
              kataKunci={cariNama}
              onChangeKataKunci={setCariNama}
              tampilkanDropdownWarga={false}
            />
          </div>
        </div>
      </div>

      {/* CARD TABEL CATATAN JASA PINJAMAN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekapitulasi Jasa Pinjaman ({rowsWarga.length} warga)
          </h3>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat catatan jasa pinjaman...
            </div>
          ) : rowsWarga.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data warga yang sesuai filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 sticky left-0 bg-slate-50 z-10">Nama</th>
                  <th className="py-3 px-2.5 text-center">RT</th>
                  {BULAN_ANGKA.map((b) => (
                    <th
                      key={b}
                      className="py-3 px-2.5 text-right whitespace-nowrap"
                    >
                      Bln {b}
                    </th>
                  ))}
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">
                    Jasa Pinjaman ({PERSEN_JASA_PINJAMAN}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {rowsWarga.map((row) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap sticky left-0 bg-white">
                      {row.warga.nama}
                    </td>
                    <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    {BULAN_ANGKA.map((b) => {
                      const nominalBln = row.perBulan[b] || 0;
                      return (
                        <td
                          key={b}
                          className={`py-2.5 px-2.5 text-right whitespace-nowrap ${
                            nominalBln > 0
                              ? 'text-slate-800 font-medium'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatTitik(nominalBln)}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.total)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-brand-700 whitespace-nowrap">
                      {formatRupiah(row.jasaPinjaman)}
                    </td>
                  </tr>
                ))}

                {/* Baris Total */}
                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-3 px-3 sticky left-0 bg-slate-50">Total</td>
                  <td className="py-3 px-2.5 text-center">-</td>
                  {BULAN_ANGKA.map((b) => (
                    <td
                      key={b}
                      className="py-3 px-2.5 text-right text-xs whitespace-nowrap"
                    >
                      {formatTitik(ringkasanTotal.perBulan[b] || 0)}
                    </td>
                  ))}
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.total)}
                  </td>
                  <td className="py-3 px-3 text-right text-brand-700 whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.jasaPinjaman)}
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