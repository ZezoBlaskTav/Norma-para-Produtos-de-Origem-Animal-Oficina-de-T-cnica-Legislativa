import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Info,
  Link2,
  ListChecks,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import { Lc95RequirementId, NormaTipo } from '../types/norma';
import { auditNormaText } from '../utils/legistica';
import { auditCrossReferences } from '../utils/crossReferenceAudit';
import { isTechnicalOperationalProfile } from '../utils/normaProfiles';
import {
  DEFAULT_AI_MODEL_AUDITORIA,
  SelectableAiModelPresetId,
  getAiModelSpec,
} from '../utils/aiModels';
import { AiAuditResult, requestAiNormaAudit } from '../utils/auditoriaAssistant';
import {
  LC95_PRESETS,
  LC95_REQUIREMENTS,
  LC95_REQUIREMENTS_MAP,
  Lc95PresetId,
  autoSelectLc95Requirements,
  evaluateSelectedLc95Requirements,
  getPresetRequirements,
} from '../utils/lc95Requirements';

export type AuditSourceMode = 'editor' | 'ajuste' | 'avulso';
type AuditScopeMode = 'direcionada' | 'geral';

interface AuditorNormaViewProps {
  source: AuditSourceMode;
  onChangeSource: (next: AuditSourceMode) => void;
  text: string;
  onChangeCustomText: (next: string) => void;
  editorDocTitle: string;
  ajusteDocTitle: string;
  activeDocTipo?: NormaTipo;
  aiModelAuditoria?: SelectableAiModelPresetId;
  onOpenAccountAiSettings?: () => void;
}

const EXEMPLO_COM_ERROS = `Regulamento de Uso de Espaços Públicos

Dispõe sobre a utilização de espaços públicos e revoga disposições.

Art. 1 O uso dos espaços públicos depende de autorização prévia, observando critérios de segurança, limpeza, etc.
§ 1º O requerimento deve ser protocolado com antecedência de 15 dias e/ou mediante justificativa.

Art. 10º O descumprimento acarretará advertência, multa, conforme o caso, nos termos do art. 1º, que trata das penalidades e infrações, observado o art. 18.

Art. 11º Revogam-se as disposições em contrário.`;

export const AuditorNormaView: React.FC<AuditorNormaViewProps> = ({
  source,
  onChangeSource,
  text,
  onChangeCustomText,
  editorDocTitle,
  ajusteDocTitle,
  activeDocTipo,
  aiModelAuditoria = DEFAULT_AI_MODEL_AUDITORIA,
  onOpenAccountAiSettings,
}) => {
  const effectiveTipo = source === 'avulso' ? undefined : activeDocTipo;
  const isTechMode = Boolean(
    effectiveTipo && isTechnicalOperationalProfile(effectiveTipo)
  );
  const activeAiSpec = useMemo(
    () => getAiModelSpec(aiModelAuditoria),
    [aiModelAuditoria]
  );

  // Estado de Auditoria Direcionada por Requisitos da LC nº 95/1998
  const [scopeMode, setScopeMode] = useState<AuditScopeMode>('direcionada');
  const [autoSyncReqs, setAutoSyncReqs] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<Lc95PresetId>('auto');
  const [manualRequirements, setManualRequirements] = useState<
    Lc95RequirementId[]
  >(() => autoSelectLc95Requirements(text, effectiveTipo).selected);
  const [selectorExpanded, setSelectorExpanded] = useState<boolean>(true);

  const autoDetection = useMemo(
    () => autoSelectLc95Requirements(text, effectiveTipo),
    [text, effectiveTipo]
  );

  const selectedRequirements = useMemo(
    () => (autoSyncReqs ? autoDetection.selected : manualRequirements),
    [autoSyncReqs, autoDetection.selected, manualRequirements]
  );

  const activeFilterRequirements = useMemo(
    () =>
      scopeMode === 'direcionada' && selectedRequirements.length > 0
        ? selectedRequirements
        : undefined,
    [scopeMode, selectedRequirements]
  );

  const summary = useMemo(
    () => auditNormaText(text, effectiveTipo, activeFilterRequirements),
    [text, effectiveTipo, activeFilterRequirements]
  );

  const crossAudit = useMemo(() => auditCrossReferences(text), [text]);

  const requirementRows = useMemo(() => {
    if (scopeMode !== 'direcionada' || selectedRequirements.length === 0) {
      return [];
    }
    return evaluateSelectedLc95Requirements(
      text,
      summary,
      selectedRequirements,
      effectiveTipo
    );
  }, [scopeMode, selectedRequirements, text, summary, effectiveTipo]);

  const [aiAuditLoading, setAiAuditLoading] = useState(false);
  const [aiAuditError, setAiAuditError] = useState<string | null>(null);
  const [aiAuditResult, setAiAuditResult] = useState<AiAuditResult | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const handleSelectAuto = () => {
    setScopeMode('direcionada');
    setAutoSyncReqs(true);
    setActivePreset('auto');
    setManualRequirements(autoDetection.selected);
  };

  const handleApplyPreset = (preset: Lc95PresetId) => {
    if (preset === 'auto') {
      handleSelectAuto();
      return;
    }
    setScopeMode('direcionada');
    setAutoSyncReqs(false);
    setActivePreset(preset);
    setManualRequirements(getPresetRequirements(preset));
  };

  const handleToggleRequirement = (reqId: Lc95RequirementId) => {
    setScopeMode('direcionada');
    const base = autoSyncReqs ? autoDetection.selected : manualRequirements;
    const exists = base.includes(reqId);
    const next = exists
      ? base.filter((id) => id !== reqId)
      : LC95_REQUIREMENTS.map((r) => r.id).filter(
          (id) => id === reqId || base.includes(id)
        );
    setAutoSyncReqs(false);
    setActivePreset('todos');
    setManualRequirements(next);
  };

  const handleRunAiAudit = async (
    overrideRequirements?: Lc95RequirementId[]
  ) => {
    if (text.trim().length < 10) {
      setAiAuditError(
        'Informe ao menos um trecho normativo antes de iniciar a auditoria com IA.'
      );
      return;
    }

    const reqsToSend = overrideRequirements ?? activeFilterRequirements;

    if (
      !overrideRequirements &&
      scopeMode === 'direcionada' &&
      selectedRequirements.length === 0
    ) {
      setAiAuditError(
        'Selecione ao menos um requisito da LC nº 95/1998 ou alterne para Análise geral.'
      );
      return;
    }

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;
    setAiAuditLoading(true);
    setAiAuditError(null);

    try {
      const result = await requestAiNormaAudit(
        text,
        effectiveTipo,
        aiModelAuditoria,
        controller.signal,
        reqsToSend
      );
      if (!controller.signal.aborted) {
        setAiAuditResult(result);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setAiAuditError(
        error instanceof Error
          ? error.message
          : 'Não foi possível concluir a auditoria com IA.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setAiAuditLoading(false);
      }
    }
  };

  const applyAutomaticFixes = () => {
    let fixed = text;
    fixed = fixed.replace(/\bArt\.\s*([1-9]\d+)º/g, 'Art. $1');
    fixed = fixed.replace(/§\s*([1-9]\d+)º/g, '§ $1');
    fixed = fixed.replace(/^(\s*Art\.\s*)([1-9])(\s+)/gm, '$1$2º$3');
    onChangeCustomText(fixed);
  };

  const hasAutoFixable = useMemo(() => {
    return (
      /\bArt\.\s*[1-9]\d+º/.test(text) ||
      /§\s*[1-9]\d+º/.test(text) ||
      /^\s*Art\.\s*[1-9]\s+/m.test(text)
    );
  }, [text]);

  const noRequirementsSelectedInTargeted =
    scopeMode === 'direcionada' && selectedRequirements.length === 0;

  return (
    <div className="space-y-6">
      {/* Barra de Fonte Auditada e Métricas */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Auditor de Conformidade Formal (LC nº 95/1998, Decreto nº 12.002/2024 e ABNT NBR 6024)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Analisa automaticamente leis, decretos, regimentos internos, instruções
              de trabalho (IT/POP) ou qualquer texto colado manualmente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => onChangeSource('editor')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  source === 'editor'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Minuta do Editor
              </button>
              <button
                type="button"
                onClick={() => onChangeSource('ajuste')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  source === 'ajuste'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ato Alterador (NR)
              </button>
              <button
                type="button"
                onClick={() => onChangeSource('avulso')}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  source === 'avulso'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Texto Colado
              </button>
            </div>

            <button
              type="button"
              onClick={() => onChangeCustomText(EXEMPLO_COM_ERROS)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Testar exemplo com falhas</span>
            </button>

            <button
              type="button"
              onClick={() => void handleRunAiAudit()}
              disabled={
                aiAuditLoading ||
                text.trim().length < 10 ||
                noRequirementsSelectedInTargeted
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {aiAuditLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {aiAuditLoading
                  ? 'Auditando com IA...'
                  : scopeMode === 'direcionada'
                    ? `Auditar ${selectedRequirements.length} requisitos com IA`
                    : 'Auditoria Semântica com IA'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Fonte ativa:{' '}
            <strong className="text-slate-900">
              {source === 'editor'
                ? `${editorDocTitle} (sincronizada em tempo real com o Editor Estruturado)`
                : source === 'ajuste'
                  ? `${ajusteDocTitle} (sincronizada em tempo real com Ajuste e Redação)`
                  : 'Texto colado / editado manualmente neste painel'}
            </strong>
          </span>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-slate-50">
              <Cpu className="w-3 h-3 text-slate-600" />
              <span>
                Modelo IA ativo: <strong>{activeAiSpec.nome}</strong> ({activeAiSpec.complexidadeLabel})
              </span>
            </span>
            {onOpenAccountAiSettings && (
              <button
                type="button"
                onClick={onOpenAccountAiSettings}
                className="text-slate-700 underline hover:text-slate-900 font-medium whitespace-nowrap"
              >
                Alterar modelo
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
          <div>
            <div className="text-xs text-slate-500">
              {isTechMode ? 'Itens / etapas detectados' : 'Artigos detectados'}
            </div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {summary.totalArtigos}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total de palavras</div>
            <div className="text-xl font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {summary.totalPalavras}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {scopeMode === 'direcionada'
                ? 'Erros nos requisitos'
                : 'Erros formais'}
            </div>
            <div
              className={`text-xl font-semibold font-mono tabular-nums mt-0.5 ${
                summary.erros > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {summary.erros}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {scopeMode === 'direcionada'
                ? 'Alertas nos requisitos'
                : 'Alertas redacionais'}
            </div>
            <div
              className={`text-xl font-semibold font-mono tabular-nums mt-0.5 ${
                summary.alertas > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {summary.alertas}
            </div>
          </div>
        </div>
      </section>

      {/* Seletor de Requisitos Específicos da LC nº 95/1998 */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ListChecks className="w-4 h-4 text-slate-800 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Verificação por Requisitos Específicos da LC nº 95/1998
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {scopeMode === 'geral'
                    ? 'Modo análise geral (todos os pontos)'
                    : `${selectedRequirements.length} de ${LC95_REQUIREMENTS.length} selecionados`}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {autoSyncReqs && scopeMode === 'direcionada'
                  ? 'Seleção automática ativa: os requisitos abaixo são ajustados automaticamente ao conteúdo do texto.'
                  : scopeMode === 'direcionada'
                    ? 'Auditoria direcionada manual: o verificador automático e a IA avaliam exclusivamente os itens marcados.'
                    : 'Análise geral ativa: todos os apontamentos formais e redacionais são exibidos sem filtro por requisito.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setScopeMode('direcionada')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  scopeMode === 'direcionada'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Auditoria direcionada
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('geral')}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  scopeMode === 'geral'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Análise geral
              </button>
            </div>

            <button
              type="button"
              onClick={handleSelectAuto}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                autoSyncReqs && scopeMode === 'direcionada'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Selecionar automaticamente</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectorExpanded((prev) => !prev)}
              aria-expanded={selectorExpanded}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span>{selectorExpanded ? 'Recolher' : 'Configurar itens'}</span>
              {selectorExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {selectorExpanded && (
          <div className="p-5 space-y-4 bg-slate-50/60">
            {/* Presets rápidos */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 mr-1">
                Perfis rápidos:
              </span>
              {LC95_PRESETS.map((preset) => {
                const isActive =
                  scopeMode === 'direcionada' &&
                  ((preset.id === 'auto' && autoSyncReqs) ||
                    (!autoSyncReqs && activePreset === preset.id));
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.descricao}
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Grade de Requisitos da LC 95/98 */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5">
              {LC95_REQUIREMENTS.map((req) => {
                const checked =
                  scopeMode === 'geral' ||
                  selectedRequirements.includes(req.id);
                const autoMotivo = autoDetection.motivos[req.id];

                return (
                  <label
                    key={req.id}
                    className={`flex items-start gap-2.5 p-3 rounded-md border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-white border-slate-400 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleRequirement(req.id)}
                      className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[11px] font-mono text-slate-500">
                          {req.artigoLc95}
                        </span>
                      </div>
                      <div className="text-xs font-semibold leading-snug text-slate-900">
                        {req.titulo}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-snug">
                        {autoSyncReqs && autoMotivo ? autoMotivo : req.resumo}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Área de Texto da Minuta */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="auditor-textarea"
              className="text-xs font-semibold text-slate-700"
            >
              Texto da Minuta Analisada
            </label>
            {hasAutoFixable && (
              <button
                type="button"
                onClick={applyAutomaticFixes}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Corrigir numeração ordinal/cardinal</span>
              </button>
            )}
          </div>
          <textarea
            id="auditor-textarea"
            rows={22}
            value={text}
            onChange={(e) => onChangeCustomText(e.target.value)}
            placeholder="Cole aqui o texto integral da lei, decreto, regimento interno, instrução de trabalho ou norma para análise automática..."
            className="w-full font-serif text-sm bg-slate-50 border border-slate-300 rounded-md p-4 text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {source !== 'avulso' && (
            <p className="text-xs text-slate-500">
              Este texto é atualizado automaticamente conforme suas alterações na aba{' '}
              {source === 'editor' ? 'Editor Estruturado' : 'Ajuste e Redação (NR)'}. Se
              editar diretamente aqui, o modo alternará para Texto Colado.
            </p>
          )}
        </div>

        {/* Relatório de Apontamentos (Direcionado + Automatizado + IA) */}
        <div className="xl:col-span-6 space-y-4">
          {aiAuditError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start justify-between gap-3 text-xs text-red-800">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{aiAuditError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAiAuditError(null)}
                aria-label="Fechar erro da auditoria com IA"
                className="text-red-500 hover:text-red-800 p-0.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {aiAuditResult && (
            <section className="bg-white border border-slate-300 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-slate-800 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Auditoria Semântica com IA
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Modelo utilizado: {aiAuditResult.modeloUtilizado || activeAiSpec.nome}
                      {aiAuditResult.requisitosAuditados &&
                        aiAuditResult.requisitosAuditados.length > 0 && (
                          <>
                            {' '}
                            · Foco em {aiAuditResult.requisitosAuditados.length} requisito(s):{' '}
                            {aiAuditResult.requisitosAuditados
                              .map((id) => LC95_REQUIREMENTS_MAP[id]?.artigoLc95 || id)
                              .join(', ')}
                          </>
                        )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-xs font-semibold font-mono tabular-nums rounded border border-slate-300 bg-white text-slate-900">
                    {aiAuditResult.pontuacaoConformidade}/100
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRunAiAudit()}
                    disabled={aiAuditLoading}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reanalisar
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiAuditResult(null)}
                    aria-label="Fechar auditoria com IA"
                    className="p-1 text-slate-500 hover:text-slate-900 rounded"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-800 leading-relaxed">
                  {aiAuditResult.resumoGeral}
                </p>

                {aiAuditResult.apontamentos.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-slate-700">
                      Achados semânticos e redacionais ({aiAuditResult.apontamentos.length})
                    </h4>
                    <div className="space-y-2.5">
                      {aiAuditResult.apontamentos.map((item, idx) => {
                        const isErr = item.severidade === 'erro';
                        const isWarn = item.severidade === 'alerta';
                        return (
                          <div
                            key={`${idx}-${item.local}`}
                            className="border border-slate-200 rounded-md p-3.5 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  isErr
                                    ? 'text-red-700'
                                    : isWarn
                                      ? 'text-amber-700'
                                      : 'text-slate-700'
                                }`}
                              >
                                {isErr ? (
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                ) : isWarn ? (
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                ) : (
                                  <Info className="w-3.5 h-3.5 shrink-0" />
                                )}
                                {item.local}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {item.regra}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-slate-900 leading-relaxed">
                              {item.descricao}
                            </p>
                            <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2 leading-relaxed">
                              <strong className="text-slate-800">Sugestão:</strong>{' '}
                              {item.sugestao}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {aiAuditResult.pontosPositivos.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-200 pt-3">
                    <h4 className="text-xs font-semibold text-slate-700">
                      Destaques positivos identificados pela IA
                    </h4>
                    <ul className="space-y-1">
                      {aiAuditResult.pontosPositivos.map((ponto, idx) => (
                        <li
                          key={`${idx}-${ponto.slice(0, 16)}`}
                          className="flex items-start gap-2 text-xs text-slate-700"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{ponto}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {noRequirementsSelectedInTargeted ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900">
                Nenhum requisito da LC nº 95/1998 selecionado
              </p>
              <p className="text-xs text-slate-500">
                Marque ao menos um item no painel acima ou clique em Selecionar
                automaticamente para verificar a minuta.
              </p>
              <button
                type="button"
                onClick={handleSelectAuto}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Selecionar automaticamente</span>
              </button>
            </div>
          ) : !text.trim() ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                Aguardando texto para auditoria
              </p>
              <p className="text-xs text-slate-500">
                Selecione Minuta do Editor, Ato Alterador ou cole o texto ao lado.
              </p>
            </div>
          ) : (
            <>
              {/* Matriz de Verificação Direcionada por Requisito */}
              {scopeMode === 'direcionada' && requirementRows.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-5 py-3.5 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Resultado por Requisito Selecionado ({requirementRows.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Confronto direto do texto com os pontos escolhidos da LC nº 95/1998
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                      {
                        requirementRows.filter((r) => r.status === 'conforme')
                          .length
                      }{' '}
                      / {requirementRows.length} conformes
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {requirementRows.map((row) => {
                      const isErr = row.status === 'erro';
                      const isWarn = row.status === 'atencao';
                      const isOk = row.status === 'conforme';
                      return (
                        <div
                          key={row.spec.id}
                          className="px-5 py-3 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            {isErr ? (
                              <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                            ) : isWarn ? (
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            ) : isOk ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="text-xs font-semibold text-slate-900">
                                  {row.spec.titulo}
                                </span>
                                <span className="text-[11px] font-mono text-slate-500">
                                  {row.spec.artigoLc95}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                {row.mensagem}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                              isErr
                                ? 'text-red-700'
                                : isWarn
                                  ? 'text-amber-700'
                                  : isOk
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                            }`}
                          >
                            {isErr
                              ? `${row.erros} erro(s)`
                              : isWarn
                                ? `${row.alertas + row.infos} alerta(s)`
                                : isOk
                                  ? 'Conforme'
                                  : 'Sem ocorrência'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Avaliador de Citações e Coerência Textual */}
              {(crossAudit.totalCitacoes > 0 ||
                selectedRequirements.includes('remissoes_coerencia')) && (
                <section className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      <Link2 className="w-4 h-4 text-slate-800 shrink-0 mt-0.5" />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Avaliador de Citações e Coerência Textual ({crossAudit.totalCitacoes})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Confere se artigos, parágrafos, incisos e capítulos citados existem e condizem com o trecho citante
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={aiAuditLoading || text.trim().length < 10}
                      onClick={() => void handleRunAiAudit(['remissoes_coerencia'])}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Avaliar citações com IA</span>
                    </button>
                  </div>

                  {crossAudit.items.length === 0 ? (
                    <div className="px-5 py-4 text-xs text-slate-500">
                      Nenhuma remissão interna (ex.: &quot;nos termos do art. 3º&quot;, &quot;§ 2º&quot;, &quot;Capítulo II&quot;) identificada no texto atual. Use <strong>Avaliar citações com IA</strong> para validar também remissões a normas externas.
                    </div>
                  ) : (
                    <>
                      <div className="px-5 py-2.5 bg-slate-50 grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500">Compatíveis: </span>
                          <strong className="font-mono tabular-nums text-emerald-700">
                            {crossAudit.totalValidas}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Inexistentes: </span>
                          <strong
                            className={`font-mono tabular-nums ${
                              crossAudit.totalInexistentes > 0
                                ? 'text-red-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {crossAudit.totalInexistentes}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Incoerentes: </span>
                          <strong
                            className={`font-mono tabular-nums ${
                              crossAudit.totalIncoerentes > 0
                                ? 'text-amber-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {crossAudit.totalIncoerentes}
                          </strong>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                        {crossAudit.items.map((item) => {
                          const isBroken = item.status === 'inexistente';
                          const isMismatch =
                            item.status === 'incoerente' ||
                            item.status === 'circular';
                          return (
                            <div
                              key={item.id}
                              className="px-5 py-3 flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                {isBroken ? (
                                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                ) : isMismatch ? (
                                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-baseline gap-1.5 text-xs">
                                    <span className="font-mono font-semibold text-slate-900">
                                      {item.origemLocal}
                                    </span>
                                    <span className="text-slate-400">cita</span>
                                    <span className="font-medium text-slate-800">
                                      &quot;{item.citacaoTexto}&quot;
                                    </span>
                                    <span className="text-slate-400">→</span>
                                    <span className="font-mono text-slate-600">
                                      {item.destinoLabel}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                    {item.detalhe}
                                  </p>
                                </div>
                              </div>

                              <span
                                className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                  isBroken
                                    ? 'text-red-700'
                                    : isMismatch
                                      ? 'text-amber-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {isBroken
                                  ? 'Inexistente'
                                  : item.status === 'incoerente'
                                    ? 'Não condiz'
                                    : item.status === 'circular'
                                      ? 'Autorremissão'
                                      : 'Compatível'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </section>
              )}

              {summary.findings.length === 0 ? (
                <div className="bg-white border border-emerald-200 rounded-lg p-6 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {scopeMode === 'direcionada'
                        ? 'Nenhuma falha encontrada nos requisitos selecionados'
                        : 'Minuta aprovada na verificação formal automatizada'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    {scopeMode === 'direcionada'
                      ? 'Todos os pontos selecionados da LC nº 95/1998 foram verificados sem erros ou alertas formais.'
                      : 'Nenhum erro de numeração, revogação genérica ou omissão de cláusula essencial foi encontrado no texto atual.'}
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                  <div className="px-5 py-3.5">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Apontamentos e Ajustes Recomendados ({summary.findings.length})
                    </h3>
                  </div>

                  {summary.findings.map((finding) => {
                    const isError = finding.severidade === 'erro';
                    const isAlert = finding.severidade === 'alerta';
                    return (
                      <div key={finding.id} className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {isError ? (
                              <span className="inline-flex items-center gap-1.5 text-red-700">
                                <XCircle className="w-4 h-4 shrink-0" />
                                Erro Formal
                              </span>
                            ) : isAlert ? (
                              <span className="inline-flex items-center gap-1.5 text-amber-700">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                Alerta Redacional
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-slate-700">
                                <Info className="w-4 h-4 shrink-0" />
                                Recomendação
                              </span>
                            )}
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-mono text-slate-600">
                              {finding.local}
                            </span>
                          </div>
                          <span className="text-slate-500">{finding.regra}</span>
                        </div>

                        <p className="text-sm font-medium text-slate-900">
                          {finding.descricao}
                        </p>
                        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded p-2.5 leading-relaxed">
                          <strong className="text-slate-800">Como corrigir:</strong>{' '}
                          {finding.sugestao}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {scopeMode === 'geral' && summary.conformes.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-700">
                    Itens em conformidade verificados
                  </h3>
                  <ul className="space-y-1.5">
                    {summary.conformes.map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2 text-xs text-slate-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
