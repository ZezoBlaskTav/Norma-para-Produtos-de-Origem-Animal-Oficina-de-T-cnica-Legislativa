import React, { useMemo, useState } from 'react';
import {
  Check,
  LocateFixed,
  MessageSquarePlus,
  MessageSquareText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { NormaDocument } from '../types/norma';
import { StoredEditorMark } from '../utils/localPersistence';
import {
  HIGHLIGHT_MARK_COLORS,
  HighlightMarkColor,
} from './RevisorLinguisticoPanel';

interface ObservacoesAoLadoPanelProps {
  doc: NormaDocument;
  editorMarks: StoredEditorMark[];
  observacoesText: string;
  stickyClassName?: string;
  onChangeObservacoesText: (nextText: string) => void;
  onLocateMark: (mark: StoredEditorMark) => void;
  onUpdateMarkNote: (markId: string, note: string) => void;
  onToggleMarkInObservacoes: (markId: string, inObservacoes: boolean) => void;
  onRemoveMark: (markId: string) => void;
  onOpenObservacoesSection: () => void;
  onClosePanel: () => void;
}

const LEFT_ACCENT_CLASS: Record<HighlightMarkColor, string> = {
  yellow: 'border-l-amber-400',
  green: 'border-l-lime-500',
  blue: 'border-l-sky-500',
  pink: 'border-l-pink-500',
  dark: 'border-l-slate-800',
};

function buildFieldOrderMap(doc: NormaDocument): Map<string, number> {
  const order = new Map<string, number>();
  let seq = 0;
  const reg = (key: string) => {
    if (!order.has(key)) {
      order.set(key, seq++);
    }
  };

  reg('epigrafe');
  reg('numero');
  reg('data');
  reg('esfera');
  reg('ementa');
  reg('fundamentoLegal');
  reg('autoridade');
  reg('ordemExecucao');

  for (const art of doc.artigos || []) {
    reg(`titulo:${art.id}`);
    reg(`capitulo:${art.id}`);
    reg(`secao:${art.id}`);
    reg(`subsecao:${art.id}`);
    reg(`caput:${art.id}`);

    for (const inc of art.incisos || []) {
      reg(`inciso:${art.id}:${inc.id}`);
      for (const al of inc.alineas || []) {
        reg(`alinea:${art.id}:${inc.id}:${al.id}`);
        for (const it of al.itens || []) {
          reg(`item:${art.id}:${inc.id}:${al.id}:${it.id}`);
          for (const sub of it.subitens || []) {
            reg(`subitem:${art.id}:${inc.id}:${al.id}:${it.id}:${sub.id}`);
          }
        }
      }
    }

    for (const par of art.paragrafos || []) {
      reg(`paragrafo:${art.id}:${par.id}`);
      for (const inc of par.incisos || []) {
        reg(`par-inciso:${art.id}:${par.id}:${inc.id}`);
        for (const al of inc.alineas || []) {
          reg(`par-alinea:${art.id}:${par.id}:${inc.id}:${al.id}`);
          for (const it of al.itens || []) {
            reg(`par-item:${art.id}:${par.id}:${inc.id}:${al.id}:${it.id}`);
            for (const sub of it.subitens || []) {
              reg(
                `par-subitem:${art.id}:${par.id}:${inc.id}:${al.id}:${it.id}:${sub.id}`
              );
            }
          }
        }
      }
    }
  }

  for (let rIdx = 0; rIdx < (doc.revogacoes || []).length; rIdx++) {
    reg(`revogacao:${rIdx}`);
  }

  reg('vigencia');
  reg('vigenciaData');
  reg('localAssinatura');
  reg('assinante');
  reg('cargoAssinante');

  return order;
}

function getAutoBulletPrefix(mark: StoredEditorMark): string {
  const cleanText = mark.text.replace(/\s+/g, ' ').trim();
  const prefix = mark.fieldLabel ? `[${mark.fieldLabel}] ` : '';
  return `• ${prefix}"${cleanText}"`;
}

export const ObservacoesAoLadoPanel: React.FC<ObservacoesAoLadoPanelProps> = ({
  doc,
  editorMarks,
  observacoesText,
  stickyClassName = '',
  onChangeObservacoesText,
  onLocateMark,
  onUpdateMarkNote,
  onToggleMarkInObservacoes,
  onRemoveMark,
  onOpenObservacoesSection,
  onClosePanel,
}) => {
  const [editingMarkId, setEditingMarkId] = useState<string | null>(null);
  const [markNoteDraft, setMarkNoteDraft] = useState('');
  const [addingGeneralNote, setAddingGeneralNote] = useState(false);
  const [generalNoteDraft, setGeneralNoteDraft] = useState('');

  const fieldOrderMap = useMemo(() => buildFieldOrderMap(doc), [doc]);

  const sortedMarks = useMemo(() => {
    return [...editorMarks].sort((a, b) => {
      const aOrd = fieldOrderMap.get(a.fieldKey) ?? Number.MAX_SAFE_INTEGER;
      const bOrd = fieldOrderMap.get(b.fieldKey) ?? Number.MAX_SAFE_INTEGER;
      if (aOrd !== bOrd) return aOrd - bOrd;
      if (a.start !== b.start) return a.start - b.start;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [editorMarks, fieldOrderMap]);

  const obsMarks = useMemo(
    () =>
      sortedMarks.filter(
        (m) => Boolean(m.note?.trim()) || Boolean(m.inObservacoes)
      ),
    [sortedMarks]
  );

  const highlightOnlyMarks = useMemo(
    () =>
      sortedMarks.filter(
        (m) => !m.note?.trim() && !m.inObservacoes
      ),
    [sortedMarks]
  );

  // Filtra linhas da caixa geral de observações que já estão representadas pelos cartões de trechos acima
  const generalLines = useMemo(() => {
    const rawLines = (observacoesText || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return [];

    const obsPrefixes = obsMarks.map((m) => getAutoBulletPrefix(m));
    return rawLines.filter((line) => {
      return !obsPrefixes.some(
        (pref) => line === pref || line.startsWith(`${pref} —`)
      );
    });
  }, [observacoesText, obsMarks]);

  const totalCount = obsMarks.length + generalLines.length;

  const startEditingMark = (mark: StoredEditorMark) => {
    setEditingMarkId(mark.id);
    setMarkNoteDraft(mark.note || '');
  };

  const commitEditingMark = (mark: StoredEditorMark) => {
    const trimmed = markNoteDraft.trim();
    onUpdateMarkNote(mark.id, trimmed);
    if (!trimmed && !mark.inObservacoes) {
      onToggleMarkInObservacoes(mark.id, true);
    }
    setEditingMarkId(null);
    setMarkNoteDraft('');
  };

  const handleAddGeneralNote = () => {
    const trimmed = generalNoteDraft.trim();
    if (!trimmed) {
      setAddingGeneralNote(false);
      return;
    }
    const current = (observacoesText || '').trim();
    const next = (current ? `${current}\n${trimmed}` : trimmed).slice(0, 4000);
    onChangeObservacoesText(next);
    setGeneralNoteDraft('');
    setAddingGeneralNote(false);
  };

  const handleRemoveGeneralLine = (lineToRemove: string) => {
    const remaining = (observacoesText || '')
      .split('\n')
      .filter((l) => l.trim() !== lineToRemove)
      .join('\n')
      .trim();
    onChangeObservacoesText(remaining);
  };

  return (
    <aside
      aria-label="Observações ao lado do texto da norma"
      className={`no-print bg-slate-50/90 border border-slate-200 rounded-xl p-3 space-y-3 ${stickyClassName}`}
    >
      {/* Cabeçalho da Coluna Lateral */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquareText className="w-4 h-4 text-slate-700 shrink-0" />
          <h3 className="text-xs font-semibold text-slate-900 truncate">
            Observações
          </h3>
          <span className="text-[11px] font-medium text-slate-500 tabular-nums shrink-0">
            ({totalCount})
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setAddingGeneralNote((v) => !v)}
            title="Adicionar nova nota geral da minuta"
            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3 h-3 shrink-0" />
            <span>Nota</span>
          </button>
          <button
            type="button"
            onClick={onClosePanel}
            title="Ocultar coluna de observações ao lado"
            aria-label="Ocultar coluna de observações ao lado"
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Campo rápido para nova nota geral */}
      {addingGeneralNote && (
        <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
          <textarea
            rows={2}
            value={generalNoteDraft}
            onChange={(e) => setGeneralNoteDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleAddGeneralNote();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setAddingGeneralNote(false);
              }
            }}
            placeholder="Escreva uma observação geral sobre esta minuta..."
            className="w-full text-xs bg-slate-50 border border-slate-300 rounded px-2 py-1.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 resize-y"
          />
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAddingGeneralNote(false);
                setGeneralNoteDraft('');
              }}
              className="px-2 py-1 text-[11px] text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleAddGeneralNote}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-slate-900 text-white hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
            >
              <Check className="w-3 h-3" />
              <span>Salvar</span>
            </button>
          </div>
        </div>
      )}

      {/* Lista vazia */}
      {obsMarks.length === 0 &&
        highlightOnlyMarks.length === 0 &&
        generalLines.length === 0 &&
        !addingGeneralNote && (
          <div className="bg-white border border-dashed border-slate-300 rounded-lg p-3 text-[11px] text-slate-500 leading-relaxed space-y-1.5">
            <p>
              Nenhuma observação registrada ainda.
            </p>
            <p>
              Selecione um trecho no texto oficial ou no editor e clique em{' '}
              <strong className="text-slate-700">+ Observações</strong> para
              comentar ao lado do dispositivo.
            </p>
          </div>
        )}

      {/* Cartões de Observações Vinculadas aos Trechos Marcados */}
      {obsMarks.length > 0 && (
        <div className="space-y-2">
          {obsMarks.map((mark) => {
            const colorMeta =
              HIGHLIGHT_MARK_COLORS[mark.color] || HIGHLIGHT_MARK_COLORS.yellow;
            const accentClass =
              LEFT_ACCENT_CLASS[mark.color] || LEFT_ACCENT_CLASS.yellow;
            const cleanText = mark.text.replace(/\s+/g, ' ').trim();
            const snippet =
              cleanText.slice(0, 110) + (cleanText.length > 110 ? '...' : '');
            const isEditing = editingMarkId === mark.id;
            const hasNote = Boolean(mark.note?.trim());

            return (
              <div
                key={mark.id}
                className={`bg-white border border-slate-200 border-l-[3px] ${accentClass} rounded-lg p-2.5 space-y-1.5`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onLocateMark(mark)}
                    title={`Ir para ${mark.fieldLabel}`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 hover:text-slate-950 hover:underline text-left min-w-0"
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-xs border shrink-0 ${colorMeta.swatchClass}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{mark.fieldLabel}</span>
                    <LocateFixed className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingMark(mark)}
                      title={hasNote ? 'Editar observação' : 'Adicionar comentário'}
                      aria-label={hasNote ? 'Editar observação' : 'Adicionar comentário'}
                      className="p-1 text-slate-400 hover:text-slate-800 rounded transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (hasNote) {
                          onUpdateMarkNote(mark.id, '');
                        }
                        onToggleMarkInObservacoes(mark.id, false);
                      }}
                      title="Retirar das observações (mantém o marca-texto)"
                      aria-label="Retirar das observações"
                      className="p-1 text-slate-400 hover:text-amber-700 rounded transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveMark(mark.id)}
                      title="Remover marcação e observação"
                      aria-label="Remover marcação e observação"
                      className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLocateMark(mark)}
                  className="block w-full text-left text-[11px] text-slate-500 italic leading-snug bg-slate-50 border border-slate-100 rounded px-2 py-1 hover:bg-slate-100/80 transition-colors"
                >
                  &ldquo;{snippet}&rdquo;
                </button>

                {isEditing ? (
                  <div className="space-y-1.5 pt-0.5">
                    <textarea
                      rows={2}
                      value={markNoteDraft}
                      onChange={(e) => setMarkNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          commitEditingMark(mark);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setEditingMarkId(null);
                        }
                      }}
                      placeholder="Escreva a observação deste dispositivo..."
                      className="w-full text-xs bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 resize-y"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingMarkId(null)}
                        className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-800 whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => commitEditingMark(mark)}
                        className="px-2 py-0.5 text-[11px] font-medium bg-slate-900 text-white hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                ) : hasNote ? (
                  <p
                    onClick={() => startEditingMark(mark)}
                    title="Clique para editar observação"
                    className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap cursor-pointer hover:text-slate-950"
                  >
                    {mark.note}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditingMark(mark)}
                    className="text-[11px] font-medium text-slate-600 hover:text-slate-950 underline underline-offset-2"
                  >
                    + Escrever comentário
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Marca-textos sem comentário explícito (com atalho rápido para anotar ao lado) */}
      {highlightOnlyMarks.length > 0 && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 tabular-nums">
            Trechos marcados ({highlightOnlyMarks.length})
          </div>
          <div className="space-y-1.5">
            {highlightOnlyMarks.map((mark) => {
              const colorMeta =
                HIGHLIGHT_MARK_COLORS[mark.color] || HIGHLIGHT_MARK_COLORS.yellow;
              const cleanText = mark.text.replace(/\s+/g, ' ').trim();
              const snippet =
                cleanText.slice(0, 65) + (cleanText.length > 65 ? '...' : '');
              const isEditing = editingMarkId === mark.id;

              return (
                <div
                  key={mark.id}
                  className="bg-white border border-slate-200 rounded-md p-2 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLocateMark(mark)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 hover:text-slate-950 hover:underline text-left min-w-0"
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-xs border shrink-0 ${colorMeta.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{mark.fieldLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditingMark(mark)}
                      className="text-[11px] font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap shrink-0"
                    >
                      + Anotar
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500 italic leading-snug">
                    &ldquo;{snippet}&rdquo;
                  </div>

                  {isEditing && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-100">
                      <textarea
                        rows={2}
                        value={markNoteDraft}
                        onChange={(e) => setMarkNoteDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            commitEditingMark(mark);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            setEditingMarkId(null);
                          }
                        }}
                        placeholder="Escreva uma observação para este trecho..."
                        className="w-full text-xs bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 resize-y"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingMarkId(null)}
                          className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:text-slate-800 whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => commitEditingMark(mark)}
                          className="px-2 py-0.5 text-[11px] font-medium bg-slate-900 text-white hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Observações gerais da seção 5 da minuta */}
      {generalLines.length > 0 && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 tabular-nums">
              Notas da minuta ({generalLines.length})
            </span>
            <button
              type="button"
              onClick={onOpenObservacoesSection}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap"
            >
              Editar tudo
            </button>
          </div>
          <div className="space-y-1.5">
            {generalLines.map((line, idx) => (
              <div
                key={`${idx}-${line.slice(0, 20)}`}
                className="bg-white border border-slate-200 rounded-md px-2.5 py-2 flex items-start justify-between gap-1.5"
              >
                <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap break-words min-w-0 flex-1">
                  {line}
                </p>
                <button
                  type="button"
                  onClick={() => handleRemoveGeneralLine(line)}
                  title="Remover esta nota"
                  aria-label="Remover esta nota"
                  className="p-0.5 text-slate-400 hover:text-red-600 rounded shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
