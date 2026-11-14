import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  FileUp,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import type { Invoice, InvoiceItem, Person } from '../types/invoice';
import {
  calculateDivisionByPerson,
  calculateInvoiceReconciliation,
  formatBRL,
  formatDateBR,
} from '../utils/reconciliation';
import type { TabId } from './Layout';

function DonutChart({
  segments,
  totalLabel,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  totalLabel: string;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const positiveSegments = segments.filter((s) => s.value > 0);
  const sum = positiveSegments.reduce((acc, s) => acc + s.value, 0);

  let accumulated = 0;

  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="transparent"
          stroke="currentColor"
          className="text-slate-200 dark:text-slate-800"
          strokeWidth="16"
        />
        {sum > 0 &&
          positiveSegments.map((seg, idx) => {
            const dash = (seg.value / sum) * circumference;
            const offset = -accumulated;
            accumulated += dash;
            return (
              <circle
                key={idx}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Total</span>
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100 font-mono-num leading-tight">
          {totalLabel}
        </span>
      </div>
    </div>
  );
}

interface DashboardViewProps {
  invoice: Invoice | null;
  items: InvoiceItem[];
  people: Person[];
  onOpenImport: () => void;
  onNavigate: (tab: TabId) => void;
  onOpenUnassignedFilter: () => void;
}

export default function DashboardView({
  invoice,
  items,
  people,
  onOpenImport,
  onNavigate,
  onOpenUnassignedFilter,
}: DashboardViewProps) {
  if (!invoice) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
          <FileUp className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h1
            className="text-xl font-bold text-slate-900 dark:text-slate-100"
            style={{ textWrap: 'balance' }}
          >
            Importe sua primeira fatura
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Envie o PDF ou imagens da fatura do cartão. O Gemini extrai todas as compras, juros e
            estornos para você identificar quem comprou e dividir automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-[44px] inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileUp className="w-4 h-4" />
            <span>Importar Fatura (PDF / Imagem)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pessoas')}
            className="min-h-[44px] inline-flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Cadastrar Pessoas</span>
          </button>
        </div>
      </div>
    );
  }

  const reconciliation = calculateInvoiceReconciliation(invoice, items);
  const division = calculateDivisionByPerson(invoice, items, people);

  const valorTotalExibicao =
    reconciliation.valorTotalInformado ?? reconciliation.totalLiquidoCalculado;

  const comprasSemIdentificacao = items.filter((l) => !l.responsavelId && l.tipo === 'compra');

  const chartSegments = [
    ...division.porPessoa.map((p) => ({
      label: p.nome,
      value: Math.max(0, p.totalLiquido),
      color: p.cor,
    })),
    {
      label: 'Sem responsável',
      value: Math.max(0, division.semResponsavel.totalLiquido),
      color: '#94A3B8',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header da Fatura */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            {invoice.titulo}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1">
            {invoice.bancoEmissor && (
              <>
                <span>{invoice.bancoEmissor}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={`font-semibold inline-flex items-center gap-1 ${
                reconciliation.conferida
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {reconciliation.conferida ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {reconciliation.conferida ? 'Fatura Conferida' : 'Requer Conferência'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('conferencia')}
          className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            reconciliation.conferida
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900 hover:bg-emerald-100 dark:hover:bg-emerald-950/80'
              : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900 hover:bg-amber-100 dark:hover:bg-amber-950/80'
          }`}
        >
          {reconciliation.conferida ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          <span>{reconciliation.conferida ? 'Ver Conferência' : 'Conferir Diferenças'}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="bg-blue-600 dark:bg-blue-700 text-white rounded-2xl p-3.5 sm:p-5">
          <div className="flex items-center justify-between text-blue-100 text-xs font-medium gap-1">
            <span className="truncate">Valor da Fatura</span>
            <Wallet className="w-4 h-4 shrink-0" />
          </div>
          <p className="text-lg sm:text-2xl font-bold font-mono-num mt-2 leading-tight break-words">
            {formatBRL(valorTotalExibicao)}
          </p>
          <p className="text-[11px] text-blue-100 mt-1">
            {reconciliation.valorTotalInformado !== null
              ? 'Total informado na fatura'
              : 'Total líquido calculado'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium gap-1">
            <span className="truncate">Vencimento</span>
            <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-2 leading-tight">
            {formatDateBR(invoice.dataVencimento)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Data de pagamento</p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium gap-1">
            <span className="truncate">Compras</span>
            <ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-num mt-2 leading-tight">
            {reconciliation.quantidadeCompras}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
            {reconciliation.quantidadeTotalLancamentos} lançamentos totais
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenUnassignedFilter}
          className="text-left bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium gap-1">
            <span className="truncate">Sem Identificação</span>
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <p className="text-lg sm:text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono-num mt-2 leading-tight">
            {comprasSemIdentificacao.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-num break-words">
            {formatBRL(division.semResponsavel.totalLiquido)} pendentes
          </p>
        </button>
      </div>

      {/* Gráfico & Total por Pessoa */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
            Participação na Fatura
          </h2>
          <DonutChart segments={chartSegments} totalLabel={formatBRL(valorTotalExibicao)} />
          <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            {chartSegments
              .filter((s) => s.value > 0)
              .map((seg, i) => (
                <div key={i} className="flex items-center justify-between text-xs gap-2">
                  <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="truncate">{seg.label}</span>
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono-num shrink-0">
                    {formatBRL(seg.value)}
                  </span>
                </div>
              ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Total Atribuído por Pessoa
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('divisao')}
              className="min-h-[40px] inline-flex items-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver divisão detalhada
            </button>
          </div>

          {division.porPessoa.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Cadastre as pessoas da família para atribuir as compras e calcular a divisão.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('pessoas')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold text-xs rounded-xl hover:bg-blue-100 dark:hover:bg-blue-950 transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Cadastrar Eu, Minha esposa, Meu pai...</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {division.porPessoa.map((row) => (
                <div key={row.pessoaId} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: row.cor }}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {row.nome}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num shrink-0">
                        · {row.quantidadeCompras} compra{row.quantidadeCompras === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="text-right shrink-0 font-mono-num ml-auto">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {formatBRL(row.totalLiquido)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                        ({row.participacaoPercentual.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, row.participacaoPercentual))}%`,
                        backgroundColor: row.cor,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
