import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { Invoice, InvoiceItem, Person, TransactionType } from '../types/invoice';
import { TIPOS_INFO, formatBRL, formatDateBR } from '../utils/reconciliation';

interface TransactionsViewProps {
  invoice: Invoice | null;
  items: InvoiceItem[];
  people: Person[];
  initialResponsibleFilter?: string;
  onAssignResponsible: (invoiceId: string, itemId: string, responsavelId: string) => Promise<void>;
  onUpsertItem: (invoiceId: string, item: InvoiceItem, isNew: boolean) => Promise<void>;
  onDeleteItem: (invoiceId: string, itemId: string) => Promise<void>;
}

export default function TransactionsView({
  invoice,
  items,
  people,
  initialResponsibleFilter = 'todos',
  onAssignResponsible,
  onUpsertItem,
  onDeleteItem,
}: TransactionsViewProps) {
  const [search, setSearch] = useState('');
  const [filterResponsible, setFilterResponsible] = useState(initialResponsibleFilter);
  const [filterType, setFilterType] = useState('todos');
  const [editingItem, setEditingItem] = useState<{ item: InvoiceItem; isNew: boolean } | null>(
    null
  );
  const [saving, setSaving] = useState(false);

  if (!invoice) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-600 dark:text-slate-400">
        Importe ou selecione uma fatura para visualizar e atribuir os lançamentos.
      </div>
    );
  }

  async function handleSaveModal(e: FormEvent) {
    e.preventDefault();
    if (!editingItem || !invoice) return;
    setSaving(true);
    try {
      await onUpsertItem(
        invoice.id,
        {
          ...editingItem.item,
          valorIlegivel: false,
          confiancaBaixa: false,
        },
        editingItem.isNew
      );
      setEditingItem(null);
    } finally {
      setSaving(false);
    }
  }

  const filtered = items.filter((item) => {
    const matchText =
      !search.trim() ||
      item.estabelecimento.toLowerCase().includes(search.toLowerCase()) ||
      item.descricao.toLowerCase().includes(search.toLowerCase());

    const matchResp =
      filterResponsible === 'todos'
        ? true
        : filterResponsible === 'pendentes'
          ? !item.responsavelId
          : item.responsavelId === filterResponsible;

    const matchType = filterType === 'todos' ? true : item.tipo === filterType;

    return matchText && matchResp && matchType;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            Lançamentos e Atribuição
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Selecione o responsável pela compra diretamente em cada lançamento.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setEditingItem({
              isNew: true,
              item: {
                id: crypto.randomUUID(),
                data: new Date().toISOString().slice(0, 10),
                estabelecimento: '',
                descricao: '',
                valor: 0,
                valorIlegivel: false,
                tipo: 'compra',
                parcelaAtual: 0,
                totalParcelas: 0,
                responsavelId: '',
                confiancaBaixa: false,
                observacao: '',
              },
            })
          }
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar lançamento</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar estabelecimento ou descrição..."
            className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <select
          aria-label="Filtrar por responsável"
          value={filterResponsible}
          onChange={(e) => setFilterResponsible(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="todos">Todos os responsáveis</option>
          <option value="pendentes">Somente sem responsável (Pendentes)</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por tipo"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
        >
          <option value="todos">Todos os tipos</option>
          {Object.entries(TIPOS_INFO).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de Lançamentos (Clean Unboxed Metadata, Mobile-First) */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum lançamento encontrado com os filtros aplicados.
          </div>
        ) : (
          filtered.map((item) => {
            const tipoMeta = TIPOS_INFO[item.tipo] || TIPOS_INFO.compra;
            const isNegative = tipoMeta.sinal < 0;

            return (
              <div
                key={item.id}
                className={`bg-white dark:bg-slate-900 rounded-2xl border p-4 space-y-3 ${
                  item.confiancaBaixa || item.valorIlegivel
                    ? 'border-amber-300 dark:border-amber-800 bg-amber-50/20 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 break-words sm:truncate">
                      {item.estabelecimento}
                    </h3>

                    {/* Clean unboxed metadata with typographic separators */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-semibold ${tipoMeta.textClass}`}>
                        {tipoMeta.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{formatDateBR(item.data)}</span>
                      {item.parcelaAtual > 0 && item.totalParcelas > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-slate-700 dark:text-slate-300 font-medium">
                            Parcela {item.parcelaAtual}/{item.totalParcelas}
                          </span>
                        </>
                      )}
                      {(item.confiancaBaixa || item.valorIlegivel) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Verificar leitura
                          </span>
                        </>
                      )}
                    </div>

                    {item.descricao && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.descricao}</p>
                    )}
                    {item.observacao && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        {item.observacao}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-base font-bold font-mono-num ${
                        item.valorIlegivel
                          ? 'text-amber-700 dark:text-amber-400'
                          : isNegative
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {item.valorIlegivel
                        ? 'Ilegível'
                        : `${isNegative ? '- ' : ''}${formatBRL(item.valor)}`}
                    </p>
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <button
                        type="button"
                        onClick={() => setEditingItem({ item: { ...item }, isNew: false })}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-xl cursor-pointer"
                        title="Editar lançamento"
                        aria-label="Editar lançamento"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(invoice.id, item.id)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl cursor-pointer"
                        title="Excluir lançamento"
                        aria-label="Excluir lançamento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Campo explícito e editável: RESPONSÁVEL PELA COMPRA */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor={`resp-${item.id}`}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                  >
                    <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>RESPONSÁVEL PELA COMPRA</span>
                  </label>
                  <select
                    id={`resp-${item.id}`}
                    value={item.responsavelId || ''}
                    onChange={(e) => onAssignResponsible(invoice.id, item.id, e.target.value)}
                    className={`w-full sm:w-64 min-h-[44px] rounded-xl border px-3 py-2 text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      item.responsavelId
                        ? 'border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                        : 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <option value="">Pendente (Sem responsável)</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.nome}
                        {person.parentesco ? ` (${person.parentesco})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal de Edição / Novo Lançamento */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveModal}
            className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl p-5 pb-safe space-y-3.5 shadow-xl"
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {editingItem.isNew ? 'Novo Lançamento' : 'Editar Lançamento'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Fechar"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Estabelecimento
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={editingItem.item.estabelecimento}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    item: { ...editingItem.item, estabelecimento: e.target.value },
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Data
                </label>
                <input
                  type="date"
                  value={editingItem.item.data}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: { ...editingItem.item, data: e.target.value },
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editingItem.item.valor}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: {
                        ...editingItem.item,
                        valor: e.target.value === '' ? 0 : Number(e.target.value),
                      },
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tipo
                </label>
                <select
                  value={editingItem.item.tipo}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: {
                        ...editingItem.item,
                        tipo: e.target.value as TransactionType,
                      },
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-base sm:text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {Object.entries(TIPOS_INFO).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Parcela
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={editingItem.item.parcelaAtual || ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: {
                        ...editingItem.item,
                        parcelaAtual: Number(e.target.value || 0),
                      },
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Total
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0"
                  value={editingItem.item.totalParcelas || ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      item: {
                        ...editingItem.item,
                        totalParcelas: Number(e.target.value || 0),
                      },
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Descrição
              </label>
              <input
                type="text"
                maxLength={260}
                value={editingItem.item.descricao}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    item: { ...editingItem.item, descricao: e.target.value },
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-base sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                RESPONSÁVEL PELA COMPRA
              </label>
              <select
                value={editingItem.item.responsavelId}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    item: { ...editingItem.item, responsavelId: e.target.value },
                  })
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-base sm:text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="">Pendente (Sem responsável)</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="min-h-[44px] px-4 py-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
