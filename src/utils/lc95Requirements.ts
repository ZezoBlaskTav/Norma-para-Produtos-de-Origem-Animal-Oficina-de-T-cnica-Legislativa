import {
  AuditFinding,
  AuditSummary,
  Lc95RequirementId,
  NormaTipo,
} from '../types/norma';
import { auditCrossReferences } from './crossReferenceAudit';
import { isTechnicalOperationalProfile } from './normaProfiles';

export interface Lc95RequirementSpec {
  id: Lc95RequirementId;
  titulo: string;
  artigoLc95: string;
  grupo: 'preliminar' | 'articulado' | 'final';
  resumo: string;
  isPrincipalDefault: boolean;
}

export type Lc95PresetId =
  | 'auto'
  | 'principais'
  | 'coerencia_citacoes'
  | 'todos'
  | 'articulado'
  | 'parte_final'
  | 'alterador_nr';

export interface Lc95PresetDef {
  id: Lc95PresetId;
  label: string;
  descricao: string;
}

export const LC95_REQUIREMENTS: Lc95RequirementSpec[] = [
  {
    id: 'epigrafe',
    titulo: 'Epígrafe e identificação oficial',
    artigoLc95: 'Art. 4º',
    grupo: 'preliminar',
    resumo:
      'Verifica abertura com espécie normativa, número oficial e data por extenso sem pendências ("___").',
    isPrincipalDefault: true,
  },
  {
    id: 'ementa',
    titulo: 'Ementa objetiva e síntese do objeto',
    artigoLc95: 'Art. 5º',
    grupo: 'preliminar',
    resumo:
      'Avalia concisão, verbo inicial adequado, ausência de repetição da espécie e ponto final.',
    isPrincipalDefault: true,
  },
  {
    id: 'preambulo',
    titulo: 'Preâmbulo, competência e ordem de execução',
    artigoLc95: 'Art. 6º',
    grupo: 'preliminar',
    resumo:
      'Confere autoridade signatária, fundamento legal, fórmula de execução (DECRETA:, RESOLVE:) e excesso de considerandos.',
    isPrincipalDefault: true,
  },
  {
    id: 'numeracao_artigos',
    titulo: 'Numeração de artigos e parágrafos',
    artigoLc95: 'Art. 10, I e III',
    grupo: 'articulado',
    resumo:
      'Checa ordinal até 9º, cardinal com ponto a partir de 10 (Art. 10.), sequência contínua sem duplicidades/saltos e uso de "Parágrafo único.".',
    isPrincipalDefault: true,
  },
  {
    id: 'estrutura_capitulos',
    titulo: 'Divisão em Títulos e Capítulos',
    artigoLc95: 'Art. 10, V e VI',
    grupo: 'articulado',
    resumo:
      'Valida sequência romana de capítulos e reinício de "CAPÍTULO I" a cada novo Título.',
    isPrincipalDefault: false,
  },
  {
    id: 'pontuacao_incisos',
    titulo: 'Pontuação e desdobramento de incisos',
    artigoLc95: 'Art. 10, II e IV',
    grupo: 'articulado',
    resumo:
      'Confere dois-pontos antes de incisos/alíneas e ponto e vírgula em itens intermediários.',
    isPrincipalDefault: true,
  },
  {
    id: 'clareza_precisao',
    titulo: 'Clareza, precisão e concisão redacional',
    artigoLc95: 'Art. 11',
    grupo: 'articulado',
    resumo:
      'Detecta termos imprecisos ("etc.", "e/ou", latinismos), blocos extensos e marcadores modelo ([...]).',
    isPrincipalDefault: true,
  },
  {
    id: 'remissoes_coerencia',
    titulo: 'Coerência de remissões e citações',
    artigoLc95: 'Art. 11, II, "c"',
    grupo: 'articulado',
    resumo:
      'Verifica se artigos, parágrafos, incisos e capítulos citados existem no texto e se o conteúdo condiz com a citação.',
    isPrincipalDefault: true,
  },
  {
    id: 'vigencia',
    titulo: 'Cláusula de vigência',
    artigoLc95: 'Art. 8º',
    grupo: 'final',
    resumo:
      'Exige indicação expressa de quando a norma entra em vigor (imediata, vacatio legis ou data certa).',
    isPrincipalDefault: true,
  },
  {
    id: 'revogacoes',
    titulo: 'Citação expressa de revogações',
    artigoLc95: 'Art. 9º',
    grupo: 'final',
    resumo:
      'Veda cláusula genérica ("revogam-se as disposições em contrário") e verifica enumeração expressa das normas revogadas.',
    isPrincipalDefault: true,
  },
  {
    id: 'alteracoes_nr',
    titulo: 'Alteração de norma vigente e marcação (NR)',
    artigoLc95: 'Art. 12',
    grupo: 'final',
    resumo:
      'Verifica uso de aspas, linhas pontilhadas, sufixos alfabéticos (Art. 4º-A) e marcação "(NR)" em atos alteradores.',
    isPrincipalDefault: false,
  },
];

export const LC95_REQUIREMENTS_MAP: Record<
  Lc95RequirementId,
  Lc95RequirementSpec
> = LC95_REQUIREMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Lc95RequirementId, Lc95RequirementSpec>
);

export const LC95_PRESETS: Lc95PresetDef[] = [
  {
    id: 'auto',
    label: 'Seleção automática pelo texto',
    descricao:
      'Identifica automaticamente os requisitos aplicáveis conforme o conteúdo atual da minuta.',
  },
  {
    id: 'principais',
    label: 'Principais da LC 95/98',
    descricao:
      'Seleciona o núcleo essencial: epígrafe, ementa, preâmbulo, numeração, incisos, clareza, vigência e revogações.',
  },
  {
    id: 'articulado',
    label: 'Articulado e Numeração',
    descricao:
      'Foca em numeração de artigos/parágrafos, Títulos/Capítulos, pontuação de incisos, clareza e remissões.',
  },
  {
    id: 'coerencia_citacoes',
    label: 'Citações e Coerência',
    descricao:
      'Avalia se artigos, parágrafos, incisos e capítulos citados no texto existem e condizem com o contexto.',
  },
  {
    id: 'parte_final',
    label: 'Vigência e Revogações',
    descricao:
      'Audita exclusivamente as cláusulas finais de entrada em vigor (Art. 8º) e revogação expressa (Art. 9º).',
  },
  {
    id: 'alterador_nr',
    label: 'Ato Alterador (NR)',
    descricao:
      'Foca nas regras do Art. 12 (aspas, pontilhados, "(NR)") além de epígrafe, ementa, vigência e revogações.',
  },
  {
    id: 'todos',
    label: 'Todos os 11 requisitos',
    descricao: 'Ativa integralmente todos os critérios da LC nº 95/1998.',
  },
];

export function getPresetRequirements(
  preset: Exclude<Lc95PresetId, 'auto'>
): Lc95RequirementId[] {
  switch (preset) {
    case 'principais':
      return LC95_REQUIREMENTS.filter((r) => r.isPrincipalDefault).map(
        (r) => r.id
      );
    case 'coerencia_citacoes':
      return ['remissoes_coerencia', 'clareza_precisao'];
    case 'articulado':
      return [
        'numeracao_artigos',
        'estrutura_capitulos',
        'pontuacao_incisos',
        'clareza_precisao',
        'remissoes_coerencia',
      ];
    case 'parte_final':
      return ['vigencia', 'revogacoes'];
    case 'alterador_nr':
      return [
        'epigrafe',
        'ementa',
        'preambulo',
        'numeracao_artigos',
        'revogacoes',
        'alteracoes_nr',
        'vigencia',
      ];
    case 'todos':
      return LC95_REQUIREMENTS.map((r) => r.id);
  }
}

export interface AutoSelectionResult {
  selected: Lc95RequirementId[];
  motivos: Partial<Record<Lc95RequirementId, string>>;
}

export function autoSelectLc95Requirements(
  rawText: string,
  docTipo?: NormaTipo
): AutoSelectionResult {
  const text = rawText.trim();
  const motivos: Partial<Record<Lc95RequirementId, string>> = {};
  const selected = new Set<Lc95RequirementId>();

  const isTech = Boolean(docTipo && isTechnicalOperationalProfile(docTipo));

  // Requisitos fundamentais sempre recomendados em atos normativos LC 95/98
  selected.add('epigrafe');
  motivos.epigrafe = 'Requisito obrigatório de abertura oficial (Art. 4º).';

  selected.add('ementa');
  motivos.ementa = isTech
    ? 'Verifica delimitação de objetivo/escopo.'
    : 'Requisito essencial para explicitar o objeto do ato (Art. 5º).';

  if (!isTech) {
    selected.add('preambulo');
    motivos.preambulo =
      'Valida autoridade, competência legal e ordem de execução (Art. 6º).';
  }

  const hasArtigos = /^\s*Art\.\s*\d+/m.test(text) || /§\s*\d+/m.test(text);
  const artigoCount = (text.match(/^\s*Art\.\s*\d+/gm) || []).length;
  if (hasArtigos || !text) {
    selected.add('numeracao_artigos');
    motivos.numeracao_artigos = hasArtigos
      ? `${artigoCount || 1} artigo(s)/dispositivo(s) detectado(s) no texto.`
      : 'Critério essencial para articulação de dispositivos (Art. 10, I e III).';
  }

  const hasDivisoes =
    /^\s*(T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O)\s+[IVXLCDM]+/im.test(text) ||
    artigoCount >= 6;
  if (hasDivisoes) {
    selected.add('estrutura_capitulos');
    motivos.estrutura_capitulos =
      /^\s*(T[ÍI]TULO|CAP[ÍI]TULO)/im.test(text)
        ? 'Divisão em Títulos/Capítulos detectada na minuta.'
        : 'Norma extensa com 6 ou mais artigos.';
  }

  const hasIncisosOuAlineas =
    /^\s*[IVXLCDM]+\s*[-–]/m.test(text) || /^\s*[a-z]\)/m.test(text);
  if (hasIncisosOuAlineas || !text) {
    selected.add('pontuacao_incisos');
    motivos.pontuacao_incisos = hasIncisosOuAlineas
      ? 'Incisos ou alíneas identificados no corpo do texto.'
      : 'Verifica pontuação de enumerações quando presentes.';
  }

  selected.add('clareza_precisao');
  motivos.clareza_precisao =
    'Avalia precisão terminológica, concisão e ausência de marcadores pendentes (Art. 11).';

  const hasRemissoes =
    /(?:nos\s+termos|conforme|previst[oa]|dispost[oa]|na\s+forma|observad[oa]|art(?:igo)?\.?\s*\d+|inciso\s+[IVXLCDM]+|§\s*\d+|par[áa]grafo\s+[úu]nico|cap[íi]tulo\s+[IVXLCDM]+)/i.test(
      text
    );
  if (hasRemissoes || artigoCount >= 2 || !text) {
    selected.add('remissoes_coerencia');
    motivos.remissoes_coerencia = hasRemissoes
      ? 'Citações a artigos, parágrafos ou incisos detectadas — valida existência e coerência temática.'
      : 'Verifica se remissões internas condizem com os dispositivos citados.';
  }

  selected.add('vigencia');
  motivos.vigencia = 'Cláusula de vigência obrigatória na parte final (Art. 8º).';

  const mentionsRevogacao =
    /(revog|fica\s+revogad|ficam\s+revogad|em\s+contrário)/i.test(text);
  const isConsolidatedAct = Boolean(
    docTipo &&
      [
        'Lei',
        'Lei Complementar',
        'Projeto de Lei',
        'Decreto',
        'Resolução',
        'Portaria',
        'Instrução Normativa',
        'Regimento Interno',
        'Estatuto',
      ].includes(docTipo)
  );
  if (mentionsRevogacao || isConsolidatedAct || !text) {
    selected.add('revogacoes');
    motivos.revogacoes = mentionsRevogacao
      ? 'Menção a revogação identificada no texto — verifica conformidade com o Art. 9º.'
      : 'Previne cláusula genérica proibida e confere citação expressa (Art. 9º).';
  }

  const isAmendingAct =
    /passa\s+a\s+vigorar/i.test(text) ||
    /\(NR\)/.test(text) ||
    /\bArt\.\s*\d+º?-[A-Z]\b/.test(text) ||
    /^Altera\s+/im.test(text);
  if (isAmendingAct) {
    selected.add('alteracoes_nr');
    motivos.alteracoes_nr =
      'Padrão de ato alterador detectado ("passa a vigorar", "(NR)" ou sufixo alfabético).';
  }

  const ordered = LC95_REQUIREMENTS.map((r) => r.id).filter((id) =>
    selected.has(id)
  );

  return { selected: ordered, motivos };
}

export function resolveFindingRequirementId(
  finding: AuditFinding
): Lc95RequirementId {
  if (finding.criterioId) return finding.criterioId;

  const id = finding.id;
  if (id.startsWith('epigrafe') || id.startsWith('tec-epigrafe')) {
    return 'epigrafe';
  }
  if (id.startsWith('ementa') || id.startsWith('tec-objetivo')) {
    return 'ementa';
  }
  if (
    id.startsWith('preambulo') ||
    id === 'excesso-considerando' ||
    id.startsWith('tec-meta')
  ) {
    return 'preambulo';
  }
  if (
    /^(ordinal-art|ordinal-par|dot-art|missing-ord|dup-art|gap-art|par-unico|tec-seq|tec-sem-itens)/.test(
      id
    )
  ) {
    return 'numeracao_artigos';
  }
  if (/^(cap-reset-titulo|cap-seq)/.test(id)) {
    return 'estrutura_capitulos';
  }
  if (
    /^(falta-dois-pontos|inciso-dois-pontos|inciso-ponto-virgula|alinea-dois-pontos|item-dois-pontos)/.test(
      id
    )
  ) {
    return 'pontuacao_incisos';
  }
  if (/^(impreciso|frase-longa|placeholder)/.test(id)) {
    return 'clareza_precisao';
  }
  if (id.startsWith('remissao-')) {
    return 'remissoes_coerencia';
  }
  if (id === 'sem-vigencia') {
    return 'vigencia';
  }
  if (id.startsWith('revogacao')) {
    return 'revogacoes';
  }
  if (id.startsWith('falta-nr') || id.startsWith('alteracao-')) {
    return 'alteracoes_nr';
  }
  return 'clareza_precisao';
}

export type RequirementCheckStatus =
  | 'conforme'
  | 'atencao'
  | 'erro'
  | 'sem_ocorrencia';

export interface RequirementVerificationRow {
  spec: Lc95RequirementSpec;
  status: RequirementCheckStatus;
  erros: number;
  alertas: number;
  infos: number;
  mensagem: string;
}

export function evaluateSelectedLc95Requirements(
  rawText: string,
  summary: AuditSummary,
  selectedIds: Lc95RequirementId[],
  docTipo?: NormaTipo
): RequirementVerificationRow[] {
  const text = rawText.trim();
  const isTech = Boolean(docTipo && isTechnicalOperationalProfile(docTipo));

  return selectedIds
    .map((reqId) => LC95_REQUIREMENTS_MAP[reqId])
    .filter((spec): spec is Lc95RequirementSpec => Boolean(spec))
    .map((spec) => {
      const matching = summary.findings.filter(
        (f) => resolveFindingRequirementId(f) === spec.id
      );
      const erros = matching.filter((f) => f.severidade === 'erro').length;
      const alertas = matching.filter((f) => f.severidade === 'alerta').length;
      const infos = matching.filter((f) => f.severidade === 'info').length;

      if (!text) {
        return {
          spec,
          status: 'sem_ocorrencia',
          erros: 0,
          alertas: 0,
          infos: 0,
          mensagem: 'Aguardando texto para verificação.',
        };
      }

      if (erros > 0) {
        return {
          spec,
          status: 'erro',
          erros,
          alertas,
          infos,
          mensagem: matching[0].descricao,
        };
      }

      if (alertas > 0 || infos > 0) {
        return {
          spec,
          status: 'atencao',
          erros,
          alertas,
          infos,
          mensagem: matching[0].descricao,
        };
      }

      // Mensagens positivas ou de contexto quando não houve achados neste critério
      switch (spec.id) {
        case 'epigrafe':
          return {
            spec,
            status: 'conforme',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: 'Epígrafe identificada em conformidade na abertura do texto.',
          };
        case 'ementa':
          return {
            spec,
            status: 'conforme',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: isTech
              ? 'Objetivo/escopo delimitado sem pendências.'
              : 'Ementa localizada com pontuação e concisão adequadas.',
          };
        case 'preambulo':
          return {
            spec,
            status: 'conforme',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: 'Preâmbulo e ordem de execução estruturados sem excessos.',
          };
        case 'numeracao_artigos': {
          const hasArt = /^\s*Art\.\s*\d+/m.test(text);
          return {
            spec,
            status: hasArt || isTech ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem:
              hasArt || isTech
                ? 'Numeração sequencial e ordinal/cardinal validada sem erros.'
                : 'Nenhum artigo numerado encontrado no trecho informado.',
          };
        }
        case 'estrutura_capitulos': {
          const hasCap = /^\s*(T[ÍI]TULO|CAP[ÍI]TULO)\s+[IVXLCDM]+/im.test(
            text
          );
          return {
            spec,
            status: hasCap ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: hasCap
              ? 'Títulos e Capítulos ordenados corretamente sem quebra de sequência.'
              : 'Texto não possui divisão explícita em Títulos ou Capítulos.',
          };
        }
        case 'pontuacao_incisos': {
          const hasInc = /^\s*[IVXLCDM]+\s*[-–]/m.test(text);
          return {
            spec,
            status: hasInc ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: hasInc
              ? 'Pontuação introdutória e intermediária de incisos em ordem.'
              : 'Nenhum inciso em algarismos romanos encontrado no texto.',
          };
        }
        case 'clareza_precisao':
          return {
            spec,
            status: 'conforme',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem:
              'Sem termos imprecisos ("etc.", "e/ou"), latinismos ou marcadores pendentes.',
          };
        case 'remissoes_coerencia': {
          const cross = auditCrossReferences(text);
          return {
            spec,
            status: cross.totalCitacoes > 0 ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem:
              cross.totalCitacoes > 0
                ? `${cross.totalCitacoes} citação(ões) interna(s) verificada(s) e compatível(is) com os dispositivos citados.`
                : 'Nenhuma citação interna a artigos, parágrafos ou capítulos encontrada no texto.',
          };
        }
        case 'vigencia':
          return {
            spec,
            status: 'conforme',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: 'Cláusula de vigência localizada no fecho do articulado.',
          };
        case 'revogacoes': {
          const hasExplicitRev =
            /(fica\s+revogad|ficam\s+revogad)/i.test(text) &&
            !/revogam-se\s+as\s+disposições\s+em\s+contrário/i.test(text);
          const hasAnyRevWord = /\brevog/i.test(text);
          return {
            spec,
            status: hasExplicitRev ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: hasExplicitRev
              ? 'Citação expressa de revogação presente, sem fórmula genérica proibida.'
              : hasAnyRevWord
                ? 'Menção a revogação localizada sem cláusula genérica proibida; confirme a indicação exata do dispositivo.'
                : 'Nenhuma cláusula de revogação no texto (livre da fórmula genérica proibida).',
          };
        }
        case 'alteracoes_nr': {
          const isAlterador =
            /passa\s+a\s+vigorar/i.test(text) || /\(NR\)/.test(text);
          return {
            spec,
            status: isAlterador ? 'conforme' : 'sem_ocorrencia',
            erros: 0,
            alertas: 0,
            infos: 0,
            mensagem: isAlterador
              ? 'Regras de alteração de norma vigente e marcação "(NR)" atendidas.'
              : 'O texto não se caracteriza como ato alterador com "passa a vigorar" / "(NR)".',
          };
        }
      }
    });
}
