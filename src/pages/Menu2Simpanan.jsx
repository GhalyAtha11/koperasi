import { useEffect, useState } from 'react';
import {
  PiggyBank,
  Coins,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ArrowDownLeft,
  ArrowUpRight,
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

export default function Menu2Simpanan({ refreshKey, onDataBerubah }) {
  const hariIni = new Date();
  const tahunSekarang = hariIni.getFullYear();
  const bulanSekarang = hariIni.getMonth() + 1;

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [memuatWarga, setMemuatWarga] = useState(true);

  // --- STATE CARD 1: SIMPANAN WAJIB ---
  const [tanggalWajib, setTanggalWajib] = useState(() => getTanggalHariIni());
  const [bulanWajib, setBulanWajib] = useState(String(bulanSekarang));
  const [tahunWajib, setTahunWajib] = useState(String(tahunSekarang));
  const [rtWajib, setRtWajib] = useState('');
  const [cariWajib, setCariWajib] = useState('');
  const [wargaWajibId, setWargaWajibId] = useState('');
  const [nominalWajibText, setNominalWajibText] = useState('30.000');
  const [menyimpanWajib, setMenyimpanWajib] = useState(false);
  const [riwayatWajibTerakhir, setRiwayatWajibTerakhir] = useState([]);

  // --- STATE CARD 2: SIMPANAN SUKARELA ---
  const [tanggalSukarela, setTanggalSukarela] = useState(() => getTanggalHariIni());
  const [jenisSukarela, setJenisSukarela] = useState('masuk'); // 'masuk' | 'keluar'
  const [rtSukarela, setRtSukarela] = useState('');
  const [cariSukarela, setCariSukarela] = useState('');
  const [wargaSukarelaId, setWargaSukarelaId] = useState('');
  const [nominalSukarelaText, setNominalSukarelaText] = useState('');
  const [keteranganSukarela, setKeteranganSukarela] = useState('');
  const [menyimpanSukarela, setMenyimpanSukarela] = useState(false);
  const [riwayatSukarelaTerakhir, setRiwayatSukarelaTerakhir] = useState([]);

  // Notifikasi
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatDataAwal() {
    setMemuatWarga(true);
    const [resWarga, resWajib, resSukarela] = await Promise.all([
      supabase.from('warga').select('*').order('nama', { ascending: true }),
      supabase
        .from('simpanan_wajib')
        .select('*, warga(nama, rt)')
        .order('dibuat_pada', { ascending: false })
        .limit(5),
      supabase
        .from('simpanan_sukarela')
        .select('*, warga(nama, rt)')
        .order('dibuat_pada', { ascending: false })
        .limit(5),
    ]);

    if (resWarga.error) {
      setPesanError(`Gagal memuat daftar warga: ${resWarga.error.message}`);
    } else {
      setDaftarWarga(resWarga.data || []);
    }

    if (!resWajib.error) {
      setRiwayatWajibTerakhir(resWajib.data || []);
    }

    if (!resSukarela.error) {
      setRiwayatSukarelaTerakhir(resSukarela.data || []);
    }

    setMemuatWarga(false);
  }

  useEffect(() => {
    muatDataAwal();
  }, [refreshKey]);

  const handleNominalWajibChange = (e) => {
    const angka = parseNominalTitik(e.target.value);
    setNominalWajibText(angka > 0 ? formatTitik(angka) : '');
  };

  const handleNominalSukarelaChange = (e) => {
    const angka = parseNominalTitik(e.target.value);
    setNominalSukarelaText(angka > 0 ? formatTitik(angka) : '');
  };

  // Submit Simpanan Wajib
  const handleSimpanWajib = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    const nominal = parseNominalTitik(nominalWajibText);
    const bulanAngka = Number(bulanWajib);
    const tahunAngka = Number(tahunWajib);

    if (!wargaWajibId) {
      setPesanError('Silakan pilih warga terlebih dahulu untuk Simpanan Wajib.');
      return;
    }
    if (!tanggalWajib) {
      setPesanError('Tanggal Simpanan Wajib wajib diisi.');
      return;
    }
    if (nominal <= 0) {
      setPesanError('Nominal Simpanan Wajib harus lebih dari 0.');
      return;
    }
    if (!tahunAngka || tahunAngka < 2000) {
      setPesanError('Tahun Simpanan Wajib tidak valid.');
      return;
    }

    setMenyimpanWajib(true);

    const { error } = await supabase.from('simpanan_wajib').insert([
      {
        warga_id: wargaWajibId,
        tanggal_bayar: tanggalWajib,
        bulan: bulanAngka,
        tahun: tahunAngka,
        nominal,
      },
    ]);

    setMenyimpanWajib(false);

    if (error) {
      setPesanError(`Gagal menyimpan Simpanan Wajib: ${error.message}`);
      return;
    }

    const namaWarga =
      daftarWarga.find((w) => w.id === wargaWajibId)?.nama || 'Warga';

    setPesanSukses(
      `Simpanan Wajib ${formatRupiah(nominal)} untuk ${namaWarga} (${NAMA_BULAN[bulanAngka - 1]} ${tahunAngka}) berhasil dicatat.`
    );

    setNominalWajibText('30.000');
    await muatDataAwal();
    if (onDataBerubah) onDataBerubah();
  };

  // Submit Simpanan Sukarela
  const handleSimpanSukarela = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    const nominal = parseNominalTitik(nominalSukarelaText);

    if (!wargaSukarelaId) {
      setPesanError('Silakan pilih warga terlebih dahulu untuk Simpanan Sukarela.');
      return;
    }
    if (!tanggalSukarela) {
      setPesanError('Tanggal Simpanan Sukarela wajib diisi.');
      return;
    }
    if (nominal <= 0) {
      setPesanError('Nominal Simpanan Sukarela harus lebih dari 0.');
      return;
    }

    setMenyimpanSukarela(true);

    const { error } = await supabase.from('simpanan_sukarela').insert([
      {
        warga_id: wargaSukarelaId,
        tanggal: tanggalSukarela,
        jenis: jenisSukarela,
        nominal,
        keterangan: keteranganSukarela.trim() || null,
      },
    ]);

    setMenyimpanSukarela(false);

    if (error) {
      setPesanError(`Gagal menyimpan Simpanan Sukarela: ${error.message}`);
      return;
    }

    const namaWarga =
      daftarWarga.find((w) => w.id === wargaSukarelaId)?.nama || 'Warga';
    const labelJenis = jenisSukarela === 'masuk' ? 'Uang Masuk' : 'Uang Keluar';

    setPesanSukses(
      `Simpanan Sukarela (${labelJenis}) sebesar ${formatRupiah(nominal)} untuk ${namaWarga} berhasil dicatat.`
    );

    setNominalSukarelaText('');
    setKeteranganSukarela('');
    await muatDataAwal();
    if (onDataBerubah) onDataBerubah();
  };

  const opsiTahun = [tahunSekarang - 1, tahunSekarang, tahunSekarang + 1];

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

      {!memuatWarga && daftarWarga.length === 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          Belum ada data warga terdaftar. Silakan input data warga terlebih dahulu di{' '}
          <strong>Menu 1 (Input Data Warga)</strong>.
        </div>
      )}

      {/* 2 CARD TERPISAH DALAM 1 MENU */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* ======================================================
            CARD 1: INPUT SIMPANAN WAJIB
           ====================================================== */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Card 1 — Input Simpanan Wajib
              </h2>
              <p className="text-xs text-slate-500">
                Setoran rutin bulanan warga (default Rp 30.000)
              </p>
            </div>
          </div>

          <form onSubmit={handleSimpanWajib} className="p-5 space-y-4">
            {/* Tanggal & Periode Bulan/Tahun */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="tanggal-wajib"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tanggal Input
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="tanggal-wajib"
                    type="date"
                    value={tanggalWajib}
                    onChange={(e) => setTanggalWajib(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-2.5 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bulan-wajib"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Bulan Tagihan
                </label>
                <select
                  id="bulan-wajib"
                  value={bulanWajib}
                  onChange={(e) => setBulanWajib(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                >
                  {NAMA_BULAN.map((namaBulan, idx) => (
                    <option key={namaBulan} value={idx + 1}>
                      {idx + 1} - {namaBulan}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="tahun-wajib"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tahun Tagihan
                </label>
                <select
                  id="tahun-wajib"
                  value={tahunWajib}
                  onChange={(e) => setTahunWajib(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                >
                  {opsiTahun.map((thn) => (
                    <option key={thn} value={thn}>
                      {thn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Filter RT, Search Nama & Pilih Warga */}
            <FilterWarga
              daftarWarga={daftarWarga}
              rtTerpilih={rtWajib}
              onChangeRt={setRtWajib}
              kataKunci={cariWajib}
              onChangeKataKunci={setCariWajib}
              wargaTerpilihId={wargaWajibId}
              onChangeWargaTerpilih={setWargaWajibId}
              tampilkanDropdownWarga={true}
              labelDropdownWarga="Pilih Warga"
              wajibPilihWarga={true}
            />

            {/* Input Nominal Simpanan Wajib */}
            <div>
              <label
                htmlFor="nominal-wajib"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Nominal Simpanan Wajib{' '}
                <span className="text-slate-400">(default 30.000, fleksibel diganti)</span>
              </label>
              <div className="relative">
                <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  Rp
                </span>
                <input
                  id="nominal-wajib"
                  type="text"
                  inputMode="numeric"
                  value={nominalWajibText}
                  onChange={handleNominalWajibChange}
                  placeholder="30.000"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-medium text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={menyimpanWajib}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 transition shadow-sm"
            >
              <PiggyBank className="w-4 h-4" />
              {menyimpanWajib ? 'Menyimpan...' : 'Simpan Simpanan Wajib'}
            </button>
          </form>

          {/* Riwayat Singkat 5 Transaksi Wajib Terakhir */}
          <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              5 Simpanan Wajib Terakhir
            </div>
            {riwayatWajibTerakhir.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada transaksi simpanan wajib.</p>
            ) : (
              <div className="space-y-1.5">
                {riwayatWajibTerakhir.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-xs text-slate-700 py-1 border-b border-slate-100 last:border-b-0"
                  >
                    <div className="truncate pr-2">
                      <span className="font-medium text-slate-900">
                        {item.warga?.nama || '-'}
                      </span>{' '}
                      <span className="text-slate-400">
                        (RT {item.warga?.rt || '-'}) • {NAMA_BULAN[(item.bulan || 1) - 1]} {item.tahun}
                      </span>
                    </div>
                    <span className="font-medium text-brand-700 whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ======================================================
            CARD 2: INPUT SIMPANAN SUKARELA
           ====================================================== */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Card 2 — Input Simpanan Sukarela
              </h2>
              <p className="text-xs text-slate-500">
                Setoran atau penarikan bebas nominal warga
              </p>
            </div>
          </div>

          <form onSubmit={handleSimpanSukarela} className="p-5 space-y-4">
            {/* Tanggal Input & Jenis Transaksi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tanggal-sukarela"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Tanggal Input <span className="text-slate-400">(default hari ini)</span>
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="tanggal-sukarela"
                    type="date"
                    value={tanggalSukarela}
                    onChange={(e) => setTanggalSukarela(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis Mutasi
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setJenisSukarela('masuk')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      jenisSukarela === 'masuk'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    Uang Masuk
                  </button>
                  <button
                    type="button"
                    onClick={() => setJenisSukarela('keluar')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      jenisSukarela === 'keluar'
                        ? 'bg-amber-50 border-amber-300 text-amber-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Uang Keluar
                  </button>
                </div>
              </div>
            </div>

            {/* Filter RT, Search Nama & Pilih Warga */}
            <FilterWarga
              daftarWarga={daftarWarga}
              rtTerpilih={rtSukarela}
              onChangeRt={setRtSukarela}
              kataKunci={cariSukarela}
              onChangeKataKunci={setCariSukarela}
              wargaTerpilihId={wargaSukarelaId}
              onChangeWargaTerpilih={setWargaSukarelaId}
              tampilkanDropdownWarga={true}
              labelDropdownWarga="Pilih Warga"
              wajibPilihWarga={true}
            />

            {/* Input Nominal Bebas */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="nominal-sukarela"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Nominal Simpanan Sukarela <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    Rp
                  </span>
                  <input
                    id="nominal-sukarela"
                    type="text"
                    inputMode="numeric"
                    value={nominalSukarelaText}
                    onChange={handleNominalSukarelaChange}
                    placeholder="Contoh: 250.000"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="keterangan-sukarela"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Keterangan <span className="text-slate-400">(opsional)</span>
                </label>
                <input
                  id="keterangan-sukarela"
                  type="text"
                  value={keteranganSukarela}
                  onChange={(e) => setKeteranganSukarela(e.target.value)}
                  placeholder="Contoh: Tabungan lebaran"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={menyimpanSukarela}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 transition shadow-sm"
            >
              <Coins className="w-4 h-4" />
              {menyimpanSukarela ? 'Menyimpan...' : 'Simpan Simpanan Sukarela'}
            </button>
          </form>

          {/* Riwayat Singkat 5 Transaksi Sukarela Terakhir */}
          <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              5 Simpanan Sukarela Terakhir
            </div>
            {riwayatSukarelaTerakhir.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada transaksi simpanan sukarela.</p>
            ) : (
              <div className="space-y-1.5">
                {riwayatSukarelaTerakhir.map((item) => {
                  const adalahMasuk = item.jenis === 'masuk';
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs text-slate-700 py-1 border-b border-slate-100 last:border-b-0"
                    >
                      <div className="truncate pr-2">
                        <span className="font-medium text-slate-900">
                          {item.warga?.nama || '-'}
                        </span>{' '}
                        <span className="text-slate-400">
                          (RT {item.warga?.rt || '-'}) • {formatTanggalIndo(item.tanggal)}
                        </span>
                      </div>
                      <span
                        className={`font-medium whitespace-nowrap ${
                          adalahMasuk ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {adalahMasuk ? '+' : '-'} {formatRupiah(item.nominal)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}