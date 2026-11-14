import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { Invoice, InvoiceItem, Person } from '../types/invoice';
import {
  calculateDivisionByPerson,
  formatBRL,
  formatDateBR,
} from '../utils/reconciliation';

interface DivisionViewProps {
  invoice: Invoice | null;
  items: InvoiceItem[];
  people: Person[];
}

export default function DivisionView({ invoice, items, people }: DivisionViewProps) {
  const [copied, setCopied] = useState(false);

  if (!invoice) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
        Selecione uma fatura para visualizar a divisão automática.
      </div>
    );
  }

  const division = calculateDivisionByPerson(invoice, items, people);

  async function handleCopySummary() {
    if (!invoice) return;
    const linhas = [
      `*${invoice.titulo}* (Venc: ${formatDateBR(invoice.dataVencimento)})`,
      `Base da fatura: ${formatBRL(division.basePercentual)}`,
      '',
      ...division.porPessoa.map(
        (p) =>
          `• ${p.nome}: ${formatBRL(p.totalLiquido)} (${p.quantidadeCompras} compra${
            p.quantidadeCompras === 1 ? '' : 's'
          } - ${p.participacaoPercentual.toFixed(1)}%)`
      ),
    ];

    if (division.semResponsavel.totalLiquido !== 0 || division.semResponsavel.quantidadeCompras > 0) {
      linhas.push(
        `• Sem responsável (Pendente): ${formatBRL(division.semResponsavel.totalLiquido)} (${
          division.semResponsavel.participacaoPercentual.toFixed(1)
        }%)`
      );
    }

    await navigator.clipboard.writeText(linhas.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            Divisão Automática
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calculada em tempo real conforme os responsáveis atribuídos.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Resumo copiado' : 'Copiar resumo'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {division.porPessoa.map((row) => (
          <div
            key={row.pessoaId}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0"
                  style={{ backgroundColor: row.cor }}
                />
                <div className="min-w-0">
                  <h2 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base truncate">
                    {row.nome}
                  </h2>
                  {row.parentesco && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {row.parentesco}
                    </p>
                  )}
                </div>
              </div>

              <span className="text-sm font-bold text-blue-700 dark:text-blue-400 font-mono-num shrink-0">
                {row.participacaoPercentual.toFixed(1)}%
              </span>
            </div>

            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.max(0, row.participacaoPercentual))}%`,
                  backgroundColor: row.cor,
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Qtd. de compras</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 text-sm font-mono-num mt-0.5">
                  {row.quantidadeCompras}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500 dark:text-slate-400">Total individual</p>
                <p className="font-bold text-blue-700 dark:text-blue-400 text-base font-mono-num mt-0.5">
                  {formatBRL(row.totalLiquido)}
                </p>
              </div>
            </div>

            {(row.totalEncargos > 0 || row.totalAbatimentos > 0) && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                Compras: {formatBRL(row.totalCompras)}
                {row.totalEncargos > 0 ? ` · Encargos: +${formatBRL(row.totalEncargos)}` : ''}
                {row.totalAbatimentos > 0
                  ? ` · Estornos/Créd.: -${formatBRL(row.totalAbatimentos)}`
                  : ''}
              </p>
            )}
          </div>
        ))}

        {/* Card de itens pendentes sem responsável */}
        <div className="bg-slate-100/80 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-bold text-slate-800 dark:text-slate-200 text-sm sm:text-base">
                {division.semResponsavel.nome}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {division.semResponsavel.parentesco}
              </p>
            </div>
            <span className="text-sm font-bold text-slate-700 dark:text-slate-300 font-mono-num shrink-0">
              {division.semResponsavel.participacaoPercentual.toFixed(1)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-400 font-mono-num">
              {division.semResponsavel.quantidadeCompras} compra(s) sem identificação
            </span>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-base font-mono-num ml-auto">
              {formatBRL(division.semResponsavel.totalLiquido)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
