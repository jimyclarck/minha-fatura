import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Scale } from 'lucide-react';
import type { Invoice, InvoiceItem, TransactionType } from '../types/invoice';
import { calculateInvoiceReconciliation, formatBRL } from '../utils/reconciliation';

interface ReconciliationViewProps {
  invoice: Invoice | null;
  items: InvoiceItem[];
  onUpdateInvoiceTotal: (invoiceId: string, valorTotalInformado: number | null) => Promise<void>;
  onAddAdjustmentItem: (invoiceId: string, item: InvoiceItem) => Promise<void>;
}

export default function ReconciliationView({
  invoice,
  items,
  onUpdateInvoiceTotal,
  onAddAdjustmentItem,
}: ReconciliationViewProps) {
  const [totalInput, setTotalInput] = useState('');
  const [adjDesc, setAdjDesc] = useState('');
  const [adjValor, setAdjValor] = useState('');
  const [adjTipo, setAdjTipo] = useState<TransactionType>('juros');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (invoice) {
      setTotalInput(
        invoice.hasValorTotalInformado ? String(invoice.valorTotalInformado) : ''
      );
    }
  }, [invoice]);

  if (!invoice) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
        Selecione uma fatura para conferir os totais.
      </div>
    );
  }

  const rec = calculateInvoiceReconciliation(invoice, items);

  async function handleSaveTotalInformado(e: FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setSaving(true);
    try {
      const parsed = totalInput.trim() === '' ? null : Number(totalInput);
      await onUpdateInvoiceTotal(invoice.id, parsed);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddAdjustment(e: FormEvent) {
    e.preventDefault();
    if (!invoice || !adjDesc.trim() || !adjValor) return;
    setSaving(true);
    try {
      await onAddAdjustmentItem(invoice.id, {
        id: crypto.randomUUID(),
        data: invoice.dataVencimento || new Date().toISOString().slice(0, 10),
        estabelecimento: adjDesc.trim(),
        descricao: 'Lançamento incluído na conferência',
        valor: Math.abs(Number(adjValor)),
        valorIlegivel: false,
        tipo: adjTipo,
        parcelaAtual: 0,
        totalParcelas: 0,
        responsavelId: '',
        confiancaBaixa: false,
        observacao: '',
      });
      setAdjDesc('');
      setAdjValor('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
          Conferência da Fatura
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Compara compras, juros, tarifas, estornos, créditos e pagamentos com o total oficial.
        </p>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-2xl border p-4 flex items-start gap-3 ${
          rec.conferida
            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
            : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
        }`}
      >
        {rec.conferida ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5">
          <p className="font-bold text-sm">
            {rec.conferida ? 'Fatura Conferida' : 'Conferência Pendente / Divergente'}
          </p>
          <p className="text-xs leading-relaxed">{rec.mensagem}</p>
        </div>
      </div>

      {/* Composição Matemática */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Scale className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Composição dos Valores</span>
        </h2>

        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="py-2.5 flex justify-between items-baseline gap-3">
            <span className="text-slate-600 dark:text-slate-400 min-w-0">
              (+) Soma das compras ({rec.quantidadeCompras})
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono-num shrink-0">
              {formatBRL(rec.totalCompras)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between items-baseline gap-3">
            <span className="text-slate-600 dark:text-slate-400 min-w-0">
              (+) Juros / IOF / Encargos
            </span>
            <span className="font-semibold text-amber-700 dark:text-amber-400 font-mono-num shrink-0">
              {formatBRL(rec.totalJuros)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between items-baseline gap-3">
            <span className="text-slate-600 dark:text-slate-400 min-w-0">
              (+) Tarifas / Anuidade
            </span>
            <span className="font-semibold text-amber-700 dark:text-amber-400 font-mono-num shrink-0">
              {formatBRL(rec.totalTarifas)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between items-baseline gap-3">
            <span className="text-slate-600 dark:text-slate-400 min-w-0">
              (-) Estornos e Créditos
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono-num shrink-0">
              - {formatBRL(rec.totalEstornos + rec.totalCreditos)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between items-baseline gap-3">
            <span className="text-slate-600 dark:text-slate-400 min-w-0">
              (-) Pagamentos anteriores lançados
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono-num shrink-0">
              - {formatBRL(rec.totalPagamentos)}
            </span>
          </div>
          {(rec.totalAjustesDebito > 0 || rec.totalAjustesCredito > 0) && (
            <div className="py-2.5 flex justify-between items-baseline gap-3">
              <span className="text-slate-600 dark:text-slate-400 min-w-0">
                (+/-) Ajustes manuais
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono-num shrink-0">
                {formatBRL(rec.totalAjustesDebito - rec.totalAjustesCredito)}
              </span>
            </div>
          )}

          <div className="pt-3 pb-2 flex justify-between items-baseline gap-3 text-base font-bold">
            <span className="text-slate-900 dark:text-slate-100 min-w-0">
              Total Líquido Calculado
            </span>
            <span className="text-blue-700 dark:text-blue-400 font-mono-num shrink-0">
              {formatBRL(rec.totalLiquidoCalculado)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between items-baseline gap-3 text-base font-bold">
            <span className="text-slate-900 dark:text-slate-100 min-w-0">
              Total Informado na Fatura
            </span>
            <span className="text-slate-900 dark:text-slate-100 font-mono-num shrink-0">
              {formatBRL(rec.valorTotalInformado)}
            </span>
          </div>
          <div className="pt-2.5 flex justify-between items-baseline gap-3 text-sm font-bold">
            <span className="text-slate-900 dark:text-slate-100 min-w-0">
              Diferença (Informado - Calculado)
            </span>
            <span
              className={`font-mono-num shrink-0 ${
                rec.diferenca === null
                  ? 'text-slate-500 dark:text-slate-400'
                  : Math.abs(rec.diferenca) <= 0.01
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {rec.diferenca !== null ? formatBRL(rec.diferenca) : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Correções Manuais */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form
          onSubmit={handleSaveTotalInformado}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Corrigir Total da Fatura
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Informe ou ajuste o valor total exato que aparece no resumo do PDF.
          </p>
          <div className="flex flex-col min-[380px]:flex-row gap-2">
            <input
              type="number"
              step="0.01"
              value={totalInput}
              onChange={(e) => setTotalInput(e.target.value)}
              placeholder="Ex: 2450.90"
              className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-semibold font-mono-num"
            />
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
            >
              Atualizar
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddAdjustment}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Incluir Encargo, Crédito ou Ajuste
          </h3>
          <input
            type="text"
            required
            maxLength={160}
            value={adjDesc}
            onChange={(e) => setAdjDesc(e.target.value)}
            placeholder="Ex: IOF, Anuidade, Pagamento fatura anterior"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm"
          />
          <div className="grid grid-cols-2 sm:flex gap-2">
            <select
              value={adjTipo}
              onChange={(e) => setAdjTipo(e.target.value as TransactionType)}
              className="col-span-2 sm:flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-base sm:text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="juros">Juros / IOF (+)</option>
              <option value="tarifa">Tarifa (+)</option>
              <option value="ajuste_debito">Ajuste (+)</option>
              <option value="estorno">Estorno (-)</option>
              <option value="credito">Crédito (-)</option>
              <option value="pagamento">Pagamento Ant. (-)</option>
              <option value="ajuste_credito">Ajuste (-)</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={adjValor}
              onChange={(e) => setAdjValor(e.target.value)}
              placeholder="Valor"
              className="w-full sm:w-28 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1 bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-60 text-white text-sm sm:text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Incluir</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
