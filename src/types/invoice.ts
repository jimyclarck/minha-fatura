export type TransactionType =
  | 'compra'
  | 'estorno'
  | 'credito'
  | 'juros'
  | 'tarifa'
  | 'pagamento'
  | 'ajuste_debito'
  | 'ajuste_credito';

export interface InvoiceItem {
  id: string;
  ownerId?: string;
  invoiceId?: string;
  data: string; // YYYY-MM-DD or ""
  estabelecimento: string;
  descricao: string;
  valor: number;
  valorIlegivel: boolean;
  tipo: TransactionType;
  parcelaAtual: number; // 0 when single payment / not applicable
  totalParcelas: number; // 0 when single payment / not applicable
  responsavelId: string; // "" when unassigned/pending
  confiancaBaixa: boolean;
  observacao: string;
}

export interface Invoice {
  id: string;
  ownerId: string;
  titulo: string;
  bancoEmissor: string;
  mesReferencia: string; // YYYY-MM
  dataVencimento: string; // YYYY-MM-DD or ""
  valorTotalInformado: number;
  hasValorTotalInformado: boolean;
  pagamentoMinimo: number;
  saldoAnterior: number;
}

export interface Person {
  id: string;
  ownerId: string;
  nome: string;
  parentesco: string;
  cor: string;
}

export interface ExtractedInvoiceDraft {
  titulo: string;
  bancoEmissor: string;
  mesReferencia: string;
  dataVencimento: string;
  valorTotalInformado: string;
  pagamentoMinimo: number;
  saldoAnterior: number;
  avisosLeitura: string[];
  lancamentos: InvoiceItem[];
}

export type ReconciliationStatus =
  | 'conferida'
  | 'divergente'
  | 'revisao_necessaria'
  | 'sem_total_informado';

export interface ReconciliationResult {
  quantidadeCompras: number;
  quantidadeTotalLancamentos: number;
  totalCompras: number;
  totalJuros: number;
  totalTarifas: number;
  totalEncargos: number;
  totalEstornos: number;
  totalCreditos: number;
  totalPagamentos: number;
  totalAbatimentos: number;
  totalAjustesDebito: number;
  totalAjustesCredito: number;
  totalLiquidoCalculado: number;
  valorTotalInformado: number | null;
  diferenca: number | null;
  possuiEncargosOuAjustes: boolean;
  itensComPendenciaLeitura: number;
  conferida: boolean;
  status: ReconciliationStatus;
  mensagem: string;
}

export interface PersonDivisionRow {
  pessoaId: string | null;
  nome: string;
  parentesco: string;
  cor: string;
  quantidadeCompras: number;
  totalCompras: number;
  totalEncargos: number;
  totalAbatimentos: number;
  totalLiquido: number;
  participacaoPercentual: number;
}

export interface DivisionResult {
  porPessoa: PersonDivisionRow[];
  semResponsavel: PersonDivisionRow;
  basePercentual: number;
}
