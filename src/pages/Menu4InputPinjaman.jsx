import { useEffect, useMemo, useState } from 'react';
import {
  HandCoins,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Calculator,
  FileText,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import {
  NAMA_BULAN,
  formatRupiah,
  formatTanggalIndo,
  formatTitik,
  getMaxTenorPinjaman,
  getTanggalHariIni,
  hitungRincianPinjaman,
  parseNominalTitik,
} from '../utils/format';

/**
 * Menghasilkan daftar jadwal cicilan bulanan berdasarkan tanggal pinjam dan tenor.
 */
function buatJadwalCicilan({ pinjamanId, wargaId, tanggalPinjam, tenor, cicilanPerBulan }) {
  const [tahunStr, bulanStr] = String(tanggalPinjam).split('-');
  const tahunAwal = Number(tahunStr) || new Date().getFullYear();
  const bulanIndexAwal = (Number(bulanStr) || 1) - 1; // 0..11

  const jadwal = [];
  for (let i = 0; i < tenor; i++) {
    const totalBulanOffset = bulanIndexAwal + i;
    const tahunTagihan = tahunAwal + Math.floor(totalBulanOffset / 12);
    const bulanTagihan = (totalBulanOffset % 12) + 1; // 1..12

    jadwal.push({
      pinjaman_id: pinjamanId,
      warga_id: wargaId,
      angsuran_ke: i + 1,
      bulan_tagihan: bulanTagihan,
      tahun_tagihan: tahunTagihan,
      nominal_cicilan: cicilanPerBulan,
      tanggal_bayar: null,
      status: 'belum_bayar',
    });
  }
  return jadwal;
}

export default function Menu4InputPinjaman({
  refreshKey,
  onDataBerubah,
  onPindahMenu,
}) {
  const [daftarWarga, setDaftarWarga] = useState([]);
  const [semuaPinjaman, setSemuaPinjaman] = useState([]);
  const [semuaCicilan, setSemuaCicilan] = useState([]);
  const [persenJasaPerTenor, setPersenJasaPerTenor] = useState(1);

  // State form input pinjaman
  const [tanggalPinjam, setTanggalPinjam] = useState(() => getTanggalHariIni());
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');
  const [wargaId, setWargaId] = useState('');
  const [nominalPinjamanText, setNominalPinjamanText] = useState('2.000.000');
  const [tenor, setTenor] = useState(5);

  const [menyimpan, setMenyimpan] = useState(false);
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  const nominalPokok = parseNominalTitik(nominalPinjamanText);
  const maxTenor = getMaxTenorPinjaman(nominalPokok);
  const tenorEfektif = Math.min(Math.max(1, Number(tenor) || 1), maxTenor);

  const rincian = hitungRincianPinjaman(
    nominalPokok,
    tenorEfektif,
    persenJasaPerTenor
  );

  async function muatDataPinjaman() {
    const [resWarga, resPengaturan, resPinjaman, resCicilan] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase
        .from('pengaturan_koperasi')
        .select('persen_jasa_pinjaman_awal')
        .limit(1)
        .single(),
      supabase.from('pinjaman').select('*').order('dibuat_pada', { ascending: false }),
      supabase.from('cicilan').select('pinjaman_id, status, nominal_cicilan'),
    ]);

    if (!resWarga.error) {
      setDaftarWarga(resWarga.data || []);
    }
    if (!resPengaturan.error && resPengaturan.data?.persen_jasa_pinjaman_awal != null) {
      setPersenJasaPerTenor(Number(resPengaturan.data.persen_jasa_pinjaman_awal));
    }
    if (!resPinjaman.error) {
      setSemuaPinjaman(resPinjaman.data || []);
    }
    if (!resCicilan.error) {
      setSemuaCicilan(resCicilan.data || []);
    }
  }

  useEffect(() => {
    muatDataPinjaman();
  }, [refreshKey]);

  // Cek pinjaman berjalan milik warga yang sedang dipilih di form
  const pinjamanAktifWargaTerpilih = useMemo(() => {
    if (!wargaId) return null;

    const pinjamanJalan = semuaPinjaman.find(
      (p) => p.warga_id === wargaId && p.status === 'berjalan'
    );

    if (!pinjamanJalan) return null;

    const cicilanPinjamanIni = semuaCicilan.filter(
      (c) => c.pinjaman_id === pinjamanJalan.id
    );
    const jumlahBelumLunas = cicilanPinjamanIni.filter(
      (c) => c.status !== 'lunas'
    ).length;
    const sisaNominalBelumLunas = cicilanPinjamanIni
      .filter((c) => c.status !== 'lunas')
      .reduce((sum, c) => sum + (Number(c.nominal_cicilan) || 0), 0);

    return {
      ...pinjamanJalan,
      jumlahBelumLunas,
      totalTenor: cicilanPinjamanIni.length || pinjamanJalan.tenor,
      sisaNominalBelumLunas,
    };
  }, [wargaId, semuaPinjaman, semuaCicilan]);

  const riwayatPinjamanTerbaru = useMemo(() => {
    return semuaPinjaman.slice(0, 6).map((p) => {
      const wargaCocok = daftarWarga.find((w) => w.id === p.warga_id);
      return {
        ...p,
        warga: wargaCocok || null,
      };
    });
  }, [semuaPinjaman, daftarWarga]);

  const handleNominalChange = (e) => {
    const angka = parseNominalTitik(e.target.value);
    setNominalPinjamanText(angka > 0 ? formatTitik(angka) : '');

    const batasBaru = getMaxTenorPinjaman(angka);
    if (tenor > batasBaru) {
      setTenor(batasBaru);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    if (!wargaId) {
      setPesanError('Silakan pilih warga peminjam terlebih dahulu.');
      return;
    }

    if (!tanggalPinjam) {
      setPesanError('Tanggal pinjam wajib diisi.');
      return;
    }

    // Validasi lapis 1 (state lokal)
    if (pinjamanAktifWargaTerpilih) {
      const namaWarga =
        daftarWarga.find((w) => w.id === wargaId)?.nama || 'Warga ini';
      setPesanError(
        `${namaWarga} masih memiliki pinjaman berjalan (${formatRupiah(
          pinjamanAktifWargaTerpilih.nominal_pinjaman
        )}). Pinjaman sebelumnya harus dilunasi terlebih dahulu sebelum mengajukan pinjaman baru.`
      );
      return;
    }

    if (nominalPokok <= 0) {
      setPesanError('Nominal pinjaman harus lebih besar dari 0.');
      return;
    }

    if (tenorEfektif < 1 || tenorEfektif > maxTenor) {
      setPesanError(
        `Tenor tidak valid. Maksimal tenor untuk pinjaman ${formatRupiah(
          nominalPokok
        )} adalah ${maxTenor}x.`
      );
      return;
    }

    if (rincian.nominalCair < 0) {
      setPesanError('Potongan jasa melebihi nominal pinjaman.');
      return;
    }

    setMenyimpan(true);

    // Validasi lapis 2 (cek langsung ke database Supabase untuk mencegah duplikasi)
    const { data: cekPinjamanAktif, error: errCekAktif } = await supabase
      .from('pinjaman')
      .select('id, nominal_pinjaman, status')
      .eq('warga_id', wargaId)
      .eq('status', 'berjalan')
      .limit(1);

    if (errCekAktif) {
      setMenyimpan(false);
      setPesanError(`Gagal memverifikasi status pinjaman warga: ${errCekAktif.message}`);
      return;
    }

    if (cekPinjamanAktif && cekPinjamanAktif.length > 0) {
      setMenyimpan(false);
      await muatDataPinjaman();
      setPesanError(
        'Pinjaman baru diblokir: warga masih memiliki pinjaman sebelumnya yang belum lunas.'
      );
      return;
    }

    // 1. Simpan header pinjaman
    const { data: pinjamanBaru, error: errPinjaman } = await supabase
      .from('pinjaman')
      .insert([
        {
          warga_id: wargaId,
          tanggal_pinjam: tanggalPinjam,
          nominal_pinjaman: rincian.pokok,
          tenor: rincian.tenor,
          potongan_jasa_awal: rincian.potonganJasaAwal,
          nominal_cair: rincian.nominalCair,
          cicilan_per_bulan: rincian.cicilanPerBulan,
          status: 'berjalan',
        },
      ])
      .select()
      .single();

    if (errPinjaman) {
      setMenyimpan(false);
      setPesanError(`Gagal menyimpan pinjaman: ${errPinjaman.message}`);
      return;
    }

    // 2. Generate jadwal cicilan bulanan otomatis
    const jadwalCicilan = buatJadwalCicilan({
      pinjamanId: pinjamanBaru.id,
      wargaId,
      tanggalPinjam,
      tenor: rincian.tenor,
      cicilanPerBulan: rincian.cicilanPerBulan,
    });

    const { error: errCicilan } = await supabase
      .from('cicilan')
      .insert(jadwalCicilan);

    setMenyimpan(false);

    if (errCicilan) {
      setPesanError(
        `Pinjaman tersimpan, tetapi jadwal cicilan gagal dibuat: ${errCicilan.message}`
      );
      return;
    }

    const namaWarga = daftarWarga.find((w) => w.id === wargaId)?.nama || 'Warga';

    setPesanSukses(
      `Pinjaman ${formatRupiah(rincian.pokok)} (${
        rincian.tenor
      }x cicilan) untuk ${namaWarga} berhasil dicatat. Nominal cair: ${formatRupiah(
        rincian.nominalCair
      )}, cicilan/bulan: ${formatRupiah(rincian.cicilanPerBulan)}.`
    );

    setNominalPinjamanText('');
    setWargaId('');
    await muatDataPinjaman();
    if (onDataBerubah) onDataBerubah();
  };

  const daftarOpsiTenor = Array.from({ length: maxTenor }, (_, idx) => idx + 1);
  const formTerkunciPinjamanAktif = Boolean(pinjamanAktifWargaTerpilih);

  return (
    <div className="space-y-6">
      {/* Notifikasi */}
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

      {/* Grid Utama: Form Input Pinjaman + Card Rincian Otomatis */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* CARD 1: FORM INPUT PINJAMAN */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <HandCoins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Form Input Pinjaman Warga
              </h2>
              <p className="text-xs text-slate-500">
                Tenor &lt; 3JT maks 5x • &ge; 3JT maks 10x • Wajib lunasi pinjaman lama dulu
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Tanggal Pinjam & Ketentuan Tenor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="tanggal-pinjam"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tanggal Pinjam{' '}
                  <span className="text-slate-400">(default hari ini)</span>
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="tanggal-pinjam"
                    type="date"
                    value={tanggalPinjam}
                    onChange={(e) => setTanggalPinjam(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ketentuan Tenor Aktif
                </label>
                <div className="h-[38px] px-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center text-xs text-slate-600">
                  {nominalPokok >= 3000000 ? (
                    <span>
                      Nominal &ge; Rp 3.000.000 &rarr; <strong>Maksimal 10x</strong>
                    </span>
                  ) : (
                    <span>
                      Nominal &lt; Rp 3.000.000 &rarr; <strong>Maksimal 5x</strong>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Filter RT, Search Nama & Pilih Warga */}
            <FilterWarga
              daftarWarga={daftarWarga}
              rtTerpilih={rtFilter}
              onChangeRt={setRtFilter}
              kataKunci={cariNama}
              onChangeKataKunci={setCariNama}
              wargaTerpilihId={wargaId}
              onChangeWargaTerpilih={(idBaru) => {
                setWargaId(idBaru);
                setPesanError('');
              }}
              tampilkanDropdownWarga={true}
              labelDropdownWarga="Pilih Warga Peminjam"
              wajibPilihWarga={true}
            />

            {/* Banner Blokir Jika Warga Masih Punya Pinjaman Berjalan */}
            {pinjamanAktifWargaTerpilih && (
              <div className="rounded-xl bg-amber-50 border border-amber-300/90 p-4 space-y-2">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                  <div className="text-xs text-amber-900 space-y-1">
                    <div className="font-semibold">
                      Pinjaman Sebelumnya Belum Lunas — Tidak Bisa Ajukan Pinjaman Baru
                    </div>
                    <p className="text-amber-800 leading-relaxed">
                      Pokok pinjaman berjalan:{' '}
                      <strong>{formatRupiah(pinjamanAktifWargaTerpilih.nominal_pinjaman)}</strong>{' '}
                      (tgl {formatTanggalIndo(pinjamanAktifWargaTerpilih.tanggal_pinjam)}) •
                      Sisa angsuran belum lunas:{' '}
                      <strong>{pinjamanAktifWargaTerpilih.jumlahBelumLunas} bulan</strong>{' '}
                      ({formatRupiah(pinjamanAktifWargaTerpilih.sisaNominalBelumLunas)}).
                    </p>
                  </div>
                </div>

                {onPindahMenu && (
                  <div className="pl-6">
                    <button
                      type="button"
                      onClick={() => onPindahMenu('cicilan')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 hover:underline"
                    >
                      <span>Buka Catatan Cicilan untuk melunasi</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Nominal Pinjaman (Format .) & Tenor */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nominal-pinjaman"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Nominal Pinjaman <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    Rp
                  </span>
                  <input
                    id="nominal-pinjaman"
                    type="text"
                    inputMode="numeric"
                    value={nominalPinjamanText}
                    onChange={handleNominalChange}
                    disabled={formTerkunciPinjamanAktif}
                    placeholder="Contoh: 2.500.000"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 pl-8 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Otomatis diformat dengan titik ribuan (contoh: 3.000.000)
                </p>
              </div>

              <div>
                <label
                  htmlFor="tenor-pinjaman"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Pilih Tenor (Maks {maxTenor}x){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  id="tenor-pinjaman"
                  value={tenorEfektif}
                  onChange={(e) => setTenor(Number(e.target.value))}
                  disabled={formTerkunciPinjamanAktif}
                  className="w-full rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 px-3 py-2 text-sm font-medium text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                >
                  {daftarOpsiTenor.map((bulanTenor) => (
                    <option key={bulanTenor} value={bulanTenor}>
                      {bulanTenor} Bulan ({bulanTenor}x cicilan) — Jasa{' '}
                      {persenJasaPerTenor * bulanTenor}%
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Jasa di awal = {persenJasaPerTenor}% &times; {tenorEfektif} tenor ={' '}
                  <strong>{rincian.totalPersenJasa}%</strong>
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={menyimpan || formTerkunciPinjamanAktif}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-medium px-4 py-2.5 transition shadow-sm"
              >
                {formTerkunciPinjamanAktif ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Tidak Bisa Ajukan (Pinjaman Sebelumnya Belum Lunas)</span>
                  </>
                ) : (
                  <>
                    <HandCoins className="w-4 h-4" />
                    <span>
                      {menyimpan
                        ? 'Menyimpan Pinjaman & Jadwal Cicilan...'
                        : 'Simpan Pinjaman'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* CARD 2: RINCIAN OTOMATIS PINJAMAN */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Rincian Otomatis Pinjaman
              </h2>
              <p className="text-xs text-slate-500">
                Jasa {persenJasaPerTenor}%/tenor dipotong di awal • Cicilan dari pokok utuh
              </p>
            </div>
          </div>

          <div className="p-5 space-y-3.5">
            <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
              <span className="text-slate-600">Nominal Pinjaman (Pokok)</span>
              <span className="font-semibold text-slate-900">
                {formatRupiah(rincian.pokok)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
              <div>
                <div className="text-slate-600">Bunga / Jasa Pinjaman di Awal</div>
                <div className="text-[11px] text-slate-400">
                  {persenJasaPerTenor}% &times; {rincian.tenor} tenor (
                  {rincian.totalPersenJasa}% dari pokok)
                </div>
              </div>
              <span className="font-semibold text-amber-700">
                - {formatRupiah(rincian.potonganJasaAwal)}
              </span>
            </div>

            <div className="rounded-xl bg-brand-50/80 border border-brand-200/80 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-brand-700">
                  Nominal yang Cair (Diterima Warga)
                </div>
                <div className="text-[11px] text-brand-600/80 mt-0.5">
                  Pokok dikurangi potongan jasa awal
                </div>
              </div>
              <div className="text-lg font-bold text-brand-800">
                {formatRupiah(rincian.nominalCair)}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/90 p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-700">
                  Cicilan per Bulan ({rincian.tenor}x)
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {formatRupiah(rincian.pokok)} &divide; {rincian.tenor} bulan (pokok
                  utuh)
                </div>
              </div>
              <div className="text-lg font-bold text-slate-900">
                {formatRupiah(rincian.cicilanPerBulan)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* CARD RIWAYAT PINJAMAN TERBARU */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Pinjaman Terakhir Diinput
            </h3>
            <p className="text-xs text-slate-500">
              Menampilkan 6 pengajuan pinjaman terbaru beserta status pelunasannya
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {riwayatPinjamanTerbaru.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Belum ada data pinjaman yang tercatat.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Warga</th>
                  <th className="py-3 px-4 text-right">Pinjaman</th>
                  <th className="py-3 px-4 text-center">Tenor</th>
                  <th className="py-3 px-4 text-right">Jasa Awal</th>
                  <th className="py-3 px-4 text-right">Nominal Cair</th>
                  <th className="py-3 px-4 text-right">Cicilan / Bln</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {riwayatPinjamanTerbaru.map((item) => {
                  const bulanLabel =
                    NAMA_BULAN[
                      new Date(`${item.tanggal_pinjam}T00:00:00`).getMonth()
                    ] || '';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(item.tanggal_pinjam)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {item.warga?.nama || '-'}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          (RT {item.warga?.rt || '-'})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-800 whitespace-nowrap">
                        {formatRupiah(item.nominal_pinjaman)}
                      </td>
                      <td className="py-3 px-4 text-center text-xs font-medium text-slate-700 whitespace-nowrap">
                        {item.tenor}x ({bulanLabel})
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-amber-700 whitespace-nowrap">
                        {formatRupiah(item.potongan_jasa_awal)}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-brand-700 whitespace-nowrap">
                        {formatRupiah(item.nominal_cair)}
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-900 whitespace-nowrap">
                        {formatRupiah(item.cicilan_per_bulan)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            item.status === 'lunas'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {item.status === 'lunas' ? 'Lunas' : 'Berjalan'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}