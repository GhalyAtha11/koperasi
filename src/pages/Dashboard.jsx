import { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  PiggyBank,
  HandCoins,
  Percent,
  AlertCircle,
  RotateCcw,
  Clock,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatRupiah } from '../utils/format';

const DAFTAR_RT = [1, 2, 3, 4, 5, 6];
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

function formatTanggalSingkat(raw) {
  if (!raw) return '-';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export default function Dashboard({ refreshKey, onPindahMenu }) {
  const tahunSekarang = new Date().getFullYear();

  const [daftarWarga, setDaftarWarga] = useState([]);
  const [daftarWajib, setDaftarWajib] = useState([]);
  const [daftarSukarela, setDaftarSukarela] = useState([]);
  const [daftarPinjaman, setDaftarPinjaman] = useState([]);
  const [daftarCicilan, setDaftarCicilan] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  const [tahunFilter, setTahunFilter] = useState(String(tahunSekarang));
  const [rtFilter, setRtFilter] = useState('');

  async function muatDashboard() {
    setLoading(true);
    setPesanError('');

    const [resWarga, resWajib, resSukarela, resPinjaman, resCicilan] =
      await Promise.all([
        supabase.from('warga').select('*').order('nama', { ascending: true }),
        supabase.from('simpanan_wajib').select('*'),
        supabase.from('simpanan_sukarela').select('*'),
        supabase.from('pinjaman').select('*'),
        supabase.from('cicilan').select('*'),
      ]);

    const err =
      resWarga.error ||
      resWajib.error ||
      resSukarela.error ||
      resPinjaman.error ||
      resCicilan.error;

    if (err) {
      setPesanError(`Gagal memuat data dashboard: ${err.message}`);
    } else {
      setDaftarWarga(resWarga.data || []);
      setDaftarWajib(resWajib.data || []);
      setDaftarSukarela(resSukarela.data || []);
      setDaftarPinjaman(resPinjaman.data || []);
      setDaftarCicilan(resCicilan.data || []);
    }

    setLoading(false);
  }

  useEffect(() => {
    muatDashboard();
  }, [refreshKey]);

  const opsiTahun = useMemo(() => {
    const setThn = new Set([tahunSekarang - 1, tahunSekarang, tahunSekarang + 1]);
    daftarWajib.forEach((w) => {
      if (w.tahun) setThn.add(Number(w.tahun));
    });
    daftarSukarela.forEach((s) => {
      if (s.tanggal) {
        const d = new Date(s.tanggal);
        if (!Number.isNaN(d.getTime())) setThn.add(d.getFullYear());
      }
    });
    daftarCicilan.forEach((c) => {
      if (c.tahun) setThn.add(Number(c.tahun));
      if (c.tanggal) {
        const d = new Date(c.tanggal);
        if (!Number.isNaN(d.getTime())) setThn.add(d.getFullYear());
      }
    });
    return Array.from(setThn).sort((a, b) => a - b);
  }, [daftarWajib, daftarSukarela, daftarCicilan, tahunSekarang]);

  const metrikUtama = useMemo(() => {
    const thnTarget = Number(tahunFilter) || tahunSekarang;
    const rtTarget = rtFilter ? Number(rtFilter) : null;

    const wargaMap = new Map();
    daftarWarga.forEach((w) => wargaMap.set(String(w.id), w));

    const pinjamanMap = new Map();
    daftarPinjaman.forEach((p) => pinjamanMap.set(String(p.id), p));

    const wargaTersaring = daftarWarga.filter((w) =>
      !rtTarget ? true : Number(w.rt) === rtTarget
    );
    const wargaIdsTersaring = new Set(wargaTersaring.map((w) => String(w.id)));

    // 1. Total Simpanan Pokok + Simpanan Wajib (tahun terpilih)
    const totalPokok = wargaTersaring.reduce(
      (sum, w) => sum + (Number(w.simpanan_pokok) || 0),
      0
    );
    const totalWajibTahun = daftarWajib
      .filter(
        (sw) =>
          wargaIdsTersaring.has(String(sw.warga_id)) &&
          Number(sw.tahun) === thnTarget
      )
      .reduce((sum, sw) => sum + (Number(sw.nominal) || 0), 0);
    const totalPokokWajib = totalPokok + totalWajibTahun;

    // 2. Saldo Simpanan Sukarela Bersih (setor - tarik)
    const saldoSukarela = daftarSukarela
      .filter((s) => wargaIdsTersaring.has(String(s.warga_id)))
      .reduce((sum, s) => {
        const nom = Number(s.nominal) || 0;
        const jenis = String(s.jenis || '').toLowerCase();
        return jenis === 'tarik' ? sum - nom : sum + nom;
      }, 0);

    // 3. Pinjaman Berjalan (pokok pinjaman dikurangi pokok cicilan terbayar)
    const pokokCicilanPerPinjaman = new Map();
    daftarCicilan.forEach((c) => {
      const pid = String(c.pinjaman_id || '');
      if (!pid) return;
      const pokokBayar =
        Number(c.pokok) ||
        Number(c.bayar_pokok) ||
        Number(c.nominal_pokok) ||
        0;
      pokokCicilanPerPinjaman.set(
        pid,
        (pokokCicilanPerPinjaman.get(pid) || 0) + pokokBayar
      );
    });

    const sisaPinjamanBerjalan = daftarPinjaman
      .filter((p) => {
        const warga = wargaMap.get(String(p.warga_id || ''));
        const rtP = Number(warga?.rt || p.rt || 0);
        return !rtTarget ? true : rtP === rtTarget;
      })
      .reduce((sum, p) => {
        const pokokPinjam =
          Number(p.nominal_pinjaman) ||
          Number(p.jumlah_pinjaman) ||
          Number(p.pokok) ||
          Number(p.nominal) ||
          0;
        const sudahBayar = pokokCicilanPerPinjaman.get(String(p.id)) || 0;
        const sisa = Math.max(0, pokokPinjam - sudahBayar);
        return sum + sisa;
      }, 0);

    // 4. Total Jasa Pinjaman (tahun terpilih; denda telat terpisah di Kas Denda)
    const totalJasaTahun = daftarCicilan
      .filter((c) => {
        let thn = c.tahun ? Number(c.tahun) : null;
        if (!thn && c.tanggal) {
          const d = new Date(c.tanggal);
          if (!Number.isNaN(d.getTime())) thn = d.getFullYear();
        }
        if (thn !== thnTarget) return false;

        const pinjaman = pinjamanMap.get(String(c.pinjaman_id || ''));
        const warga = wargaMap.get(
          String(c.warga_id || pinjaman?.warga_id || '')
        );
        const rtC = Number(warga?.rt || pinjaman?.rt || 0);
        return !rtTarget ? true : rtC === rtTarget;
      })
      .reduce(
        (sum, c) =>
          sum +
          (Number(c.jasa) ||
            Number(c.jasa_pinjaman) ||
            Number(c.nominal_jasa) ||
            Number(c.bunga) ||
            0),
        0
      );

    // Ringkasan per RT (1..6)
    const ringkasanPerRt = DAFTAR_RT.map((rt) => {
      const wargaRt = daftarWarga.filter((w) => Number(w.rt) === rt);
      const idsRt = new Set(wargaRt.map((w) => String(w.id)));

      const pokokRt = wargaRt.reduce(
        (s, w) => s + (Number(w.simpanan_pokok) || 0),
        0
      );
      const wajibRt = daftarWajib
        .filter(
          (sw) => idsRt.has(String(sw.warga_id)) && Number(sw.tahun) === thnTarget
        )
        .reduce((s, sw) => s + (Number(sw.nominal) || 0), 0);

      const pinjamanRt = daftarPinjaman
        .filter((p) => {
          const w = wargaMap.get(String(p.warga_id || ''));
          return Number(w?.rt || p.rt || 0) === rt;
        })
        .reduce((s, p) => {
          const pokokP =
            Number(p.nominal_pinjaman) ||
            Number(p.jumlah_pinjaman) ||
            Number(p.pokok) ||
            Number(p.nominal) ||
            0;
          const bayarP = pokokCicilanPerPinjaman.get(String(p.id)) || 0;
          return s + Math.max(0, pokokP - bayarP);
        }, 0);

      const jasaRt = daftarCicilan
        .filter((c) => {
          let thn = c.tahun ? Number(c.tahun) : null;
          if (!thn && c.tanggal) {
            const d = new Date(c.tanggal);
            if (!Number.isNaN(d.getTime())) thn = d.getFullYear();
          }
          if (thn !== thnTarget) return false;
          const p = pinjamanMap.get(String(c.pinjaman_id || ''));
          const w = wargaMap.get(String(c.warga_id || p?.warga_id || ''));
          return Number(w?.rt || p?.rt || 0) === rt;
        })
        .reduce(
          (s, c) =>
            s +
            (Number(c.jasa) ||
              Number(c.jasa_pinjaman) ||
              Number(c.nominal_jasa) ||
              Number(c.bunga) ||
              0),
          0
        );

      return {
        rt,
        jumlahWarga: wargaRt.length,
        simpananPokokWajib: pokokRt + wajibRt,
        pinjamanBerjalan: pinjamanRt,
        jasaPinjaman: jasaRt,
      };
    });

    // Aktivitas terbaru gabungan
    const aktivitasGabungan = [];

    daftarSukarela.forEach((s) => {
      const w = wargaMap.get(String(s.warga_id || ''));
      if (rtTarget && Number(w?.rt || 0) !== rtTarget) return;
      const jenisLabel =
        String(s.jenis || '').toLowerCase() === 'tarik'
          ? 'Tarik Sukarela'
          : 'Setor Sukarela';
      aktivitasGabungan.push({
        id: `sukarela-${s.id}`,
        tanggalRaw: s.tanggal || s.created_at || '',
        jenis: jenisLabel,
        nama: w?.nama || 'Warga',
        rt: w?.rt || '-',
        nominal: Number(s.nominal) || 0,
        menuTujuan: 'sukarela',
      });
    });

    daftarCicilan.forEach((c) => {
      const p = pinjamanMap.get(String(c.pinjaman_id || ''));
      const w = wargaMap.get(String(c.warga_id || p?.warga_id || ''));
      const rtC = Number(w?.rt || p?.rt || 0);
      if (rtTarget && rtC !== rtTarget) return;
      const totalBayar =
        Number(c.nominal) ||
        Number(c.jumlah_bayar) ||
        (Number(c.pokok) || 0) + (Number(c.jasa) || 0) + (Number(c.denda) || 0);
      aktivitasGabungan.push({
        id: `cicilan-${c.id}`,
        tanggalRaw: c.tanggal || c.created_at || '',
        jenis: 'Bayar Cicilan',
        nama: w?.nama || 'Warga',
        rt: rtC || '-',
        nominal: totalBayar,
        menuTujuan: 'cicilan',
      });
    });

    daftarPinjaman.forEach((p) => {
      const w = wargaMap.get(String(p.warga_id || ''));
      const rtP = Number(w?.rt || p.rt || 0);
      if (rtTarget && rtP !== rtTarget) return;
      const nomPinjam =
        Number(p.nominal_pinjaman) ||
        Number(p.jumlah_pinjaman) ||
        Number(p.pokok) ||
        Number(p.nominal) ||
        0;
      aktivitasGabungan.push({
        id: `pinjaman-${p.id}`,
        tanggalRaw: p.tanggal_pinjam || p.tanggal || p.created_at || '',
        jenis: 'Pinjaman Baru',
        nama: w?.nama || 'Warga',
        rt: rtP || '-',
        nominal: nomPinjam,
        menuTujuan: 'pinjaman',
      });
    });

    aktivitasGabungan.sort((a, b) => {
      const ta = new Date(a.tanggalRaw).getTime() || 0;
      const tb = new Date(b.tanggalRaw).getTime() || 0;
      return tb - ta;
    });

    return {
      totalPokokWajib,
      saldoSukarela,
      sisaPinjamanBerjalan,
      totalJasaTahun,
      ringkasanPerRt,
      aktivitasTerbaru: aktivitasGabungan.slice(0, 6),
    };
  }, [
    daftarWarga,
    daftarWajib,
    daftarSukarela,
    daftarPinjaman,
    daftarCicilan,
    tahunFilter,
    rtFilter,
    tahunSekarang,
  ]);

  const kartuRingkasan = [
    {
      label: 'Simpanan Pokok + Wajib',
      sublabel: `Pokok & Wajib (${tahunFilter})`,
      nilai: metrikUtama.totalPokokWajib,
      icon: PiggyBank,
      tujuan: 'pokok-wajib',
    },
    {
      label: 'Saldo Sukarela Bersih',
      sublabel: 'Setoran dikurangi penarikan',
      nilai: metrikUtama.saldoSukarela,
      icon: Wallet,
      tujuan: 'sukarela',
    },
    {
      label: 'Pinjaman Berjalan',
      sublabel: 'Estimasi sisa pokok pinjaman',
      nilai: metrikUtama.sisaPinjamanBerjalan,
      icon: HandCoins,
      tujuan: 'cicilan',
    },
    {
      label: 'Total Jasa Pinjaman',
      sublabel: `Tahun ${tahunFilter} (tanpa denda)`,
      nilai: metrikUtama.totalJasaTahun,
      icon: Percent,
      tujuan: 'jasa-pinjaman',
    },
  ];

  return (
    <div className="space-y-4">
      {pesanError && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{pesanError}</span>
        </div>
      )}

      {/* FILTER RINGKAS */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun Buku
            </label>
            <select
              value={tahunFilter}
              onChange={(e) => setTahunFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
              Filter Wilayah
            </label>
            <select
              value={rtFilter}
              onChange={(e) => setRtFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Semua RT</option>
              {DAFTAR_RT.map((rt) => (
                <option key={rt} value={rt}>
                  RT {rt}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setTahunFilter(String(tahunSekarang));
              setRtFilter('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="text-xs text-slate-500">
          Periode: <strong className="text-slate-700">{tahunFilter}</strong> •{' '}
          <strong className="text-slate-700">
            {rtFilter ? `RT ${rtFilter}` : 'Semua RT'}
          </strong>
        </div>
      </div>

      {/* 4 KARTU RINGKASAN UTAMA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kartuRingkasan.map((kartu) => {
          const Icon = kartu.icon;
          return (
            <button
              key={kartu.label}
              type="button"
              onClick={() => onPindahMenu && onPindahMenu(kartu.tujuan)}
              className="text-left bg-white border border-slate-200 hover:border-indigo-200 rounded-xl shadow-sm p-4 transition flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {kartu.label}
                  </div>
                  <div className="mt-1.5 text-lg font-bold text-slate-900 angka-tabular">
                    {loading ? '...' : formatRupiah(kartu.nilai)}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-[11px] text-slate-500">{kartu.sublabel}</div>
            </button>
          );
        })}
      </div>

      {/* GRID BAWAH: RINGKASAN PER RT & AKTIVITAS TERBARU */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* RINGKASAN PER RT */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Ringkasan Per RT ({tahunFilter})
            </h2>
            <span className="text-xs text-slate-500">RT 1–6</span>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Memuat...
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Wilayah</th>
                    <th className="py-2.5 px-3 text-center">Warga</th>
                    <th className="py-2.5 px-3 text-right">Pokok + Wajib</th>
                    <th className="py-2.5 px-3 text-right">Pinjaman</th>
                    <th className="py-2.5 px-4 text-right">Jasa Pinjaman</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {metrikUtama.ringkasanPerRt.map((row) => {
                    const aktifRt = rtFilter && Number(rtFilter) === row.rt;
                    return (
                      <tr
                        key={row.rt}
                        className={`transition ${
                          aktifRt
                            ? 'bg-indigo-50/70 font-medium'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                          RT {row.rt}
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-600 angka-tabular">
                          {row.jumlahWarga}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-800 angka-tabular whitespace-nowrap">
                          {formatRupiah(row.simpananPokokWajib)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-800 angka-tabular whitespace-nowrap">
                          {formatRupiah(row.pinjamanBerjalan)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                          {formatRupiah(row.jasaPinjaman)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* AKTIVITAS TERBARU */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">
                Aktivitas Terbaru
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {NAMA_BULAN[new Date().getMonth()]}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Memuat...
              </div>
            ) : metrikUtama.aktivitasTerbaru.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Belum ada transaksi tercatat.
              </div>
            ) : (
              metrikUtama.aktivitasTerbaru.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPindahMenu && onPindahMenu(item.menuTujuan)}
                  className="w-full px-4 py-3 text-left hover:bg-slate-50/80 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {item.nama} •{' '}
                      <span className="font-normal text-slate-500">
                        RT {item.rt}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {item.jenis} • {formatTanggalSingkat(item.tanggalRaw)}
                    </div>
                  </div>

                  <div className="text-xs font-semibold text-slate-900 angka-tabular whitespace-nowrap">
                    {formatRupiah(item.nominal)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}