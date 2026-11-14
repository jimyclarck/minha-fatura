import { useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, CreditCard, ShieldCheck, Trash2 } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

interface PublicLegalPageProps {
  mode: 'privacy' | 'delete-account';
  user: User | null;
  onNavigate: (path: '/' | '/privacidade' | '/excluir-conta') => void;
  onLoginGoogle: () => Promise<unknown>;
  onDeleteAccount: () => Promise<void>;
}

export default function PublicLegalPage({
  mode,
  user,
  onNavigate,
  onLoginGoogle,
  onDeleteAccount,
}: PublicLegalPageProps) {
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSignInForDeletion() {
    setErrorMessage('');
    setBusy(true);
    try {
      await onLoginGoogle();
    } catch {
      setErrorMessage('Não foi possível conectar com sua conta Google. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeletion() {
    if (!confirmChecked) return;
    setErrorMessage('');
    setStatusMessage('');
    setBusy(true);
    try {
      await onDeleteAccount();
      setConfirmChecked(false);
      setStatusMessage(
        'Sua conta e todos os dados financeiros associados foram excluídos definitivamente.'
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code.includes('popup-closed-by-user')) {
        setErrorMessage('Confirmação cancelada. Nenhuma informação foi apagada.');
      } else {
        setErrorMessage('Não foi possível concluir a exclusão agora. Tente novamente.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 pt-safe">
        <div className="max-w-4xl w-full mx-auto h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Voltar ao app</span>
          </button>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="icon" />
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-slate-900 dark:text-slate-100 whitespace-nowrap hidden min-[380px]:inline">
              Minha Fatura Fácil
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-10 space-y-6">
        <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-200/70 dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl w-fit max-w-full">
          <button
            type="button"
            onClick={() => onNavigate('/privacidade')}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'privacy'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Política de Privacidade
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/excluir-conta')}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'delete-account'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Exclusão de Conta e Dados
          </button>
        </div>

        {mode === 'privacy' ? (
          <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
            <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Atualizado em 13 de novembro de 2026</span>
              </div>
              <h1
                className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Política de Privacidade — Minha Fatura Fácil
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Esta política explica de forma direta quais informações são tratadas pelo aplicativo
                Minha Fatura Fácil, como protegemos suas faturas e como você pode apagar todos os
                seus dados a qualquer momento.
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                1. Dados coletados
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Para isolar suas faturas em sua conta pessoal, utilizamos o login com Google via
                Firebase Authentication, registrando apenas o identificador único da conta (UID) e o
                nome de exibição. Também armazenamos as pessoas cadastradas por você, os nomes das
                faturas, vencimentos e os lançamentos financeiros extraídos ou editados.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                2. Leitura de PDFs e imagens com inteligência artificial
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Quando você envia um arquivo PDF ou imagem de fatura, o documento é processado
                exclusivamente em memória pelo servidor para reconhecer estabelecimentos, datas,
                valores e encargos via Gemini API. Os arquivos originais não são gravados em disco
                nem em nuvem e são descartados imediatamente após a extração. O aplicativo não
                armazena número completo de cartão, código de segurança (CVV), CPF ou código de
                barras.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                3. Compartilhamento e isolamento de acesso
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Não vendemos, alugamos nem compartilhamos suas informações financeiras com terceiros,
                anunciantes ou outros usuários. Regras estritas de segurança no Firebase Firestore
                garantem que somente a sua conta autenticada e verificada possa ler, alterar ou
                apagar seus registros.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                4. Retenção e exclusão definitiva dos dados
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Seus dados permanecem disponíveis enquanto sua conta estiver ativa. Você pode
                excluir faturas individuais a qualquer momento ou apagar sua conta inteira e todos os
                registros associados com remoção imediata e sem retenção adicional pela página{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/excluir-conta')}
                  className="text-blue-700 dark:text-blue-400 font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Exclusão de Conta e Dados
                </button>
                .
              </p>
            </section>
          </article>
        ) : (
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
            <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-5">
              <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 text-xs font-semibold">
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>Remoção imediata e definitiva</span>
              </div>
              <h1
                className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Exclusão de Conta e Dados
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Você pode apagar permanentemente sua conta e todos os dados armazenados no Minha
                Fatura Fácil diretamente por aqui ou pelo menu Conta e Privacidade dentro do
                aplicativo.
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                O que é apagado de forma imediata:
              </p>
              <p>· Perfil de acesso vinculado ao seu login Google.</p>
              <p>· Todas as faturas importadas, datas de vencimento e conferências.</p>
              <p>· Todos os lançamentos, compras, encargos e atribuições por responsável.</p>
              <p>· Lista completa de pessoas cadastradas na família.</p>
            </div>

            {statusMessage && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 p-4 text-sm text-emerald-800 dark:text-emerald-300">
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-4 text-sm text-rose-700 dark:text-rose-300">
                {errorMessage}
              </div>
            )}

            {user ? (
              <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
                <div className="text-sm text-slate-700 dark:text-slate-300">
                  Conta conectada:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {user.displayName || 'Minha Conta'} ({user.email})
                  </strong>
                </div>

                <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmChecked}
                    onChange={(e) => setConfirmChecked(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-rose-600 focus:ring-rose-500"
                  />
                  <span>
                    Entendo que todas as faturas, compras e pessoas cadastradas serão apagadas
                    permanentemente e não poderão ser recuperadas.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!confirmChecked || busy}
                  onClick={handleConfirmDeletion}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>{busy ? 'Excluindo dados...' : 'Excluir minha conta definitivamente'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Para confirmar sua identidade e apagar sua conta automaticamente agora mesmo,
                  entre com a conta Google vinculada ao aplicativo:
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignInForDeletion}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  <span>{busy ? 'Conectando...' : 'Entrar com Google para excluir conta'}</span>
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
