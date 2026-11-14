import type { ReactNode } from 'react';
import type { User } from 'firebase/auth';
import {
  CreditCard,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  PieChart,
  Plus,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Invoice } from '../types/invoice';
import { formatMonthBR } from '../utils/reconciliation';
import PWAInstallButton from './PWAInstallButton';
import ThemeToggle from './ThemeToggle';

export type TabId =
  | 'dashboard'
  | 'lancamentos'
  | 'divisao'
  | 'conferencia'
  | 'pessoas'
  | 'historico';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
  { id: 'lancamentos', label: 'Compras', icon: ListChecks },
  { id: 'divisao', label: 'Divisão', icon: PieChart },
  { id: 'conferencia', label: 'Conferir', icon: Scale },
  { id: 'pessoas', label: 'Pessoas', icon: Users },
  { id: 'historico', label: 'Histórico', icon: History },
];

interface LayoutProps {
  user: User;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  invoices: Invoice[];
  selectedInvoice: Invoice | null;
  onSelectInvoiceId: (id: string) => void;
  onOpenImport: () => void;
  onOpenAccountPrivacy: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export default function Layout({
  user,
  activeTab,
  setActiveTab,
  invoices,
  selectedInvoice,
  onSelectInvoiceId,
  onOpenImport,
  onOpenAccountPrivacy,
  onLogout,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <span className="font-bold text-sm text-slate-900 dark:text-slate-100 whitespace-nowrap truncate">
            Minha Fatura Fácil
          </span>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={onOpenImport}
            className="w-full min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Importar Fatura</span>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 pb-3 space-y-2">
          <ThemeToggle variant="sidebar" />
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={onOpenAccountPrivacy}
            className="w-full min-h-[40px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold px-3.5 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <span>Privacidade e Play Store</span>
          </button>
        </div>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenAccountPrivacy}
            className="min-w-0 text-left hover:opacity-80 cursor-pointer"
            title="Conta, Privacidade e Play Store"
          >
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {user.displayName || 'Minha Conta'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
          </button>
          <button
            type="button"
            onClick={onLogout}
            title="Sair da conta"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-24 md:pb-10">
        {/* Compact Top Bar (<= 56px + safe-area on mobile) */}
        <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 pt-safe">
          <div className="max-w-6xl w-full mx-auto h-14 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 md:hidden min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate whitespace-nowrap">
                <span className="min-[380px]:hidden">Fatura Fácil</span>
                <span className="hidden min-[380px]:inline">Minha Fatura Fácil</span>
              </span>
            </div>

            <div className="hidden md:block text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {invoices.length > 0 && (
                <select
                  aria-label="Selecionar fatura"
                  value={selectedInvoice?.id || ''}
                  onChange={(e) => onSelectInvoiceId(e.target.value)}
                  className="hidden md:block max-w-[260px] min-h-[40px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.titulo} ({formatMonthBR(inv.mesReferencia)})
                    </option>
                  ))}
                </select>
              )}

              <div className="hidden md:block">
                <ThemeToggle variant="icon" />
              </div>

              <div className="md:hidden flex items-center gap-0.5">
                <PWAInstallButton variant="compact" />
                <ThemeToggle variant="icon" />
              </div>

              <button
                type="button"
                onClick={onOpenAccountPrivacy}
                title="Conta, Privacidade e Play Store"
                aria-label="Conta, Privacidade e Play Store"
                className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={onLogout}
                title="Sair"
                aria-label="Sair da conta"
                className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-3.5 py-4 sm:px-6 sm:py-6 space-y-4">
          {/* Mobile Action & Invoice Strip (non-sticky so viewport stays uncluttered) */}
          <div className="md:hidden flex items-center gap-2">
            {invoices.length > 0 && (
              <select
                aria-label="Selecionar fatura no celular"
                value={selectedInvoice?.id || ''}
                onChange={(e) => onSelectInvoiceId(e.target.value)}
                className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-base font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.titulo} ({formatMonthBR(inv.mesReferencia)})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onOpenImport}
              className={`${
                invoices.length > 0 ? 'shrink-0' : 'w-full justify-center'
              } min-h-[44px] inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl whitespace-nowrap cursor-pointer`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{invoices.length > 0 ? 'Importar' : 'Importar Fatura'}</span>
            </button>
          </div>

          {children}
        </main>
      </div>

      {/* Fixed Bottom Thumb-Zone Navigation (Mobile) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1 pt-1 pb-safe">
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[52px] flex flex-col items-center justify-center py-1 px-0.5 rounded-xl text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-600 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/60'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${active ? 'stroke-[2.3]' : ''}`} />
                <span className="truncate max-w-full whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
