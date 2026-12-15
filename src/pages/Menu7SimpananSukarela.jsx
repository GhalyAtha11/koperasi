import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Coins,
  Eye,
  X,
  FileDown,
  AlertCircle,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import {
  NAMA_BULAN,
  formatRupiah,
  formatTanggalIndo,
  formatTitik,
} from '../utils/format';

const PERSEN_JASA_SUKARELA = 0.25; // 0,25% dari saldo

function hitungJasaSukarela(saldo) {
  const nominalSaldo = Number(saldo) || 0;
  return (nominalSaldo * PERSEN_JASA_SUKARELA) / 100;
}

function getBulanSimpanLabel(tanggalStr) {
  if (!tanggalStr) return '-';
  const bagian = String(tanggalStr).split('-');
  const idxBulan = (Number(bagian[1]) || 1) - 1;
  const tahun = bagian[0] || '';
  return `${NAMA_BULAN[idxBulan] || '-'} ${tahun}`.trim();
}

export default function Menu7SimpananSukarela({ refreshKey, onDataBerubah }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarSukarela, setDaftarSukarela] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter utama
  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang)); // 'semua' | tahun
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');

  // Modal Rincian Transaksi per Warga
  const [wargaModalId, setWargaModalId] = useState(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');
  const [menghapusId, setMenghapusId] = useState(null);

  async function muatDataSukarela() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resSukarela] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase
        .from('simpanan_sukarela')
        .select('*')
        .order('tanggal', { ascending: true })
        .order('dibuat_pada', { ascending: true }),
    ]);

    if (resWarga.error || resSukarela.error) {
      setPesanError(
        `Gagal memuat data simpanan sukarela: ${
          resWarga.error?.message || resSukarela.error?.message
        }`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarSukarela(resSukarela.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatDataSukarela();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarSukarela.forEach((item) => {
      if (item.tanggal) {
        const thn = Number(String(item.tanggal).split('-')[0]);
        if (thn) setThn.add(thn);
      }
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarSukarela, tahunSekarang]);

  // Susun rekap Saldo & Jasa Sukarela (Saldo x 0,25%) per warga
  const rekapPerWarga = useMemo(() => {
    const tahunAngka = periodeTahun === 'semua' ? null : Number(periodeTahun);

    return daftarWarga
      .filter((w) => {
        const cocokRt = rtFilter === '' || Number(w.rt) === Number(rtFilter);
        const cocokNama =
          !cariNama.trim() ||
          w.nama.toLowerCase().includes(cariNama.trim().toLowerCase());
        return cocokRt && cocokNama;
      })
      .map((warga) => {
        const transaksiSaldo = daftarSukarela.filter((s) => {
          if (s.warga_id !== warga.id) return false;
          if (!tahunAngka) return true;
          const thnTransaksi = Number(String(s.tanggal).split('-')[0]);
          return thnTransaksi <= tahunAngka;
        });

        const totalMasuk = transaksiSaldo
          .filter((s) => s.jenis === 'masuk')
          .reduce((sum, s) => sum + (Number(s.nominal) || 0), 0);

        const totalKeluar = transaksiSaldo
          .filter((s) => s.jenis === 'keluar')
          .reduce((sum, s) => sum + (Number(s.nominal) || 0), 0);

        const saldo = totalMasuk - totalKeluar;
        const jasaSukarela = hitungJasaSukarela(saldo);

        return {
          warga,
          saldo,
          jasaSukarela,
        };
      });
  }, [daftarWarga, daftarSukarela, periodeTahun, rtFilter, cariNama]);

  const ringkasanTotal = useMemo(() => {
    const saldo = rekapPerWarga.reduce((s, r) => s + r.saldo, 0);
    const jasaSukarela = rekapPerWarga.reduce((s, r) => s + r.jasaSukarela, 0);
    return { saldo, jasaSukarela };
  }, [rekapPerWarga]);

  // Data aktif untuk modal rincian per warga (dengan kolom Tanggal simpan, Bulan simpan, Nominal Uang Masuk, Nominal Uang Keluar, Saldo, Jasa Sukarela)
  const dataWargaModal = useMemo(() => {
    if (!wargaModalId) return null;
    const warga = daftarWarga.find((w) => w.id === wargaModalId);
    if (!warga) return null;

    const tahunAngka = periodeTahun === 'semua' ? null : Number(periodeTahun);

    const transaksiWargaUrut = daftarSukarela.filter((s) => s.warga_id === wargaModalId);

    let saldoBerjalan = 0;
    const semuaBarisDenganSaldo = transaksiWargaUrut.map((trx) => {
      const nominal = Number(trx.nominal) || 0;
      const uangMasuk = trx.jenis === 'masuk' ? nominal : 0;
      const uangKeluar = trx.jenis === 'keluar' ? nominal : 0;
      saldoBerjalan += uangMasuk - uangKeluar;

      return {
        ...trx,
        bulanSimpanLabel: getBulanSimpanLabel(trx.tanggal),
        uangMasuk,
        uangKeluar,
        saldo: saldoBerjalan,
        jasaSukarela: hitungJasaSukarela(saldoBerjalan),
      };
    });

    const barisTampil = tahunAngka
      ? semuaBarisDenganSaldo.filter(
          (b) => Number(String(b.tanggal).split('-')[0]) === tahunAngka
        )
      : semuaBarisDenganSaldo;

    const rowRekap = rekapPerWarga.find((r) => r.warga.id === wargaModalId);

    return {
      warga,
      listTransaksi: barisTampil,
      saldoAkhir: rowRekap ? rowRekap.saldo : saldoBerjalan,
      jasaSukarelaAkhir: rowRekap
        ? rowRekap.jasaSukarela
        : hitungJasaSukarela(saldoBerjalan),
    };
  }, [wargaModalId, daftarWarga, daftarSukarela, periodeTahun, rekapPerWarga]);

  const handleHapusTransaksi = async (transaksiId) => {
    setMenghapusId(transaksiId);
    setPesanError('');
    setPesanSukses('');

    const { error } = await supabase
      .from('simpanan_sukarela')
      .delete()
      .eq('id', transaksiId);

    setMenghapusId(null);

    if (error) {
      setPesanError(`Gagal menghapus transaksi: ${error.message}`);
      return;
    }

    setPesanSukses('Transaksi simpanan sukarela berhasil dihapus.');
    await muatDataSukarela();
    if (onDataBerubah) onDataBerubah();
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const labelPeriode =
      periodeTahun === 'semua' ? 'Semua Tahun' : `Tahun ${periodeTahun}`;

    doc.setFontSize(13);
    doc.text(`Catatan Simpanan Sukarela - ${labelPeriode}`, 14, 15);
    doc.setFontSize(9);
    doc.text(
      `Jasa Sukarela = Saldo x 0,25% | Filter RT: ${
        rtFilter ? `RT ${rtFilter}` : 'Semua RT (1-6)'
      }`,
      14,
      21
    );

    const head = [['No', 'Nama', 'RT', 'Saldo', 'Jasa Sukarela (0,25%)']];

    const body = rekapPerWarga.map((r, idx) => [
      idx + 1,
      r.warga.nama,
      `RT ${r.warga.rt}`,
      formatTitik(r.saldo),
      formatTitik(r.jasaSukarela),
    ]);

    body.push([
      '',
      'TOTAL',
      '',
      formatTitik(ringkasanTotal.saldo),
      formatTitik(ringkasanTotal.jasaSukarela),
    ]);

    autoTable(doc, {
      head,
      body,
      startY: 25,
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [37, 98, 92] },
    });

    doc.save(`simpanan-sukarela-${periodeTahun}.pdf`);
  };

  return (
    <div className="space-y-6">
      {pesanSukses && (
        <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
          <span>{pesanSukses}</span>
        </div>
      )}

      {pesanError && (
        <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* CARD RINGKASAN & FILTER */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Catatan Simpanan Sukarela Warga
              </h2>
              <p className="text-xs text-slate-500">
                Jasa sukarela = Saldo &times; 0,25% • Klik Rincian untuk mutasi per transaksi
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
              Total Saldo Simpanan Sukarela
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatRupiah(ringkasanTotal.saldo)}
            </div>
          </div>

          <div className="rounded-xl bg-brand-50/70 border border-brand-200/80 px-4 py-3">
            <div className="text-[11px] font-medium text-brand-700">
              Total Jasa Sukarela (Saldo &times; 0,25%)
            </div>
            <div className="text-base font-bold text-brand-800 mt-0.5">
              {formatRupiah(ringkasanTotal.jasaSukarela)}
            </div>
          </div>
        </div>

        {/* Filter Periode Tahun, RT & Nama */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label
              htmlFor="periode-tahun-sukarela"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Pilih Periode Tahun
            </label>
            <select
              id="periode-tahun-sukarela"
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="semua">Semua Tahun</option>
              {opsiTahun.map((thn) => (
                <option key={thn} value={thn}>
                  Tahun {thn}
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

      {/* CARD AWAL: TABEL REKAP PER WARGA (NAMA, RT, SALDO, JASA SUKARELA) */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekapitulasi Simpanan Sukarela ({rekapPerWarga.length} warga)
          </h3>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat catatan simpanan sukarela...
            </div>
          ) : rekapPerWarga.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Tidak ada data warga yang sesuai filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">Nama</th>
                  <th className="py-3 px-4">RT</th>
                  <th className="py-3 px-4 text-right">Saldo</th>
                  <th className="py-3 px-4 text-right">Jasa Sukarela (0,25%)</th>
                  <th className="py-3 px-4 text-center">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rekapPerWarga.map((row, index) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 text-xs text-slate-400">{index + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {row.warga.nama}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.saldo)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-brand-700 whitespace-nowrap">
                      {formatRupiah(row.jasaSukarela)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setWargaModalId(row.warga.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-brand-50 hover:border-brand-300 hover:text-brand-700 px-3 py-1.5 text-xs font-medium text-slate-700 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Rincian
                      </button>
                    </td>
                  </tr>
                ))}

                {/* Baris Total */}
                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-3 px-4" colSpan={3}>
                    Total Keseluruhan
                  </td>
                  <td className="py-3 px-4 text-right text-slate-900 whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.saldo)}
                  </td>
                  <td className="py-3 px-4 text-right text-brand-700 whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.jasaSukarela)}
                  </td>
                  <td className="py-3 px-4" />
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* POPUP RINCIAN SUKARELA PER WARGA */}
      {dataWargaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setWargaModalId(null)}
          />

          <div className="relative z-10 w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                  Rincian Simpanan Sukarela
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {dataWargaModal.warga.nama}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (RT {dataWargaModal.warga.rt}) • Saldo: {formatRupiah(dataWargaModal.saldoAkhir)} • Jasa Sukarela: {formatRupiah(dataWargaModal.jasaSukarelaAkhir)}
                  </span>
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setWargaModalId(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              {dataWargaModal.listTransaksi.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  Belum ada transaksi simpanan sukarela untuk warga ini pada periode yang dipilih.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3 whitespace-nowrap">Tanggal simpan</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Bulan simpan</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Nominal Uang Masuk
                        </th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Nominal Uang Keluar
                        </th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Saldo</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Jasa Sukarela
                        </th>
                        <th className="py-2.5 px-3 text-center whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {dataWargaModal.listTransaksi.map((trx) => (
                        <tr key={trx.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {formatTanggalIndo(trx.tanggal)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {trx.bulanSimpanLabel}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-emerald-700 whitespace-nowrap">
                            {trx.uangMasuk > 0 ? formatRupiah(trx.uangMasuk) : 'Rp 0'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-amber-700 whitespace-nowrap">
                            {trx.uangKeluar > 0 ? formatRupiah(trx.uangKeluar) : 'Rp 0'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                            {formatRupiah(trx.saldo)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-brand-700 whitespace-nowrap">
                            {formatRupiah(trx.jasaSukarela)}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              disabled={menghapusId === trx.id}
                              onClick={() => handleHapusTransaksi(trx.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                              title="Hapus transaksi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex justify-end">
              <button
                type="button"
                onClick={() => setWargaModalId(null)}
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}