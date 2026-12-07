import React from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { ArtigoItem } from '../types/norma';
import {
  ARTIGO_AI_ACTION_OPTIONS,
  ArtigoApplyMode,
  ArtigoAssistAction,
  ArtigoAssistSuggestion,
  artigoHasContent,
} from '../utils/artigoAssistant';
import {
  SelectableAiModelPresetId,
  getAiModelSpec,
} from '../utils/aiModels';
import { toLetter, toRoman } from '../utils/legistica';

interface ArtigoAiAssistantPanelProps {
  artigo: ArtigoItem;
  artigoLabel: string;
  isTech: boolean;
  aiModel: SelectableAiModelPresetId;
  onOpenAccountAiSettings?: () => void;
  instrucaoUsuario: string;
  onChangeInstrucao: (value: string) => void;
  selectedAction: ArtigoAssistAction;
  loading: boolean;
  error: string | null;
  suggestion: ArtigoAssistSuggestion | null;
  onRunAction: (acao: ArtigoAssistAction) => void;
  onApplySuggestion: (mode: ArtigoApplyMode) => void;
  onClearError: () => void;
  onClearSuggestion: () => void;
  onClose: () => void;
}

export const ArtigoAiAssistantPanel: React.FC<ArtigoAiAssistantPanelProps> = ({
  artigo,
  artigoLabel,
  isTech,
  aiModel,
  onOpenAccountAiSettings,
  instrucaoUsuario,
  onChangeInstrucao,
  selectedAction,
  loading,
  error,
  suggestion,
  onRunAction,
  onApplySuggestion,
  onClearError,
  onClearSuggestion,
  onClose,
}) => {
  const hasContent = artigoHasContent(artigo);
  const modelSpec = getAiModelSpec(aiModel);

  const hasSuggestedIncisos =
    Boolean(suggestion) && suggestion!.incisosSugeridos.length > 0;
  const hasSuggestedParagrafos =
    Boolean(suggestion) && suggestion!.paragrafosSugeridos.length > 0;
  const hasExistingSubitems =
    artigo.incisos.length > 0 || artigo.paragrafos.length > 0;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
      {/* Cabeçalho do painel de IA do artigo */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Sparkles className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          <span>
            Assistente de IA · {artigoLabel.replace(/\.$/, '')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500">
            Modelo:{' '}
            <span className="font-medium text-slate-700">{modelSpec.nome}</span>
            {onOpenAccountAiSettings && (
              <>
                {' · '}
                <button
                  type="button"
                  onClick={onOpenAccountAiSettings}
                  className="underline hover:text-slate-900"
                >
                  Alterar
                </button>
              </>
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar opções de IA do artigo"
            className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Instrução opcional para orientar a IA neste artigo */}
      <div className="space-y-1">
        <label
          htmlFor={`ai-inst-${artigo.id}`}
          className="block text-[11px] font-medium text-slate-600"
        >
          Instrução específica para este{' '}
          {isTech ? 'item operacional' : 'artigo'} (opcional)
        </label>
        <input
          id={`ai-inst-${artigo.id}`}
          type="text"
          value={instrucaoUsuario}
          onChange={(e) => onChangeInstrucao(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !loading) {
              e.preventDefault();
              onRunAction(selectedAction);
            }
          }}
          placeholder={
            isTech
              ? 'Ex.: incluir periodicidade semanal, EPI obrigatório e registro em planilha'
              : 'Ex.: incluir prazo de 15 dias, competência de fiscalização ou exceção para microempresas'
          }
          className="w-full text-xs bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900"
        />
      </div>

      {/* Grade de ações de IA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {ARTIGO_AI_ACTION_OPTIONS.map((opt) => {
          const disabled =
            loading || (opt.requiresExistingText && !hasContent);
          const isCurrent = selectedAction === opt.id;
          const label = isTech ? opt.labelTech : opt.label;
          const desc = isTech ? opt.descricaoTech : opt.descricao;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              onClick={() => onRunAction(opt.id)}
              title={
                opt.requiresExistingText && !hasContent
                  ? `Escreva um texto inicial no ${isTech ? 'item' : 'artigo'} ou use "Redigir / completar"`
                  : desc
              }
              className={`flex flex-col items-start gap-1 p-2.5 rounded-md border text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                isCurrent && (loading || suggestion)
                  ? 'bg-white border-slate-900'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                {loading && isCurrent ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700 shrink-0" />
                ) : (
                  <Sparkles className="w-3 h-3 text-slate-600 shrink-0" />
                )}
                <span>{label}</span>
              </div>
              <span className="text-[11px] text-slate-600 leading-snug">
                {desc}
              </span>
            </button>
          );
        })}
      </div>

      {/* Erro */}
      {error && (
        <div className="flex items-start justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Fechar aviso de erro"
            className="text-red-500 hover:text-red-800 p-0.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prévia da Sugestão */}
      {suggestion && (
        <div className="rounded-md border border-slate-200 bg-white p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <span className="text-xs font-semibold text-slate-900">
              Sugestão gerada para {artigoLabel.replace(/\.$/, '')}
              {suggestion.modeloUtilizado ? ` · ${suggestion.modeloUtilizado}` : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => onRunAction(suggestion.acao)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Gerar novamente</span>
              </button>
              <button
                type="button"
                onClick={onClearSuggestion}
                aria-label="Descartar sugestão"
                className="p-1 text-slate-400 hover:text-slate-900 rounded transition-colors shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Conteúdo sugerido */}
          <div className="space-y-2.5 text-sm text-slate-900 leading-relaxed">
            {suggestion.caputSugerido && (
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-slate-500">
                  {isTech ? 'Texto principal sugerido:' : 'Caput sugerido:'}
                </div>
                <p className="font-medium text-slate-900">
                  {suggestion.caputSugerido}
                </p>
              </div>
            )}

            {hasSuggestedIncisos && (
              <div className="space-y-1 pl-3 border-l border-slate-200">
                <div className="text-[11px] font-medium text-slate-500">
                  {isTech
                    ? 'Alíneas sugeridas:'
                    : 'Incisos e alíneas sugeridos:'}
                </div>
                {suggestion.incisosSugeridos.map((inc, idx) => (
                  <div key={idx} className="space-y-0.5 text-xs text-slate-800">
                    <div>
                      <span className="font-mono font-semibold text-slate-600 mr-1.5">
                        {isTech ? `${toLetter(idx)})` : `${toRoman(idx + 1)} -`}
                      </span>
                      <span>{inc.texto}</span>
                    </div>
                    {inc.alineas.length > 0 && (
                      <div className="pl-5 space-y-0.5 text-slate-700">
                        {inc.alineas.map((al, aIdx) => (
                          <div key={aIdx}>
                            <span className="font-mono text-slate-500 mr-1">
                              {toLetter(aIdx)})
                            </span>
                            <span>{al}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {hasSuggestedParagrafos && (
              <div className="space-y-1 pl-3 border-l border-slate-200">
                <div className="text-[11px] font-medium text-slate-500">
                  {isTech
                    ? 'Subitens sugeridos:'
                    : 'Parágrafos sugeridos:'}
                </div>
                {suggestion.paragrafosSugeridos.map((p, pIdx) => (
                  <div key={pIdx} className="text-xs text-slate-800">
                    <span className="font-mono font-semibold text-slate-600 mr-1.5">
                      {isTech
                        ? `Subitem ${pIdx + 1}:`
                        : suggestion.paragrafosSugeridos.length === 1 &&
                            artigo.paragrafos.length === 0
                          ? 'Parágrafo único.'
                          : pIdx + 1 <= 9
                            ? `§ ${pIdx + 1}º`
                            : `§ ${pIdx + 1}.`}
                    </span>
                    <span>{p.texto}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {suggestion.observacaoLegistica && (
            <p className="text-[11px] text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
              {suggestion.observacaoLegistica}
            </p>
          )}

          {/* Botões de aplicação */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
            {suggestion.caputSugerido &&
              (hasSuggestedIncisos || hasSuggestedParagrafos) && (
                <button
                  type="button"
                  onClick={() => onApplySuggestion('caput')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Aplicar só o caput
                </button>
              )}

            {suggestion.acao !== 'gerar_paragrafo' &&
              (hasSuggestedIncisos || hasSuggestedParagrafos) &&
              hasExistingSubitems && (
                <button
                  type="button"
                  onClick={() => onApplySuggestion('anexar_subitens')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Anexar subitens aos atuais
                </button>
              )}

            <button
              type="button"
              onClick={() => onApplySuggestion('completo')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {suggestion.acao === 'gerar_paragrafo'
                  ? isTech
                    ? 'Adicionar subitem(ns) ao item'
                    : 'Adicionar parágrafo(s) ao artigo'
                  : isTech
                    ? 'Aplicar ao item'
                    : 'Aplicar ao artigo'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
