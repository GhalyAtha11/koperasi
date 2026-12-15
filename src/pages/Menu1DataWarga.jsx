import { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Users,
  Search,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  formatRupiah,
  formatTitik,
  parseNominalTitik,
} from '../utils/format';

const DAFTAR_RT = [1, 2, 3, 4, 5, 6];

export default function Menu1DataWarga({ refreshKey, onDataBerubah }) {
  const [daftarWarga, setDaftarWarga] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  // Default simpanan pokok dari pengaturan_koperasi (fallback 100.000)
  const [defaultPokok, setDefaultPokok] = useState(100000);

  // State form input warga baru
  const [nama, setNama] = useState('');
  const [rt, setRt] = useState('1');
  const [simpananPokokText, setSimpananPokokText] = useState('100.000');

  // State filter daftar warga
  const [filterRt, setFilterRt] = useState('');
  const [kataKunci, setKataKunci] = useState('');

  // State reset / kosongkan data
  const [konfirmasiReset, setKonfirmasiReset] = useState('');
  const [sedangReset, setSedangReset] = useState(false);

  // Notifikasi
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatPengaturanDanWarga() {
    setLoading(true);
    setPesanError('');

    const [resPengaturan, resWarga] = await Promise.all([
      supabase
        .from('pengaturan_koperasi')
        .select('simpanan_pokok_default')
        .limit(1)
        .single(),
      supabase
        .from('warga')
        .select('*')
        .order('rt', { ascending: true })
        .order('nama', { ascending: true }),
    ]);

    if (!resPengaturan.error && resPengaturan.data?.simpanan_pokok_default != null) {
      const nilaiDefault = Number(resPengaturan.data.simpanan_pokok_default);
      setDefaultPokok(nilaiDefault);
      setSimpananPokokText((prev) => (prev === '' ? formatTitik(nilaiDefault) : prev));
    }

    if (resWarga.error) {
      setPesanError(`Gagal memuat data warga: ${resWarga.error.message}`);
    } else {
      setDaftarWarga(resWarga.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatPengaturanDanWarga();
  }, [refreshKey]);

  const handlePokokChange = (e) => {
    const angka = parseNominalTitik(e.target.value);
    setSimpananPokokText(angka > 0 ? formatTitik(angka) : '');
  };

  const handleTambahWarga = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    const namaBersih = nama.trim();
    const rtAngka = Number(rt);
    const pokokAngka = parseNominalTitik(simpananPokokText);

    if (!namaBersih) {
      setPesanError('Nama warga wajib diisi.');
      return;
    }

    if (!DAFTAR_RT.includes(rtAngka)) {
      setPesanError('RT harus berada di antara 1 sampai 6.');
      return;
    }

    setMenyimpan(true);

    const { data, error } = await supabase
      .from('warga')
      .insert([
        {
          nama: namaBersih,
          rt: rtAngka,
          simpanan_pokok: pokokAngka,
          status_aktif: true,
        },
      ])
      .select()
      .single();

    setMenyimpan(false);

    if (error) {
      setPesanError(`Gagal menyimpan warga: ${error.message}`);
      return;
    }

    setPesanSukses(
      `Warga "${data.nama}" (RT ${data.rt}) berhasil ditambahkan dengan simpanan pokok ${formatRupiah(
        data.simpanan_pokok
      )}.`
    );
    setNama('');
    setSimpananPokokText(formatTitik(defaultPokok));
    await muatPengaturanDanWarga();
    if (onDataBerubah) onDataBerubah();
  };

  const handleResetData = async (mode) => {
    // mode: 'transaksi' | 'semua'
    setPesanError('');
    setPesanSukses('');

    if (konfirmasiReset.trim().toUpperCase() !== 'RESET') {
      setPesanError(
        'Ketik kata RESET terlebih dahulu untuk mengonfirmasi penghapusan data.'
      );
      return;
    }

    setSedangReset(true);

    // Urutan hapus memperhatikan foreign key:
    // cicilan -> pinjaman -> simpanan_wajib -> simpanan_sukarela -> kas_denda -> warga
    const langkahHapus = [
      supabase.from('cicilan').delete().not('id', 'is', null),
      supabase.from('pinjaman').delete().not('id', 'is', null),
      supabase.from('simpanan_wajib').delete().not('id', 'is', null),
      supabase.from('simpanan_sukarela').delete().not('id', 'is', null),
      supabase.from('kas_denda').delete().not('id', 'is', null),
    ];

    if (mode === 'semua') {
      langkahHapus.push(supabase.from('warga').delete().not('id', 'is', null));
    }

    const hasil = await Promise.all(langkahHapus);
    setSedangReset(false);

    const errorPertama = hasil.find((res) => res.error)?.error;
    if (errorPertama) {
      setPesanError(`Gagal mereset data: ${errorPertama.message}`);
      return;
    }

    setKonfirmasiReset('');
    setPesanSukses(
      mode === 'semua'
        ? 'Seluruh data warga dan transaksi berhasil dikosongkan. Sistem siap diisi data asli.'
        : 'Seluruh data transaksi (simpanan, pinjaman, cicilan, denda) berhasil dikosongkan. Data warga tetap tersimpan.'
    );

    await muatPengaturanDanWarga();
    if (onDataBerubah) onDataBerubah();
  };

  const wargaTersaring = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return daftarWarga.filter((w) => {
      const cocokRt = filterRt === '' || Number(w.rt) === Number(filterRt);
      const cocokNama = !q || w.nama.toLowerCase().includes(q);
      return cocokRt && cocokNama;
    });
  }, [daftarWarga, filterRt, kataKunci]);

  const totalSimpananPokok = useMemo(() => {
    return wargaTersaring.reduce(
      (sum, w) => sum + (Number(w.simpanan_pokok) || 0),
      0
    );
  }, [wargaTersaring]);

  const resetTerbuka = konfirmasiReset.trim().toUpperCase() === 'RESET';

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

      {/* CARD 1: FORM INPUT WARGA BARU */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tambah Data Warga Baru
            </h2>
            <p className="text-xs text-slate-500">
              Simpanan pokok default {formatRupiah(defaultPokok)} (bisa disesuaikan saat input)
            </p>
          </div>
        </div>

        <form
          onSubmit={handleTambahWarga}
          className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-5">
            <label
              htmlFor="nama-warga"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Nama Lengkap Warga <span className="text-rose-500">*</span>
            </label>
            <input
              id="nama-warga"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="rt-warga"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              RT <span className="text-rose-500">*</span>
            </label>
            <select
              id="rt-warga"
              value={rt}
              onChange={(e) => setRt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            >
              {DAFTAR_RT.map((noRt) => (
                <option key={noRt} value={noRt}>
                  RT {noRt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="pokok-warga"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Simpanan Pokok
            </label>
            <div className="relative">
              <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                Rp
              </span>
              <input
                id="pokok-warga"
                type="text"
                inputMode="numeric"
                value={simpananPokokText}
                onChange={handlePokokChange}
                placeholder="100.000"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={menyimpan}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:bg-brand-400 text-white text-sm font-medium px-4 py-2 transition shadow-xs"
            >
              <UserPlus className="w-4 h-4" />
              <span>{menyimpan ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* CARD 2: DAFTAR WARGA TERDAFTAR */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daftar Warga Terdaftar ({wargaTersaring.length} orang)
              </h3>
              <p className="text-xs text-slate-500">
                Total simpanan pokok tampil:{' '}
                <strong className="text-slate-700">
                  {formatRupiah(totalSimpananPokok)}
                </strong>
              </p>
            </div>
          </div>

          {/* Filter RT & Pencarian Nama */}
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <select
              aria-label="Filter RT"
              value={filterRt}
              onChange={(e) => setFilterRt(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-700 focus:border-brand-500 focus:outline-none"
            >
              <option value="">Semua RT (1–6)</option>
              {DAFTAR_RT.map((noRt) => (
                <option key={noRt} value={noRt}>
                  RT {noRt}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={kataKunci}
                onChange={(e) => setKataKunci(e.target.value)}
                placeholder="Cari nama warga..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Memuat data warga...
            </div>
          ) : wargaTersaring.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada data warga yang sesuai dengan filter.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 w-12">No</th>
                  <th className="py-3 px-4">Nama Warga</th>
                  <th className="py-3 px-4">RT</th>
                  <th className="py-3 px-4 text-right">Simpanan Pokok</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {wargaTersaring.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 text-xs text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {w.nama}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        RT {w.rt}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-800">
                      {formatRupiah(w.simpanan_pokok)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-50 text-brand-700 border border-brand-200/70">
                        {w.status_aktif === false ? 'Nonaktif' : 'Aktif'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* CARD 3: RESET / KOSONGKAN DATA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
            <RotateCcw className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Reset / Kosongkan Data
            </h3>
            <p className="text-xs text-slate-500">
              Gunakan untuk membersihkan data dummy/trial sebelum memasukkan data pembukuan asli
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="max-w-sm">
            <label
              htmlFor="konfirmasi-reset"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Ketik <span className="font-bold text-rose-700">RESET</span> untuk mengaktifkan tombol hapus
            </label>
            <input
              id="konfirmasi-reset"
              type="text"
              value={konfirmasiReset}
              onChange={(e) => setKonfirmasiReset(e.target.value)}
              placeholder="Ketik RESET"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={sedangReset || !resetTerbuka}
              onClick={() => handleResetData('transaksi')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-amber-900 text-xs font-medium px-4 py-2.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {sedangReset ? 'Memproses...' : 'Kosongkan Transaksi Saja'}
              </span>
            </button>

            <button
              type="button"
              disabled={sedangReset || !resetTerbuka}
              onClick={() => handleResetData('semua')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-medium px-4 py-2.5 transition shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {sedangReset
                  ? 'Mengosongkan...'
                  : 'Kosongkan Semua Data (Warga + Transaksi)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}