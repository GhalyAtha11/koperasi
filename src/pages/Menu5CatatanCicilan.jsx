import { useEffect, useMemo, useState } from 'react';
import {
  ReceiptText,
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

export default function Menu5CatatanCicilan({ refreshKey, onDataBerubah }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarPinjaman, setDaftarPinjaman] = useState([]);
  const [daftarCicilan, setDaftarCicilan] = useState([]);
  const [daftarDenda, setDaftarDenda] = useState([]);
  const [loading, setLoading] = useState(true);
  const [memproses, setMemproses] = useState(false);

  const [periodeTahun, setPeriodeTahun] = useState(String(tahunSekarang));
  const [rtFilter, setRtFilter] = useState('');
  const [cariNama, setCariNama] = useState('');
  const [wargaId, setWargaId] = useState('');

  const [dendaText, setDendaText] = useState('');
  const [pesanSukses, setPesanSukses] = useState('');
  const [pesanError, setPesanError] = useState('');

  async function muatDataCicilan() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resPinjaman, resCicilan, resDenda] = await Promise.all([
      supabase.from('warga').select('id, nama, rt').order('nama', { ascending: true }),
      supabase.from('pinjaman').select('*'),
      supabase.from('cicilan').select('*').order('angsuran_ke', { ascending: true }),
      supabase.from('kas_denda').select('*'),
    ]);

    const err =
      resWarga.error ||
      resPinjaman.error ||
      resCicilan.error ||
      resDenda.error;

    if (err) {
      setPesanError(`Gagal memuat data cicilan: ${err.message}`);
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarPinjaman(resPinjaman.data || []);
      setDaftarCicilan(resCicilan.data || []);
      setDaftarDenda(resDenda.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatDataCicilan();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarCicilan.forEach((c) => {
      if (c.tahun_tagihan) setThn.add(Number(c.tahun_tagihan));
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarCicilan, tahunSekarang]);

  const cicilanTersaring = useMemo(() => {
    const thnAngka = Number(periodeTahun) || tahunSekarang;

    return daftarCicilan
      .map((c) => {
        const warga = daftarWarga.find((w) => String(w.id) === String(c.warga_id));
        const pinjaman = daftarPinjaman.find(
          (p) => String(p.id) === String(c.pinjaman_id)
        );
        const dendaCicilan = daftarDenda
          .filter((d) => String(d.cicilan_id) === String(c.id))
          .reduce((sum, d) => sum + (Number(d.nominal) || 0), 0);

        return { ...c, warga, pinjaman, dendaCicilan };
      })
      .filter((item) => {
        if (!item.warga) return false;
        const cocokRt =
          rtFilter === '' || Number(item.warga.rt) === Number(rtFilter);
        const cocokNama =
          !cariNama.trim() ||
          item.warga.nama.toLowerCase().includes(cariNama.trim().toLowerCase());
        const cocokWarga =
          wargaId === '' || String(item.warga_id) === String(wargaId);
        const cocokTahun =
          !item.tahun_tagihan || Number(item.tahun_tagihan) === thnAngka;

        return cocokRt && cocokNama && cocokWarga && cocokTahun;
      });
  }, [
    daftarCicilan,
    daftarWarga,
    daftarPinjaman,
    daftarDenda,
    periodeTahun,
    tahunSekarang,
    rtFilter,
    cariNama,
    wargaId,
  ]);

  const ringkasan = useMemo(() => {
    const totalCicilan = cicilanTersaring.reduce(
      (sum, item) => sum + (Number(item.nominal_cicilan) || 0),
      0
    );
    const totalLunas = cicilanTersaring
      .filter((item) => item.status === 'lunas')
      .reduce((sum, item) => sum + (Number(item.nominal_cicilan) || 0), 0);
    const totalBelum = totalCicilan - totalLunas;
    const totalDenda = cicilanTersaring.reduce(
      (sum, item) => sum + (Number(item.dendaCicilan) || 0),
      0
    );

    return { totalCicilan, totalLunas, totalBelum, totalDenda };
  }, [cicilanTersaring]);

  const handleBayarCicilan = async (item) => {
    setPesanError('');
    setPesanSukses('');
    setMemproses(true);

    const dendaInput = parseNominalTitik(dendaText);
    const nominalBayar = Number(item.nominal_cicilan) || 0;
    const tglHariIni = new Date().toISOString().slice(0, 10);

    const { error: errUpdate } = await supabase
      .from('cicilan')
      .update({
        status: 'lunas',
        tanggal_bayar: tglHariIni,
      })
      .eq('id', item.id);

    if (errUpdate) {
      setMemproses(false);
      setPesanError(`Gagal memproses pembayaran: ${errUpdate.message}`);
      return;
    }

    if (dendaInput > 0) {
      await supabase.from('kas_denda').insert([
        {
          warga_id: item.warga_id,
          cicilan_id: item.id,
          tanggal: tglHariIni,
          nominal: dendaInput,
          keterangan: `Denda angsuran ke-${item.angsuran_ke} (${item.warga?.nama || ''})`,
        },
      ]);
    }

    const cicilanPinjaman = daftarCicilan.filter(
      (c) => String(c.pinjaman_id) === String(item.pinjaman_id)
    );
    const semuaLunas =
      cicilanPinjaman.length > 0 &&
      cicilanPinjaman.every((c) =>
        String(c.id) === String(item.id) ? true : c.status === 'lunas'
      );

    if (semuaLunas && item.pinjaman_id) {
      await supabase
        .from('pinjaman')
        .update({ status: 'lunas' })
        .eq('id', item.pinjaman_id);
    }

    setMemproses(false);
    setDendaText('');
    setPesanSukses(
      `Angsuran ke-${item.angsuran_ke} (${item.warga?.nama || ''}) sebesar ${formatRupiah(
        nominalBayar
      )} lunas${dendaInput > 0 ? ` + denda ${formatRupiah(dendaInput)}` : ''}.`
    );

    await muatDataCicilan();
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

      {/* RINGKASAN */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Terbayar</div>
          <div className="text-base font-bold text-slate-900 angka-tabular mt-0.5">
            {formatRupiah(ringkasan.totalLunas)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Belum Terbayar</div>
          <div className="text-base font-bold text-indigo-700 angka-tabular mt-0.5">
            {formatRupiah(ringkasan.totalBelum)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Kas Denda</div>
          <div className="text-base font-bold text-rose-700 angka-tabular mt-0.5">
            {formatRupiah(ringkasan.totalDenda)}
          </div>
        </div>
      </div>

      {/* FILTER & DENDA */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun
            </label>
            <select
              value={periodeTahun}
              onChange={(e) => setPeriodeTahun(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {opsiTahun.map((thn) => (
                <option key={thn} value={thn}>
                  {thn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Denda
            </label>
            <div className="relative">
              <span className="text-xs font-medium text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={dendaText}
                onChange={(e) => {
                  const n = parseNominalTitik(e.target.value);
                  setDendaText(n > 0 ? formatTitik(n) : '');
                }}
                placeholder="0"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <FilterWarga
              daftarWarga={daftarWarga}
              rtTerpilih={rtFilter}
              onChangeRt={setRtFilter}
              kataKunci={cariNama}
              onChangeKataKunci={setCariNama}
              wargaTerpilih={wargaId}
              onChangeWarga={setWargaId}
            />
          </div>
        </div>
      </div>

      {/* TABEL CICILAN */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <ReceiptText className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-semibold text-slate-900">
            Jadwal Cicilan ({cicilanTersaring.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Memuat...
            </div>
          ) : cicilanTersaring.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada data cicilan.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Nama</th>
                  <th className="py-2.5 px-3">RT</th>
                  <th className="py-2.5 px-3 text-center">Ke</th>
                  <th className="py-2.5 px-3">Tagihan</th>
                  <th className="py-2.5 px-3 text-right">Nominal</th>
                  <th className="py-2.5 px-3 text-right">Denda</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {cicilanTersaring.map((item) => {
                  const lunas = item.status === 'lunas';
                  const labelTagihan =
                    item.bulan_tagihan && item.tahun_tagihan
                      ? `${String(item.bulan_tagihan).padStart(2, '0')}/${item.tahun_tagihan}`
                      : item.tanggal_bayar || '-';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {item.warga?.nama || '-'}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                          RT {item.warga?.rt || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center angka-tabular">
                        {item.angsuran_ke}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 angka-tabular whitespace-nowrap">
                        {labelTagihan}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                        {formatRupiah(item.nominal_cicilan)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-rose-700 angka-tabular whitespace-nowrap">
                        {formatRupiah(item.dendaCicilan || 0)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            lunas
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              : 'bg-amber-50 text-amber-800 border-amber-200/80'
                          }`}
                        >
                          {lunas ? 'Lunas' : 'Belum'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {lunas ? (
                          <span className="text-xs text-slate-400">-</span>
                        ) : (
                          <button
                            type="button"
                            disabled={memproses}
                            onClick={() => handleBayarCicilan(item)}
                            className="rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white text-xs font-medium px-3 py-1.5 transition"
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
          )}
        </div>
      </div>
    </div>
  );
}