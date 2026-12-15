import { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Calendar,
  CheckSquare,
  Square,
  Coins,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import {
  NAMA_BULAN,
  formatRupiah,
  formatTanggalIndo,
  formatTitik,
  getTanggalHariIni,
  parseNominalTitik,
} from '../utils/format';

export default function Menu5CatatanCicilan({ refreshKey, onDataBerubah }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarPinjaman, setDaftarPinjaman] = useState([]);
  const [daftarCicilan, setDaftarCicilan] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter utama
  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang)); // 'semua' | '2026' | ...
  const [statusFilter, setStatusFilter] = useState('semua'); // 'semua' | 'berjalan' | 'lunas'
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');

  // State PopUp Rincian per Warga
  const [wargaModalId, setWargaModalId] = useState(null);
  const [filterTahunDiModal, setFilterTahunDiModal] = useState(false); // false = tampilkan semua tenor lintas tahun di modal
  const [cicilanTerpilihIds, setCicilanTerpilihIds] = useState([]);
  const [tanggalBayarModal, setTanggalBayarModal] = useState(() => getTanggalHariIni());
  const [dendaTextModal, setDendaTextModal] = useState('');
  const [catatanDendaModal, setCatatanDendaModal] = useState('');
  const [memprosesBayar, setMemprosesBayar] = useState(false);

  // Notifikasi
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatDataCicilan() {
    setLoading(true);
    const [resWarga, resPinjaman, resCicilan] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase.from('pinjaman').select('*').order('tanggal_pinjam', { ascending: false }),
      supabase
        .from('cicilan')
        .select('*')
        .order('tahun_tagihan', { ascending: true })
        .order('bulan_tagihan', { ascending: true })
        .order('angsuran_ke', { ascending: true }),
    ]);

    if (resWarga.error || resPinjaman.error || resCicilan.error) {
      setPesanError(
        `Gagal memuat data cicilan: ${
          resWarga.error?.message || resPinjaman.error?.message || resCicilan.error?.message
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
    muatDataCicilan();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setTahun = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarCicilan.forEach((c) => {
      if (c.tahun_tagihan) setTahun.add(Number(c.tahun_tagihan));
    });
    daftarPinjaman.forEach((p) => {
      if (p.tanggal_pinjam) {
        const thn = Number(String(p.tanggal_pinjam).split('-')[0]);
        if (thn) setTahun.add(thn);
      }
    });
    return Array.from(setTahun).sort((a, b) => a - b);
  }, [daftarCicilan, daftarPinjaman, tahunSekarang]);

  const rekapPerWarga = useMemo(() => {
    const tahunAngka = periodeTahun === 'semua' ? null : Number(periodeTahun);

    return daftarWarga
      .map((warga) => {
        const pinjamanWarga = daftarPinjaman.filter((p) => p.warga_id === warga.id);
        const cicilanWarga = daftarCicilan.filter((c) => {
          const cocokWarga = c.warga_id === warga.id;
          const cocokTahun = !tahunAngka || Number(c.tahun_tagihan) === tahunAngka;
          return cocokWarga && cocokTahun;
        });

        const adaBelumBayar = cicilanWarga.some((c) => c.status !== 'lunas');
        const totalCicilanWarga = cicilanWarga.length;
        const cicilanLunas = cicilanWarga.filter((c) => c.status === 'lunas').length;

        const nominalTagihanPeriode = cicilanWarga.reduce(
          (sum, c) => sum + (Number(c.nominal_cicilan) || 0),
          0
        );
        const nominalTerbayarPeriode = cicilanWarga
          .filter((c) => c.status === 'lunas')
          .reduce((sum, c) => sum + (Number(c.nominal_cicilan) || 0), 0);
        const sisaTagihanPeriode = Math.max(
          0,
          nominalTagihanPeriode - nominalTerbayarPeriode
        );

        let statusRingkas = 'tidak_ada';
        if (totalCicilanWarga > 0) {
          statusRingkas = adaBelumBayar ? 'berjalan' : 'lunas';
        } else if (pinjamanWarga.length > 0) {
          const adaPinjamanJalan = pinjamanWarga.some((p) => p.status === 'berjalan');
          statusRingkas = adaPinjamanJalan ? 'berjalan' : 'lunas';
        }

        return {
          warga,
          pinjamanWarga,
          cicilanWarga,
          totalCicilanWarga,
          cicilanLunas,
          nominalTagihanPeriode,
          nominalTerbayarPeriode,
          sisaTagihanPeriode,
          statusRingkas,
        };
      })
      .filter((row) => {
        const cocokRt = rtFilter === '' || Number(row.warga.rt) === Number(rtFilter);
        const cocokNama =
          !cariNama.trim() ||
          row.warga.nama.toLowerCase().includes(cariNama.trim().toLowerCase());

        if (!cocokRt || !cocokNama) return false;

        if (statusFilter === 'berjalan') {
          return row.statusRingkas === 'berjalan';
        }
        if (statusFilter === 'lunas') {
          return row.statusRingkas === 'lunas';
        }
        return true;
      });
  }, [daftarWarga, daftarPinjaman, daftarCicilan, periodeTahun, statusFilter, rtFilter, cariNama]);

  // Data aktif di dalam PopUp Modal (default tampilkan semua bulan tenor agar tidak terpotong ganti tahun)
  const dataWargaAktifModal = useMemo(() => {
    if (!wargaModalId) return null;
    const warga = daftarWarga.find((w) => w.id === wargaModalId);
    if (!warga) return null;

    const tahunAngka =
      filterTahunDiModal && periodeTahun !== 'semua' ? Number(periodeTahun) : null;

    const listCicilan = daftarCicilan
      .filter((c) => {
        const cocokWarga = c.warga_id === wargaModalId;
        const cocokTahun = !tahunAngka || Number(c.tahun_tagihan) === tahunAngka;
        return cocokWarga && cocokTahun;
      })
      .map((c) => {
        const infoPinjaman = daftarPinjaman.find((p) => p.id === c.pinjaman_id);
        return {
          ...c,
          tenorPinjaman: infoPinjaman?.tenor || c.angsuran_ke,
          nominalPinjaman: infoPinjaman?.nominal_pinjaman || 0,
        };
      });

    const totalSemuaCicilanWarga = daftarCicilan.filter(
      (c) => c.warga_id === wargaModalId
    ).length;

    return { warga, listCicilan, totalSemuaCicilanWarga };
  }, [
    wargaModalId,
    daftarWarga,
    daftarCicilan,
    daftarPinjaman,
    periodeTahun,
    filterTahunDiModal,
  ]);

  const bukaModalWarga = (idWarga) => {
    setWargaModalId(idWarga);
    setFilterTahunDiModal(false); // tampilkan seluruh tenor (termasuk jika menyebrang ke tahun berikutnya)
    setCicilanTerpilihIds([]);
    setTanggalBayarModal(getTanggalHariIni());
    setDendaTextModal('');
    setCatatanDendaModal('');
    setPesanError('');
  };

  const tutupModalWarga = () => {
    setWargaModalId(null);
    setCicilanTerpilihIds([]);
  };

  const togglePilihCicilan = (cicilanId) => {
    setCicilanTerpilihIds((prev) =>
      prev.includes(cicilanId)
        ? prev.filter((id) => id !== cicilanId)
        : [...prev, cicilanId]
    );
  };

  const handlePilihSemuaBelumLunas = () => {
    if (!dataWargaAktifModal) return;
    const idBelumLunas = dataWargaAktifModal.listCicilan
      .filter((c) => c.status !== 'lunas')
      .map((c) => c.id);

    if (cicilanTerpilihIds.length === idBelumLunas.length && idBelumLunas.length > 0) {
      setCicilanTerpilihIds([]);
    } else {
      setCicilanTerpilihIds(idBelumLunas);
    }
  };

  const eksekusiPembayaran = async (daftarIdCicilan) => {
    if (!daftarIdCicilan || daftarIdCicilan.length === 0) {
      setPesanError('Pilih minimal satu bulan cicilan yang ingin dilunasi.');
      return;
    }

    if (!tanggalBayarModal) {
      setPesanError('Tanggal pembayaran wajib diisi.');
      return;
    }

    const nominalDenda = parseNominalTitik(dendaTextModal);

    setMemprosesBayar(true);
    setPesanError('');
    setPesanSukses('');

    const { error: errUpdateCicilan } = await supabase
      .from('cicilan')
      .update({
        status: 'lunas',
        tanggal_bayar: tanggalBayarModal,
      })
      .in('id', daftarIdCicilan);

    if (errUpdateCicilan) {
      setMemprosesBayar(false);
      setPesanError(`Gagal memperbarui status cicilan: ${errUpdateCicilan.message}`);
      return;
    }

    if (nominalDenda > 0 && wargaModalId) {
      const { error: errDenda } = await supabase.from('kas_denda').insert([
        {
          warga_id: wargaModalId,
          cicilan_id: daftarIdCicilan[0],
          tanggal: tanggalBayarModal,
          nominal: nominalDenda,
          keterangan:
            catatanDendaModal.trim() ||
            `Denda keterlambatan pembayaran ${daftarIdCicilan.length}x cicilan`,
        },
      ]);

      if (errDenda) {
        setMemprosesBayar(false);
        setPesanError(
          `Cicilan lunas, namun pencatatan ke Kas Denda gagal: ${errDenda.message}`
        );
        return;
      }
    }

    const cicilanTerkait = daftarCicilan.filter((c) =>
      daftarIdCicilan.includes(c.id)
    );
    const pinjamanIdsTerdampak = Array.from(
      new Set(cicilanTerkait.map((c) => c.pinjaman_id))
    );

    for (const pId of pinjamanIdsTerdampak) {
      const { data: semuaCicilanPinjaman } = await supabase
        .from('cicilan')
        .select('status')
        .eq('pinjaman_id', pId);

      if (
        semuaCicilanPinjaman &&
        semuaCicilanPinjaman.length > 0 &&
        semuaCicilanPinjaman.every((item) => item.status === 'lunas')
      ) {
        await supabase.from('pinjaman').update({ status: 'lunas' }).eq('id', pId);
      }
    }

    setMemprosesBayar(false);
    setCicilanTerpilihIds([]);
    setDendaTextModal('');
    setCatatanDendaModal('');

    setPesanSukses(
      `${daftarIdCicilan.length} bulan cicilan berhasil ditandai LUNAS${
        nominalDenda > 0 ? ` (Denda ${formatRupiah(nominalDenda)} masuk Kas Denda)` : ''
      }.`
    );

    await muatDataCicilan();
    if (onDataBerubah) onDataBerubah();
  };

  const totalTagihanTampil = rekapPerWarga.reduce(
    (sum, r) => sum + r.nominalTagihanPeriode,
    0
  );
  const totalTerbayarTampil = rekapPerWarga.reduce(
    (sum, r) => sum + r.nominalTerbayarPeriode,
    0
  );

  const cicilanBelumLunasDiModal =
    dataWargaAktifModal?.listCicilan.filter((c) => c.status !== 'lunas') || [];

  const totalNominalTerpilih =
    dataWargaAktifModal?.listCicilan
      .filter((c) => cicilanTerpilihIds.includes(c.id))
      .reduce((sum, c) => sum + (Number(c.nominal_cicilan) || 0), 0) || 0;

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

      {/* CARD FILTER & RINGKASAN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Filter & Rekap Cicilan Warga
              </h2>
              <p className="text-xs text-slate-500">
                Klik Rincian untuk melihat jadwal bulanan, bayar satuan, atau melunasi multi-bulan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-medium">
              Tagihan Periode: {formatRupiah(totalTagihanTampil)}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-medium">
              Terbayar: {formatRupiah(totalTerbayarTampil)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="periode-tahun-cicilan"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Pilih Periode Tahun
            </label>
            <select
              id="periode-tahun-cicilan"
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            >
              <option value="semua">Semua Tahun</option>
              {opsiTahun.map((thn) => (
                <option key={thn} value={thn}>
                  Tahun {thn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="status-cicilan"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Status Cicilan
            </label>
            <select
              id="status-cicilan"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            >
              <option value="semua">Semua Status</option>
              <option value="berjalan">Berjalan</option>
              <option value="lunas">Lunas</option>
            </select>
          </div>

          <div className="sm:col-span-2">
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

      {/* CARD TABEL SEMUA WARGA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Daftar Cicilan Warga ({rekapPerWarga.length} warga)
          </h3>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat catatan cicilan warga...
            </div>
          ) : rekapPerWarga.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Tidak ada data warga yang sesuai dengan filter saat ini.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">Nama Warga</th>
                  <th className="py-3 px-4">RT</th>
                  <th className="py-3 px-4 text-center">Progres Bulan</th>
                  <th className="py-3 px-4 text-right">Tagihan Periode</th>
                  <th className="py-3 px-4 text-right">Sisa Belum Lunas</th>
                  <th className="py-3 px-4 text-center">Status</th>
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
                    <td className="py-3 px-4 text-center text-xs font-medium text-slate-700 whitespace-nowrap">
                      {row.totalCicilanWarga > 0
                        ? `${row.cicilanLunas} / ${row.totalCicilanWarga} bulan`
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatRupiah(row.nominalTagihanPeriode)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-amber-700 whitespace-nowrap">
                      {formatRupiah(row.sisaTagihanPeriode)}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {row.statusRingkas === 'lunas' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Lunas
                        </span>
                      )}
                      {row.statusRingkas === 'berjalan' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          Berjalan
                        </span>
                      )}
                      {row.statusRingkas === 'tidak_ada' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">
                          Tidak Ada Pinjaman
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => bukaModalWarga(row.warga.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-brand-50 hover:border-brand-300 hover:text-brand-700 px-3 py-1.5 text-xs font-medium text-slate-700 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Rincian
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* POPUP MODAL RINCIAN CICILAN PER WARGA */}
      {dataWargaAktifModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={tutupModalWarga}
          />

          <div className="relative z-10 w-full max-w-3xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Header PopUp */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-600">
                  Rincian Cicilan Warga
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {dataWargaAktifModal.warga.nama}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    (RT {dataWargaAktifModal.warga.rt}) • Total{' '}
                    {dataWargaAktifModal.totalSemuaCicilanWarga} jadwal angsuran
                  </span>
                </h3>
              </div>

              <button
                type="button"
                onClick={tutupModalWarga}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 transition"
                aria-label="Tutup rincian"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body PopUp */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Toggle Filter Tahun Khusus di Dalam PopUp */}
              {periodeTahun !== 'semua' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2">
                  <span className="text-slate-600">
                    {filterTahunDiModal
                      ? `Menampilkan jadwal khusus Tahun ${periodeTahun}`
                      : 'Menampilkan seluruh jadwal tenor (termasuk yang berlanjut ke tahun berikutnya)'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilterTahunDiModal((prev) => !prev);
                      setCicilanTerpilihIds([]);
                    }}
                    className="font-medium text-brand-700 hover:underline"
                  >
                    {filterTahunDiModal
                      ? 'Tampilkan Semua Tahun'
                      : `Filter Khusus Tahun ${periodeTahun}`}
                  </button>
                </div>
              )}

              {/* Bar Pengaturan Tanggal Bayar & Denda (Masuk Kas Denda) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Bayar
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={tanggalBayarModal}
                      onChange={(e) => setTanggalBayarModal(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-2.5 py-1.5 text-xs sm:text-sm text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Denda Telat (Opsional)
                  </label>
                  <div className="relative">
                    <Coins className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={dendaTextModal}
                      onChange={(e) => {
                        const val = parseNominalTitik(e.target.value);
                        setDendaTextModal(val > 0 ? formatTitik(val) : '');
                      }}
                      placeholder="0 (Masuk Kas Denda)"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-2.5 py-1.5 text-xs sm:text-sm text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catatan Denda
                  </label>
                  <input
                    type="text"
                    value={catatanDendaModal}
                    onChange={(e) => setCatatanDendaModal(e.target.value)}
                    placeholder="Contoh: Telat 3 hari"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-800"
                  />
                </div>
              </div>

              {/* Aksi Multi-Bulan */}
              {cicilanBelumLunasDiModal.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 py-2 px-3 rounded-lg bg-brand-50/60 border border-brand-200/70">
                  <button
                    type="button"
                    onClick={handlePilihSemuaBelumLunas}
                    className="inline-flex items-center gap-2 text-xs font-medium text-brand-800 hover:underline"
                  >
                    {cicilanTerpilihIds.length === cicilanBelumLunasDiModal.length ? (
                      <CheckSquare className="w-4 h-4 text-brand-600" />
                    ) : (
                      <Square className="w-4 h-4 text-brand-600" />
                    )}
                    <span>
                      Pilih Semua Bulan Belum Lunas ({cicilanBelumLunasDiModal.length} bulan)
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={memprosesBayar || cicilanTerpilihIds.length === 0}
                    onClick={() => eksekusiPembayaran(cicilanTerpilihIds)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-medium px-3.5 py-2 transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Bayar Terpilih ({cicilanTerpilihIds.length} bln •{' '}
                      {formatRupiah(totalNominalTerpilih)})
                    </span>
                  </button>
                </div>
              )}

              {/* Tabel Jadwal Cicilan */}
              {dataWargaAktifModal.listCicilan.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  Warga ini belum memiliki jadwal cicilan.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-3 w-10 text-center">Pilih</th>
                        <th className="py-2.5 px-3">Angsuran</th>
                        <th className="py-2.5 px-3">Periode Tagihan</th>
                        <th className="py-2.5 px-3 text-right">Nominal Cicilan</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-3">Tgl Bayar</th>
                        <th className="py-2.5 px-3 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {dataWargaAktifModal.listCicilan.map((c) => {
                        const sudahLunas = c.status === 'lunas';
                        const terpilih = cicilanTerpilihIds.includes(c.id);

                        return (
                          <tr
                            key={c.id}
                            className={sudahLunas ? 'bg-slate-50/60' : 'hover:bg-slate-50'}
                          >
                            <td className="py-2.5 px-3 text-center">
                              {sudahLunas ? (
                                <span className="text-emerald-600 font-bold">✓</span>
                              ) : (
                                <input
                                  type="checkbox"
                                  checked={terpilih}
                                  onChange={() => togglePilihCicilan(c.id)}
                                  className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                                />
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                              Ke-{c.angsuran_ke}{' '}
                              <span className="text-slate-500 font-normal">
                                / {c.tenorPinjaman}x
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                              {NAMA_BULAN[(c.bulan_tagihan || 1) - 1]} {c.tahun_tagihan}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                              {formatRupiah(c.nominal_cicilan)}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                  sudahLunas
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                                }`}
                              >
                                {sudahLunas ? 'Lunas' : 'Belum Bayar'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                              {sudahLunas ? formatTanggalIndo(c.tanggal_bayar) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              {sudahLunas ? (
                                <span className="text-xs text-slate-400">Selesai</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={memprosesBayar}
                                  onClick={() => eksekusiPembayaran([c.id])}
                                  className="inline-flex items-center gap-1 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-medium px-2.5 py-1 transition"
                                >
                                  Bayar
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer PopUp */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex justify-end">
              <button
                type="button"
                onClick={tutupModalWarga}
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