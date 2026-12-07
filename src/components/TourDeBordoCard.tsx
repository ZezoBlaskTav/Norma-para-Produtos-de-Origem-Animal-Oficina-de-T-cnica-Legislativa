import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Compass,
  Database,
  FileDiff,
  FileSpreadsheet,
  FileText,
  FolderSync,
  HardDrive,
  ListTree,
  Scale,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

export type TourTargetTab =
  | 'guia'
  | 'diagnostico'
  | 'editor'
  | 'ajuste'
  | 'auditor'
  | 'drive'
  | 'conta';

interface TourDeBordoCardProps {
  isOpen: boolean;
  isFirstAccess: boolean;
  onDismiss: (completed: boolean) => void;
  onNavigate: (tab: TourTargetTab) => void;
  onLoadModeloDecreto: () => void;
}

interface TourStepDef {
  id: string;
  numero: string;
  tituloCurto: string;
  titulo: string;
  subtitulo: string;
  descricao: string;
  destaques: string[];
}

const TOUR_STEPS: TourStepDef[] = [
  {
    id: 'inicio',
    numero: '01',
    tituloCurto: 'Ponto de Partida',
    titulo: 'Escolha o formato oficial antes de começar a redigir',
    subtitulo: 'Guia de Orientação e Questionário de Necessidade',
    descricao:
      'Logo no primeiro acesso, você pode responder ao Questionário de Necessidade para identificar a espécie normativa correta ou carregar um modelo pronto já formatado segundo a LC nº 95/1998, o Decreto nº 12.002/2024 ou a ABNT NBR 6024.',
    destaques: [
      'Questionário guiado gera uma minuta inicial personalizada em poucos cliques.',
      'Regras automáticas adaptam epígrafe, ementa, preâmbulo e numeração conforme o tipo de ato.',
      'Roteiro prático, glossário jurídico e checklist de Análise de Impacto (AIR) ficam sempre acessíveis aqui.',
    ],
  },
  {
    id: 'editor',
    numero: '02',
    tituloCurto: 'Editor e IA',
    titulo: 'Editor Estruturado, Opções de IA por Artigo e Índice Remissivo',
    subtitulo: 'Redação estruturada com prévia oficial A4 em tempo real',
    descricao:
      'Redija a Parte Preliminar e o Articulado sem se preocupar com numeração manual ou pontuação final. Cada artigo conta com Opções de IA dedicadas, reordenação segura de dispositivos, Índice Remissivo Automático e exportação pronta em PDF e DOCX.',
    destaques: [
      'Botão "Opções de IA" disponível em cada artigo (redigir, aprimorar técnica, desdobrar incisos, simplificar ou sugerir parágrafo).',
      'Prévia Oficial A4 atualizada ao vivo com recuo de ementa, brasão/carimbos e numeração ordinal/cardinal automática.',
      'Índice Remissivo Automático mapeia assuntos e artigos com navegação direta por clique.',
    ],
  },
  {
    id: 'auditor',
    numero: '03',
    tituloCurto: 'Auditor e Ajuste (NR)',
    titulo: 'Ajuste de normas vigentes (NR) e Auditoria LC 95/98',
    subtitulo: 'Conformidade formal, ortográfica e técnica legislativa',
    descricao:
      'Quando precisar alterar apenas parte de uma norma existente, utilize a oficina de Ajuste e Redação (NR) para gerar aspas, linhas pontilhadas e sufixos alfabéticos corretos. Antes da publicação, valide tudo no Auditor LC 95/98.',
    destaques: [
      'Oficina de Ajuste (NR) aplica o art. 12 da LC nº 95/1998 com marcação "(NR)" e remissão de trechos mantidos.',
      'Auditor LC 95/98 executa checklist normativo, revisor ortográfico/gramatical e análise técnica assistida por IA.',
      'Apontamentos detalham exatamente qual dispositivo corrigir e como adequá-lo.',
    ],
  },
  {
    id: 'nuvem',
    numero: '04',
    tituloCurto: 'Nuvem e Backup',
    titulo: 'Sincronização em nuvem, histórico de versões e Google Drive',
    subtitulo: 'Proteção contínua em 3 camadas para suas minutas',
    descricao:
      'Seu trabalho é salvo automaticamente no navegador enquanto você digita e enviado para a nuvem sempre que você clicar em "Salvar minuta" ou "Sincronizar agora", evitando estourar a cota diária do banco. Você também pode versionar revisões e conectar seu Google Drive.',
    destaques: [
      'Camada local (IndexedDB): gravação instantânea e snapshots de recuperação mesmo offline.',
      'Camada em nuvem (Firebase Firestore): envio manual sob demanda ao salvar a minuta ou o ato alterador, com controle de revisões em Minha Conta e Nuvem.',
      'Google Drive opcional: envio de cópia organizada em pasta e registro em planilha de controle.',
    ],
  },
];

type EspeciePreviewKey = 'lei' | 'decreto' | 'regimento' | 'it' | 'pop';
type EditorPreviewTab = 'ia' | 'indice' | 'previa';
type AuditorPreviewTab = 'auditor' | 'nr';
type NuvemLayerKey = 'local' | 'cloud' | 'drive';

const ESPECIE_PREVIEWS: Record<
  EspeciePreviewKey,
  {
    nome: string;
    padrao: string;
    epigrafe: string;
    regra: string;
  }
> = {
  lei: {
    nome: 'Lei',
    padrao: 'LC nº 95/1998',
    epigrafe: 'LEI Nº ___, DE ___ DE _________ DE 2026',
    regra: 'Exige sanção/promulgação, ementa recuada a 75 mm e cláusula de vigência expressa.',
  },
  decreto: {
    nome: 'Decreto',
    padrao: 'Decreto nº 12.002/2024',
    epigrafe: 'DECRETO Nº ___, DE ___ DE _________ DE 2026',
    regra: 'Competência regulamentar do Executivo, ordem "DECRETA:" e artigos numerados em ordinal até o 9º.',
  },
  regimento: {
    nome: 'Regimento Interno',
    padrao: 'ABNT NBR 6024',
    epigrafe: 'REGIMENTO INTERNO — ÓRGÃO / COLEGIADO',
    regra: 'Organização por Títulos e Capítulos de competências, quórum, deliberações e disposições gerais.',
  },
  it: {
    nome: 'Instrução de Trabalho',
    padrao: 'ABNT NBR 6024',
    epigrafe: 'INSTRUÇÃO DE TRABALHO (IT) Nº ___',
    regra: 'Seções numeradas progressivamente (1, 1.1, 2) com foco em responsabilidades e etapas operacionais.',
  },
  pop: {
    nome: 'POP',
    padrao: 'ABNT NBR 6024',
    epigrafe: 'PROCEDIMENTO OPERACIONAL PADRÃO (POP) Nº ___',
    regra: 'Padroniza objetivo, materiais, sequência de execução passo a passo e registros de conferência.',
  },
};

export const TourDeBordoCard: React.FC<TourDeBordoCardProps> = ({
  isOpen,
  isFirstAccess,
  onDismiss,
  onNavigate,
  onLoadModeloDecreto,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [especiePreview, setEspeciePreview] =
    useState<EspeciePreviewKey>('decreto');
  const [editorPreviewTab, setEditorPreviewTab] =
    useState<EditorPreviewTab>('ia');
  const [auditorPreviewTab, setAuditorPreviewTab] =
    useState<AuditorPreviewTab>('auditor');
  const [nuvemLayer, setNuvemLayer] = useState<NuvemLayerKey>('cloud');

  if (!isOpen) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === TOUR_STEPS.length - 1;

  const handleGoTo = (tab: TourTargetTab) => {
    onDismiss(true);
    onNavigate(tab);
  };

  const handleLoadDecretoAndFinish = () => {
    onDismiss(true);
    onLoadModeloDecreto();
  };

  return (
    <section
      aria-label="Tour de Bordo interativo"
      className="bg-white border border-slate-300 rounded-lg overflow-hidden"
    >
      {/* Cabeçalho do Tour */}
      <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4 text-slate-100" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-300">
              <span>TOUR DE BORDO</span>
              <span aria-hidden="true">·</span>
              <span>
                PASSO {step.numero} / 0{TOUR_STEPS.length}
              </span>
              {isFirstAccess && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-sans font-medium">
                    Primeiro acesso
                  </span>
                </>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              Conheça o fluxo completo do editor, auditor e sincronização em nuvem
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-3.5 h-3.5" />
          <span>Pular por agora</span>
        </button>
      </div>

      {/* Barra de Etapas Clicáveis */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200 bg-slate-50 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {TOUR_STEPS.map((item, idx) => {
          const active = idx === stepIndex;
          const completed = idx < stepIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`px-4 py-3 text-left transition-colors flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-slate-900 ${
                active
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-md text-xs font-mono tabular-nums flex items-center justify-center shrink-0 border ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : completed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-500 border-slate-300'
                }`}
              >
                {completed ? <Check className="w-3.5 h-3.5" /> : item.numero}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {item.tituloCurto}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {active ? 'Em exibição' : completed ? 'Visitado' : 'Explorar'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Conteúdo Principal do Passo */}
      <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Coluna Esquerda: Explicação + Destaques + Ações Diretas */}
        <div className="lg:col-span-6 space-y-5">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">
              {step.subtitulo}
            </div>
            <h3 className="text-xl font-semibold tracking-tight text-slate-900">
              {step.titulo}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {step.descricao}
            </p>
          </div>

          <ul className="space-y-2.5">
            {step.destaques.map((destaque) => (
              <li
                key={destaque}
                className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-slate-900 shrink-0 mt-0.5" />
                <span>{destaque}</span>
              </li>
            ))}
          </ul>

          {/* Botões de Atalho para o Módulo do Passo Atual */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            {step.id === 'inicio' && (
              <>
                <button
                  type="button"
                  onClick={() => handleGoTo('diagnostico')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Responder questionário</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadDecretoAndFinish}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Abrir modelo de decreto</span>
                </button>
              </>
            )}

            {step.id === 'editor' && (
              <button
                type="button"
                onClick={() => handleGoTo('editor')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Experimentar Editor Estruturado</span>
              </button>
            )}

            {step.id === 'auditor' && (
              <>
                <button
                  type="button"
                  onClick={() => handleGoTo('auditor')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Abrir Auditor LC 95/98</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGoTo('ajuste')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <FileDiff className="w-3.5 h-3.5" />
                  <span>Abrir Ajuste (NR)</span>
                </button>
              </>
            )}

            {step.id === 'nuvem' && (
              <>
                <button
                  type="button"
                  onClick={() => handleGoTo('conta')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Abrir Minha Conta e Nuvem</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGoTo('drive')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderSync className="w-3.5 h-3.5" />
                  <span>Configurar Google Drive</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Coluna Direita: Demonstração Interativa do Passo */}
        <div className="lg:col-span-6 bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
          {step.id === 'inicio' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Simulação: adaptação automática por espécie
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Clique para alternar
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ESPECIE_PREVIEWS) as EspeciePreviewKey[]).map(
                  (key) => {
                    const active = key === especiePreview;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setEspeciePreview(key)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {ESPECIE_PREVIEWS[key].nome}
                      </button>
                    );
                  }
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-semibold text-slate-900">
                    {ESPECIE_PREVIEWS[especiePreview].nome}
                  </span>
                  <span className="text-xs font-mono text-slate-600">
                    {ESPECIE_PREVIEWS[especiePreview].padrao}
                  </span>
                </div>
                <div className="font-serif text-xs sm:text-sm font-semibold text-slate-900 text-center py-2 bg-slate-50 border border-slate-200 rounded">
                  {ESPECIE_PREVIEWS[especiePreview].epigrafe}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {ESPECIE_PREVIEWS[especiePreview].regra}
                </p>
              </div>
            </>
          )}

          {step.id === 'editor' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Recursos dentro do Editor Estruturado
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Explore as abas
                </span>
              </div>

              <div className="inline-flex flex-wrap items-center p-1 bg-slate-200/70 rounded-md gap-1">
                <button
                  type="button"
                  onClick={() => setEditorPreviewTab('ia')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    editorPreviewTab === 'ia'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>IA por Artigo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorPreviewTab('indice')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    editorPreviewTab === 'indice'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ListTree className="w-3.5 h-3.5" />
                  <span>Índice Remissivo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorPreviewTab('previa')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    editorPreviewTab === 'previa'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Prévia A4 e Exportação</span>
                </button>
              </div>

              {editorPreviewTab === 'ia' && (
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-900">
                      Art. 3º · Opções de IA
                    </span>
                    <span className="text-[11px] text-slate-500">
                      5 ações disponíveis por artigo
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                      <div className="font-medium text-slate-900">
                        Redigir rascunho
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Cria caput técnico a partir de instrução simples.
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                      <div className="font-medium text-slate-900">
                        Aprimorar técnica
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Ajusta vocabulário jurídico e padrão LC 95/98.
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                      <div className="font-medium text-slate-900">
                        Desdobrar em incisos
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Converte listas longas em incisos I, II, III.
                      </div>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                      <div className="font-medium text-slate-900">
                        Sugerir parágrafo (§)
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        Propõe exceções, prazos ou regras complementares.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {editorPreviewTab === 'indice' && (
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Índice Remissivo Automático (A–Z)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      Atualização em tempo real
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded">
                      <span className="font-medium text-slate-900">
                        Competência administrativa
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Art. 2º, Art. 5º
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded">
                      <span className="font-medium text-slate-900">
                        Prazos e notificações
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Art. 8º, Art. 14
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded">
                      <span className="font-medium text-slate-900">
                        Vigência e revogação
                      </span>
                      <span className="font-mono text-slate-600 tabular-nums">
                        Art. 21, Art. 22
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {editorPreviewTab === 'previa' && (
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Prévia Oficial A4 e Exportação
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      PDF · DOCX · TXT
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Visualize a folha oficial lado a lado enquanto edita. O layout
                    aplica recuo de 75 mm na ementa, margens normativas, brasões ou
                    selos anexos e exporta arquivo DOCX editável ou PDF pronto para
                    protocolo.
                  </p>
                </div>
              )}
            </>
          )}

          {step.id === 'auditor' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Verificação normativa e alterações pontuais
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Compare os módulos
                </span>
              </div>

              <div className="inline-flex flex-wrap items-center p-1 bg-slate-200/70 rounded-md gap-1">
                <button
                  type="button"
                  onClick={() => setAuditorPreviewTab('auditor')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    auditorPreviewTab === 'auditor'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Auditor LC 95/98</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuditorPreviewTab('nr')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    auditorPreviewTab === 'nr'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Ajuste e Redação (NR)</span>
                </button>
              </div>

              {auditorPreviewTab === 'auditor' ? (
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900">
                    Pontos verificados automaticamente pelo Auditor
                  </div>
                  <div className="space-y-2 text-xs text-slate-700">
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded flex items-center justify-between gap-2">
                      <span>Epígrafe, ementa objetiva e preâmbulo completo</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        Art. 3º–6º
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded flex items-center justify-between gap-2">
                      <span>Ordinal (Art. 1º–9º) e cardinal (Art. 10.+)</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        Art. 10.
                      </span>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded flex items-center justify-between gap-2">
                      <span>Ortografia, concordância e cláusula de vigência</span>
                      <span className="font-mono text-slate-500 shrink-0">
                        Art. 8º–9º
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900">
                    Exemplo de saída gerada no Ajuste (NR)
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded font-serif text-xs text-slate-800 space-y-1.5 leading-relaxed">
                    <p>
                      &quot;Art. 4º-A. O protocolo eletrônico observará o prazo
                      máximo de cinco dias úteis.
                    </p>
                    <p>....................................................</p>
                    <p>
                      § 2º Fica dispensada a exigência na hipótese de urgência
                      devidamente justificada.&quot; (NR)
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {step.id === 'nuvem' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Arquitetura de salvamento e sincronização
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Selecione a camada
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setNuvemLayer('local')}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md border flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    nuvemLayer === 'local'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5 shrink-0" />
                  <span>1. Local</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNuvemLayer('cloud')}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md border flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    nuvemLayer === 'cloud'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 shrink-0" />
                  <span>2. Nuvem</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNuvemLayer('drive')}
                  className={`px-2.5 py-2 text-xs font-medium rounded-md border flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    nuvemLayer === 'drive'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                  <span>3. Drive</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-4 space-y-2.5">
                {nuvemLayer === 'local' && (
                  <>
                    <div className="text-xs font-semibold text-slate-900">
                      Persistência Instantânea no Navegador (IndexedDB)
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Cada edição de artigo, marcação ou anexo gráfico é gravada
                      automaticamente no armazenamento local do dispositivo, com
                      histórico de versões para restaurar pontos anteriores sem
                      depender da conexão.
                    </p>
                  </>
                )}
                {nuvemLayer === 'cloud' && (
                  <>
                    <div className="text-xs font-semibold text-slate-900">
                      Banco de Dados em Nuvem (Firebase Firestore)
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Ao clicar em &ldquo;Salvar minuta&rdquo;, &ldquo;Salvar
                      ato&rdquo; ou &ldquo;Salvar alterações na nuvem&rdquo;, suas
                      minutas e revisões são gravadas na sua conta com controle
                      de cota e acesso isolado para continuar de outro
                      computador.
                    </p>
                  </>
                )}
                {nuvemLayer === 'drive' && (
                  <>
                    <div className="text-xs font-semibold text-slate-900">
                      Integração Opcional com Google Drive
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Na aba Google Drive, você pode vincular uma pasta da sua
                      conta Google para registrar metadados em planilha e salvar
                      cópias de respaldo das minutas produzidas no editor.
                    </p>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Rodapé de Navegação */}
      <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500">
          Você pode reabrir este Tour de Bordo a qualquer momento no topo da aba Guia de Orientação.
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isFirstStep}
            onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Anterior</span>
          </button>

          {!isLastStep ? (
            <button
              type="button"
              onClick={() =>
                setStepIndex((prev) => Math.min(TOUR_STEPS.length - 1, prev + 1))
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span>Próximo passo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDismiss(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Concluir tour</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
