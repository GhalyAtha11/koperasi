import { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  PiggyBank,
  HandCoins,
  ReceiptText,
  WalletCards,
  Coins,
  Percent,
  Calculator,
  Menu,
  X,
  Building2,
} from 'lucide-react';

const MENU_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    grup: 'Ringkasan',
  },
  {
    id: 'warga',
    label: 'Data Warga',
    icon: Users,
    grup: 'Master & Input',
  },
  {
    id: 'simpanan',
    label: 'Input Simpanan',
    icon: PiggyBank,
    grup: 'Master & Input',
  },
  {
    id: 'pinjaman',
    label: 'Input Pinjaman',
    icon: HandCoins,
    grup: 'Master & Input',
  },
  {
    id: 'cicilan',
    label: 'Catatan Cicilan',
    icon: ReceiptText,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'pokok-wajib',
    label: 'Pokok + Wajib',
    icon: WalletCards,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'sukarela',
    label: 'Simpanan Sukarela',
    icon: Coins,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'jasa-pinjaman',
    label: 'Jasa Pinjaman',
    icon: Percent,
    grup: 'Pembukuan & Laporan',
  },
  {
    id: 'shu',
    label: 'Pembagian Hasil Usaha',
    icon: Calculator,
    grup: 'Pembukuan & Laporan',
  },
];

export default function LayoutUtama({ menuAktif, setMenuAktif, children }) {
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);

  const menuTerpilih =
    MENU_ITEMS.find((item) => item.id === menuAktif) || MENU_ITEMS[0];

  const grupMenu = ['Ringkasan', 'Master & Input', 'Pembukuan & Laporan'];

  const renderIsiSidebar = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 select-none">
      <div className="px-4 py-4 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 tracking-tight truncate">
              Koperasi RW 031
            </div>
            <div className="text-[11px] font-medium text-slate-500 truncate">
              Pembukuan Pengurus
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

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {grupMenu.map((namaGrup) => {
          const items = MENU_ITEMS.filter((m) => m.grup === namaGrup);
          return (
            <div key={namaGrup}>
              <div className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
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
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-[13px] transition ${
                          aktif
                            ? 'bg-indigo-50/90 text-indigo-700 font-semibold ring-1 ring-inset ring-indigo-200/80'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            aktif ? 'text-indigo-600' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200/80 bg-slate-50/70">
        <div className="rounded-xl bg-white border border-slate-200/80 px-3 py-2 text-[11px] text-slate-500 flex items-center justify-between">
          <span className="font-semibold text-slate-700">Pengurus</span>
          <span>RW 031</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-800 flex">
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderIsiSidebar()}
      </aside>

      {sidebarTerbuka && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setSidebarTerbuka(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            {renderIsiSidebar()}
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarTerbuka(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
              {menuTerpilih.label}
            </h1>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/70 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
            Online
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}