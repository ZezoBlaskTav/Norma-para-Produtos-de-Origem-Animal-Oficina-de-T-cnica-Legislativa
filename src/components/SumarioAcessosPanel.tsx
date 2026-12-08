import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  HardDrive,
  History,
  ImagePlus,
  ListTree,
  MessageSquareText,
  Pin,
  PinOff,
  Plus,
  Search,
  ShieldCheck,
  SpellCheck,
  X,
} from 'lucide-react';
import { LinguisticFinding, NormaDocument } from '../types/norma';
import { formatArtigoNumero, formatParagrafoNumero } from '../utils/legistica';
import {
  computeProgressiveStructure,
  isTechnicalOperationalProfile,
} from '../utils/normaProfiles';

export type EditorSectionId =
  | 'preliminar'
  | 'normativa'
  | 'final'
  | 'imagens'
  | 'observacoes';

export type EditorToolShortcutId =
  | 'importar'
  | 'previa'
  | 'validacao'
  | 'revisor'
  | 'checklist'
  | 'indice'
  | 'historico'
  | 'minutas'
  | 'drive';

interface SumarioAcessosPanelProps {
  open: boolean;
  doc: NormaDocument;
  reviewByField: Record<string, LinguisticFinding[]>;
  validationErrors: number;
  validationAlerts: number;
  reviewCount: number;
  checklistConformes: number;
  checklistTotal: number;
  indiceAssuntos: number;
  revisionsCount: number;
  cloudNormasCount: number;
  imagesCount: number;
  onClose: () => void;
  onJumpToSection: (section: EditorSectionId, focusFieldKey?: string) => void;
  onLocateField: (fieldKey: string) => void;
  onTriggerTool: (tool: EditorToolShortcutId) => void;
  onAddArtigo: () => void;
}

export const SumarioAcessosPanel: React.FC<SumarioAcessosPanelProps> = ({
  open,
  doc,
  reviewByField,
  validationErrors,
  validationAlerts,
  reviewCount,
  checklistConformes,
  checklistTotal,
  indiceAssuntos,
  revisionsCount,
  cloudNormasCount,
  imagesCount,
  onClose,
  onJumpToSection,
  onLocateField,
  onTriggerTool,
  onAddArtigo,
}) => {
  const [query, setQuery] = useState('');
  const [keepOpen, setKeepOpen] = useState(false);

  const isTech = isTechnicalOperationalProfile(doc.tipo);
  const progressiveLayout = useMemo(
    () => (isTech ? computeProgressiveStructure(doc.artigos) : null),
    [isTech, doc.artigos]
  );

  const articleFindingsCountMap = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [key, list] of Object.entries(reviewByField)) {
      const parts = key.split(':');
      if (parts.length >= 2) {
        const artId = parts[1];
        counts[artId] = (counts[artId] || 0) + list.length;
      }
    }
    return counts;
  }, [reviewByField]);

  const outlineEntries = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    let lastTit = '';
    let lastCap = '';
    let lastSec = '';
    let lastSub = '';

    return doc.artigos
      .map((art, idx) => {
        const prog = progressiveLayout?.[idx];
        const artLabel = prog
          ? prog.hasSections
            ? `Item ${prog.itemLabel}`
            : `Etapa ${prog.itemLabel}`
          : formatArtigoNumero(idx + 1, art.sufixo);

        const tit = art.titulo?.trim() || '';
        const cap = art.capitulo?.trim() || '';
        const sec = art.secao?.trim() || '';
        const sub = art.subsecao?.trim() || '';

        const headingsToShow: Array<{
          kind: 'titulo' | 'capitulo' | 'secao' | 'subsecao';
          text: string;
          fieldKey: string;
        }> = [];

        if (tit && tit !== lastTit) {
          lastTit = tit;
          lastCap = '';
          lastSec = '';
          lastSub = '';
          headingsToShow.push({
            kind: 'titulo',
            text: tit,
            fieldKey: `titulo:${art.id}`,
          });
        }
        if (cap && cap !== lastCap) {
          lastCap = cap;
          lastSec = '';
          lastSub = '';
          headingsToShow.push({
            kind: 'capitulo',
            text: cap,
            fieldKey: `capitulo:${art.id}`,
          });
        }
        if (sec && sec !== lastSec) {
          lastSec = sec;
          lastSub = '';
          headingsToShow.push({
            kind: 'secao',
            text: sec,
            fieldKey: `secao:${art.id}`,
          });
        }
        if (sub && sub !== lastSub) {
          lastSub = sub;
          headingsToShow.push({
            kind: 'subsecao',
            text: sub,
            fieldKey: `subsecao:${art.id}`,
          });
        }

        const paragrafosMeta = art.paragrafos.map((par, pIdx) => ({
          id: par.id,
          label: isTech
            ? prog?.subItemLabels[pIdx] || `${idx + 1}.${pIdx + 1}`
            : formatParagrafoNumero(pIdx, art.paragrafos.length, par.sufixo),
          texto: par.texto.trim(),
          fieldKey: `paragrafo:${art.id}:${par.id}`,
        }));

        const matchesQuery =
          !normalizedQuery ||
          artLabel.toLowerCase().includes(normalizedQuery) ||
          art.caput.toLowerCase().includes(normalizedQuery) ||
          tit.toLowerCase().includes(normalizedQuery) ||
          cap.toLowerCase().includes(normalizedQuery) ||
          sec.toLowerCase().includes(normalizedQuery) ||
          sub.toLowerCase().includes(normalizedQuery) ||
          paragrafosMeta.some(
            (p) =>
              p.label.toLowerCase().includes(normalizedQuery) ||
              p.texto.toLowerCase().includes(normalizedQuery)
          ) ||
          art.incisos.some((inc) =>
            inc.texto.toLowerCase().includes(normalizedQuery)
          );

        return {
          art,
          artLabel,
          headingsToShow,
          paragrafosMeta,
          findingsCount: articleFindingsCountMap[art.id] || 0,
          matchesQuery,
        };
      })
      .filter((entry) => entry.matchesQuery);
  }, [
    doc.artigos,
    progressiveLayout,
    isTech,
    query,
    articleFindingsCountMap,
  ]);

  if (!open) return null;

  const maybeCloseAfterNav = () => {
    if (!keepOpen) onClose();
  };

  const handleNavSection = (
    section: EditorSectionId,
    focusFieldKey?: string
  ) => {
    onJumpToSection(section, focusFieldKey);
    maybeCloseAfterNav();
  };

  const handleNavField = (fieldKey: string) => {
    onLocateField(fieldKey);
    maybeCloseAfterNav();
  };

  const handleNavTool = (tool: EditorToolShortcutId) => {
    onTriggerTool(tool);
    if (!keepOpen) onClose();
  };

  const observacoesLines = doc.observacoes?.trim()
    ? doc.observacoes
        .trim()
        .split('\n')
        .filter((l) => l.trim()).length
    : 0;

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/25"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Sumário de acessos do Editor Estruturado"
        className="relative z-10 w-[370px] max-w-[92vw] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Cabeçalho */}
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ListTree className="w-4 h-4 text-slate-800 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                Sumário de Acessos
              </h2>
              <p className="text-[11px] text-slate-500 tabular-nums truncate">
                {doc.tipo} · {doc.artigos.length}{' '}
                {isTech
                  ? doc.artigos.length === 1
                    ? 'item'
                    : 'itens'
                  : doc.artigos.length === 1
                    ? 'artigo'
                    : 'artigos'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setKeepOpen((v) => !v)}
              aria-pressed={keepOpen}
              title={
                keepOpen
                  ? 'Manter painel aberto após clicar em um acesso'
                  : 'Fechar automaticamente ao ir para o item'
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                keepOpen
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {keepOpen ? (
                <Pin className="w-3 h-3" />
              ) : (
                <PinOff className="w-3 h-3" />
              )}
              <span>Fixar</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar sumário de acessos"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Busca */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar artigo, capítulo ou texto..."
              className="w-full text-xs bg-white border border-slate-300 rounded-md pl-8 pr-7 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar filtro"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Conteúdo rolável */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {/* 1. Seções do Formulário */}
          <div className="p-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Seções do Editor
            </div>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleNavSection('preliminar', 'numero')}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between gap-2 text-xs text-slate-800"
              >
                <span className="font-medium truncate">
                  1. Parte Preliminar (Epígrafe, Ementa, Preâmbulo)
                </span>
              </button>
              <div className="pl-3 flex flex-wrap gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => handleNavField('numero')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Número/Data
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => handleNavField('ementa')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Ementa
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => handleNavField('fundamentoLegal')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Preâmbulo
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleNavSection('normativa')}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between gap-2 text-xs text-slate-800"
              >
                <span className="font-medium truncate">
                  2. Parte Normativa ({doc.artigos.length}{' '}
                  {isTech ? 'itens' : 'artigos'})
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleNavSection('final', 'vigencia')}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between gap-2 text-xs text-slate-800"
              >
                <span className="font-medium truncate">
                  3. Parte Final (Vigência, Revogações e Fecho)
                </span>
              </button>
              <div className="pl-3 flex flex-wrap gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => handleNavField('vigencia')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Vigência
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => handleNavField('localAssinatura')}
                  className="text-[11px] text-slate-600 hover:text-slate-900 underline underline-offset-2"
                >
                  Assinatura
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleNavSection('imagens')}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between gap-2 text-xs text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <ImagePlus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>4. Imagens e Anexos Gráficos</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {imagesCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleNavSection('observacoes')}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-between gap-2 text-xs text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 font-medium truncate">
                  <MessageSquareText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>5. Observações Internas</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {observacoesLines}
                </span>
              </button>
            </div>
          </div>

          {/* 2. Acessos Rápidos a Ferramentas */}
          <div className="p-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Ferramentas e Painéis
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => handleNavTool('importar')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <FileUp className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Importar texto</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('previa')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <Eye className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Prévia A4</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('validacao')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Requisitos</span>
                </span>
                <span
                  className={`text-[11px] tabular-nums shrink-0 ${
                    validationErrors > 0
                      ? 'text-red-700 font-semibold'
                      : validationAlerts > 0
                        ? 'text-amber-700 font-medium'
                        : 'text-emerald-700'
                  }`}
                >
                  {validationErrors + validationAlerts === 0
                    ? 'ok'
                    : validationErrors + validationAlerts}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('revisor')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <SpellCheck className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Revisor</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {reviewCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('checklist')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <ClipboardCheck className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Checklist</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {checklistConformes}/{checklistTotal}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('indice')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <BookOpen className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Índice</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {indiceAssuntos}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('historico')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <History className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Histórico</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {revisionsCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('minutas')}
                className="text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0 font-medium">
                  <FolderOpen className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="truncate">Minutas</span>
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {cloudNormasCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('drive')}
                className="col-span-2 text-left px-2.5 py-2 rounded-md border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <HardDrive className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Salvar cópia no Google Drive</span>
              </button>
            </div>
          </div>

          {/* 3. Navegação pelos Artigos / Dispositivos */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {isTech ? 'Itens e Seções' : 'Artigos e Divisões'}
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {outlineEntries.length} exibido(s)
              </span>
            </div>

            {outlineEntries.length === 0 ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500">
                Nenhum dispositivo encontrado para "{query}".
              </div>
            ) : (
              <div className="space-y-2">
                {outlineEntries.map((entry) => (
                  <div key={entry.art.id} className="space-y-1">
                    {entry.headingsToShow.map((h) => (
                      <button
                        key={h.fieldKey}
                        type="button"
                        onClick={() => handleNavField(h.fieldKey)}
                        className={`w-full text-left px-2 py-1 rounded hover:bg-slate-100 transition-colors block truncate ${
                          h.kind === 'titulo'
                            ? 'text-[11px] font-bold uppercase tracking-wide text-slate-900 mt-1.5'
                            : h.kind === 'capitulo'
                              ? 'text-[11px] font-semibold uppercase text-slate-700 pl-3'
                              : 'text-[11px] font-medium text-slate-600 pl-4'
                        }`}
                      >
                        {h.text}
                      </button>
                    ))}

                    <div className="rounded-md border border-slate-200/90 bg-white hover:border-slate-300 transition-colors">
                      <button
                        type="button"
                        onClick={() => handleNavField(`caput:${entry.art.id}`)}
                        className="w-full text-left px-2.5 py-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {entry.artLabel}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums truncate">
                            {[
                              entry.art.incisos.length > 0
                                ? `${entry.art.incisos.length} inc.`
                                : '',
                              entry.art.paragrafos.length > 0
                                ? `${entry.art.paragrafos.length} §`
                                : '',
                              entry.findingsCount > 0
                                ? `${entry.findingsCount} rev.`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'caput'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                          {entry.art.caput.trim() || '(Caput vazio)'}
                        </p>
                      </button>

                      {entry.paragrafosMeta.length > 0 && (
                        <div className="px-2.5 pb-2 pt-1 border-t border-slate-100 space-y-0.5">
                          {entry.paragrafosMeta.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => handleNavField(p.fieldKey)}
                              className="w-full text-left px-1.5 py-1 rounded hover:bg-slate-50 flex items-baseline gap-1.5 text-[11px] text-slate-700"
                            >
                              <span className="font-mono font-medium text-slate-800 whitespace-nowrap shrink-0">
                                {p.label}
                              </span>
                              <span className="truncate text-slate-500">
                                {p.texto || '(vazio)'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            {validationErrors === 0 ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Estrutura ativa</span>
              </>
            ) : (
              <>
                <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{validationErrors} pendência(s)</span>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              onAddArtigo();
              maybeCloseAfterNav();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isTech ? 'Novo item' : 'Novo artigo'}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
