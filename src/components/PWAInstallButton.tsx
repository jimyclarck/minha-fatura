import { useState } from 'react';
import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'auth';
}

export default function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/50 hover:bg-blue-100/80 dark:hover:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-semibold px-3.5 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap'
      : variant === 'auth'
        ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 font-semibold px-4 py-2.5 text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap'
        : 'min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-950 text-blue-700 dark:text-blue-300 font-semibold px-3 py-2 text-xs transition-colors cursor-pointer whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClasses}>
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{variant === 'compact' ? 'App' : 'Instalar Aplicativo'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 p-6 pb-safe shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Instalar Minha Fatura Fácil
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Use como aplicativo direto na tela inicial
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-2.5">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  No iPhone ou iPad (Safari):
                </p>
                <p className="flex items-center gap-2">
                  <span>1. Toque no botão</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400">
                    <Share className="w-3.5 h-3.5" /> Compartilhar
                  </span>
                  <span>na barra do Safari.</span>
                </p>
                <p>
                  2. Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.
                </p>
                <p>
                  3. Confirme em <strong>Adicionar</strong> para abrir em tela cheia.
                </p>
              </div>
            ) : isInIframe ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-2">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Abra fora do painel de visualização para instalar:
                  </p>
                  <p>
                    Por segurança, os navegadores permitem instalar aplicativos apenas quando
                    abertos em uma aba própria.
                  </p>
                </div>
                <a
                  href={typeof window !== 'undefined' ? window.location.origin : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 text-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Abrir em nova aba para instalar</span>
                </a>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Como instalar no celular ou computador:
                </p>
                <p>
                  · <strong>Android (Chrome):</strong> toque no menu <strong>⋮</strong> no canto
                  superior direito e escolha <strong>Instalar aplicativo</strong> ou{' '}
                  <strong>Adicionar à tela inicial</strong>.
                </p>
                <p>
                  · <strong>Computador (Chrome / Edge):</strong> clique no ícone de instalação{' '}
                  <strong>⊕</strong> na barra de endereço do navegador.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
