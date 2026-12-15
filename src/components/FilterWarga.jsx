import { Search, RotateCcw } from 'lucide-react';
import { DAFTAR_RT } from '../utils/format';

export default function FilterWarga({
  daftarWarga = [],
  rtTerpilih = '',
  onChangeRt,
  kataKunci = '',
  onChangeKataKunci,
  wargaTerpilihId = '',
  onChangeWargaTerpilih,
  tampilkanDropdownWarga = false,
  labelDropdownWarga = 'Pilih Warga',
  wajibPilihWarga = false,
  placeholderSearch = 'Cari nama warga...',
}) {
  const wargaTersaring = daftarWarga.filter((w) => {
    const cocokRt = rtTerpilih === '' || Number(w.rt) === Number(rtTerpilih);
    const cocokNama =
      !kataKunci.trim() ||
      w.nama.toLowerCase().includes(kataKunci.trim().toLowerCase());
    return cocokRt && cocokNama;
  });

  const handleReset = () => {
    if (onChangeRt) onChangeRt('');
    if (onChangeKataKunci) onChangeKataKunci('');
    if (onChangeWargaTerpilih) onChangeWargaTerpilih('');
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        {/* Filter RT 1 - 6 */}
        <div className={tampilkanDropdownWarga ? 'sm:col-span-3' : 'sm:col-span-4'}>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Filter RT
          </label>
          <select
            value={rtTerpilih}
            onChange={(e) => {
              if (onChangeRt) onChangeRt(e.target.value);
              if (onChangeWargaTerpilih) onChangeWargaTerpilih('');
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
          >
            <option value="">Semua RT (1 - 6)</option>
            {DAFTAR_RT.map((rt) => (
              <option key={rt} value={rt}>
                RT {rt}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Search Nama */}
        <div className={tampilkanDropdownWarga ? 'sm:col-span-4' : 'sm:col-span-6'}>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Cari Nama Warga
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={kataKunci}
              onChange={(e) => onChangeKataKunci && onChangeKataKunci(e.target.value)}
              placeholder={placeholderSearch}
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            />
          </div>
        </div>

        {/* Dropdown Pilih Warga (Opsional) */}
        {tampilkanDropdownWarga && (
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {labelDropdownWarga} {wajibPilihWarga && <span className="text-rose-500">*</span>}
            </label>
            <select
              value={wargaTerpilihId}
              onChange={(e) =>
                onChangeWargaTerpilih && onChangeWargaTerpilih(e.target.value)
              }
              required={wajibPilihWarga}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
            >
              <option value="">
                -- Pilih Warga ({wargaTersaring.length} tersedia) --
              </option>
              {wargaTersaring.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nama} (RT {w.rt})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Tombol Reset Filter saat tidak ada dropdown warga */}
        {!tampilkanDropdownWarga && (
          <div className="sm:col-span-2 flex items-end">
            <button
              type="button"
              onClick={handleReset}
              title="Reset Filter"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
}