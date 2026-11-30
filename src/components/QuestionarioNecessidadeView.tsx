import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileDiff,
  FilePlus2,
  Gavel,
  Layers,
  RotateCcw,
  Scale,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { AlteracaoMetadata, NormaDocument } from '../types/norma';
import {
  DEFAULT_DIAGNOSTICO_ANSWERS,
  DiagnosticoAnexos,
  DiagnosticoAnswers,
  DiagnosticoComplexidade,
  DiagnosticoEsfera,
  DiagnosticoNatureza,
  DiagnosticoObjetivo,
  DiagnosticoRevogacao,
  DiagnosticoVigencia,
  SUBTIPOS_POR_NATUREZA,
  buildAlteracaoMetaFromDiagnostico,
  buildNormaDraftFromDiagnostico,
  evaluateNecessidadeDiagnostico,
  getDefaultSubtipoForNatureza,
} from '../utils/diagnosticoNecessidade';

interface QuestionarioNecessidadeViewProps {
  onCreateDraftFromDiagnostico: (draft: NormaDocument) => Promise<void> | void;
  onOpenAjusteFromDiagnostico: (meta: Partial<AlteracaoMetadata>) => void;
  onOpenAuditor: () => void;
  onOpenEditor: () => void;
}

type StepIndex = 0 | 1 | 2 | 3;

const STEPS_META: Array<{ index: StepIndex; codigo: string; titulo: string }> = [
  { index: 0, codigo: '01', titulo: 'Objetivo' },
  { index: 1, codigo: '02', titulo: 'Natureza do ato' },
  { index: 2, codigo: '03', titulo: 'Espécie e contexto' },
  { index: 3, codigo: '04', titulo: 'Vigência, estrutura e anexos' },
];

const OBJETIVO_OPTIONS: Array<{
  id: DiagnosticoObjetivo;
  titulo: string;
  descricao: string;
  regra: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'nova_norma',
    titulo: 'Criar um novo documento ou norma do zero',
    descricao:
      'Redigir lei, decreto, portaria, resolução, regimento ou procedimento operacional inédito.',
    regra: 'Abre no Editor Estruturado',
    icon: FilePlus2,
  },
  {
    id: 'alterar_parcial',
    titulo: 'Alterar norma vigente (menos de 50% dos dispositivos)',
    descricao:
      'Modificar, acrescentar ou revogar artigos pontuais mantendo o texto original da norma-mãe.',
    regra: 'Abre em Ajuste e Redação (NR) · Art. 12 LC 95/98',
    icon: FileDiff,
  },
  {
    id: 'substituir_integral',
    titulo: 'Substituir ou revisar norma ampla (mais de 50% alterada)',
    descricao:
      'Quando mais da metade dos artigos muda, a lei exige reedição integral e revogação expressa da anterior.',
    regra: 'Consolidação no Editor · Art. 12, III, "c" LC 95/98',
    icon: Layers,
  },
  {
    id: 'auditar_minuta',
    titulo: 'Verificar ou auditar um texto já redigido',
    descricao:
      'Conferir epígrafe, ementa, numeração de artigos, ortografia e clareza em minuta existente.',
    regra: 'Abre no Auditor LC 95/98',
    icon: ShieldCheck,
  },
];

const NATUREZA_OPTIONS: Array<{
  id: DiagnosticoNatureza;
  titulo: string;
  descricao: string;
  especies: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'legislacao_direitos',
    titulo: 'Criar direitos, deveres gerais, tributos ou política pública',
    descricao:
      'Matéria sujeita à reserva legal que obriga cidadãos, empresas ou cria programas permanentes.',
    especies: 'Lei · Lei Complementar · Projeto de Lei',
    icon: Scale,
  },
  {
    id: 'regulamentar_lei',
    titulo: 'Regulamentar lei existente ou organizar órgãos do Executivo',
    descricao:
      'Detalhar execução de lei em vigor, criar comitês ou definir estrutura administrativa.',
    especies: 'Decreto Regulamentar · Decreto de Governança',
    icon: Gavel,
  },
  {
    id: 'colegiado_deliberacao',
    titulo: 'Formalizar decisão ou diretriz de conselho/colegiado',
    descricao:
      'Ato deliberado por plenário, câmara técnica ou conselho setorial.',
    especies: 'Resolução · Deliberação',
    icon: Users,
  },
  {
    id: 'padronizar_fluxo',
    titulo: 'Disciplinar fluxo administrativo ou regra interna setorial',
    descricao:
      'Padronizar tramitação documental, exigências de secretaria ou norma corporativa.',
    especies: 'Instrução Normativa · Norma Interna',
    icon: ClipboardCheck,
  },
  {
    id: 'ato_pessoal_designacao',
    titulo: 'Designar comissão, fiscais ou determinar tarefa imediata',
    descricao:
      'Nomeação de grupo de trabalho, gestores de contrato ou ordem hierárquica direta.',
    especies: 'Portaria · Ordem de Serviço',
    icon: Building2,
  },
  {
    id: 'estrutura_institucional',
    titulo: 'Organizar funcionamento completo de órgão ou entidade',
    descricao:
      'Definir composição, quórum, atribuições de diretoria e sessões de colegiado/entidade.',
    especies: 'Regimento Interno · Estatuto',
    icon: Layers,
  },
  {
    id: 'rotina_operacional',
    titulo: 'Descrever rotina técnica, sanitária ou passo a passo operacional',
    descricao:
      'Procedimento de campo ou qualidade com etapas numeradas e registros auditáveis.',
    especies: 'POP · Instrução de Trabalho (ABNT NBR 6024)',
    icon: Wrench,
  },
];

const ESFERA_OPTIONS: DiagnosticoEsfera[] = [
  'Municipal',
  'Estadual',
  'Federal',
  'Institucional / Privado',
];

const VIGENCIA_OPTIONS: Array<{
  id: DiagnosticoVigencia;
  titulo: string;
  detalhe: string;
}> = [
  {
    id: 'imediata',
    titulo: 'Vigência imediata na data de publicação',
    detalhe: 'Recomendada para atos de pequena repercussão ou urgência operacional.',
  },
  {
    id: 'dias_15',
    titulo: 'Prazo de adaptação de 15 dias',
    detalhe: 'Transição curta para ajustes internos ou divulgação prévia.',
  },
  {
    id: 'dias_30',
    titulo: 'Prazo de adaptação de 30 dias',
    detalhe: 'Adequada quando destinatários ou sistemas exigem preparo prévio.',
  },
  {
    id: 'dias_90',
    titulo: 'Prazo ampliado de 90 dias',
    detalhe: 'Para normas de grande impacto regulatório, tributário ou operacional.',
  },
];

const REVOGACAO_OPTIONS: Array<{
  id: DiagnosticoRevogacao;
  titulo: string;
  detalhe: string;
}> = [
  {
    id: 'nenhuma',
    titulo: 'Não revoga norma anterior',
    detalhe: 'Ato inédito ou complementar sem supressão de dispositivos vigentes.',
  },
  {
    id: 'expressa_parcial',
    titulo: 'Revoga artigos ou dispositivos específicos',
    detalhe: 'Indica expressamente quais artigos de ato vigente deixam de vigorar.',
  },
  {
    id: 'expressa_total',
    titulo: 'Revoga integralmente norma anterior',
    detalhe: 'Substitui todo o texto anterior indicando espécie, número e data exatos.',
  },
];

const COMPLEXIDADE_OPTIONS: Array<{
  id: DiagnosticoComplexidade;
  titulo: string;
  detalhe: string;
}> = [
  {
    id: 'simples',
    titulo: 'Articulado direto (sem divisões)',
    detalhe: 'Indicado para atos enxutos com poucos dispositivos (ex.: Portarias, atos curtos).',
  },
  {
    id: 'capitulos',
    titulo: 'Organizado em Capítulos',
    detalhe: 'Separa disposições preliminares, regras operacionais e disposições finais.',
  },
  {
    id: 'titulos_capitulos',
    titulo: 'Organizado em Títulos e Capítulos',
    detalhe: 'Para normas extensas, códigos, decretos regulamentares amplos e regimentos.',
  },
];

const ANEXOS_OPTIONS: Array<{
  id: DiagnosticoAnexos;
  titulo: string;
  detalhe: string;
}> = [
  {
    id: 'nao',
    titulo: 'Não possui anexos',
    detalhe: 'Todo o conteúdo esgota-se nos artigos e parágrafos do texto principal.',
  },
  {
    id: 'anexo_unico',
    titulo: 'Sim, Anexo Único',
    detalhe:
      'Acompanha 1 anexo (tabela, formulário, quadro ou modelo gráfico) identificado como ANEXO ÚNICO.',
  },
  {
    id: 'multiplos_anexos',
    titulo: 'Sim, múltiplos anexos (I, II...)',
    detalhe:
      'Possui 2 ou mais anexos numerados em algarismos romanos (ANEXO I, ANEXO II...).',
  },
];

export const QuestionarioNecessidadeView: React.FC<
  QuestionarioNecessidadeViewProps
> = ({
  onCreateDraftFromDiagnostico,
  onOpenAjusteFromDiagnostico,
  onOpenAuditor,
  onOpenEditor,
}) => {
  const [answers, setAnswers] = useState<DiagnosticoAnswers>(
    DEFAULT_DIAGNOSTICO_ANSWERS
  );
  const [step, setStep] = useState<StepIndex>(0);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const result = useMemo(
    () => evaluateNecessidadeDiagnostico(answers),
    [answers]
  );

  const subtipoOptions = useMemo(
    () => SUBTIPOS_POR_NATUREZA[answers.natureza],
    [answers.natureza]
  );

  const handleSelectNatureza = (natureza: DiagnosticoNatureza) => {
    setAnswers((prev) => ({
      ...prev,
      natureza,
      subtipo: getDefaultSubtipoForNatureza(natureza),
      complexidade:
        natureza === 'ato_pessoal_designacao'
          ? 'simples'
          : natureza === 'estrutura_institucional'
            ? 'titulos_capitulos'
            : prev.complexidade,
    }));
  };

  const handleReset = () => {
    setAnswers(DEFAULT_DIAGNOSTICO_ANSWERS);
    setStep(0);
    setCopiedSummary(false);
  };

  const handleLaunchRecommended = async () => {
    if (result.moduloDestino === 'editor') {
      try {
        setCreatingDraft(true);
        const draft = buildNormaDraftFromDiagnostico(answers, result);
        await onCreateDraftFromDiagnostico(draft);
      } finally {
        setCreatingDraft(false);
      }
      return;
    }

    if (result.moduloDestino === 'ajuste') {
      const partialMeta = buildAlteracaoMetaFromDiagnostico(answers, result);
      onOpenAjusteFromDiagnostico(partialMeta);
      return;
    }

    onOpenAuditor();
  };

  const handleCopySummary = async () => {
    const anexoResumo =
      answers.anexos === 'anexo_unico'
        ? `Anexo Único${answers.anexosDescricao.trim() ? ` (${answers.anexosDescricao.trim()})` : ''}`
        : answers.anexos === 'multiplos_anexos'
          ? `Múltiplos anexos (I, II...)${answers.anexosDescricao.trim() ? ` (${answers.anexosDescricao.trim()})` : ''}`
          : 'Não possui anexos';

    const linhas = [
      `DIAGNÓSTICO DE NECESSIDADE NORMATIVA`,
      `Espécie recomendada: ${result.tipoRecomendado}`,
      `Módulo indicado: ${result.moduloTitulo}`,
      `Enquadramento: ${result.enquadramentoLegal}`,
      `Anexos: ${anexoResumo}`,
      answers.objetoResumo.trim()
        ? `Objeto informado: ${answers.objetoResumo.trim()}`
        : '',
      answers.normaReferencia.trim()
        ? `Norma de referência/alvo: ${answers.normaReferencia.trim()}`
        : '',
      ``,
      `Orientação: ${result.resumoDiagnostico}`,
      ``,
      `Checklist de preparação:`,
      ...result.checklistRequisitos.map(
        (c, idx) =>
          `${idx + 1}. [${c.obrigatorio ? 'Obrigatório' : 'Recomendado'}] ${c.titulo} — ${c.detalhe}`
      ),
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(linhas);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Silencioso se clipboard bloqueado no iframe
    }
  };

  const isEditorTarget = result.moduloDestino === 'editor';
  const isAjusteTarget = result.moduloDestino === 'ajuste';

  return (
    <div className="space-y-6">
      {/* Cabeçalho e barra de etapas */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500">
              Diagnóstico Guiado · LC nº 95/1998 · Decreto nº 12.002/2024 · ABNT NBR 6024
            </p>
            <h1 className="text-xl lg:text-2xl font-semibold tracking-tight text-slate-900">
              Questionário de Necessidade Normativa e Documental
            </h1>
            <p className="text-sm text-slate-600 max-w-3xl">
              Responda às perguntas abaixo para identificar a espécie oficial correta,
              conferir exigências formais e gerar uma minuta pré-estruturada pronta para edição.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar perguntas</span>
            </button>
          </div>
        </div>

        {/* Navegação de Etapas */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100"
          role="tablist"
          aria-label="Etapas do questionário"
        >
          {STEPS_META.map((item) => {
            const isActive = step === item.index;
            const isPast = step > item.index;
            return (
              <button
                key={item.codigo}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStep(item.index)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md border text-left transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : isPast
                      ? 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-100'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isActive
                      ? 'text-slate-300'
                      : isPast
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                  }`}
                >
                  {item.codigo}
                </span>
                <span className="text-xs font-medium truncate">
                  {item.titulo}
                </span>
                {isPast && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 ml-auto" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Corpo Principal: Perguntas (7 col) + Diagnóstico em Tempo Real (5 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna Esquerda: Pergunta da Etapa Atual */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                  PERGUNTA 1 DE 4
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  O que você precisa fazer neste momento?
                </h2>
                <p className="text-sm text-slate-600">
                  Essa resposta define se o trabalho exige criação inédita, alteração parcial com
                  &ldquo;(NR)&rdquo;, consolidação integral ou auditoria de conformidade.
                </p>
              </div>

              <div className="space-y-2.5">
                {OBJETIVO_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = answers.objetivo === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, objetivo: opt.id }))
                      }
                      className={`w-full flex items-start gap-3.5 p-4 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-md shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {opt.titulo}
                          </span>
                          {selected && (
                            <Check className="w-4 h-4 text-slate-900 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {opt.descricao}
                        </p>
                        <p className="text-[11px] font-medium text-slate-500 pt-0.5">
                          {opt.regra}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                  PERGUNTA 2 DE 4
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  Qual é a finalidade e o alcance do documento?
                </h2>
                <p className="text-sm text-slate-600">
                  Selecione o tipo de matéria que o ato vai disciplinar para indicar a espécie
                  normativa ou técnica adequada.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {NATUREZA_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = answers.natureza === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectNatureza(opt.id)}
                      className={`flex flex-col justify-between p-4 rounded-lg border text-left transition-colors ${
                        selected
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`p-1.5 rounded-md ${
                              selected
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          {selected && (
                            <Check className="w-4 h-4 text-slate-900 shrink-0" />
                          )}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 leading-snug">
                          {opt.titulo}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {opt.descricao}
                        </p>
                      </div>
                      <div className="pt-3 mt-3 border-t border-slate-100 text-[11px] font-medium text-slate-500">
                        {opt.especies}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                  PERGUNTA 3 DE 4
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  Qual espécie exata e qual o contexto do ato?
                </h2>
                <p className="text-sm text-slate-600">
                  Refine a espécie documental e, se quiser, informe os dados básicos para
                  já sair com a minuta pré-preenchida.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Espécie documental compatível com a finalidade escolhida
                </label>
                <div className="space-y-2">
                  {subtipoOptions.map((sub) => {
                    const selected = answers.subtipo === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, subtipo: sub.id }))
                        }
                        className={`w-full flex items-start justify-between gap-3 p-3.5 rounded-md border text-left transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-slate-900">
                            {sub.titulo}
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {sub.descricao}
                          </p>
                        </div>
                        {selected && (
                          <Check className="w-4 h-4 text-slate-900 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Esfera ou âmbito institucional
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ESFERA_OPTIONS.map((esferaOpt) => {
                      const active = answers.esfera === esferaOpt;
                      return (
                        <button
                          key={esferaOpt}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, esfera: esferaOpt }))
                          }
                          className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {esferaOpt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="diag-orgao"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Órgão, Secretaria ou Setor Emitente (opcional)
                    </label>
                    <input
                      id="diag-orgao"
                      type="text"
                      value={answers.orgaoEmitente}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          orgaoEmitente: e.target.value,
                        }))
                      }
                      placeholder="Ex.: Serviço de Inspeção Municipal (SIM)"
                      className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="diag-norma-ref"
                      className="block text-xs font-medium text-slate-700"
                    >
                      {answers.objetivo === 'alterar_parcial' ||
                      answers.objetivo === 'substituir_integral'
                        ? 'Norma vigente a alterar ou substituir (opcional)'
                        : 'Lei ou norma superior de referência (opcional)'}
                    </label>
                    <input
                      id="diag-norma-ref"
                      type="text"
                      value={answers.normaReferencia}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          normaReferencia: e.target.value,
                        }))
                      }
                      placeholder="Ex.: Lei Municipal nº 2.775, de 11 de julho de 2025"
                      className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="diag-objeto"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Assunto ou objeto principal (opcional)
                  </label>
                  <textarea
                    id="diag-objeto"
                    rows={2}
                    value={answers.objetoResumo}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        objetoResumo: e.target.value,
                      }))
                    }
                    placeholder="Ex.: inspeção sanitária e registro de estabelecimentos produtores de alimentos de origem animal"
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900 resize-y"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="space-y-1">
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                  PERGUNTA 4 DE 4
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  Vigência, revogação, estrutura e anexos
                </h2>
                <p className="text-sm text-slate-600">
                  Defina como a norma entra em vigor, se revoga atos anteriores, a divisão
                  inicial dos dispositivos e se haverá anexos vinculados.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Quando o ato deve produzir efeitos (Cláusula de Vigência)?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VIGENCIA_OPTIONS.map((opt) => {
                    const selected = answers.vigencia === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, vigencia: opt.id }))
                        }
                        className={`p-3 rounded-md border text-left transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {opt.titulo}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          {opt.detalhe}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700">
                  Haverá revogação de normas ou artigos anteriores?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {REVOGACAO_OPTIONS.map((opt) => {
                    const selected = answers.revogacao === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, revogacao: opt.id }))
                        }
                        className={`p-3 rounded-md border text-left transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {opt.titulo}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          {opt.detalhe}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {isEditorTarget && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <label className="block text-xs font-semibold text-slate-700">
                    Organização inicial da parte normativa
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {COMPLEXIDADE_OPTIONS.map((opt) => {
                      const selected = answers.complexidade === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              complexidade: opt.id,
                            }))
                          }
                          className={`p-3 rounded-md border text-left transition-colors ${
                            selected
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {opt.titulo}
                            </span>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                            {opt.detalhe}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700">
                  O decreto ou norma possui anexos (tabelas, formulários, mapas ou modelos)?
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ANEXOS_OPTIONS.map((opt) => {
                    const selected = answers.anexos === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            anexos: opt.id,
                          }))
                        }
                        className={`p-3 rounded-md border text-left transition-colors ${
                          selected
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {opt.titulo}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                          {opt.detalhe}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {answers.anexos !== 'nao' && (
                  <div className="space-y-1 pt-1">
                    <label
                      htmlFor="diag-anexos-desc"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Conteúdo resumido dos anexos (opcional)
                    </label>
                    <input
                      id="diag-anexos-desc"
                      type="text"
                      value={answers.anexosDescricao}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          anexosDescricao: e.target.value,
                        }))
                      }
                      placeholder={
                        answers.anexos === 'anexo_unico'
                          ? 'Ex.: Tabela de valores de referência e modelo de requerimento'
                          : 'Ex.: Anexo I (Tabela de taxas) e Anexo II (Formulário de vistoria)'
                      }
                      className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Navegação Inferior entre Etapas */}
          <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep((prev) => (prev > 0 ? ((prev - 1) as StepIndex) : 0))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Etapa anterior</span>
            </button>

            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Etapa {step + 1} de 4
            </span>

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => ((prev + 1) as StepIndex))}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <span>Próxima etapa</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleLaunchRecommended()}
                disabled={creatingDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <span>
                  {creatingDraft
                    ? 'Preparando minuta...'
                    : isEditorTarget
                      ? `Criar ${result.tipoRecomendado} no Editor`
                      : isAjusteTarget
                        ? 'Abrir Ajuste (NR)'
                        : 'Abrir Auditor LC 95/98'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* Coluna Direita: Diagnóstico Recomendado e Ações Diretas */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">
                Recomendação Técnica · {result.moduloTitulo}
              </p>
              <h2 className="text-lg font-semibold text-slate-900">
                {result.tipoRecomendado}
              </h2>
              <p className="text-xs text-slate-600">{result.enquadramentoLegal}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar resumo</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-sm text-slate-800 leading-relaxed font-medium">
              {result.resumoDiagnostico}
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              {result.justificativaTecnica}
            </p>
          </div>

          {/* Ações Principais */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => void handleLaunchRecommended()}
              disabled={creatingDraft}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
            >
              <span>
                {creatingDraft
                  ? 'Gerando minuta no Editor...'
                  : isEditorTarget
                    ? `Gerar ${result.tipoRecomendado} no Editor Estruturado`
                    : isAjusteTarget
                      ? 'Abrir Ajuste e Redação (NR) pré-configurado'
                      : 'Ir para o Auditor LC 95/98'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            {isEditorTarget ? (
              <button
                type="button"
                onClick={onOpenEditor}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                <span>Apenas ir ao Editor sem substituir rascunho atual</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    try {
                      setCreatingDraft(true);
                      const draft = buildNormaDraftFromDiagnostico(answers, result);
                      await onCreateDraftFromDiagnostico(draft);
                    } finally {
                      setCreatingDraft(false);
                    }
                  })();
                }}
                disabled={creatingDraft}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
              >
                <span>Ou criar minuta de {result.tipoRecomendado} no Editor</span>
              </button>
            )}
          </div>

          {/* Checklist Personalizado */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                Checklist de requisitos para este caso
              </h3>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {result.checklistRequisitos.length} itens
              </span>
            </div>

            <ul className="space-y-2.5">
              {result.checklistRequisitos.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0"
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      item.obrigatorio ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  />
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-900">
                      {item.titulo}
                      <span className="ml-1.5 font-normal text-[11px] text-slate-500">
                        · {item.obrigatorio ? 'Obrigatório' : 'Recomendado'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.detalhe}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Alertas de Técnica Legislativa */}
          {result.alertasLegistica.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Cuidados formais aplicáveis</span>
              </h3>
              <ul className="space-y-1.5">
                {result.alertasLegistica.map((alerta, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-slate-600 leading-relaxed pl-3 border-l border-amber-300"
                  >
                    {alerta}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Espécies Alternativas */}
          {result.tiposAlternativos.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Alternativas próximas nesta categoria
              </h3>
              <div className="space-y-2">
                {result.tiposAlternativos.map((alt) => (
                  <div
                    key={alt.tipo}
                    className="text-xs text-slate-600 leading-relaxed"
                  >
                    <span className="font-semibold text-slate-900">{alt.tipo}:</span>{' '}
                    {alt.quandoUsar}
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
