import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';

interface ThemeToggleProps {
  variant?: 'icon' | 'sidebar' | 'pill';
}

export default function ThemeToggle({ variant = 'icon' }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro';

  if (variant === 'sidebar') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        className="w-full min-h-[42px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold px-3.5 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="inline-flex items-center gap-2">
          {isDark ? (
            <Sun className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          ) : (
            <Moon className="w-3.5 h-3.5 shrink-0 text-slate-500" />
          )}
          <span>{isDark ? 'Tema Claro' : 'Tema Escuro'}</span>
        </span>
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-400">
          {isDark ? 'Escuro ativo' : 'Claro ativo'}
        </span>
      </button>
    );
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold px-3.5 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap shadow-xs"
      >
        {isDark ? (
          <Sun className="w-4 h-4 shrink-0 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 shrink-0 text-slate-600" />
        )}
        <span>{isDark ? 'Tema Claro' : 'Tema Escuro'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-amber-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
    >
      {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}
