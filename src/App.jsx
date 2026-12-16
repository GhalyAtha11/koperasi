import { useState } from 'react';
import LayoutUtama from './components/LayoutUtama';
import Dashboard from './pages/Dashboard';
import Menu1DataWarga from './pages/Menu1DataWarga';
import Menu2Simpanan from './pages/Menu2Simpanan';
import Menu4InputPinjaman from './pages/Menu4InputPinjaman';
import Menu5CatatanCicilan from './pages/Menu5CatatanCicilan';
import Menu6CatatanPokokWajib from './pages/Menu6CatatanPokokWajib';
import Menu7SimpananSukarela from './pages/Menu7SimpananSukarela';
import Menu8JasaPinjaman from './pages/Menu8JasaPinjaman';
import MenuPembagianHasilUsaha from './pages/MenuPembagianHasilUsaha';

export default function App() {
  const [menuAktif, setMenuAktif] = useState('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);

  const handleDataBerubah = () => {
    setRefreshKey((prev) => prev + 1);
  };

  const renderHalaman = () => {
    switch (menuAktif) {
      case 'dashboard':
        return (
          <Dashboard
            refreshKey={refreshKey}
            onPindahMenu={(tujuan) => setMenuAktif(tujuan)}
          />
        );
      case 'warga':
        return (
          <Menu1DataWarga
            refreshKey={refreshKey}
            onDataBerubah={handleDataBerubah}
          />
        );
      case 'simpanan':
        return (
          <Menu2Simpanan
            refreshKey={refreshKey}
            onDataBerubah={handleDataBerubah}
          />
        );
      case 'pinjaman':
        return (
          <Menu4InputPinjaman
            refreshKey={refreshKey}
            onDataBerubah={handleDataBerubah}
          />
        );
      case 'cicilan':
        return (
          <Menu5CatatanCicilan
            refreshKey={refreshKey}
            onDataBerubah={handleDataBerubah}
          />
        );
      case 'pokok-wajib':
        return <Menu6CatatanPokokWajib refreshKey={refreshKey} />;
      case 'sukarela':
        return <Menu7SimpananSukarela refreshKey={refreshKey} />;
      case 'jasa-pinjaman':
        return <Menu8JasaPinjaman refreshKey={refreshKey} />;
      case 'shu':
        return <MenuPembagianHasilUsaha refreshKey={refreshKey} />;
      default:
        return (
          <Dashboard
            refreshKey={refreshKey}
            onPindahMenu={(tujuan) => setMenuAktif(tujuan)}
          />
        );
    }
  };

  return (
    <LayoutUtama menuAktif={menuAktif} setMenuAktif={setMenuAktif}>
      {renderHalaman()}
    </LayoutUtama>
  );
}