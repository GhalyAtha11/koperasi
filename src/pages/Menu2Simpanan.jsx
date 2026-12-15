import { useEffect, useMemo, useState } from 'react';
import {
  PiggyBank,
  Coins,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import FilterWarga from '../components/FilterWarga';
import {
  formatRupiah,
  formatTitik,
  parseNominalTitik,
} from '../utils/format';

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

export default function Menu2Simpanan({ refreshKey, onDataBerubah }) {
  const sekarang = new Date();
  const tahunSekarang = sekarang.getFullYear();
  const bulanSekarang = sekarang.getMonth() + 1;

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [defaultWajib, setDefaultWajib] = useState(30000);
  const [loading, setLoading] = useState(true);

  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');
  const [wargaId, setWargaId] = useState('');

  const [wajibBulan, setWajibBulan] = useState(String(bulanSekarang));
  const [wajibTahun, setWajibTahun] = useState(String(tahunSekarang));
  const [wajibNominalText, setWajibNominalText] = useState('30.000');
  const [simpanWajibLoading, setSimpanWajibLoading] = useState(false);

  const [sukarelaTanggal, setSukarelaTanggal] = useState(() =>
    sekarang.toISOString().slice(0, 10)
  );
  const [sukarelaJenis, setSukarelaJenis] = useState('setor');
  const [sukarelaNominalText, setSukarelaNominalText] = useState('');
  const [sukarelaKeterangan, setSukarelaKeterangan] = useState('');
  const [simpanSukarelaLoading, setSimpanSukarelaLoading] = useState(false);

  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatAwal() {
    setLoading(true);
    setPesanError('');

    const [resPengaturan, resWarga] = await Promise.all([
      supabase
        .from('pengaturan_koperasi')
        .select('simpanan_wajib_default')
        .limit(1)
        .single(),
      supabase
        .from('warga')
        .select('id, nama, rt, simpanan_pokok')
        .order('nama', { ascending: true }),
    ]);

    if (!resPengaturan.error && resPengaturan.data?.simpanan_wajib_default != null) {
      const nilai = Number(resPengaturan.data.simpanan_wajib_default);
      setDefaultWajib(nilai);
      setWajibNominalText(formatTitik(nilai));
    }

    if (resWarga.error) {
      setPesanError(`Gagal memuat warga: ${resWarga.error.message}`);
    } else {
      setDaftarWarga(resWarga.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatAwal();
  }, [refreshKey]);

  const wargaTerpilihObj = useMemo(
    () => daftarWarga.find((w) => String(w.id) === String(wargaId)) || null,
    [daftarWarga, wargaId]
  );

  const handleSimpanWajib = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    if (!wargaId) {
      setPesanError('Pilih warga terlebih dahulu.');
      return;
    }

    const nominal = parseNominalTitik(wajibNominalText);
    if (nominal <= 0) {
      setPesanError('Nominal simpanan wajib harus lebih dari 0.');
      return;
    }

    setSimpanWajibLoading(true);

    const { error } = await supabase.from('simpanan_wajib').insert([
      {
        warga_id: wargaId,
        bulan: Number(wajibBulan),
        tahun: Number(wajibTahun),
        nominal,
      },
    ]);

    setSimpanWajibLoading(false);

    if (error) {
      setPesanError(`Gagal menyimpan: ${error.message}`);
      return;
    }

    setPesanSukses(
      `Simpanan wajib ${wargaTerpilihObj?.nama || ''} (${
        NAMA_BULAN[Number(wajibBulan) - 1]
      } ${wajibTahun}) sebesar ${formatRupiah(nominal)} tersimpan.`
    );
    setWajibNominalText(formatTitik(defaultWajib));
    if (onDataBerubah) onDataBerubah();
  };

  const handleSimpanSukarela = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    if (!wargaId) {
      setPesanError('Pilih warga terlebih dahulu.');
      return;
    }

    const nominal = parseNominalTitik(sukarelaNominalText);
    if (nominal <= 0) {
      setPesanError('Nominal simpanan sukarela harus lebih dari 0.');
      return;
    }

    setSimpanSukarelaLoading(true);

    const { error } = await supabase.from('simpanan_sukarela').insert([
      {
        warga_id: wargaId,
        tanggal: sukarelaTanggal,
        jenis: sukarelaJenis,
        nominal,
        keterangan: sukarelaKeterangan.trim() || null,
      },
    ]);

    setSimpanSukarelaLoading(false);

    if (error) {
      setPesanError(`Gagal menyimpan: ${error.message}`);
      return;
    }

    setPesanSukses(
      `${sukarelaJenis === 'setor' ? 'Setoran' : 'Penarikan'} sukarela ${
        wargaTerpilihObj?.nama || ''
      } sebesar ${formatRupiah(nominal)} tersimpan.`
    );
    setSukarelaNominalText('');
    setSukarelaKeterangan('');
    if (onDataBerubah) onDataBerubah();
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

      {/* PILIH WARGA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Pilih Warga</h2>
          {wargaTerpilihObj && (
            <span className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-2.5 py-1 rounded-lg">
              {wargaTerpilihObj.nama} • RT {wargaTerpilihObj.rt} • Pokok:{' '}
              <strong className="angka-tabular">
                {formatRupiah(wargaTerpilihObj.simpanan_pokok)}
              </strong>
            </span>
          )}
        </div>

        {loading ? (
          <div className="text-sm text-slate-500 py-2">Memuat...</div>
        ) : (
          <FilterWarga
            daftarWarga={daftarWarga}
            rtTerpilih={rtFilter}
            onChangeRt={setRtFilter}
            kataKunci={cariNama}
            onChangeKataKunci={setCariNama}
            wargaTerpilih={wargaId}
            onChangeWarga={setWargaId}
          />
        )}
      </div>

      {/* GRID 2 KOLOM: SIMPANAN WAJIB & SIMPANAN SUKARELA */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* MENU 2: SIMPANAN WAJIB */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <PiggyBank className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              Simpanan Wajib (Menu 2)
            </h3>
          </div>

          <form onSubmit={handleSimpanWajib} className="p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bulan
                </label>
                <select
                  value={wajibBulan}
                  onChange={(e) => setWajibBulan(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {NAMA_BULAN.map((namaBln, idx) => (
                    <option key={namaBln} value={idx + 1}>
                      {idx + 1} - {namaBln}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tahun
                </label>
                <input
                  type="number"
                  value={wajibTahun}
                  onChange={(e) => setWajibTahun(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 angka-tabular focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal
              </label>
              <div className="relative">
                <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={wajibNominalText}
                  onChange={(e) => {
                    const n = parseNominalTitik(e.target.value);
                    setWajibNominalText(n > 0 ? formatTitik(n) : '');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={simpanWajibLoading}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-medium py-2.5 transition shadow-sm"
            >
              {simpanWajibLoading ? 'Menyimpan...' : 'Simpan Wajib'}
            </button>
          </form>
        </div>

        {/* MENU 3: SIMPANAN SUKARELA */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              Simpanan Sukarela (Menu 3)
            </h3>
          </div>

          <form onSubmit={handleSimpanSukarela} className="p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={sukarelaTanggal}
                  onChange={(e) => setSukarelaTanggal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis
                </label>
                <select
                  value={sukarelaJenis}
                  onChange={(e) => setSukarelaJenis(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="setor">Setor</option>
                  <option value="tarik">Tarik</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal
              </label>
              <div className="relative">
                <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={sukarelaNominalText}
                  onChange={(e) => {
                    const n = parseNominalTitik(e.target.value);
                    setSukarelaNominalText(n > 0 ? formatTitik(n) : '');
                  }}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Keterangan
              </label>
              <input
                type="text"
                value={sukarelaKeterangan}
                onChange={(e) => setSukarelaKeterangan(e.target.value)}
                placeholder="Opsional"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={simpanSukarelaLoading}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-medium py-2.5 transition shadow-sm"
            >
              {simpanSukarelaLoading ? 'Menyimpan...' : 'Simpan Sukarela'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}