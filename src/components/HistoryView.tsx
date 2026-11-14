import { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import type { Invoice, InvoiceItem } from '../types/invoice';
import {
  calculateInvoiceReconciliation,
  formatBRL,
  formatDateBR,
  formatMonthBR,
} from '../utils/reconciliation';

interface HistoryViewProps {
  invoices: Invoice[];
  itemsByInvoice: Record<string, InvoiceItem[]>;
  selectedInvoiceId: string | null;
  onSelectInvoice: (id: string) => void;
  onDeleteInvoice: (id: string) => Promise<void>;
}

export default function HistoryView({
  invoices,
  itemsByInvoice,
  selectedInvoiceId,
  onSelectInvoice,
  onDeleteInvoice,
}: HistoryViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
          Histórico Mensal de Faturas
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Consulte períodos anteriores salvos ou remova uma fatura.
        </p>
      </div>

      {invoices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Nenhuma fatura salva no histórico ainda.
        </div>
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => {
            const items = itemsByInvoice[inv.id] || [];
            const rec = calculateInvoiceReconciliation(inv, items);
            const isSelected = inv.id === selectedInvoiceId;
            const total = rec.valorTotalInformado ?? rec.totalLiquidoCalculado;

            return (
              <div
                key={inv.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isSelected
                    ? 'border-blue-500 ring-2 ring-blue-100 dark:ring-blue-950'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectInvoice(inv.id)}
                  className="flex-1 text-left min-w-0 cursor-pointer space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-blue-700 dark:text-blue-400 font-mono-num">
                      {formatMonthBR(inv.mesReferencia)}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        rec.conferida
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {rec.conferida ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5" />
                      )}
                      {rec.conferida ? 'Conferida' : 'Pendente'}
                    </span>
                  </div>

                  <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                    {inv.titulo}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono-num">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Venc: {formatDateBR(inv.dataVencimento)} · {rec.quantidadeCompras} compras
                    </span>
                  </p>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onSelectInvoice(inv.id)}
                    className="min-h-[44px] text-left sm:text-right cursor-pointer flex flex-col justify-center"
                  >
                    <p className="font-bold text-slate-900 dark:text-slate-100 font-mono-num">
                      {formatBRL(total)}
                    </p>
                    <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold inline-flex items-center">
                      Abrir <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>

                  {confirmDeleteId === inv.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteInvoice(inv.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[44px] px-3 py-2 bg-rose-600 text-white text-xs font-semibold rounded-xl cursor-pointer"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[44px] px-2.5 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(inv.id)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      title="Excluir fatura"
                      aria-label="Excluir fatura"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
