import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type { ExtractedInvoiceDraft, InvoiceItem, TransactionType } from '../types/invoice';
import { fetchWithRetry } from '../utils/fetchWithRetry';
import { TIPOS_INFO, formatBRL } from '../utils/reconciliation';

interface ImportInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveInvoice: (draft: ExtractedInvoiceDraft) => Promise<void>;
}

export default function ImportInvoiceModal({
  isOpen,
  onClose,
  onSaveInvoice,
}: ImportInvoiceModalProps) {
  const [step, setStep] = useState<'upload' | 'review'>('upload');
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [retryLabel, setRetryLabel] = useState('');
  const [error, setError] = useState('');
  const [needsNewTab, setNeedsNewTab] = useState(false);
  const [draft, setDraft] = useState<ExtractedInvoiceDraft | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  if (!isOpen) return null;

  function resetModal() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStep('upload');
    setFiles([]);
    setLoading(false);
    setRetryLabel('');
    setError('');
    setNeedsNewTab(false);
    setDraft(null);
    onClose();
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []);
    setError('');
    setFiles(selected.slice(0, 6));
  }

  async function handleExtract() {
    if (files.length === 0) {
      setError('Selecione um arquivo PDF ou imagens da fatura.');
      return;
    }

    setLoading(true);
    setRetryLabel('');
    setError('');
    setNeedsNewTab(false);

    const abortController = new AbortController();
    abortControllerRef.current?.abort();
    abortControllerRef.current = abortController;

    try {
      if (typeof document.hasStorageAccess === 'function') {
        try {
          const hasAccess = await document.hasStorageAccess();
          if (!hasAccess && typeof document.requestStorageAccess === 'function') {
            await document.requestStorageAccess();
          }
        } catch {
          // Segue normalmente se o navegador negar storage access no iframe
        }
      }

      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Sessão expirada. Entre novamente.');

      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));

      const res = await fetchWithRetry(
        '/api/invoices/extract',
        {
          method: 'POST',
          credentials: 'include',
          signal: abortController.signal,
          headers: {
            'X-Firebase-Id-Token': token,
          },
          body: formData,
        },
        {
          maxRetries: 3,
          baseDelayMs: 800,
          maxDelayMs: 8000,
          timeoutMs: 90000,
          onRetry: ({ attempt, maxRetries }) => {
            setRetryLabel(`Reconectando (tentativa ${attempt}/${maxRetries})...`);
          },
        }
      );
      setRetryLabel('');

      const rawText = await res.text();
      let json: {
        erro?: string;
        dados?: {
          bancoEmissor: string;
          mesReferencia: string;
          dataVencimento: string;
          valorTotalInformado: number | null;
          pagamentoMinimo: number;
          saldoAnterior: number;
          avisosLeitura: string[];
          lancamentos: InvoiceItem[];
        };
      } = {};

      try {
        json = rawText ? JSON.parse(rawText) : {};
      } catch {
        const trimmed = rawText.trimStart();
        if (res.status === 413) {
          throw new Error(
            'Arquivo muito grande para envio. Reduza o tamanho ou envie as páginas como imagens.'
          );
        }
        if (trimmed.startsWith('<')) {
          if (rawText.includes('warmup')) {
            throw new Error(
              'O servidor está iniciando neste momento. Aguarde alguns segundos e tente novamente.'
            );
          }
          if (
            res.url.includes('cookie_check') ||
            res.url.includes('applet-auth-bridge') ||
            res.redirected
          ) {
            setNeedsNewTab(true);
            throw new Error(
              'Seu navegador bloqueou o cookie de sessão dentro da janela embutida. Abra o app em uma nova aba para enviar a fatura.'
            );
          }
          if (rawText.includes('Minha Fatura Fácil')) {
            setNeedsNewTab(true);
            throw new Error(
              'Este endereço retornou apenas a página estática sem o servidor de leitura. Utilize o link de preview de desenvolvimento ou abra em nova aba.'
            );
          }
          setNeedsNewTab(true);
          throw new Error(
            `O servidor retornou uma página HTML inesperada (HTTP ${res.status}). Tente abrir o app em uma nova aba.`
          );
        }
        throw new Error(
          `Resposta inesperada do servidor (HTTP ${res.status}). Tente novamente.`
        );
      }

      if (!res.ok || !json.dados) {
        throw new Error(json.erro || `Erro ao interpretar fatura (HTTP ${res.status}).`);
      }

      const d = json.dados;
      const fallbackMonth = new Date().toISOString().slice(0, 7);
      const mesRef =
        d.mesReferencia || (d.dataVencimento ? d.dataVencimento.slice(0, 7) : fallbackMonth);

      setDraft({
        titulo: d.bancoEmissor ? `Fatura ${d.bancoEmissor}` : 'Fatura do Cartão',
        bancoEmissor: d.bancoEmissor || '',
        mesReferencia: mesRef,
        dataVencimento: d.dataVencimento || '',
        valorTotalInformado:
          d.valorTotalInformado !== null && d.valorTotalInformado !== undefined
            ? String(d.valorTotalInformado)
            : '',
        pagamentoMinimo: d.pagamentoMinimo || 0,
        saldoAnterior: d.saldoAnterior || 0,
        avisosLeitura: d.avisosLeitura || [],
        lancamentos: d.lancamentos || [],
      });
      setStep('review');
    } catch (err) {
      const isAborted =
        (err instanceof DOMException && err.name === 'AbortError') ||
        (err instanceof Error && err.name === 'AbortError');
      if (isAborted) {
        return;
      }

      const msg = err instanceof Error ? err.message : '';
      if (msg === 'Failed to fetch' || msg.includes('NetworkError') || msg.includes('Load failed')) {
        try {
          const healthRes = await fetchWithRetry(
            '/api/health',
            {
              credentials: 'include',
              signal: abortController.signal,
            },
            {
              maxRetries: 2,
              baseDelayMs: 400,
              maxDelayMs: 2000,
              timeoutMs: 5000,
            }
          );
          if (healthRes.ok) {
            setError(
              'A conexão foi interrompida ao enviar o arquivo. Tente um PDF menor ou envie fotos/prints das páginas da fatura.'
            );
          } else {
            setError(
              'Não foi possível autenticar a conexão com o servidor. Abra o app pelo preview do AI Studio e recarregue a página.'
            );
          }
        } catch (healthErr) {
          const healthAborted =
            (healthErr instanceof DOMException && healthErr.name === 'AbortError') ||
            (healthErr instanceof Error && healthErr.name === 'AbortError');
          if (healthAborted) {
            return;
          }
          setError(
            'Sem comunicação com o servidor. Recarregue a página pelo preview do AI Studio e tente novamente.'
          );
        }
      } else {
        setError(msg || 'Falha na leitura do documento.');
      }
    } finally {
      if (abortControllerRef.current === abortController) {
        abortControllerRef.current = null;
      }
      setLoading(false);
      setRetryLabel('');
    }
  }

  function updateDraftItem<K extends keyof InvoiceItem>(
    index: number,
    field: K,
    value: InvoiceItem[K]
  ) {
    setDraft((prev) => {
      if (!prev) return prev;
      const updated = [...prev.lancamentos];
      const current = updated[index];
      updated[index] = {
        ...current,
        [field]: value,
        valorIlegivel: field === 'valor' ? false : current.valorIlegivel,
        confiancaBaixa:
          field === 'valor' || field === 'estabelecimento' || field === 'data'
            ? false
            : current.confiancaBaixa,
      };
      return { ...prev, lancamentos: updated };
    });
  }

  function removeDraftItem(index: number) {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        lancamentos: prev.lancamentos.filter((_, i) => i !== index),
      };
    });
  }

  async function handleConfirmSave(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;

    setLoading(true);
    setError('');
    try {
      await onSaveInvoice(draft);
      resetModal();
    } catch {
      setError('Não foi possível salvar a fatura no banco de dados.');
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 w-full sm:max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden" />
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {step === 'upload' ? 'Importar Fatura com Gemini' : 'Revisar Dados Extraídos'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {step === 'upload'
                ? 'Envie o PDF ou capturas da fatura. O documento é lido em memória e descartado.'
                : 'Confira e corrija qualquer valor ou data antes de salvar.'}
            </p>
          </div>
          <button
            type="button"
            onClick={resetModal}
            aria-label="Fechar modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-3.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 space-y-2.5">
              <p>{error}</p>
              {needsNewTab && (
                <a
                  href={typeof window !== 'undefined' ? window.location.origin : '/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-950 text-rose-800 dark:text-rose-200 font-semibold px-3.5 py-2 rounded-lg text-xs transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir aplicativo em nova aba</span>
                </a>
              )}
            </div>
          )}

          {step === 'upload' && (
            <>
              <label className="block border-2 border-dashed border-blue-300 dark:border-blue-800 hover:border-blue-500 dark:hover:border-blue-600 bg-blue-50/40 dark:bg-blue-950/25 rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-colors">
                <UploadCloud className="w-10 h-10 text-blue-600 dark:text-blue-400 mx-auto mb-2.5" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Toque para selecionar PDF ou imagens da fatura
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Formatos aceitos: PDF, JPG, PNG ou WEBP (até 6 arquivos, máx. 12 MB cada)
                </p>
                <input
                  type="file"
                  multiple
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {files.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Arquivos selecionados ({files.length}):
                  </p>
                  {files.map((f, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs gap-3"
                    >
                      <span className="flex items-center gap-2 truncate font-medium text-slate-800 dark:text-slate-200">
                        <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate">{f.name}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono-num shrink-0">
                        {(f.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'review' && draft && (
            <form id="review-invoice-form" onSubmit={handleConfirmSave} className="space-y-4">
              {draft.avisosLeitura.length > 0 && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 p-3.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Avisos da leitura automática:</span>
                  </p>
                  {draft.avisosLeitura.map((aviso, i) => (
                    <p key={i}>· {aviso}</p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nome da Fatura
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={draft.titulo}
                    onChange={(e) => setDraft({ ...draft, titulo: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mês de Referência
                  </label>
                  <input
                    type="month"
                    required
                    value={draft.mesReferencia}
                    onChange={(e) => setDraft({ ...draft, mesReferencia: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Data de Vencimento
                  </label>
                  <input
                    type="date"
                    value={draft.dataVencimento}
                    onChange={(e) => setDraft({ ...draft, dataVencimento: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Valor Total Informado (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={draft.valorTotalInformado}
                    onChange={(e) =>
                      setDraft({ ...draft, valorTotalInformado: e.target.value })
                    }
                    placeholder="Ex: 2450.90"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-semibold font-mono-num"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Lançamentos Reconhecidos ({draft.lancamentos.length})
                  </h3>
                </div>

                {draft.lancamentos.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
                    Nenhum lançamento identificado neste arquivo. Você pode voltar e enviar outra
                    imagem ou adicionar manualmente depois.
                  </p>
                ) : (
                  draft.lancamentos.map((item, idx) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${
                        item.confiancaBaixa || item.valorIlegivel
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          required
                          maxLength={160}
                          value={item.estabelecimento}
                          onChange={(e) =>
                            updateDraftItem(idx, 'estabelecimento', e.target.value)
                          }
                          className="flex-1 min-h-[44px] font-semibold text-base sm:text-sm text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:outline-none bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => removeDraftItem(idx)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl cursor-pointer"
                          title="Remover lançamento"
                          aria-label="Remover lançamento"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input
                          type="date"
                          value={item.data}
                          onChange={(e) => updateDraftItem(idx, 'data', e.target.value)}
                          className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-base sm:text-xs font-mono-num bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                        <select
                          value={item.tipo}
                          onChange={(e) =>
                            updateDraftItem(idx, 'tipo', e.target.value as TransactionType)
                          }
                          className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-base sm:text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        >
                          {Object.entries(TIPOS_INFO).map(([key, info]) => (
                            <option key={key} value={key}>
                              {info.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.valorIlegivel ? '' : item.valor}
                          onChange={(e) =>
                            updateDraftItem(
                              idx,
                              'valor',
                              e.target.value === '' ? 0 : Number(e.target.value)
                            )
                          }
                          placeholder="Valor (R$)"
                          className="min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-base sm:text-xs font-semibold font-mono-num bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                        />
                        <div className="flex items-center text-xs text-slate-600 dark:text-slate-400 font-mono-num px-1">
                          {item.parcelaAtual > 0 && item.totalParcelas > 0
                            ? `Parcela ${item.parcelaAtual}/${item.totalParcelas}`
                            : 'À vista'}
                        </div>
                      </div>

                      {(item.observacao || item.confiancaBaixa || item.valorIlegivel) && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {item.observacao || 'Verifique este lançamento com o documento.'}
                          </span>
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </form>
          )}
        </div>

        <div className="px-5 py-3.5 pb-safe border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/95 flex items-center justify-between gap-3">
          {step === 'upload' ? (
            <>
              <button
                type="button"
                onClick={resetModal}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading || files.length === 0}
                onClick={handleExtract}
                className="min-h-[44px] inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {loading ? retryLabel || 'Interpretando com Gemini...' : 'Extrair Lançamentos'}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep('upload')}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                Voltar
              </button>
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-xs text-slate-600 dark:text-slate-400 font-mono-num">
                  Total:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {draft?.valorTotalInformado
                      ? formatBRL(Number(draft.valorTotalInformado))
                      : 'Não informado'}
                  </strong>
                </span>
                <button
                  type="submit"
                  form="review-invoice-form"
                  disabled={loading}
                  className="min-h-[44px] inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{loading ? 'Salvando...' : 'Confirmar e Salvar'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
