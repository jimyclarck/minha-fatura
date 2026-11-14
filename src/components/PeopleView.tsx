import { useState, type FormEvent } from 'react';
import { Sparkles, Trash2, UserPlus } from 'lucide-react';
import type { Person } from '../types/invoice';

const PRESETS = [
  { nome: 'Eu', parentesco: 'Titular', cor: '#2563EB' },
  { nome: 'Minha esposa', parentesco: 'Cônjuge', cor: '#0EA5E9' },
  { nome: 'Minha sogra', parentesco: 'Família', cor: '#6366F1' },
  { nome: 'Meu pai', parentesco: 'Família', cor: '#0284C7' },
];

const COLORS = ['#2563EB', '#0EA5E9', '#6366F1', '#10B981', '#D97706', '#EC4899'];

interface PeopleViewProps {
  people: Person[];
  onAddPerson: (input: { nome: string; parentesco: string; cor: string }) => Promise<void>;
  onRemovePerson: (personId: string) => Promise<void>;
}

export default function PeopleView({
  people,
  onAddPerson,
  onRemovePerson,
}: PeopleViewProps) {
  const [nome, setNome] = useState('');
  const [parentesco, setParentesco] = useState('');
  const [cor, setCor] = useState(COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setBusy(true);
    try {
      await onAddPerson({ nome, parentesco, cor });
      setNome('');
      setParentesco('');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickPreset(preset: (typeof PRESETS)[number]) {
    const alreadyExists = people.some(
      (p) => p.nome.toLowerCase() === preset.nome.toLowerCase()
    );
    if (alreadyExists) return;
    setBusy(true);
    try {
      await onAddPerson(preset);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
          Cadastro de Pessoas
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cadastre os integrantes da família para atribuir as compras da fatura.
        </p>
      </div>

      {/* Atalhos rápidos */}
      <div className="bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-900 rounded-2xl p-4 space-y-3">
        <p className="text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span>Adição rápida com 1 toque:</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const exists = people.some(
              (p) => p.nome.toLowerCase() === preset.nome.toLowerCase()
            );
            return (
              <button
                key={preset.nome}
                type="button"
                disabled={exists || busy}
                onClick={() => handleQuickPreset(preset)}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white disabled:opacity-45 disabled:hover:bg-white dark:disabled:hover:bg-slate-900 disabled:hover:text-blue-700 dark:disabled:hover:text-blue-300 cursor-pointer whitespace-nowrap"
              >
                + {preset.nome}
              </button>
            );
          })}
        </div>
      </div>

      {/* Formulário Manual */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5"
      >
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Adicionar integrante
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome (ex: Minha mãe, Cunhado)"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            type="text"
            maxLength={60}
            value={parentesco}
            onChange={(e) => setParentesco(e.target.value)}
            placeholder="Parentesco / Apelido (opcional)"
            className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3.5 py-2 text-base sm:text-sm"
          />
          <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3">
            <div className="flex items-center flex-wrap gap-2 min-h-[44px]" role="radiogroup" aria-label="Cor">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCor(c)}
                  aria-label={`Cor ${c}`}
                  className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                    cor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-[420px]:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Salvar</span>
            </button>
          </div>
        </div>
      </form>

      {/* Lista de Pessoas Cadastradas */}
      {people.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Nenhuma pessoa cadastrada ainda. Use os botões acima para começar.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {people.map((person) => (
            <div
              key={person.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0"
                  style={{ backgroundColor: person.cor || '#2563EB' }}
                >
                  {person.nome.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                    {person.nome}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {person.parentesco || 'Integrante'}
                  </p>
                </div>
              </div>

              {confirmDeleteId === person.id ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await onRemovePerson(person.id);
                      setConfirmDeleteId(null);
                    }}
                    className="min-h-[44px] px-3 py-2 bg-rose-600 text-white text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Remover
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[44px] px-2.5 py-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(person.id)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                  title="Remover pessoa"
                  aria-label="Remover pessoa"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
