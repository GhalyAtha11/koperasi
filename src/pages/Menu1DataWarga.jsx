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

  const [defaultPokok, setDefaultPokok] = useState(100000);

  const [nama, setNama] = useState('');
  const [rt, setRt] = useState('1');
  const [simpananPokokText, setSimpananPokokText] = useState('100.000');

  const [filterRt, setFilterRt] = useState('');
  const [kataKunci, setKataKunci] = useState('');

  const [konfirmasiReset, setKonfirmasiReset] = useState('');
  const [sedangReset, setSedangReset] = useState(false);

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
      setPesanError(`Gagal memuat data: ${resWarga.error.message}`);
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
      setPesanError('RT harus 1 sampai 6.');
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
      setPesanError(`Gagal menyimpan: ${error.message}`);
      return;
    }

    setPesanSukses(
      `${data.nama} (RT ${data.rt}) tersimpan • Pokok ${formatRupiah(
        data.simpanan_pokok
      )}`
    );
    setNama('');
    setSimpananPokokText(formatTitik(defaultPokok));
    await muatPengaturanDanWarga();
    if (onDataBerubah) onDataBerubah();
  };

  const handleResetData = async (mode) => {
    setPesanError('');
    setPesanSukses('');

    if (konfirmasiReset.trim().toUpperCase() !== 'RESET') {
      setPesanError('Ketik RESET terlebih dahulu.');
      return;
    }

    setSedangReset(true);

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
      setPesanError(`Gagal reset: ${errorPertama.message}`);
      return;
    }

    setKonfirmasiReset('');
    setPesanSukses(
      mode === 'semua'
        ? 'Semua data warga dan transaksi dikosongkan.'
        : 'Semua data transaksi dikosongkan.'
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

      {/* FORM INPUT WARGA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tambah Warga
            </h2>
          </div>

          <div className="text-xs text-slate-500">
            Total Pokok:{' '}
            <strong className="text-indigo-700 font-semibold angka-tabular">
              {formatRupiah(totalSimpananPokok)}
            </strong>
          </div>
        </div>

        <form
          onSubmit={handleTambahWarga}
          className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-5">
            <label
              htmlFor="nama-warga"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Nama
            </label>
            <input
              id="nama-warga"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama warga"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="rt-warga"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              RT
            </label>
            <select
              id="rt-warga"
              value={rt}
              onChange={(e) => setRt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={menyimpan}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-medium px-4 py-2 transition shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>{menyimpan ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* DAFTAR WARGA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              Daftar Warga ({wargaTersaring.length})
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="Filter RT"
              value={filterRt}
              onChange={(e) => setFilterRt(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Semua RT</option>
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
                placeholder="Cari nama..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : wargaTersaring.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada data warga.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4 w-12">No</th>
                  <th className="py-2.5 px-4">Nama</th>
                  <th className="py-2.5 px-4 w-24">RT</th>
                  <th className="py-2.5 px-4 text-right w-40">Simpanan Pokok</th>
                  <th className="py-2.5 px-4 text-center w-28">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {wargaTersaring.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-4 text-xs text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {w.nama}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        RT {w.rt}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-slate-900">
                      {formatRupiah(w.simpanan_pokok)}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80">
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

      {/* RESET DATA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center">
            <RotateCcw className="w-4 h-4" />
          </div>
          <h3 className="text-sm font-semibold text-slate-900">Reset Data</h3>
        </div>

        <div className="p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="w-full sm:max-w-xs">
            <label
              htmlFor="konfirmasi-reset"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Ketik <span className="font-bold text-rose-700">RESET</span>
            </label>
            <input
              id="konfirmasi-reset"
              type="text"
              value={konfirmasiReset}
              onChange={(e) => setKonfirmasiReset(e.target.value)}
              placeholder="RESET"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={sedangReset || !resetTerbuka}
              onClick={() => handleResetData('transaksi')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-amber-900 text-xs font-medium px-3.5 py-2 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{sedangReset ? 'Memproses...' : 'Reset Transaksi'}</span>
            </button>

            <button
              type="button"
              disabled={sedangReset || !resetTerbuka}
              onClick={() => handleResetData('semua')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-medium px-3.5 py-2 transition shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{sedangReset ? 'Mengosongkan...' : 'Reset Semua'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}