import { useState } from 'react';
import {
  Users,
  PiggyBank,
  HandCoins,
  ReceiptText,
  WalletCards,
  Coins,
  Percent,
  Menu,
  X,
  Building2,
} from 'lucide-react';

const MENU_ITEMS = [
  {
    id: 'warga',
    label: 'Data Warga',
    kode: '1',
    icon: Users,
    grup: 'Master & Input',
  },
  {
    id: 'simpanan',
    label: 'Input Simpanan',
    kode: '2–3',
    icon: PiggyBank,
    grup: 'Master & Input',
  },
  {
    id: 'pinjaman',
    label: 'Input Pinjaman',
    kode: '4',
    icon: HandCoins,
    grup: 'Master & Input',
  },
  {
    id: 'cicilan',
    label: 'Catatan Cicilan',
    kode: '5',
    icon: ReceiptText,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'pokok-wajib',
    label: 'Pokok + Wajib',
    kode: '6',
    icon: WalletCards,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'sukarela',
    label: 'Simpanan Sukarela',
    kode: '7',
    icon: Coins,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'jasa-pinjaman',
    label: 'Jasa Pinjaman',
    kode: '8',
    icon: Percent,
    grup: 'Pembukuan & Laporan',
  },
];

export default function LayoutUtama({ menuAktif, setMenuAktif, children }) {
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);

  const menuTerpilih =
    MENU_ITEMS.find((item) => item.id === menuAktif) || MENU_ITEMS[0];

  const grupMenu = ['Master & Input', 'Pembukuan & Laporan'];

  const renderIsiSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      {/* Brand / Identitas Sistem */}
      <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              Koperasi RT 1–6
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              Sistem Pembukuan Pengurus
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSidebarTerbuka(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Tutup menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Daftar Menu */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {grupMenu.map((namaGrup) => {
          const items = MENU_ITEMS.filter((m) => m.grup === namaGrup);
          return (
            <div key={namaGrup}>
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {namaGrup}
              </div>
              <ul className="space-y-1">
                {items.map((item) => {
                  const Icon = item.icon;
                  const aktif = item.id === menuAktif;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuAktif(item.id);
                          setSidebarTerbuka(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-left text-sm transition ${
                          aktif
                            ? 'bg-brand-50 text-brand-700 font-semibold border border-brand-200/70'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              aktif ? 'text-brand-600' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                            aktif
                              ? 'bg-brand-100 text-brand-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.kode}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Info Footer Sidebar */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/60">
        <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2.5 text-[11px] text-slate-600 space-y-1">
          <div className="font-semibold text-slate-800">Mode Pengurus</div>
          <div>Cakupan 6 RT • Akses online kapan saja</div>
          <div className="text-slate-400">
            Denda masuk Kas Denda • Jasa pinjaman 20%
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderIsiSidebar()}
      </aside>

      {/* Drawer Mobile */}
      {sidebarTerbuka && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarTerbuka(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {renderIsiSidebar()}
          </div>
        </div>
      )}

      {/* Area Konten Utama */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarTerbuka(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                Menu {menuTerpilih.kode}
              </div>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {menuTerpilih.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-brand-50 text-brand-700 border border-brand-200/70">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-600" />
              Koperasi • Online
            </span>
          </div>
        </header>

        {/* Isi Halaman */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}