import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardPaste,
  FileText,
  FileUp,
  Layers,
  PlusCircle,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { NormaTipo } from '../types/norma';
import { formatArtigoNumero, formatParagrafoNumero } from '../utils/legistica';
import {
  ALL_NORMA_TIPOS,
  getNormaSpec,
  isTechnicalOperationalProfile,
} from '../utils/normaProfiles';
import {
  ImportTextMode,
  ParsedNormativeTextResult,
  parseNormativeTextToDocument,
} from '../utils/normaTextImporter';

interface ImportarTextoModalProps {
  open: boolean;
  currentTipo: NormaTipo;
  currentArtigosCount: number;
  onClose: () => void;
  onApplyImport: (
    parsed: ParsedNormativeTextResult,
    mode: ImportTextMode
  ) => Promise<void> | void;
}

const SAMPLE_SNIPPET = `Art. 209. Sem prejuízo das disposições deste Capítulo, os controles do pescado e dos seus produtos realizados pelo estabelecimento abrangem, no que for aplicável: (Redação dada pelo Decreto nº 10.468, de 2020)
I - verificação dos caracteres sensoriais:
a) bivalves:
1. estarem vivos, com valvas fechadas e com retenção de água incolor e límpida nas conchas;
2. odor próprio e suave; e
3. carne úmida, bem aderente à concha, de aspecto esponjoso, da cor característica de cada espécie;
b) cefalópodes:
1. pele lisa e úmida;
2. olhos vivos, proeminentes nas órbitas;`;

export const ImportarTextoModal: React.FC<ImportarTextoModalProps> = ({
  open,
  currentTipo,
  currentArtigosCount,
  onClose,
  onApplyImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [tipoOverride, setTipoOverride] = useState<NormaTipo | 'auto'>('auto');
  const [stripPlanaltoNotes, setStripPlanaltoNotes] = useState(true);
  const [userPickedMode, setUserPickedMode] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ImportTextMode>('append');
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const parsed = useMemo(
    () =>
      parseNormativeTextToDocument(rawText, {
        fallbackTipo: currentTipo,
        tipoOverride,
        stripPlanaltoNotes,
      }),
    [rawText, currentTipo, tipoOverride, stripPlanaltoNotes]
  );

  const effectiveMode: ImportTextMode = useMemo(() => {
    if (userPickedMode) return selectedMode;
    if (parsed.hasEpigrafe) return 'replace';
    return 'append';
  }, [userPickedMode, selectedMode, parsed.hasEpigrafe]);

  if (!open) return null;

  const targetTipo =
    tipoOverride !== 'auto'
      ? tipoOverride
      : parsed.metadataPatch.tipo || parsed.detectedTipo || currentTipo;
  const targetSpec = getNormaSpec(targetTipo);
  const targetIsTech = isTechnicalOperationalProfile(targetTipo);

  const handlePasteClipboard = async () => {
    setClipboardError(null);
    try {
      if (!navigator.clipboard?.readText) {
        setClipboardError(
          'Seu navegador não permite leitura direta da área de transferência. Cole manualmente com Ctrl+V.'
        );
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardError('A área de transferência está vazia.');
        return;
      }
      setRawText(text);
    } catch {
      setClipboardError(
        'Não foi possível acessar a área de transferência automaticamente. Clique na caixa e use Ctrl+V.'
      );
    }
  };

  const handleFileChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setClipboardError(null);
    try {
      const content = await file.text();
      setRawText(content);
    } catch {
      setClipboardError('Não foi possível ler o arquivo selecionado.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const canImport =
    rawText.trim().length > 0 &&
    (parsed.artigos.length > 0 || parsed.hasMetadata);

  const handleConfirm = async () => {
    if (!canImport || applying) return;
    setApplying(true);
    try {
      await onApplyImport(parsed, effectiveMode);
      setRawText('');
      setUserPickedMode(false);
      setClipboardError(null);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  const statParts: string[] = [];
  if (parsed.stats.artigos > 0) {
    statParts.push(
      `${parsed.stats.artigos} ${
        targetIsTech
          ? parsed.stats.artigos === 1
            ? 'item/etapa'
            : 'itens/etapas'
          : parsed.stats.artigos === 1
            ? 'artigo'
            : 'artigos'
      }`
    );
  }
  if (parsed.stats.paragrafos > 0) {
    statParts.push(
      `${parsed.stats.paragrafos} ${
        parsed.stats.paragrafos === 1 ? 'parágrafo' : 'parágrafos'
      }`
    );
  }
  if (parsed.stats.incisos > 0) {
    statParts.push(
      `${parsed.stats.incisos} ${
        parsed.stats.incisos === 1 ? 'inciso' : 'incisos'
      }`
    );
  }
  if (parsed.stats.alineas > 0) {
    statParts.push(
      `${parsed.stats.alineas} ${
        parsed.stats.alineas === 1 ? 'alínea' : 'alíneas'
      }`
    );
  }
  if (parsed.stats.itens > 0) {
    statParts.push(
      `${parsed.stats.itens} ${
        parsed.stats.itens === 1 ? 'item' : 'itens'
      }`
    );
  }
  if (parsed.stats.subitens > 0) {
    statParts.push(
      `${parsed.stats.subitens} ${
        parsed.stats.subitens === 1 ? 'subitem' : 'subitens'
      }`
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-text-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0">
            <FileUp className="w-5 h-5 text-slate-800 shrink-0 mt-0.5" />
            <div>
              <h3
                id="import-text-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                Importar texto para o Editor Estruturado
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Cole uma norma completa ou trechos isolados (artigos, parágrafos, incisos, alíneas, itens e subitens) para converter e editar diretamente nas formatações do sistema.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={applying}
            aria-label="Fechar janela de importação"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corpo em 2 colunas */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Coluna Esquerda: Entrada e Opções */}
          <div className="lg:col-span-6 space-y-4 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Texto de origem
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,text/plain,text/markdown"
                  onChange={(e) => void handleFileChange(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Arquivo .txt/.md</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePasteClipboard()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Colar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_SNIPPET);
                    setClipboardError(null);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded transition-colors whitespace-nowrap"
                >
                  Exemplo RIISPOA
                </button>
                {rawText && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawText('');
                      setClipboardError(null);
                    }}
                    aria-label="Limpar texto colado"
                    className="p-1 text-slate-400 hover:text-red-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {clipboardError && (
              <div className="px-3 py-2 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900">
                {clipboardError}
              </div>
            )}

            <textarea
              rows={11}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Cole aqui o texto da norma ou trecho (ex.:\nDECRETO Nº 9.013, DE 29 DE MARÇO DE 2017\n...\nArt. 209. Sem prejuízo...\nI - verificação...:\na) bivalves:\n1. estarem vivos...;\n1.1. detalhamento...).`}
              className="w-full flex-1 min-h-[220px] text-xs font-mono bg-white border border-slate-300 rounded-lg p-3 text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900 resize-y"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="import-tipo-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Formatação de destino no editor
                </label>
                <select
                  id="import-tipo-select"
                  value={tipoOverride}
                  onChange={(e) =>
                    setTipoOverride(e.target.value as NormaTipo | 'auto')
                  }
                  className="w-full text-xs bg-white border border-slate-300 rounded-md px-2.5 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="auto">
                    Detectar automaticamente ({parsed.detectedTipo})
                  </option>
                  {ALL_NORMA_TIPOS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={stripPlanaltoNotes}
                    onChange={(e) => setStripPlanaltoNotes(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  />
                  <span>
                    Limpar notas editoriais (ex.:{' '}
                    <span className="font-mono text-[11px]">
                      (Redação dada pelo...)
                    </span>
                    , <span className="font-mono text-[11px]">(NR)</span>)
                  </span>
                </label>
              </div>
            </div>

            {/* Modo de aplicação */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-slate-800">
                Como aplicar no Editor Estruturado
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUserPickedMode(true);
                    setSelectedMode('append');
                  }}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    effectiveMode === 'append'
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Anexar ao final</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Adiciona os dispositivos ao final da minuta aberta ({currentArtigosCount} atuais).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserPickedMode(true);
                    setSelectedMode('replace');
                  }}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    effectiveMode === 'replace'
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>Substituir atual</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Troca o conteúdo da minuta aberta pelo texto importado.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserPickedMode(true);
                    setSelectedMode('new_draft');
                  }}
                  className={`text-left p-2.5 rounded-lg border transition-colors ${
                    effectiveMode === 'new_draft'
                      ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>Nova minuta</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                    Abre um novo documento em branco com os dados importados.
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Pré-visualização da Estrutura Reconhecida */}
          <div className="lg:col-span-6 flex flex-col bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-white border-b border-slate-200 space-y-1 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Prévia da estrutura reconhecida
                </span>
                <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                  Formatação: {targetTipo} · {targetSpec.normaRegente}
                </span>
              </div>
              {rawText.trim() ? (
                <div className="text-xs text-slate-600 tabular-nums">
                  {statParts.length > 0
                    ? statParts.join(' · ')
                    : 'Nenhum dispositivo estruturado detectado ainda'}
                  {parsed.stats.cleanedNotesCount > 0
                    ? ` · ${parsed.stats.cleanedNotesCount} nota(s) editorial(is) limpa(s)`
                    : ''}
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  Cole um texto à esquerda para visualizar os artigos, parágrafos, incisos, alíneas e itens que serão criados.
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[430px]">
              {rawText.trim() && parsed.warnings.length > 0 && (
                <div className="space-y-1.5">
                  {parsed.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-amber-50 border border-amber-200 rounded-md flex items-start gap-2 text-xs text-amber-950 leading-relaxed"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {rawText.trim() && parsed.hasMetadata && effectiveMode !== 'append' && (
                <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900">
                    Metadados preliminares e fecho identificados
                  </div>
                  {parsed.hasEpigrafe && (
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">Epígrafe:</span>{' '}
                      {targetTipo.toUpperCase()}{' '}
                      {parsed.metadataPatch.numero
                        ? `Nº ${parsed.metadataPatch.numero}`
                        : ''}{' '}
                      {parsed.metadataPatch.data || ''}
                    </div>
                  )}
                  {parsed.hasEmenta && parsed.metadataPatch.ementa && (
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">Ementa:</span>{' '}
                      {parsed.metadataPatch.ementa}
                    </div>
                  )}
                  {parsed.hasPreambulo && (
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">Preâmbulo:</span>{' '}
                      {[
                        parsed.metadataPatch.autoridade,
                        parsed.metadataPatch.fundamentoLegal,
                        parsed.metadataPatch.ordemExecucao,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </div>
                  )}
                  {parsed.metadataPatch.revogacoes &&
                    parsed.metadataPatch.revogacoes.length > 0 && (
                      <div className="text-slate-700">
                        <span className="font-medium text-slate-900">
                          Revogações extraídas:
                        </span>{' '}
                        {parsed.metadataPatch.revogacoes.join('; ')}
                      </div>
                    )}
                  {parsed.metadataPatch.vigenciaTipo && (
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">Vigência:</span>{' '}
                      {parsed.metadataPatch.vigenciaTipo === 'imediata'
                        ? 'Na data da publicação'
                        : parsed.metadataPatch.vigenciaTipo === 'dias'
                          ? `${parsed.metadataPatch.vigenciaDias} dias após publicação`
                          : parsed.metadataPatch.vigenciaData}
                    </div>
                  )}
                  {parsed.hasFecho && (
                    <div className="text-slate-700">
                      <span className="font-medium text-slate-900">Fecho:</span>{' '}
                      {[
                        parsed.metadataPatch.localAssinatura,
                        parsed.metadataPatch.assinante,
                        parsed.metadataPatch.cargoAssinante,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {parsed.artigos.map((art, aIdx) => {
                const displayIndex =
                  effectiveMode === 'append'
                    ? currentArtigosCount + aIdx + 1
                    : aIdx + 1;
                const editorLabel = formatArtigoNumero(displayIndex, art.sufixo);
                const sourceLabel = parsed.sourceArticleLabels[aIdx];

                return (
                  <div
                    key={art.id}
                    className="bg-white border border-slate-200 rounded-md p-3 space-y-2 text-xs"
                  >
                    {(art.titulo || art.capitulo || art.secao || art.subsecao) && (
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 space-y-0.5 pb-1 border-b border-slate-100">
                        {art.titulo && <div>{art.titulo}</div>}
                        {art.capitulo && <div>{art.capitulo}</div>}
                        {art.secao && <div>{art.secao}</div>}
                        {art.subsecao && <div>{art.subsecao}</div>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {editorLabel}
                      </span>
                      {sourceLabel && sourceLabel !== editorLabel.replace(/\.$/, '') && (
                        <span className="text-[11px] text-slate-500">
                          Origem: {sourceLabel}
                        </span>
                      )}
                    </div>

                    <p className="text-slate-800 leading-relaxed">
                      {art.caput || (
                        <span className="italic text-slate-400">
                          (Caput em branco — edite no formulário após importar)
                        </span>
                      )}
                    </p>

                    {art.incisos.length > 0 && (
                      <div className="pl-3 border-l border-slate-200 space-y-1 text-[11px] text-slate-700">
                        {art.incisos.map((inc, iIdx) => (
                          <div key={inc.id} className="space-y-0.5">
                            <div>
                              <span className="font-mono font-semibold text-slate-800">
                                {iIdx + 1}º inc.
                              </span>{' '}
                              {inc.texto || '(agrupador)'}
                            </div>
                            {inc.alineas.length > 0 && (
                              <div className="pl-3 space-y-0.5 text-slate-600">
                                {inc.alineas.map((al, alIdx) => (
                                  <div key={al.id}>
                                    <span className="font-mono font-medium text-slate-800">
                                      {String.fromCharCode(97 + (alIdx % 26))})
                                    </span>{' '}
                                    {al.texto}
                                    {(al.itens || []).length > 0 && (
                                      <span className="text-slate-500 ml-1 tabular-nums">
                                        ({al.itens?.length}{' '}
                                        {al.itens?.length === 1 ? 'item' : 'itens'})
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {art.paragrafos.length > 0 && (
                      <div className="pl-3 border-l border-slate-200 space-y-1 text-[11px] text-slate-700">
                        {art.paragrafos.map((par, pIdx) => (
                          <div key={par.id}>
                            <span className="font-mono font-semibold text-slate-800">
                              {formatParagrafoNumero(
                                pIdx,
                                art.paragrafos.length,
                                par.sufixo
                              )}
                            </span>{' '}
                            {par.texto}
                            {(par.incisos || []).length > 0 && (
                              <span className="text-slate-500 ml-1 tabular-nums">
                                ({par.incisos?.length}{' '}
                                {par.incisos?.length === 1
                                  ? 'inciso'
                                  : 'incisos'}
                                )
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Rodapé */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            Após importar, cada campo pode ser ajustado, reordenado, auditado e exportado em DOCX/PDF normalmente.
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={applying}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={!canImport || applying}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {applying
                  ? 'Importando...'
                  : effectiveMode === 'append'
                    ? 'Anexar ao editor'
                    : effectiveMode === 'new_draft'
                      ? 'Criar nova minuta'
                      : 'Aplicar no editor'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
