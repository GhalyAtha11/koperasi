import { useEffect, useMemo, useState } from 'react';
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
import { exportLaporanPdf } from '../utils/exportPdf';
import {
  NAMA_BULAN,
  formatRupiah,
  formatTanggalIndo,
  formatTitik,
} from '../utils/format';

const PERSEN_JASA_SUKARELA = 0.25;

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

  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang));
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');

  const [wargaModalId, setWargaModalId] = useState(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');
  const [menghapusId, setMenghapusId] = useState(null);
  const [sedangExport, setSedangExport] = useState(false);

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

  const handleExportPdf = async () => {
    setSedangExport(true);
    try {
      await exportLaporanPdf({
        judulLaporan: 'Rekapitulasi Simpanan Sukarela',
        namaMenu: 'simpanan-sukarela',
        rtFilter,
        bulan: 'semua',
        tahun: periodeTahun,
        orientation: 'portrait',
        head: [['No', 'Nama', 'RT', 'Saldo', 'Jasa (0,25%)']],
        body: [
          ...rekapPerWarga.map((r, idx) => [
            idx + 1,
            r.warga.nama,
            `RT ${r.warga.rt}`,
            formatTitik(r.saldo),
            formatTitik(r.jasaSukarela),
          ]),
          [
            '',
            'TOTAL',
            '',
            formatTitik(ringkasanTotal.saldo),
            formatTitik(ringkasanTotal.jasaSukarela),
          ],
        ],
        columnStyles: {
          0: { halign: 'center', cellWidth: 12 },
          1: { halign: 'left' },
          2: { halign: 'center', cellWidth: 18 },
          3: { halign: 'right' },
          4: { halign: 'right' },
        },
      });
    } finally {
      setSedangExport(false);
    }
  };

  return (
    <div className="space-y-4">
      {pesanSukses && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{pesanSukses}</span>
        </div>
      )}

      {pesanError && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              Simpanan Sukarela
            </h2>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
            <div className="text-xs text-slate-500">Total Saldo Sukarela</div>
            <div className="text-base font-bold text-slate-900 angka-tabular mt-0.5">
              {formatRupiah(ringkasanTotal.saldo)}
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 px-4 py-3">
            <div className="text-xs text-indigo-700">Jasa Sukarela (0,25%)</div>
            <div className="text-base font-bold text-indigo-800 angka-tabular mt-0.5">
              {formatRupiah(ringkasanTotal.jasaSukarela)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label
              htmlFor="periode-tahun-sukarela"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Periode Tahun
            </label>
            <select
              id="periode-tahun-sukarela"
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekapitulasi ({rekapPerWarga.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : rekapPerWarga.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada data warga.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4 w-12">No</th>
                  <th className="py-2.5 px-4">Nama</th>
                  <th className="py-2.5 px-3">RT</th>
                  <th className="py-2.5 px-3 text-right">Saldo</th>
                  <th className="py-2.5 px-3 text-right">Jasa (0,25%)</th>
                  <th className="py-2.5 px-4 text-center">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rekapPerWarga.map((row, index) => (
                  <tr key={row.warga.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4 text-xs text-slate-400 angka-tabular">
                      {index + 1}
                    </td>
                    <td
                      title={row.warga.nama}
                      className="py-2.5 px-4 font-medium text-slate-900 max-w-[200px] truncate"
                    >
                      {row.warga.nama}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        RT {row.warga.rt}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.saldo)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 angka-tabular whitespace-nowrap">
                      {formatRupiah(row.jasaSukarela)}
                    </td>
                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setWargaModalId(row.warga.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 px-3 py-1.5 text-xs font-medium text-slate-700 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Rincian</span>
                      </button>
                    </td>
                  </tr>
                ))}

                <tr className="bg-slate-50 font-semibold text-slate-900 border-t-2 border-slate-200">
                  <td className="py-2.5 px-4" colSpan={3}>
                    Total
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-900 angka-tabular whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.saldo)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-indigo-700 angka-tabular whitespace-nowrap">
                    {formatRupiah(ringkasanTotal.jasaSukarela)}
                  </td>
                  <td className="py-2.5 px-4" />
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {dataWargaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setWargaModalId(null)}
          />

          <div className="relative z-10 w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                  Rincian Simpanan Sukarela
                </div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 angka-tabular">
                  {dataWargaModal.warga.nama}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (RT {dataWargaModal.warga.rt}) • Saldo:{' '}
                    {formatRupiah(dataWargaModal.saldoAkhir)} • Jasa:{' '}
                    {formatRupiah(dataWargaModal.jasaSukarelaAkhir)}
                  </span>
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setWargaModalId(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto">
              {dataWargaModal.listTransaksi.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  Belum ada transaksi pada periode terpilih.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3 whitespace-nowrap">Tanggal</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Bulan</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Masuk
                        </th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Keluar
                        </th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Saldo</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">
                          Jasa (0,25%)
                        </th>
                        <th className="py-2.5 px-3 text-center whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {dataWargaModal.listTransaksi.map((trx) => (
                        <tr key={trx.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 text-slate-700 angka-tabular whitespace-nowrap">
                            {formatTanggalIndo(trx.tanggal)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                            {trx.bulanSimpanLabel}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-emerald-700 angka-tabular whitespace-nowrap">
                            {trx.uangMasuk > 0 ? formatRupiah(trx.uangMasuk) : 'Rp 0'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium text-amber-700 angka-tabular whitespace-nowrap">
                            {trx.uangKeluar > 0 ? formatRupiah(trx.uangKeluar) : 'Rp 0'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                            {formatRupiah(trx.saldo)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 angka-tabular whitespace-nowrap">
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

            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex justify-end">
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