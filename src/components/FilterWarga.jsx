export default function FilterWarga({
  daftarWarga = [],
  rtTerpilih = '',
  onChangeRt,
  kataKunci = '',
  onChangeKataKunci,
  wargaTerpilih = '',
  onChangeWarga,
  tampilkanDropdownWarga = true,
  labelWarga = 'Warga',
  placeholderWarga = '-- Pilih Warga --',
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
    if (onChangeWarga) onChangeWarga('');
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
      <div className="lg:col-span-3">
        <label className="block text-xs font-medium text-slate-700 mb-1">
          RT
        </label>
        <select
          value={rtTerpilih}
          onChange={(e) => {
            if (onChangeRt) onChangeRt(e.target.value);
            if (onChangeWarga) onChangeWarga('');
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua RT</option>
          {[1, 2, 3, 4, 5, 6].map((no) => (
            <option key={no} value={no}>
              RT {no}
            </option>
          ))}
        </select>
      </div>

      <div className="lg:col-span-4">
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Cari Nama
        </label>
        <input
          type="text"
          value={kataKunci}
          onChange={(e) => {
            if (onChangeKataKunci) onChangeKataKunci(e.target.value);
          }}
          placeholder="Nama warga..."
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      {tampilkanDropdownWarga ? (
        <>
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {labelWarga}
            </label>
            <select
              value={wargaTerpilih}
              onChange={(e) => {
                if (onChangeWarga) onChangeWarga(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">{placeholderWarga}</option>
              {wargaTersaring.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nama} (RT {w.rt})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={handleReset}
              className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2.5 transition"
            >
              Reset
            </button>
          </div>
        </>
      ) : (
        <div className="lg:col-span-5 flex items-end">
          <button
            type="button"
            onClick={handleReset}
            className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-4 py-2.5 transition"
          >
            Reset Filter
          </button>
        </div>
      )}
    </div>
  );
}