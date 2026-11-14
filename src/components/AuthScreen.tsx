import { useState } from 'react';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import PWAInstallButton from './PWAInstallButton';
import ThemeToggle from './ThemeToggle';

interface AuthScreenProps {
  onLoginGoogle: () => Promise<unknown>;
  authError?: string;
  onNavigateLegal: (path: '/privacidade' | '/excluir-conta') => void;
}

export default function AuthScreen({
  onLoginGoogle,
  authError,
  onNavigateLegal,
}: AuthScreenProps) {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  async function handleGoogle() {
    setLocalError('');
    setBusy(true);
    try {
      await onLoginGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('popup-closed-by-user')) {
        setLocalError('Login cancelado. Tente novamente quando quiser entrar.');
      } else {
        setLocalError('Não foi possível conectar com sua conta Google. Tente novamente.');
      }
    } finally {
      setBusy(false);
    }
  }

  const displayedError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center px-4 py-10 relative transition-colors">
      <div className="fixed top-4 right-4 pt-safe z-10">
        <ThemeToggle variant="pill" />
      </div>

      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white shadow-sm">
            <CreditCard className="w-7 h-7" />
          </div>
          <h1
            className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Minha Fatura Fácil
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
            Importe sua fatura em PDF ou imagem, identifique quem realizou cada compra e divida os
            gastos automaticamente.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Acesse sua conta
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Suas faturas ficam isoladas e protegidas na sua conta pessoal.
            </p>
          </div>

          {displayedError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
              {displayedError}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full min-h-[48px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span className="whitespace-nowrap">
              {busy ? 'Conectando...' : 'Continuar com Google'}
            </span>
          </button>

          <PWAInstallButton variant="auth" />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>Isolamento por usuário no Firestore</span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>Sem armazenamento de número de cartão</span>
          </div>
        </div>

        <footer className="flex items-center justify-center gap-3 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <button
            type="button"
            onClick={() => onNavigateLegal('/privacidade')}
            className="min-h-[40px] px-1 hover:text-blue-700 dark:hover:text-blue-400 hover:underline underline-offset-2 cursor-pointer"
          >
            Política de Privacidade
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateLegal('/excluir-conta')}
            className="min-h-[40px] px-1 hover:text-blue-700 dark:hover:text-blue-400 hover:underline underline-offset-2 cursor-pointer"
          >
            Excluir Conta e Dados
          </button>
        </footer>
      </div>
    </div>
  );
}
