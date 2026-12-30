import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eraser,
  EyeOff,
  Highlighter,
  LocateFixed,
  MessageSquarePlus,
  RotateCcw,
  SpellCheck,
  Wand2,
  X,
} from 'lucide-react';
import {
  LinguisticCategory,
  LinguisticFinding,
  LinguisticReviewSummary,
} from '../types/norma';

const CATEGORY_META: Record<
  LinguisticCategory,
  {
    label: string;
    shortLabel: string;
    markClass: string;
    activeMarkClass: string;
    badgeTextClass: string;
    dotClass: string;
  }
> = {
  ortografia: {
    label: 'Ortografia e Digitação',
    shortLabel: 'Ortografia',
    markClass:
      'bg-red-100/90 text-red-950 border-b-2 border-red-600 hover:bg-red-200/80',
    activeMarkClass: 'bg-red-200 ring-2 ring-slate-900',
    badgeTextClass: 'text-red-700',
    dotClass: 'bg-red-600',
  },
  gramatica: {
    label: 'Gramática e Regência',
    shortLabel: 'Gramática',
    markClass:
      'bg-amber-100/90 text-amber-950 border-b-2 border-amber-600 hover:bg-amber-200/80',
    activeMarkClass: 'bg-amber-200 ring-2 ring-slate-900',
    badgeTextClass: 'text-amber-700',
    dotClass: 'bg-amber-600',
  },
  linguagem_juridica: {
    label: 'Linguagem Jurídica Formal',
    shortLabel: 'Linguagem Jurídica',
    markClass:
      'bg-sky-100/90 text-sky-950 border-b-2 border-sky-600 hover:bg-sky-200/80',
    activeMarkClass: 'bg-sky-200 ring-2 ring-slate-900',
    badgeTextClass: 'text-sky-700',
    dotClass: 'bg-sky-600',
  },
};

export type HighlightMarkColor = 'yellow' | 'green' | 'blue' | 'pink' | 'dark';

export const HIGHLIGHT_MARK_COLORS: Record<
  HighlightMarkColor,
  {
    label: string;
    previewClass: string;
    editorBackdropClass: string;
    swatchClass: string;
    orthoUnderlineClass: string;
    gramUnderlineClass: string;
    jurUnderlineClass: string;
  }
> = {
  yellow: {
    label: 'Amarelo',
    previewClass: 'bg-yellow-300/90 text-slate-950',
    editorBackdropClass: 'bg-yellow-300/65',
    swatchClass: 'bg-yellow-300 border-yellow-500',
    orthoUnderlineClass: 'underline decoration-wavy decoration-red-600 underline-offset-2',
    gramUnderlineClass: 'underline decoration-wavy decoration-amber-800 underline-offset-2',
    jurUnderlineClass: 'underline decoration-wavy decoration-sky-700 underline-offset-2',
  },
  green: {
    label: 'Verde',
    previewClass: 'bg-lime-200/95 text-slate-950',
    editorBackdropClass: 'bg-lime-300/60',
    swatchClass: 'bg-lime-300 border-lime-500',
    orthoUnderlineClass: 'underline decoration-wavy decoration-red-600 underline-offset-2',
    gramUnderlineClass: 'underline decoration-wavy decoration-amber-800 underline-offset-2',
    jurUnderlineClass: 'underline decoration-wavy decoration-sky-700 underline-offset-2',
  },
  blue: {
    label: 'Azul',
    previewClass: 'bg-sky-200/95 text-slate-950',
    editorBackdropClass: 'bg-sky-300/60',
    swatchClass: 'bg-sky-300 border-sky-500',
    orthoUnderlineClass: 'underline decoration-wavy decoration-red-600 underline-offset-2',
    gramUnderlineClass: 'underline decoration-wavy decoration-amber-800 underline-offset-2',
    jurUnderlineClass: 'underline decoration-wavy decoration-sky-800 underline-offset-2',
  },
  pink: {
    label: 'Rosa',
    previewClass: 'bg-pink-200/95 text-slate-950',
    editorBackdropClass: 'bg-pink-300/60',
    swatchClass: 'bg-pink-300 border-pink-500',
    orthoUnderlineClass: 'underline decoration-wavy decoration-red-700 underline-offset-2',
    gramUnderlineClass: 'underline decoration-wavy decoration-amber-800 underline-offset-2',
    jurUnderlineClass: 'underline decoration-wavy decoration-sky-700 underline-offset-2',
  },
  dark: {
    label: 'Escuro',
    previewClass: 'bg-slate-900 text-white',
    editorBackdropClass: 'bg-slate-800/20',
    swatchClass: 'bg-slate-900 border-slate-950',
    orthoUnderlineClass: 'underline decoration-wavy decoration-red-400 underline-offset-2',
    gramUnderlineClass: 'underline decoration-wavy decoration-amber-300 underline-offset-2',
    jurUnderlineClass: 'underline decoration-wavy decoration-sky-300 underline-offset-2',
  },
};

export const HIGHLIGHT_MARK_COLOR_ORDER: HighlightMarkColor[] = [
  'yellow',
  'green',
  'blue',
  'pink',
  'dark',
];

export interface PreviewSelectionRange {
  start: number;
  end: number;
  text: string;
}

export interface PreviewMarkedRange {
  id: string;
  start: number;
  end: number;
  text: string;
  color: HighlightMarkColor;
  note?: string;
  inObservacoes?: boolean;
}

interface HighlightedLegalTextProps {
  displayText: string;
  baseOffset?: number;
  findings: LinguisticFinding[];
  enabled: boolean;
  selectedFindingId: string | null;
  onSelectFinding: (finding: LinguisticFinding) => void;
  selectionRange?: { start: number; end: number } | null;
  selectionColor?: HighlightMarkColor;
  markedRanges?: PreviewMarkedRange[];
  rawText?: string;
  fieldLabel?: string;
  defaultMarkColor?: HighlightMarkColor;
  onSelectMarkColor?: (color: HighlightMarkColor) => void;
  onAddMark?: (
    range: PreviewSelectionRange,
    color: HighlightMarkColor,
    options?: { note?: string; inObservacoes?: boolean }
  ) => void;
  onUpdateMarkColor?: (markId: string, color: HighlightMarkColor) => void;
  onUpdateMarkNote?: (markId: string, note: string) => void;
  onRemoveMark?: (markId: string) => void;
  onAddToObservacoes?: (text: string, fieldLabel?: string, note?: string) => void;
  onOpenObservacoes?: () => void;
}

interface PreviewMarkPopoverState {
  range: PreviewSelectionRange;
  overlappingMarks: PreviewMarkedRange[];
  editingMark: PreviewMarkedRange | null;
  rect: {
    top: number;
    bottom: number;
    left: number;
    width: number;
  };
}

export const HighlightedLegalText: React.FC<HighlightedLegalTextProps> = React.memo(({
  displayText,
  baseOffset = 0,
  findings,
  enabled,
  selectedFindingId,
  onSelectFinding,
  selectionRange = null,
  selectionColor = 'yellow',
  markedRanges = [],
  rawText,
  fieldLabel,
  defaultMarkColor = 'yellow',
  onSelectMarkColor,
  onAddMark,
  onUpdateMarkColor,
  onUpdateMarkNote,
  onRemoveMark,
  onAddToObservacoes,
  onOpenObservacoes,
}) => {
  const textSpanRef = useRef<HTMLSpanElement | null>(null);
  const [popover, setPopover] = useState<PreviewMarkPopoverState | null>(null);
  const [obsAdded, setObsAdded] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const markInteractive = Boolean(
    onAddMark ||
      onUpdateMarkColor ||
      onUpdateMarkNote ||
      onRemoveMark ||
      onAddToObservacoes
  );

  useEffect(() => {
    if (!popover) return;

    const handleDocMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-preview-mark-popover="true"]')) return;
      setPopover(null);
      setObsAdded(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPopover(null);
        setObsAdded(false);
      }
    };

    const handleScroll = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('[data-preview-mark-popover="true"]')) return;
      setPopover(null);
    };

    document.addEventListener('mousedown', handleDocMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleDocMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [popover]);

  const handleTextSelectionCheck = useCallback(() => {
    const root = textSpanRef.current;
    if (!root || !markInteractive || !displayText) return;

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;

    const range = sel.getRangeAt(0);
    const startInRoot = root.contains(range.startContainer);
    const endInRoot = root.contains(range.endContainer);

    const startEl =
      range.startContainer.nodeType === Node.ELEMENT_NODE
        ? (range.startContainer as Element)
        : range.startContainer.parentElement;
    const endEl =
      range.endContainer.nodeType === Node.ELEMENT_NODE
        ? (range.endContainer as Element)
        : range.endContainer.parentElement;

    const startOther = startEl?.closest('[data-highlighted-legal-text="true"]');
    const endOther = endEl?.closest('[data-highlighted-legal-text="true"]');

    if (startOther && startOther !== root) return;
    if (endOther && endOther !== root) return;
    if (!startInRoot && !endInRoot) return;

    const effectiveRange = document.createRange();
    if (startInRoot) {
      effectiveRange.setStart(range.startContainer, range.startOffset);
    } else {
      effectiveRange.setStart(root, 0);
    }
    if (endInRoot) {
      effectiveRange.setEnd(range.endContainer, range.endOffset);
    } else {
      effectiveRange.selectNodeContents(root);
      effectiveRange.setStart(
        startInRoot ? range.startContainer : root,
        startInRoot ? range.startOffset : 0
      );
    }

    const preRange = document.createRange();
    preRange.selectNodeContents(root);
    preRange.setEnd(effectiveRange.startContainer, effectiveRange.startOffset);

    const relStart = preRange.toString().length;
    const selectedStr = effectiveRange.toString();
    const relEnd = relStart + selectedStr.length;

    if (relEnd <= relStart || !selectedStr.trim()) return;

    const baselineSource = rawText !== undefined ? rawText : displayText;
    const baselineBase = rawText !== undefined ? baseOffset : 0;
    const maxLen = baselineSource.length;

    const absStart = Math.max(0, Math.min(maxLen, baselineBase + relStart));
    const absEnd = Math.max(absStart, Math.min(maxLen, baselineBase + relEnd));
    if (absEnd <= absStart) return;

    const capturedText =
      rawText !== undefined
        ? rawText.slice(absStart, absEnd)
        : displayText.slice(relStart, relEnd);
    if (!capturedText.trim()) return;

    const rect = effectiveRange.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    const overlapping = markedRanges.filter(
      (m) => m.start < absEnd && m.end > absStart
    );
    const exactEditing =
      overlapping.length === 1 &&
      overlapping[0].start === absStart &&
      overlapping[0].end === absEnd
        ? overlapping[0]
        : null;

    setPopover({
      range: { start: absStart, end: absEnd, text: capturedText },
      overlappingMarks: overlapping,
      editingMark: exactEditing,
      rect: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        width: rect.width,
      },
    });
    setObsAdded(Boolean(exactEditing?.inObservacoes || exactEditing?.note?.trim()));
    setNoteDraft(exactEditing?.note || '');
    setShowNoteInput(Boolean(exactEditing?.note?.trim() || exactEditing?.inObservacoes));
  }, [baseOffset, displayText, markInteractive, markedRanges, rawText]);

  const openMarkPopoverFromElement = useCallback(
    (mark: PreviewMarkedRange, el: HTMLElement) => {
      if (!markInteractive) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const rect = el.getBoundingClientRect();
      setPopover({
        range: { start: mark.start, end: mark.end, text: mark.text },
        overlappingMarks: [mark],
        editingMark: mark,
        rect: {
          top: rect.top,
          bottom: rect.bottom,
          left: rect.left,
          width: rect.width,
        },
      });
      setObsAdded(Boolean(mark.inObservacoes || mark.note?.trim()));
      setNoteDraft(mark.note || '');
      setShowNoteInput(Boolean(mark.note?.trim() || mark.inObservacoes));
    },
    [markInteractive]
  );

  if (!displayText) {
    return <>{displayText}</>;
  }

  const fallbackColorStyle =
    HIGHLIGHT_MARK_COLORS[selectionColor] || HIGHLIGHT_MARK_COLORS.yellow;

  const mapped =
    enabled && findings.length > 0
      ? findings
          .map((f) => ({
            finding: f,
            relStart: f.start - baseOffset,
            relEnd: f.end - baseOffset,
          }))
          .filter((item) => item.relEnd > 0 && item.relStart < displayText.length)
          .map((item) => ({
            ...item,
            relStart: Math.max(0, item.relStart),
            relEnd: Math.min(displayText.length, item.relEnd),
          }))
          .filter((item) => item.relEnd > item.relStart)
          .sort((a, b) => a.relStart - b.relStart)
      : [];

  const validMarks =
    markedRanges.length > 0
      ? markedRanges
          .map((m) => ({
            mark: m,
            relStart: Math.max(0, m.start - baseOffset),
            relEnd: Math.min(displayText.length, m.end - baseOffset),
          }))
          .filter((item) => item.relEnd > item.relStart)
          .sort((a, b) => a.relStart - b.relStart)
      : [];

  let selRel: { relStart: number; relEnd: number } | null = null;
  if (selectionRange && selectionRange.end > selectionRange.start) {
    const rawStart = selectionRange.start - baseOffset;
    const rawEnd = selectionRange.end - baseOffset;
    if (rawEnd > 0 && rawStart < displayText.length) {
      const relStart = Math.max(0, rawStart);
      const relEnd = Math.min(displayText.length, rawEnd);
      if (relEnd > relStart) {
        selRel = { relStart, relEnd };
      }
    }
  }

  let contentNodes: React.ReactNode = displayText;

  if (mapped.length > 0 || validMarks.length > 0 || selRel !== null) {
    const points = new Set<number>([0, displayText.length]);
    for (const item of mapped) {
      points.add(item.relStart);
      points.add(item.relEnd);
    }
    for (const item of validMarks) {
      points.add(item.relStart);
      points.add(item.relEnd);
    }
    if (selRel) {
      points.add(selRel.relStart);
      points.add(selRel.relEnd);
    }

    const sortedPoints = Array.from(points).sort((a, b) => a - b);
    const parts: React.ReactNode[] = [];

    for (let i = 0; i < sortedPoints.length - 1; i++) {
      const segStart = sortedPoints[i];
      const segEnd = sortedPoints[i + 1];
      if (segEnd <= segStart) continue;

      const segment = displayText.slice(segStart, segEnd);
      const findingItem = mapped.find(
        (item) => segStart >= item.relStart && segEnd <= item.relEnd
      );

      let activeUserMark: PreviewMarkedRange | null = null;
      for (const item of validMarks) {
        if (segStart >= item.relStart && segEnd <= item.relEnd) {
          activeUserMark = item.mark;
        }
      }

      const isTempSelected =
        selRel !== null &&
        segStart >= selRel.relStart &&
        segEnd <= selRel.relEnd;

      if (!findingItem && !activeUserMark && !isTempSelected) {
        parts.push(
          <React.Fragment key={`txt-${segStart}`}>{segment}</React.Fragment>
        );
        continue;
      }

      const markColorStyle = activeUserMark
        ? HIGHLIGHT_MARK_COLORS[activeUserMark.color] || fallbackColorStyle
        : fallbackColorStyle;

      const hasMarkNote = Boolean(activeUserMark?.note?.trim());

      if ((activeUserMark || isTempSelected) && !findingItem) {
        parts.push(
          <mark
            key={`um-${segStart}-${activeUserMark?.id || 'sel'}`}
            data-user-mark-id={activeUserMark?.id}
            data-editor-selection={isTempSelected ? 'true' : undefined}
            title={
              activeUserMark && markInteractive
                ? hasMarkNote
                  ? `Obs.: ${activeUserMark.note!.trim()} (clique para editar ou alterar cor)`
                  : 'Trecho marcado — clique para alterar cor, anotar observação ou desmarcar'
                : undefined
            }
            onClick={(e) => {
              if (!activeUserMark || !markInteractive) return;
              e.stopPropagation();
              openMarkPopoverFromElement(activeUserMark, e.currentTarget);
            }}
            className={`${markColorStyle.previewClass} ${
              hasMarkNote
                ? 'underline decoration-dotted decoration-slate-700/80 underline-offset-4 print:no-underline'
                : ''
            } ${
              activeUserMark && markInteractive ? 'cursor-pointer' : ''
            } rounded-xs px-0.5 print:bg-transparent print:text-inherit print:px-0`}
          >
            {segment}
          </mark>
        );
        continue;
      }

      const finding = findingItem!.finding;
      const meta = CATEGORY_META[finding.categoria];
      const isSelected = selectedFindingId === finding.id;

      if (activeUserMark || isTempSelected) {
        const underlineClass =
          finding.categoria === 'ortografia'
            ? markColorStyle.orthoUnderlineClass
            : finding.categoria === 'gramatica'
              ? markColorStyle.gramUnderlineClass
              : markColorStyle.jurUnderlineClass;

        parts.push(
          <mark
            key={`um-f-${segStart}-${finding.id}`}
            data-user-mark-id={activeUserMark?.id}
            data-editor-selection={isTempSelected ? 'true' : undefined}
            role="button"
            tabIndex={0}
            title={
              hasMarkNote
                ? `${meta.shortLabel}: ${finding.titulo} · Obs.: ${activeUserMark!.note!.trim()}`
                : `${meta.shortLabel}: ${finding.titulo}`
            }
            onClick={(e) => {
              e.stopPropagation();
              onSelectFinding(finding);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectFinding(finding);
              }
            }}
            className={`cursor-pointer ${markColorStyle.previewClass} ${underlineClass} rounded-xs px-0.5 print:bg-transparent print:no-underline print:text-inherit print:px-0`}
          >
            {segment}
          </mark>
        );
        continue;
      }

      parts.push(
        <mark
          key={`f-${segStart}-${finding.id}`}
          role="button"
          tabIndex={0}
          title={`${meta.shortLabel}: ${finding.titulo}`}
          onClick={(e) => {
            e.stopPropagation();
            onSelectFinding(finding);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectFinding(finding);
            }
          }}
          className={`cursor-pointer rounded-xs px-0.5 transition-colors print:bg-transparent print:border-0 print:ring-0 print:text-inherit print:px-0 ${
            isSelected ? meta.activeMarkClass : meta.markClass
          }`}
        >
          {segment}
        </mark>
      );
    }

    contentNodes = parts;
  }

  if (!markInteractive) {
    return <>{contentNodes}</>;
  }

  const popoverTop = popover
    ? popover.rect.top < 76
      ? popover.rect.bottom + 8
      : popover.rect.top - 8
    : 0;
  const placeBelow = popover ? popover.rect.top < 76 : false;
  const popoverLeft = popover
    ? Math.max(
        12,
        Math.min(
          (typeof window !== 'undefined' ? window.innerWidth : 1024) - 340,
          popover.rect.left
        )
      )
    : 12;

  const savePopoverNote = () => {
    if (!popover) return;
    const trimmed = noteDraft.trim();
    if (popover.editingMark && onUpdateMarkNote) {
      onUpdateMarkNote(popover.editingMark.id, trimmed);
    } else if (onAddMark) {
      onAddMark(popover.range, popover.editingMark?.color || defaultMarkColor, {
        note: trimmed,
        inObservacoes: true,
      });
    }
    onAddToObservacoes?.(popover.range.text, fieldLabel, trimmed || undefined);
    window.getSelection()?.removeAllRanges();
    setPopover(null);
    setObsAdded(false);
    setShowNoteInput(false);
    setNoteDraft('');
  };

  return (
    <>
      <span
        ref={textSpanRef}
        data-highlighted-legal-text="true"
        onMouseUp={handleTextSelectionCheck}
        onKeyUp={handleTextSelectionCheck}
      >
        {contentNodes}
      </span>

      {popover &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="toolbar"
            aria-label="Opções de marcação no texto da prévia"
            data-preview-mark-popover="true"
            onMouseDown={(e) => {
              const tag = (e.target as HTMLElement | null)?.tagName;
              if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
                e.preventDefault();
              }
            }}
            style={{
              position: 'fixed',
              top: `${popoverTop}px`,
              left: `${popoverLeft}px`,
              transform: placeBelow ? 'none' : 'translateY(-100%)',
              zIndex: 70,
            }}
            className="no-print flex flex-wrap items-center gap-2 bg-white border border-slate-300 rounded-md px-2.5 py-1.5 shadow-lg text-xs text-slate-700 max-w-[calc(100vw-24px)]"
          >
            {(onAddMark || onUpdateMarkColor) && (
              <div className="flex items-center gap-1.5">
                <Highlighter className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="font-medium text-slate-800 whitespace-nowrap">
                  {popover.editingMark ? 'Cor:' : 'Marcar:'}
                </span>
                <div className="inline-flex items-center gap-1">
                  {HIGHLIGHT_MARK_COLOR_ORDER.map((colorKey) => {
                    const cMeta = HIGHLIGHT_MARK_COLORS[colorKey];
                    const isActive = popover.editingMark
                      ? popover.editingMark.color === colorKey
                      : defaultMarkColor === colorKey;
                    return (
                      <button
                        key={colorKey}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSelectMarkColor?.(colorKey);
                          if (popover.editingMark && onUpdateMarkColor) {
                            onUpdateMarkColor(popover.editingMark.id, colorKey);
                          } else {
                            onAddMark?.(popover.range, colorKey);
                          }
                          window.getSelection()?.removeAllRanges();
                          setPopover(null);
                          setObsAdded(false);
                          setShowNoteInput(false);
                        }}
                        aria-label={`Marcar trecho em ${cMeta.label}`}
                        title={`Marcar em ${cMeta.label}`}
                        className={`w-4 h-4 rounded-xs border transition-transform ${cMeta.swatchClass} ${
                          isActive
                            ? 'ring-2 ring-slate-900 ring-offset-1 scale-105'
                            : 'opacity-85 hover:opacity-100 hover:scale-105'
                        }`}
                      />
                    );
                  })}
                </div>
                {popover.overlappingMarks.length > 0 && onRemoveMark && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      for (const m of popover.overlappingMarks) {
                        onRemoveMark(m.id);
                      }
                      window.getSelection()?.removeAllRanges();
                      setPopover(null);
                      setObsAdded(false);
                      setShowNoteInput(false);
                    }}
                    title="Remover marcação deste trecho"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors whitespace-nowrap"
                  >
                    <Eraser className="w-3 h-3" />
                    <span>Desmarcar</span>
                  </button>
                )}
              </div>
            )}

            {(onAddMark || onUpdateMarkColor) &&
              (onAddToObservacoes || onUpdateMarkNote) && (
                <span
                  className="h-3.5 w-px bg-slate-200 shrink-0"
                  aria-hidden="true"
                />
              )}

            {(onAddToObservacoes || onUpdateMarkNote) && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (!showNoteInput) {
                      setShowNoteInput(true);
                    }
                    if (!obsAdded) {
                      if (popover.editingMark && onUpdateMarkNote) {
                        onUpdateMarkNote(
                          popover.editingMark.id,
                          noteDraft.trim()
                        );
                      } else {
                        onAddMark?.(popover.range, defaultMarkColor, {
                          note: noteDraft.trim(),
                          inObservacoes: true,
                        });
                      }
                      onAddToObservacoes?.(
                        popover.range.text,
                        fieldLabel,
                        noteDraft.trim() || undefined
                      );
                      setObsAdded(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-colors whitespace-nowrap ${
                    obsAdded
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {obsAdded ? (
                    <Check className="w-3 h-3 shrink-0" />
                  ) : (
                    <MessageSquarePlus className="w-3 h-3 shrink-0" />
                  )}
                  <span>
                    {obsAdded
                      ? showNoteInput
                        ? 'Nas observações'
                        : 'Adicionado'
                      : '+ Observações'}
                  </span>
                </button>
                {obsAdded && onOpenObservacoes && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setPopover(null);
                      setObsAdded(false);
                      setShowNoteInput(false);
                      onOpenObservacoes();
                    }}
                    className="px-1.5 py-0.5 text-[11px] font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap"
                  >
                    Ver obs.
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setPopover(null);
                setObsAdded(false);
                setShowNoteInput(false);
              }}
              aria-label="Fechar opções de marcação"
              className="p-0.5 text-slate-400 hover:text-slate-700 shrink-0 ml-auto"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            {showNoteInput && (onUpdateMarkNote || onAddMark) && (
              <div className="w-full flex items-center gap-1.5 pt-1.5 border-t border-slate-100">
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      savePopoverNote();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setPopover(null);
                      setShowNoteInput(false);
                    }
                  }}
                  placeholder="Escreva uma observação para exibir ao lado do texto..."
                  className="flex-1 min-w-[200px] text-xs bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={savePopoverNote}
                  className="px-2 py-1 text-[11px] font-medium bg-slate-900 text-white hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
                >
                  Salvar obs.
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
});

interface FieldReviewHintsProps {
  findings: LinguisticFinding[];
  onApplyFix: (finding: LinguisticFinding, replacement?: string) => void;
  onIgnore: (finding: LinguisticFinding) => void;
}

export const FieldReviewHints: React.FC<FieldReviewHintsProps> = ({
  findings,
  onApplyFix,
  onIgnore,
}) => {
  if (findings.length === 0) return null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2 space-y-2">
      {findings.map((f) => {
        const meta = CATEGORY_META[f.categoria];
        const suggestionOptions =
          f.alternativas && f.alternativas.length > 0
            ? f.alternativas
            : f.sugestaoTexto !== undefined
              ? [f.sugestaoTexto]
              : [];
        return (
          <div
            key={f.id}
            className="flex flex-wrap items-start justify-between gap-2 text-xs leading-relaxed"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <span
                className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1">
                <div>
                  <span className={`font-semibold ${meta.badgeTextClass}`}>
                    {meta.shortLabel}:
                  </span>{' '}
                  <span className="font-mono bg-white border border-slate-200 px-1 py-0.5 rounded text-slate-900">
                    {f.trecho}
                  </span>{' '}
                  <span className="text-slate-600">— {f.orientacao}</span>
                </div>
                {suggestionOptions.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-slate-500">
                      Substituir por:
                    </span>
                    {suggestionOptions.map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() => onApplyFix(f, alt)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors whitespace-nowrap"
                      >
                        <Wand2 className="w-3 h-3 text-emerald-700" />
                        <span>{alt}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {suggestionOptions.length === 1 && (
                <button
                  type="button"
                  onClick={() => onApplyFix(f, suggestionOptions[0])}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Corrigir: {suggestionOptions[0]}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onIgnore(f)}
                title="Ignorar este apontamento"
                className="px-1.5 py-0.5 text-xs text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap"
              >
                Ignorar
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface RevisorLinguisticoPanelProps {
  summary: LinguisticReviewSummary;
  ignoredCount: number;
  selectedFindingId: string | null;
  onSelectFinding: (finding: LinguisticFinding) => void;
  onApplyFix: (finding: LinguisticFinding, replacement?: string) => void;
  onApplyAllAutoFixes: () => void;
  onIgnore: (finding: LinguisticFinding) => void;
  onRestoreIgnored: () => void;
  onLocateField: (fieldKey: string) => void;
}

export const RevisorLinguisticoPanel: React.FC<RevisorLinguisticoPanelProps> = ({
  summary,
  ignoredCount,
  selectedFindingId,
  onSelectFinding,
  onApplyFix,
  onApplyAllAutoFixes,
  onIgnore,
  onRestoreIgnored,
  onLocateField,
}) => {
  const [filter, setFilter] = useState<'todos' | LinguisticCategory>('todos');

  const filtered = useMemo(() => {
    if (filter === 'todos') return summary.findings;
    return summary.findings.filter((f) => f.categoria === filter);
  }, [summary.findings, filter]);

  return (
    <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      {/* Cabeçalho e Resumo */}
      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <SpellCheck className="w-4 h-4 text-slate-700 shrink-0" />
              <span>Revisão Ortográfica, Gramatical e Linguagem Jurídica</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Detecta desvios ortográficos, crase, concordância, termos coloquiais,
              imprecisões e estrangeirismos em tempo real.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {ignoredCount > 0 && (
              <button
                type="button"
                onClick={onRestoreIgnored}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restaurar ignorados ({ignoredCount})</span>
              </button>
            )}
            {summary.totalAutoCorrigiveis > 0 && (
              <button
                type="button"
                onClick={onApplyAllAutoFixes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>
                  Corrigir automáticos ({summary.totalAutoCorrigiveis})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Métricas por categoria */}
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100">
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            <div className="text-xs text-slate-500">Ortografia / Digitação</div>
            <div
              className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                summary.totalOrtografia > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {summary.totalOrtografia}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            <div className="text-xs text-slate-500">Gramática / Regência</div>
            <div
              className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                summary.totalGramatica > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {summary.totalGramatica}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
            <div className="text-xs text-slate-500">Linguagem Jurídica</div>
            <div
              className={`text-lg font-semibold font-mono tabular-nums mt-0.5 ${
                summary.totalLinguagemJuridica > 0
                  ? 'text-sky-700'
                  : 'text-slate-900'
              }`}
            >
              {summary.totalLinguagemJuridica}
            </div>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'todos', label: `Todos (${summary.findings.length})` },
              {
                key: 'ortografia',
                label: `Ortografia (${summary.totalOrtografia})`,
              },
              {
                key: 'gramatica',
                label: `Gramática (${summary.totalGramatica})`,
              },
              {
                key: 'linguagem_juridica',
                label: `Linguagem Jurídica (${summary.totalLinguagemJuridica})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Apontamentos */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">
            {summary.findings.length === 0
              ? 'Nenhum desvio linguístico detectado na minuta'
              : 'Nenhum apontamento nesta categoria'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            O módulo monitora continuamente ortografia, digitação (palavras
            repetidas, acentuação, n/m antes de p/b), crase, concordância,
            expressões coloquiais, termos imprecisos, estrangeirismos e
            pleonasmos jurídicos.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 max-h-[680px] overflow-y-auto">
          {filtered.map((f) => {
            const meta = CATEGORY_META[f.categoria];
            const isSelected = selectedFindingId === f.id;
            return (
              <div
                key={f.id}
                onClick={() => onSelectFinding(f)}
                className={`p-4 space-y-2.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${meta.badgeTextClass}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${meta.dotClass}`}
                        aria-hidden="true"
                      />
                      {meta.label}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-slate-600">
                      {f.fieldLabel}
                    </span>
                  </div>

                  {f.severidade === 'erro' && (
                    <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Correção recomendada
                    </span>
                  )}
                </div>

                <div className="text-sm font-medium text-slate-900">
                  {f.titulo}
                </div>

                {/* Trecho detectado e sugestões */}
                <div className="flex flex-wrap items-center gap-2 text-xs bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  <span className="text-slate-500">Trecho:</span>
                  <code className="font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-900">
                    {f.trecho}
                  </code>
                  {(f.alternativas && f.alternativas.length > 0
                    ? f.alternativas
                    : f.sugestaoTexto !== undefined
                      ? [f.sugestaoTexto]
                      : []
                  ).map((alt, altIdx) => (
                    <React.Fragment key={alt}>
                      {altIdx === 0 && (
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onApplyFix(f, alt);
                        }}
                        title={`Substituir "${f.trecho}" por "${alt}"`}
                        className="font-mono px-1.5 py-0.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded text-emerald-900 font-medium transition-colors"
                      >
                        {alt}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {f.explicacao}{' '}
                  <strong className="text-slate-800">{f.orientacao}</strong>
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {f.sugestaoTexto !== undefined && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onApplyFix(f, f.sugestaoTexto);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Aplicar correção</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onLocateField(f.fieldKey);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
                  >
                    <LocateFixed className="w-3 h-3" />
                    <span>Ir ao campo</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onIgnore(f);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap"
                  >
                    <EyeOff className="w-3 h-3" />
                    <span>Ignorar</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
