import { useState } from 'react';
import LayoutUtama from './components/LayoutUtama';
import Menu1DataWarga from './pages/Menu1DataWarga';
import Menu2Simpanan from './pages/Menu2Simpanan';
import Menu4InputPinjaman from './pages/Menu4InputPinjaman';
import Menu5CatatanCicilan from './pages/Menu5CatatanCicilan';
import Menu6CatatanPokokWajib from './pages/Menu6CatatanPokokWajib';
import Menu7SimpananSukarela from './pages/Menu7SimpananSukarela';
import Menu8JasaPinjaman from './pages/Menu8JasaPinjaman';

export default function App() {
  const [menuAktif, setMenuAktif] = useState('warga');
  const [refreshKey, setRefreshKey] = useState(0);

  const pemicuRefresh = () => setRefreshKey((prev) => prev + 1);

  return (
    <LayoutUtama menuAktif={menuAktif} setMenuAktif={setMenuAktif}>
      {menuAktif === 'warga' && (
        <Menu1DataWarga refreshKey={refreshKey} onDataBerubah={pemicuRefresh} />
      )}

      {menuAktif === 'simpanan' && (
        <Menu2Simpanan refreshKey={refreshKey} onDataBerubah={pemicuRefresh} />
      )}

      {menuAktif === 'pinjaman' && (
        <Menu4InputPinjaman
          refreshKey={refreshKey}
          onDataBerubah={pemicuRefresh}
          onPindahMenu={setMenuAktif}
        />
      )}

      {menuAktif === 'cicilan' && (
        <Menu5CatatanCicilan refreshKey={refreshKey} onDataBerubah={pemicuRefresh} />
      )}

      {menuAktif === 'pokok-wajib' && (
        <Menu6CatatanPokokWajib refreshKey={refreshKey} />
      )}

      {menuAktif === 'sukarela' && (
        <Menu7SimpananSukarela
          refreshKey={refreshKey}
          onDataBerubah={pemicuRefresh}
        />
      )}

      {menuAktif === 'jasa-pinjaman' && (
        <Menu8JasaPinjaman
          refreshKey={refreshKey}
          onDataBerubah={pemicuRefresh}
        />
      )}
    </LayoutUtama>
  );
}