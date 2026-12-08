import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
  HardDrive,
  History,
  ListTree,
  Pin,
  PinOff,
  Plus,
  Search,
  ShieldCheck,
  SpellCheck,
  Wrench,
  X,
} from 'lucide-react';
import { ArtigoItem, LinguisticFinding, NormaDocument } from '../types/norma';
import { formatArtigoNumero } from '../utils/legistica';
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

export interface DivisionArticleRef {
  artId: string;
  artLabel: string;
  caputPreview: string;
  fieldKey: string;
}

export interface DivisionOutlineNode {
  id: string;
  kind: 'titulo' | 'capitulo' | 'secao' | 'subsecao' | 'iniciais';
  label: string;
  fieldKey: string;
  firstArtId: string;
  startIndex: number;
  endIndex: number;
  rangeLabel: string;
  compactRangeLabel: string;
  articleCount: number;
  children: DivisionOutlineNode[];
  articles: DivisionArticleRef[];
}

export interface DivisionOutlineSummary {
  roots: DivisionOutlineNode[];
  titulosCount: number;
  capitulosCount: number;
  secoesCount: number;
  hasExplicitDivisions: boolean;
}

function stripTrailingDot(value: string): string {
  return value.replace(/\.$/, '');
}

export function buildDivisionOutlineTree(
  artigos: ArtigoItem[],
  isTech: boolean
): DivisionOutlineSummary {
  const progressiveLayout = isTech ? computeProgressiveStructure(artigos) : null;

  const getArticleDisplayLabel = (idx: number, sufixo?: string) => {
    const prog = progressiveLayout?.[idx];
    if (prog) {
      return prog.hasSections
        ? `Item ${stripTrailingDot(prog.itemLabel)}`
        : `Etapa ${stripTrailingDot(prog.itemLabel)}`;
    }
    return stripTrailingDot(formatArtigoNumero(idx + 1, sufixo));
  };

  const getCompactNumber = (idx: number, sufixo?: string) => {
    const prog = progressiveLayout?.[idx];
    if (prog) {
      return stripTrailingDot(prog.itemLabel);
    }
    return stripTrailingDot(formatArtigoNumero(idx + 1, sufixo)).replace(
      /^Art\.\s*/i,
      ''
    );
  };

  const roots: DivisionOutlineNode[] = [];
  let leadingNode: DivisionOutlineNode | null = null;
  let currentTitulo: DivisionOutlineNode | null = null;
  let currentCapitulo: DivisionOutlineNode | null = null;
  let currentSecao: DivisionOutlineNode | null = null;
  let currentSubsecao: DivisionOutlineNode | null = null;

  let lastTit = '';
  let lastCap = '';
  let lastSec = '';
  let lastSub = '';

  let titulosCount = 0;
  let capitulosCount = 0;
  let secoesCount = 0;

  const createNode = (
    id: string,
    kind: DivisionOutlineNode['kind'],
    label: string,
    fieldKey: string,
    idx: number,
    artId: string
  ): DivisionOutlineNode => ({
    id,
    kind,
    label,
    fieldKey,
    firstArtId: artId,
    startIndex: idx,
    endIndex: idx,
    rangeLabel: '',
    compactRangeLabel: '',
    articleCount: 0,
    children: [],
    articles: [],
  });

  artigos.forEach((art, idx) => {
    const tit = art.titulo?.trim() || '';
    const cap = art.capitulo?.trim() || '';
    const sec = art.secao?.trim() || '';
    const sub = art.subsecao?.trim() || '';

    if (tit && tit !== lastTit) {
      lastTit = tit;
      lastCap = '';
      lastSec = '';
      lastSub = '';
      currentCapitulo = null;
      currentSecao = null;
      currentSubsecao = null;
      const node = createNode(
        `tit-${art.id}`,
        'titulo',
        tit,
        `titulo:${art.id}`,
        idx,
        art.id
      );
      roots.push(node);
      currentTitulo = node;
      titulosCount += 1;
    }

    if (cap && cap !== lastCap) {
      lastCap = cap;
      lastSec = '';
      lastSub = '';
      currentSecao = null;
      currentSubsecao = null;
      const node = createNode(
        `cap-${art.id}`,
        'capitulo',
        cap,
        `capitulo:${art.id}`,
        idx,
        art.id
      );
      if (currentTitulo) {
        currentTitulo.children.push(node);
      } else {
        roots.push(node);
      }
      currentCapitulo = node;
      capitulosCount += 1;
    }

    if (sec && sec !== lastSec) {
      lastSec = sec;
      lastSub = '';
      currentSubsecao = null;
      const node = createNode(
        `sec-${art.id}`,
        'secao',
        sec,
        `secao:${art.id}`,
        idx,
        art.id
      );
      const parent = currentCapitulo || currentTitulo;
      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
      currentSecao = node;
      secoesCount += 1;
    }

    if (sub && sub !== lastSub) {
      lastSub = sub;
      const node = createNode(
        `sub-${art.id}`,
        'subsecao',
        sub,
        `subsecao:${art.id}`,
        idx,
        art.id
      );
      const parent = currentSecao || currentCapitulo || currentTitulo;
      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
      currentSubsecao = node;
    }

    const artRef: DivisionArticleRef = {
      artId: art.id,
      artLabel: getArticleDisplayLabel(idx, art.sufixo),
      caputPreview: art.caput.trim() || '(Caput vazio)',
      fieldKey: `caput:${art.id}`,
    };

    const activeChain = [
      currentTitulo,
      currentCapitulo,
      currentSecao,
      currentSubsecao,
    ].filter((n): n is DivisionOutlineNode => n !== null);

    if (activeChain.length === 0) {
      if (!leadingNode) {
        leadingNode = createNode(
          `init-${art.id}`,
          'iniciais',
          isTech ? 'Itens Iniciais' : 'Disposições Iniciais',
          `caput:${art.id}`,
          idx,
          art.id
        );
        roots.push(leadingNode);
      }
      leadingNode.endIndex = idx;
      leadingNode.articleCount += 1;
      leadingNode.articles.push(artRef);
    } else {
      for (const ancestor of activeChain) {
        ancestor.endIndex = idx;
        ancestor.articleCount += 1;
      }
      activeChain[activeChain.length - 1].articles.push(artRef);
    }
  });

  const finalizeRanges = (node: DivisionOutlineNode) => {
    const startArt = artigos[node.startIndex];
    const endArt = artigos[node.endIndex];
    const firstFull = getArticleDisplayLabel(node.startIndex, startArt?.sufixo);
    const lastFull = getArticleDisplayLabel(node.endIndex, endArt?.sufixo);
    const firstCompact = getCompactNumber(node.startIndex, startArt?.sufixo);
    const lastCompact = getCompactNumber(node.endIndex, endArt?.sufixo);

    if (node.startIndex === node.endIndex) {
      node.rangeLabel = firstFull;
      node.compactRangeLabel = firstFull;
    } else {
      node.rangeLabel = `${firstFull} a ${lastFull}`;
      node.compactRangeLabel = isTech
        ? `Itens ${firstCompact}–${lastCompact}`
        : `Arts. ${firstCompact}–${lastCompact}`;
    }

    for (const child of node.children) {
      finalizeRanges(child);
    }
  };

  for (const root of roots) {
    finalizeRanges(root);
  }

  return {
    roots,
    titulosCount,
    capitulosCount,
    secoesCount,
    hasExplicitDivisions: titulosCount + capitulosCount + secoesCount > 0,
  };
}

function collectAllArticlesFromNode(
  node: DivisionOutlineNode
): DivisionArticleRef[] {
  const list = [...node.articles];
  for (const child of node.children) {
    list.push(...collectAllArticlesFromNode(child));
  }
  return list;
}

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
  const [showSecoes, setShowSecoes] = useState(false);
  const [expandedArticleNodes, setExpandedArticleNodes] = useState<
    Record<string, boolean>
  >({});
  const [toolsExpanded, setToolsExpanded] = useState(false);

  const isTech = isTechnicalOperationalProfile(doc.tipo);

  const outlineSummary = useMemo(
    () => buildDivisionOutlineTree(doc.artigos, isTech),
    [doc.artigos, isTech]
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

  const normalizedQuery = query.trim().toLowerCase();

  const filteredTree = useMemo(() => {
    if (!normalizedQuery) return outlineSummary.roots;

    const filterNode = (
      node: DivisionOutlineNode
    ): {
      node: DivisionOutlineNode;
      matchedSelf: boolean;
      matchedArticles: DivisionArticleRef[];
    } | null => {
      const matchedSelf =
        node.label.toLowerCase().includes(normalizedQuery) ||
        node.rangeLabel.toLowerCase().includes(normalizedQuery);

      const directMatchedArticles = node.articles.filter(
        (a) =>
          a.artLabel.toLowerCase().includes(normalizedQuery) ||
          a.caputPreview.toLowerCase().includes(normalizedQuery)
      );

      const filteredChildren = node.children
        .map(filterNode)
        .filter((res): res is NonNullable<typeof res> => res !== null);

      if (
        !matchedSelf &&
        directMatchedArticles.length === 0 &&
        filteredChildren.length === 0
      ) {
        return null;
      }

      return {
        node: {
          ...node,
          children: matchedSelf
            ? node.children
            : filteredChildren.map((c) => c.node),
          articles: matchedSelf ? node.articles : directMatchedArticles,
        },
        matchedSelf,
        matchedArticles: directMatchedArticles,
      };
    };

    return outlineSummary.roots
      .map(filterNode)
      .filter((res): res is NonNullable<typeof res> => res !== null)
      .map((res) => res.node);
  }, [normalizedQuery, outlineSummary.roots]);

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

  const toggleNodeArticles = (nodeId: string) => {
    setExpandedArticleNodes((prev) => ({
      ...prev,
      [nodeId]: !prev[nodeId],
    }));
  };

  const renderDivisionNode = (
    node: DivisionOutlineNode,
    depth: number
  ): React.ReactNode => {
    const isSecaoOrSub = node.kind === 'secao' || node.kind === 'subsecao';
    if (!normalizedQuery && !showSecoes && isSecaoOrSub) {
      return null;
    }

    const visibleChildren = node.children.filter((child) => {
      if (normalizedQuery || showSecoes) return true;
      return child.kind !== 'secao' && child.kind !== 'subsecao';
    });

    const nodeArticles =
      visibleChildren.length === 0
        ? collectAllArticlesFromNode(node)
        : node.articles;
    const isArticlesExpanded =
      Boolean(normalizedQuery) || Boolean(expandedArticleNodes[node.id]);

    const headingStyle =
      node.kind === 'titulo'
        ? 'text-xs font-bold uppercase tracking-wide text-slate-900 bg-slate-50/90 border border-slate-200 hover:border-slate-300'
        : node.kind === 'capitulo'
          ? 'text-xs font-semibold text-slate-800 hover:bg-slate-100/90 border border-transparent hover:border-slate-200'
          : node.kind === 'iniciais'
            ? 'text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200/80'
            : 'text-[11px] font-medium text-slate-600 hover:bg-slate-100';

    return (
      <div
        key={node.id}
        className={
          depth > 0 ? 'pl-3 border-l border-slate-200 space-y-1' : 'space-y-1.5'
        }
      >
        <div
          className={`rounded-md px-2.5 py-2 transition-colors flex items-start justify-between gap-2 ${headingStyle}`}
        >
          <button
            type="button"
            onClick={() => handleNavField(node.fieldKey)}
            className="text-left min-w-0 flex-1 space-y-0.5"
          >
            <div className="leading-snug break-words">{node.label}</div>
            <div className="text-[11px] font-normal font-mono tabular-nums text-slate-500">
              {node.rangeLabel} · {node.articleCount}{' '}
              {isTech
                ? node.articleCount === 1
                  ? 'item'
                  : 'itens'
                : node.articleCount === 1
                  ? 'art.'
                  : 'arts.'}
            </div>
          </button>

          {nodeArticles.length > 0 && !normalizedQuery && (
            <button
              type="button"
              onClick={() => toggleNodeArticles(node.id)}
              title={
                isArticlesExpanded
                  ? 'Ocultar artigos deste bloco'
                  : 'Listar artigos deste bloco'
              }
              aria-expanded={isArticlesExpanded}
              className="mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 hover:text-slate-900 hover:bg-white rounded border border-transparent hover:border-slate-200 shrink-0 whitespace-nowrap"
            >
              {isArticlesExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
              <span>{isTech ? 'Itens' : 'Arts.'}</span>
            </button>
          )}
        </div>

        {isArticlesExpanded && nodeArticles.length > 0 && (
          <div className="pl-2 space-y-0.5">
            {nodeArticles.map((art) => {
              const findingsCount = articleFindingsCountMap[art.artId] || 0;
              return (
                <button
                  key={art.artId}
                  type="button"
                  onClick={() => handleNavField(art.fieldKey)}
                  className="w-full text-left px-2 py-1 rounded hover:bg-slate-100 flex items-baseline justify-between gap-2 text-[11px] text-slate-700"
                >
                  <span className="flex items-baseline gap-1.5 min-w-0">
                    <span className="font-mono font-semibold text-slate-900 shrink-0 tabular-nums">
                      {art.artLabel}
                    </span>
                    <span className="truncate text-slate-500">
                      {art.caputPreview}
                    </span>
                  </span>
                  {findingsCount > 0 && (
                    <span className="text-[10px] font-medium text-amber-700 tabular-nums shrink-0">
                      {findingsCount} rev.
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {visibleChildren.length > 0 && (
          <div className="space-y-1">
            {visibleChildren.map((child) => renderDivisionNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const observacoesCount = doc.observacoes?.trim()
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
        aria-label="Sumário de Títulos e Capítulos do Editor Estruturado"
        className="relative z-10 w-[390px] max-w-[92vw] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col"
      >
        {/* Cabeçalho */}
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ListTree className="w-4 h-4 text-slate-800 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                Sumário · Títulos e Capítulos
              </h2>
              <p className="text-[11px] text-slate-500 tabular-nums truncate">
                {[
                  outlineSummary.titulosCount > 0
                    ? `${outlineSummary.titulosCount} ${
                        outlineSummary.titulosCount === 1 ? 'título' : 'títulos'
                      }`
                    : '',
                  outlineSummary.capitulosCount > 0
                    ? `${outlineSummary.capitulosCount} ${
                        outlineSummary.capitulosCount === 1
                          ? 'capítulo'
                          : 'capítulos'
                      }`
                    : '',
                  `${doc.artigos.length} ${
                    isTech
                      ? doc.artigos.length === 1
                        ? 'item'
                        : 'itens'
                      : doc.artigos.length === 1
                        ? 'artigo'
                        : 'artigos'
                  }`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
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

        {/* Busca rápida */}
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar título, capítulo ou nº do artigo..."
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

          {/* Faixa compacta de acesso às partes da norma */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600">
            <button
              type="button"
              onClick={() => handleNavSection('preliminar', 'numero')}
              className="hover:text-slate-950 hover:underline underline-offset-2 whitespace-nowrap"
            >
              1. Preliminar
            </button>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => handleNavSection('normativa')}
              className="hover:text-slate-950 hover:underline underline-offset-2 whitespace-nowrap"
            >
              2. Corpo
            </button>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => handleNavSection('final', 'vigencia')}
              className="hover:text-slate-950 hover:underline underline-offset-2 whitespace-nowrap"
            >
              3. Parte Final
            </button>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => handleNavSection('imagens')}
              className="hover:text-slate-950 hover:underline underline-offset-2 tabular-nums whitespace-nowrap"
            >
              4. Imagens ({imagesCount})
            </button>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => handleNavSection('observacoes')}
              className="hover:text-slate-950 hover:underline underline-offset-2 tabular-nums whitespace-nowrap"
            >
              5. Obs. ({observacoesCount})
            </button>
          </div>
        </div>

        {/* Lista Principal: Títulos e Capítulos */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isTech ? 'Seções e Subdivisões' : 'Títulos e Capítulos'}
            </span>
            {outlineSummary.secoesCount > 0 && !normalizedQuery && (
              <button
                type="button"
                onClick={() => setShowSecoes((v) => !v)}
                aria-pressed={showSecoes}
                className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                  showSecoes
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {showSecoes
                  ? `Ocultar seções (${outlineSummary.secoesCount})`
                  : `+ Seções (${outlineSummary.secoesCount})`}
              </button>
            )}
          </div>

          {!outlineSummary.hasExplicitDivisions && !normalizedQuery && (
            <div className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-[11px] text-slate-600 leading-relaxed">
              Este documento ainda não possui Títulos ou Capítulos. Use{' '}
              <span className="font-semibold text-slate-800">+ Título</span> ou{' '}
              <span className="font-semibold text-slate-800">+ Capítulo</span>{' '}
              nos artigos para organizar o sumário hierárquico.
            </div>
          )}

          {filteredTree.length === 0 ? (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500">
              Nenhum título, capítulo ou artigo encontrado para &quot;{query}
              &quot;.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredTree.map((node) => renderDivisionNode(node, 0))}
            </div>
          )}
        </div>

        {/* Ferramentas do Editor (recolhível para manter foco nos Títulos e Capítulos) */}
        <div className="border-t border-slate-200 bg-slate-50/50 shrink-0">
          <button
            type="button"
            onClick={() => setToolsExpanded((v) => !v)}
            aria-expanded={toolsExpanded}
            className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-700 hover:bg-slate-100/80 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Wrench className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Ferramentas e painéis</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
              <span>
                {validationErrors + validationAlerts > 0
                  ? `${validationErrors + validationAlerts} alertas`
                  : 'Importar · Revisor · Histórico'}
              </span>
              {toolsExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {toolsExpanded && (
            <div className="px-4 pb-3 pt-1 grid grid-cols-2 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => handleNavTool('importar')}
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <FileUp className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Importar texto</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('previa')}
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <Eye className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Prévia A4</span>
              </button>
              <button
                type="button"
                onClick={() => handleNavTool('validacao')}
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-between gap-1 text-slate-800"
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
                className="col-span-2 text-left px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-1.5 text-slate-800 font-medium"
              >
                <HardDrive className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="truncate">Salvar cópia no Google Drive</span>
              </button>
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-4 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-2 shrink-0">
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
