import { useEffect, useMemo, useState } from 'react';
import {
  HandCoins,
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

export default function Menu4InputPinjaman({ refreshKey, onDataBerubah }) {
  const [daftarWarga, setDaftarWarga] = useState([]);
  const [pinjamanAktifWarga, setPinjamanAktifWarga] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');
  const [wargaId, setWargaId] = useState('');

  const [tanggalPinjam, setTanggalPinjam] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [nominalText, setNominalText] = useState('');
  const [tenor, setTenor] = useState('5');

  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatData() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resPinjaman] = await Promise.all([
      supabase.from('warga').select('id, nama, rt').order('nama', { ascending: true }),
      supabase.from('pinjaman').select('id, warga_id, status, nominal_pinjaman'),
    ]);

    if (resWarga.error || resPinjaman.error) {
      setPesanError(
        `Gagal memuat data: ${resWarga.error?.message || resPinjaman.error?.message}`
      );
    } else {
      setDaftarWarga(resWarga.data || []);
      setPinjamanAktifWarga(
        (resPinjaman.data || []).filter((p) => p.status === 'berjalan')
      );
    }

    setLoading(false);
  }

  useEffect(() => {
    muatData();
  }, [refreshKey]);

  const nominalPinjaman = parseNominalTitik(nominalText);
  const maxTenor = nominalPinjaman >= 3000000 ? 10 : 5;

  useEffect(() => {
    if (Number(tenor) > maxTenor) {
      setTenor(String(maxTenor));
    }
  }, [maxTenor, tenor]);

  const tenorAngka = Number(tenor) || 1;
  const jasaPotongan = Math.round(nominalPinjaman * 0.01 * tenorAngka);
  const danaDiterima = Math.max(0, nominalPinjaman - jasaPotongan);
  const cicilanPerBulan =
    tenorAngka > 0 ? Math.round(nominalPinjaman / tenorAngka) : 0;

  const punyaPinjamanAktif = useMemo(
    () => pinjamanAktifWarga.some((p) => String(p.warga_id) === String(wargaId)),
    [pinjamanAktifWarga, wargaId]
  );

  const handleAjukanPinjaman = async (e) => {
    e.preventDefault();
    setPesanSukses('');
    setPesanError('');

    if (!wargaId) {
      setPesanError('Pilih warga terlebih dahulu.');
      return;
    }

    if (punyaPinjamanAktif) {
      setPesanError('Warga masih memiliki pinjaman berjalan.');
      return;
    }

    if (nominalPinjaman <= 0) {
      setPesanError('Nominal pinjaman harus lebih dari 0.');
      return;
    }

    if (tenorAngka < 1 || tenorAngka > maxTenor) {
      setPesanError(`Tenor maksimal ${maxTenor} bulan.`);
      return;
    }

    setMenyimpan(true);

    const { data: pinjamanBaru, error: errPinjaman } = await supabase
      .from('pinjaman')
      .insert([
        {
          warga_id: wargaId,
          tanggal_pinjam: tanggalPinjam,
          nominal_pinjaman: nominalPinjaman,
          tenor: tenorAngka,
          potongan_jasa_awal: jasaPotongan,
          nominal_cair: danaDiterima,
          cicilan_per_bulan: cicilanPerBulan,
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

    const daftarCicilan = [];
    const tglDasar = new Date(`${tanggalPinjam}T00:00:00`);
    for (let i = 1; i <= tenorAngka; i++) {
      const tglTagihan = new Date(tglDasar);
      tglTagihan.setMonth(tglTagihan.getMonth() + i);
      daftarCicilan.push({
        pinjaman_id: pinjamanBaru.id,
        warga_id: wargaId,
        angsuran_ke: i,
        bulan_tagihan: tglTagihan.getMonth() + 1,
        tahun_tagihan: tglTagihan.getFullYear(),
        nominal_cicilan: cicilanPerBulan,
        status: 'belum',
      });
    }

    const { error: errCicilan } = await supabase
      .from('cicilan')
      .insert(daftarCicilan);

    setMenyimpan(false);

    if (errCicilan) {
      setPesanError(`Pinjaman tersimpan, jadwal cicilan gagal: ${errCicilan.message}`);
      return;
    }

    setPesanSukses(
      `Pinjaman ${formatRupiah(nominalPinjaman)} (${tenorAngka} bulan) berhasil dicatat.`
    );
    setNominalText('');
    await muatData();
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

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <HandCoins className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">Input Pinjaman</h2>
        </div>

        <form onSubmit={handleAjukanPinjaman} className="p-4 space-y-4">
          {loading ? (
            <div className="text-sm text-slate-500">Memuat...</div>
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

          {wargaId && punyaPinjamanAktif && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Warga ini masih memiliki pinjaman berjalan.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tanggal Pinjam
              </label>
              <input
                type="date"
                value={tanggalPinjam}
                onChange={(e) => setTanggalPinjam(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal Pinjaman
              </label>
              <div className="relative">
                <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={nominalText}
                  onChange={(e) => {
                    const n = parseNominalTitik(e.target.value);
                    setNominalText(n > 0 ? formatTitik(n) : '');
                  }}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tenor (Maks. {maxTenor} Bln)
              </label>
              <select
                value={tenor}
                onChange={(e) => setTenor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {Array.from({ length: maxTenor }, (_, i) => i + 1).map((bln) => (
                  <option key={bln} value={bln}>
                    {bln} Bulan
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Potongan Jasa</div>
              <div className="text-sm font-semibold text-slate-900 angka-tabular mt-0.5">
                {formatRupiah(jasaPotongan)}
              </div>
            </div>

            <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 px-3.5 py-2.5">
              <div className="text-[11px] text-indigo-700">Dana Diterima</div>
              <div className="text-sm font-bold text-indigo-900 angka-tabular mt-0.5">
                {formatRupiah(danaDiterima)}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Cicilan / Bulan</div>
              <div className="text-sm font-semibold text-slate-900 angka-tabular mt-0.5">
                {formatRupiah(cicilanPerBulan)}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={menyimpan || punyaPinjamanAktif}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-2.5 transition shadow-sm"
            >
              <HandCoins className="w-4 h-4" />
              <span>{menyimpan ? 'Menyimpan...' : 'Simpan Pinjaman'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}