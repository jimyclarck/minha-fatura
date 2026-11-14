import type {
  DivisionResult,
  Invoice,
  InvoiceItem,
  Person,
  PersonDivisionRow,
  ReconciliationResult,
  TransactionType,
} from '../types/invoice';

export const TIPOS_INFO: Record<
  TransactionType,
  { label: string; textClass: string; sinal: 1 | -1 }
> = {
  compra: { label: 'Compra', textClass: 'text-blue-700 dark:text-blue-400', sinal: 1 },
  juros: { label: 'Juros / IOF', textClass: 'text-amber-700 dark:text-amber-400', sinal: 1 },
  tarifa: { label: 'Tarifa / Taxa', textClass: 'text-orange-700 dark:text-orange-400', sinal: 1 },
  estorno: { label: 'Estorno', textClass: 'text-emerald-700 dark:text-emerald-400', sinal: -1 },
  credito: { label: 'Crédito / Desc.', textClass: 'text-teal-700 dark:text-teal-400', sinal: -1 },
  pagamento: { label: 'Pagamento Ant.', textClass: 'text-cyan-700 dark:text-cyan-400', sinal: -1 },
  ajuste_debito: { label: 'Ajuste (+)', textClass: 'text-rose-700 dark:text-rose-400', sinal: 1 },
  ajuste_credito: { label: 'Ajuste (-)', textClass: 'text-emerald-700 dark:text-emerald-400', sinal: -1 },
};

export function round2(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value));
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sem data';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  return `${d}/${m}/${y}`;
}

export function formatMonthBR(yyyyMm: string | null | undefined): string {
  if (!yyyyMm) return 'Sem referência';
  const [y, m] = yyyyMm.split('-');
  const meses = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const idx = Number(m) - 1;
  return meses[idx] ? `${meses[idx]}/${y}` : yyyyMm;
}

export function calculateInvoiceReconciliation(
  invoice: Pick<Invoice, 'valorTotalInformado' | 'hasValorTotalInformado'> | null | undefined,
  items: InvoiceItem[]
): ReconciliationResult {
  const lancamentos = Array.isArray(items) ? items : [];
  const valorTotalInformado =
    invoice && invoice.hasValorTotalInformado ? round2(invoice.valorTotalInformado) : null;

  let totalCompras = 0;
  let totalJuros = 0;
  let totalTarifas = 0;
  let totalEstornos = 0;
  let totalCreditos = 0;
  let totalPagamentos = 0;
  let totalAjustesDebito = 0;
  let totalAjustesCredito = 0;

  let quantidadeCompras = 0;
  let itensComPendenciaLeitura = 0;

  for (const item of lancamentos) {
    if (item.valorIlegivel || item.confiancaBaixa || Number.isNaN(Number(item.valor))) {
      itensComPendenciaLeitura += 1;
    }
    const val = item.valorIlegivel ? 0 : round2(item.valor);

    switch (item.tipo) {
      case 'compra':
        totalCompras += val;
        quantidadeCompras += 1;
        break;
      case 'juros':
        totalJuros += val;
        break;
      case 'tarifa':
        totalTarifas += val;
        break;
      case 'estorno':
        totalEstornos += val;
        break;
      case 'credito':
        totalCreditos += val;
        break;
      case 'pagamento':
        totalPagamentos += val;
        break;
      case 'ajuste_debito':
        totalAjustesDebito += val;
        break;
      case 'ajuste_credito':
        totalAjustesCredito += val;
        break;
      default:
        totalCompras += val;
        quantidadeCompras += 1;
    }
  }

  totalCompras = round2(totalCompras);
  totalJuros = round2(totalJuros);
  totalTarifas = round2(totalTarifas);
  totalEstornos = round2(totalEstornos);
  totalCreditos = round2(totalCreditos);
  totalPagamentos = round2(totalPagamentos);
  totalAjustesDebito = round2(totalAjustesDebito);
  totalAjustesCredito = round2(totalAjustesCredito);

  const totalEncargos = round2(totalJuros + totalTarifas);
  const totalAbatimentos = round2(totalEstornos + totalCreditos + totalPagamentos);

  const totalLiquidoCalculado = round2(
    totalCompras + totalEncargos + totalAjustesDebito - totalAbatimentos - totalAjustesCredito
  );

  const possuiEncargosOuAjustes =
    totalEncargos > 0 ||
    totalAbatimentos > 0 ||
    totalAjustesDebito > 0 ||
    totalAjustesCredito > 0;

  const diferenca =
    valorTotalInformado !== null ? round2(valorTotalInformado - totalLiquidoCalculado) : null;

  const diferencaApenasCompras =
    valorTotalInformado !== null ? round2(valorTotalInformado - totalCompras) : null;

  const bateApenasCompras =
    diferencaApenasCompras !== null && Math.abs(diferencaApenasCompras) <= 0.01;

  const bateTotalLiquido = diferenca !== null && Math.abs(diferenca) <= 0.01;

  let status: ReconciliationResult['status'] = 'divergente';
  let mensagem = 'Há diferença entre os lançamentos e o total informado na fatura.';

  if (valorTotalInformado === null) {
    status = 'sem_total_informado';
    mensagem = 'Informe o valor total da fatura para concluir a conferência.';
  } else if (itensComPendenciaLeitura > 0) {
    status = 'revisao_necessaria';
    mensagem = `Existem ${itensComPendenciaLeitura} lançamento(s) marcados para verificação antes de fechar a conferência.`;
  } else if (bateTotalLiquido) {
    status = 'conferida';
    mensagem = possuiEncargosOuAjustes
      ? 'Fatura conferida! Compras, juros/tarifas, créditos e pagamentos fecham com o total informado.'
      : 'Fatura conferida! Todos os lançamentos fecham exatamente com o total informado.';
  } else if (bateApenasCompras && possuiEncargosOuAjustes) {
    status = 'divergente';
    mensagem =
      'Atenção: apenas a soma das compras bate com o total, mas existem juros, tarifas, créditos ou ajustes no documento que alteram o fechamento real.';
  }

  return {
    quantidadeCompras,
    quantidadeTotalLancamentos: lancamentos.length,
    totalCompras,
    totalJuros,
    totalTarifas,
    totalEncargos,
    totalEstornos,
    totalCreditos,
    totalPagamentos,
    totalAbatimentos,
    totalAjustesDebito,
    totalAjustesCredito,
    totalLiquidoCalculado,
    valorTotalInformado,
    diferenca,
    possuiEncargosOuAjustes,
    itensComPendenciaLeitura,
    conferida: status === 'conferida',
    status,
    mensagem,
  };
}

export function calculateDivisionByPerson(
  invoice: Pick<Invoice, 'valorTotalInformado' | 'hasValorTotalInformado'> | null | undefined,
  items: InvoiceItem[],
  people: Person[]
): DivisionResult {
  const lancamentos = Array.isArray(items) ? items : [];
  const reconciliation = calculateInvoiceReconciliation(invoice, lancamentos);
  const basePercentual =
    reconciliation.valorTotalInformado && reconciliation.valorTotalInformado > 0
      ? reconciliation.valorTotalInformado
      : reconciliation.totalLiquidoCalculado;

  const mapPessoas = new Map<string, PersonDivisionRow>();
  for (const person of people) {
    mapPessoas.set(person.id, {
      pessoaId: person.id,
      nome: person.nome,
      parentesco: person.parentesco || '',
      cor: person.cor || '#2563EB',
      quantidadeCompras: 0,
      totalCompras: 0,
      totalEncargos: 0,
      totalAbatimentos: 0,
      totalLiquido: 0,
      participacaoPercentual: 0,
    });
  }

  const semResponsavel: PersonDivisionRow = {
    pessoaId: null,
    nome: 'Sem responsável (Pendente)',
    parentesco: 'Aguardando atribuição',
    cor: '#94A3B8',
    quantidadeCompras: 0,
    totalCompras: 0,
    totalEncargos: 0,
    totalAbatimentos: 0,
    totalLiquido: 0,
    participacaoPercentual: 0,
  };

  for (const item of lancamentos) {
    const val = item.valorIlegivel ? 0 : round2(item.valor);
    const target =
      item.responsavelId && mapPessoas.has(item.responsavelId)
        ? mapPessoas.get(item.responsavelId)!
        : semResponsavel;

    if (item.tipo === 'compra') {
      target.quantidadeCompras += 1;
      target.totalCompras = round2(target.totalCompras + val);
      target.totalLiquido = round2(target.totalLiquido + val);
    } else if (item.tipo === 'juros' || item.tipo === 'tarifa' || item.tipo === 'ajuste_debito') {
      target.totalEncargos = round2(target.totalEncargos + val);
      target.totalLiquido = round2(target.totalLiquido + val);
    } else {
      target.totalAbatimentos = round2(target.totalAbatimentos + val);
      target.totalLiquido = round2(target.totalLiquido - val);
    }
  }

  const finalizeRow = (row: PersonDivisionRow): PersonDivisionRow => ({
    ...row,
    participacaoPercentual:
      basePercentual > 0 ? round2((row.totalLiquido / basePercentual) * 100) : 0,
  });

  const porPessoa = Array.from(mapPessoas.values())
    .map(finalizeRow)
    .sort((a, b) => b.totalLiquido - a.totalLiquido);

  return {
    porPessoa,
    semResponsavel: finalizeRow(semResponsavel),
    basePercentual: round2(basePercentual),
  };
}
