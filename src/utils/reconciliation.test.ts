import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDivisionByPerson,
  calculateInvoiceReconciliation,
} from './reconciliation.ts';
import type { Invoice, InvoiceItem, Person } from '../types/invoice.ts';

const baseInvoice = (valorTotalInformado: number, hasValorTotalInformado = true): Invoice => ({
  id: 'inv-1',
  ownerId: 'user-1',
  titulo: 'Fatura Teste',
  bancoEmissor: 'Nubank',
  mesReferencia: '2026-11',
  dataVencimento: '2026-11-15',
  valorTotalInformado,
  hasValorTotalInformado,
  pagamentoMinimo: 0,
  saldoAnterior: 0,
});

const makeItem = (partial: Partial<InvoiceItem>): InvoiceItem => ({
  id: 'item-1',
  data: '2026-11-01',
  estabelecimento: 'Loja Teste',
  descricao: '',
  valor: 0,
  valorIlegivel: false,
  tipo: 'compra',
  parcelaAtual: 0,
  totalParcelas: 0,
  responsavelId: '',
  confiancaBaixa: false,
  observacao: '',
  ...partial,
});

test('Não considera fatura conferida apenas pela soma das compras quando há tarifa ou juros', () => {
  const invoice = baseInvoice(1000.0);
  const items = [
    makeItem({ id: '1', tipo: 'compra', valor: 1000.0, responsavelId: 'eu' }),
    makeItem({ id: '2', tipo: 'tarifa', valor: 25.0 }),
  ];

  const rec = calculateInvoiceReconciliation(invoice, items);
  assert.equal(rec.conferida, false);
  assert.equal(rec.totalCompras, 1000.0);
  assert.equal(rec.totalLiquidoCalculado, 1025.0);
  assert.equal(rec.diferenca, -25.0);
});

test('Considera conferida quando compras + encargos - estornos fecham com total informado', () => {
  const invoice = baseInvoice(950.5);
  const items = [
    makeItem({ id: '1', tipo: 'compra', valor: 1000.0, responsavelId: 'eu' }),
    makeItem({ id: '2', tipo: 'juros', valor: 50.5, responsavelId: 'eu' }),
    makeItem({ id: '3', tipo: 'estorno', valor: 100.0, responsavelId: 'eu' }),
  ];

  const rec = calculateInvoiceReconciliation(invoice, items);
  assert.equal(rec.conferida, true);
  assert.equal(rec.totalLiquidoCalculado, 950.5);
  assert.equal(rec.diferenca, 0);
});

test('Bloqueia conferência se houver item com baixa confiança ou valor ilegível', () => {
  const invoice = baseInvoice(500.0);
  const items = [makeItem({ id: '1', tipo: 'compra', valor: 500.0, confiancaBaixa: true })];

  const rec = calculateInvoiceReconciliation(invoice, items);
  assert.equal(rec.conferida, false);
  assert.equal(rec.status, 'revisao_necessaria');
});

test('Calcula divisão automática corretamente incluindo estornos e pendentes', () => {
  const people: Person[] = [
    { id: 'eu', ownerId: 'user-1', nome: 'Eu', parentesco: 'Titular', cor: '#2563EB' },
    {
      id: 'esposa',
      ownerId: 'user-1',
      nome: 'Minha esposa',
      parentesco: 'Cônjuge',
      cor: '#0EA5E9',
    },
  ];
  const invoice = baseInvoice(1000.0);
  const items = [
    makeItem({ id: '1', tipo: 'compra', valor: 600.0, responsavelId: 'eu' }),
    makeItem({ id: '2', tipo: 'estorno', valor: 100.0, responsavelId: 'eu' }),
    makeItem({ id: '3', tipo: 'compra', valor: 300.0, responsavelId: 'esposa' }),
    makeItem({ id: '4', tipo: 'compra', valor: 200.0, responsavelId: '' }),
  ];

  const div = calculateDivisionByPerson(invoice, items, people);
  const eu = div.porPessoa.find((p) => p.pessoaId === 'eu')!;
  const esposa = div.porPessoa.find((p) => p.pessoaId === 'esposa')!;

  assert.equal(eu.totalLiquido, 500.0);
  assert.equal(eu.participacaoPercentual, 50);
  assert.equal(esposa.totalLiquido, 300.0);
  assert.equal(esposa.participacaoPercentual, 30);
  assert.equal(div.semResponsavel.totalLiquido, 200.0);
  assert.equal(div.semResponsavel.participacaoPercentual, 20);
});
