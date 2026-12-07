import {
  AlteracaoMetadata,
  ArtigoItem,
  NormaDocument,
  NormaTipo,
  VigenciaTipo,
} from '../types/norma';
import { NORMA_TEMPLATES } from '../data/templates';
import { getNormaSpec, isTechnicalOperationalProfile } from './normaProfiles';

export type DiagnosticoObjetivo =
  | 'nova_norma'
  | 'alterar_parcial'
  | 'substituir_integral'
  | 'auditar_minuta';

export type DiagnosticoNatureza =
  | 'legislacao_direitos'
  | 'regulamentar_lei'
  | 'colegiado_deliberacao'
  | 'padronizar_fluxo'
  | 'ato_pessoal_designacao'
  | 'estrutura_institucional'
  | 'rotina_operacional';

export type DiagnosticoSubtipo =
  | 'lei_ordinaria'
  | 'lei_complementar'
  | 'projeto_lei'
  | 'decreto_regulamentar'
  | 'decreto_governanca'
  | 'resolucao'
  | 'deliberacao'
  | 'instrucao_normativa'
  | 'norma_interna'
  | 'portaria'
  | 'ordem_servico'
  | 'regimento_interno'
  | 'estatuto'
  | 'pop'
  | 'instrucao_trabalho';

export type DiagnosticoEsfera =
  | 'Municipal'
  | 'Estadual'
  | 'Federal'
  | 'Institucional / Privado';

export type DiagnosticoVigencia =
  | 'imediata'
  | 'dias_15'
  | 'dias_30'
  | 'dias_90';

export type DiagnosticoRevogacao =
  | 'nenhuma'
  | 'expressa_parcial'
  | 'expressa_total';

export type DiagnosticoComplexidade =
  | 'simples'
  | 'capitulos'
  | 'titulos_capitulos';

export type DiagnosticoAnexos =
  | 'nao'
  | 'anexo_unico'
  | 'multiplos_anexos';

export interface DiagnosticoAnswers {
  objetivo: DiagnosticoObjetivo;
  natureza: DiagnosticoNatureza;
  subtipo: DiagnosticoSubtipo;
  esfera: DiagnosticoEsfera;
  orgaoEmitente: string;
  objetoResumo: string;
  normaReferencia: string;
  vigencia: DiagnosticoVigencia;
  revogacao: DiagnosticoRevogacao;
  complexidade: DiagnosticoComplexidade;
  anexos: DiagnosticoAnexos;
  anexosDescricao: string;
}

export interface DiagnosticoChecklistItem {
  id: string;
  titulo: string;
  detalhe: string;
  obrigatorio: boolean;
}

export interface DiagnosticoResult {
  moduloDestino: 'editor' | 'ajuste' | 'auditor';
  moduloTitulo: string;
  moduloSubtitulo: string;
  tipoRecomendado: NormaTipo;
  tiposAlternativos: Array<{
    tipo: NormaTipo;
    quandoUsar: string;
  }>;
  enquadramentoLegal: string;
  resumoDiagnostico: string;
  justificativaTecnica: string;
  checklistRequisitos: DiagnosticoChecklistItem[];
  alertasLegistica: string[];
  templateIdSugerido: string;
}

export const DEFAULT_DIAGNOSTICO_ANSWERS: DiagnosticoAnswers = {
  objetivo: 'nova_norma',
  natureza: 'regulamentar_lei',
  subtipo: 'decreto_regulamentar',
  esfera: 'Municipal',
  orgaoEmitente: '',
  objetoResumo: '',
  normaReferencia: '',
  vigencia: 'imediata',
  revogacao: 'nenhuma',
  complexidade: 'capitulos',
  anexos: 'nao',
  anexosDescricao: '',
};

export interface SubtipoOption {
  id: DiagnosticoSubtipo;
  tipo: NormaTipo;
  titulo: string;
  descricao: string;
}

export const SUBTIPOS_POR_NATUREZA: Record<DiagnosticoNatureza, SubtipoOption[]> = {
  legislacao_direitos: [
    {
      id: 'lei_ordinaria',
      tipo: 'Lei',
      titulo: 'Lei Ordinária',
      descricao:
        'Regra geral para criar direitos, obrigações, programas públicos ou penalidades administrativas.',
    },
    {
      id: 'lei_complementar',
      tipo: 'Lei Complementar',
      titulo: 'Lei Complementar',
      descricao:
        'Matéria expressamente reservada pela Constituição/Lei Orgânica (códigos, estatutos de servidores, tributário).',
    },
    {
      id: 'projeto_lei',
      tipo: 'Projeto de Lei',
      titulo: 'Projeto de Lei (Proposição)',
      descricao:
        'Minuta ainda em fase de propositura ou envio ao Poder Legislativo para discussão e votação.',
    },
  ],
  regulamentar_lei: [
    {
      id: 'decreto_regulamentar',
      tipo: 'Decreto',
      titulo: 'Decreto Regulamentar',
      descricao:
        'Detalha e operacionaliza lei vigente no âmbito do Poder Executivo sem criar obrigação nova não prevista em lei.',
    },
    {
      id: 'decreto_governanca',
      tipo: 'Decreto',
      titulo: 'Decreto de Organização / Governança',
      descricao:
        'Estrutura órgãos internos, comitês, competências administrativas ou fluxos do Executivo.',
    },
  ],
  colegiado_deliberacao: [
    {
      id: 'resolucao',
      tipo: 'Resolução',
      titulo: 'Resolução de Colegiado',
      descricao:
        'Ato normativo típico de conselhos, câmaras técnicas ou órgãos colegiados com poder decisório normativo.',
    },
    {
      id: 'deliberacao',
      tipo: 'Deliberação',
      titulo: 'Deliberação Plenária',
      descricao:
        'Decisão tomada em sessão plenária ordinária ou extraordinária para fixar entendimento ou aprovar diretriz.',
    },
  ],
  padronizar_fluxo: [
    {
      id: 'instrucao_normativa',
      tipo: 'Instrução Normativa',
      titulo: 'Instrução Normativa (IN)',
      descricao:
        'Disciplina procedimentos administrativos, prazos e exigências documentais expedidos por secretaria ou órgão setorial.',
    },
    {
      id: 'norma_interna',
      tipo: 'Norma Interna',
      titulo: 'Norma Interna (NI)',
      descricao:
        'Regras corporativas ou institucionais de governança interna válidas para colaboradores e unidades vinculadas.',
    },
  ],
  ato_pessoal_designacao: [
    {
      id: 'portaria',
      tipo: 'Portaria',
      titulo: 'Portaria',
      descricao:
        'Designação de comissões, grupos de trabalho, gestores de contrato, fiscais ou atos individuais/ordinatórios.',
    },
    {
      id: 'ordem_servico',
      tipo: 'Ordem de Serviço',
      titulo: 'Ordem de Serviço (OS)',
      descricao:
        'Comando hierárquico direto e imediato sobre rotinas, escalas, entregas ou execução setorial.',
    },
  ],
  estrutura_institucional: [
    {
      id: 'regimento_interno',
      tipo: 'Regimento Interno',
      titulo: 'Regimento Interno',
      descricao:
        'Define estrutura, composição, reuniões, quórum e competências internas de conselho, comissão ou órgão.',
    },
    {
      id: 'estatuto',
      tipo: 'Estatuto',
      titulo: 'Estatuto Institucional',
      descricao:
        'Ato constitutivo amplo com finalidades, patrimônio, assembleia e governança de entidade ou associação.',
    },
  ],
  rotina_operacional: [
    {
      id: 'pop',
      tipo: 'Procedimento Operacional Padrão',
      titulo: 'Procedimento Operacional Padrão (POP)',
      descricao:
        'Padroniza etapa por etapa com responsabilidades, limites críticos e registros auditáveis (ABNT NBR 6024).',
    },
    {
      id: 'instrucao_trabalho',
      tipo: 'Instrução de Trabalho',
      titulo: 'Instrução de Trabalho (IT)',
      descricao:
        'Guia técnico específico para execução de uma atividade operacional, conferência documental ou inspeção.',
    },
  ],
};

export function getDefaultSubtipoForNatureza(
  natureza: DiagnosticoNatureza
): DiagnosticoSubtipo {
  return SUBTIPOS_POR_NATUREZA[natureza][0].id;
}

function getSubtipoOption(
  natureza: DiagnosticoNatureza,
  subtipo: DiagnosticoSubtipo
): SubtipoOption {
  const options = SUBTIPOS_POR_NATUREZA[natureza];
  return options.find((opt) => opt.id === subtipo) || options[0];
}

function getTemplateIdForSubtipo(subtipo: DiagnosticoSubtipo): string {
  switch (subtipo) {
    case 'lei_ordinaria':
      return 'tpl-lei-ordinaria';
    case 'lei_complementar':
      return 'tpl-lei-complementar';
    case 'projeto_lei':
      return 'tpl-projeto-de-lei';
    case 'decreto_regulamentar':
      return 'tpl-decreto-modelo-estruturado';
    case 'decreto_governanca':
      return 'tpl-decreto-governanca';
    case 'resolucao':
      return 'tpl-resolucao-colegiado';
    case 'instrucao_normativa':
      return 'tpl-in-fluxo';
    case 'portaria':
      return 'tpl-portaria-comissao';
    case 'ordem_servico':
      return 'tpl-ordem-servico';
    case 'regimento_interno':
      return 'tpl-regimento-interno';
    case 'pop':
      return 'tpl-pop-padrao';
    case 'instrucao_trabalho':
      return 'tpl-instrucao-trabalho';
    default:
      return 'tpl-decreto-governanca';
  }
}

function getEsferaAutoridadeLabel(
  tipo: NormaTipo,
  esfera: DiagnosticoEsfera,
  orgaoEmitente: string
): { esferaTexto: string; autoridade: string; cargo: string; local: string } {
  const orgaoTrim = orgaoEmitente.trim();

  if (tipo === 'Instrução de Trabalho' || tipo === 'Procedimento Operacional Padrão') {
    return {
      esferaTexto: orgaoTrim || `Unidade Técnica (${esfera})`,
      autoridade: orgaoTrim
        ? `COORDENAÇÃO TÉCNICA — ${orgaoTrim.toUpperCase()}`
        : getNormaSpec(tipo).defaultAutoridade,
      cargo:
        tipo === 'Procedimento Operacional Padrão'
          ? 'Responsável Técnico'
          : 'Coordenador Técnico',
      local: '[Cidade/UF], [dia] de [mês] de [ano].',
    };
  }

  if (tipo === 'Projeto de Lei') {
    const casa =
      esfera === 'Federal'
        ? 'O CONGRESSO NACIONAL'
        : esfera === 'Estadual'
          ? 'A ASSEMBLEIA LEGISLATIVA'
          : 'A CÂMARA MUNICIPAL';
    return {
      esferaTexto: orgaoTrim || `Poder Legislativo ${esfera}`,
      autoridade: casa,
      cargo: 'Autor da Proposição',
      local: 'Plenário Legislativo, em [dia] de [mês] de [ano].',
    };
  }

  if (tipo === 'Lei' || tipo === 'Lei Complementar' || tipo === 'Decreto') {
    if (esfera === 'Federal') {
      return {
        esferaTexto: orgaoTrim || 'União Federal — Poder Executivo',
        autoridade: 'O PRESIDENTE DA REPÚBLICA',
        cargo: 'Presidente da República',
        local: 'Brasília, em [dia] de [mês] de [ano].',
      };
    }
    if (esfera === 'Estadual') {
      return {
        esferaTexto: orgaoTrim || 'Estado — Poder Executivo',
        autoridade: 'O GOVERNADOR DO ESTADO',
        cargo: 'Governador do Estado',
        local: 'Palácio do Governo, em [dia] de [mês] de [ano].',
      };
    }
    return {
      esferaTexto: orgaoTrim || 'Município — Poder Executivo',
      autoridade: 'O PREFEITO MUNICIPAL',
      cargo: 'Prefeito Municipal',
      local: 'Gabinete do Prefeito, em [dia] de [mês] de [ano].',
    };
  }

  const spec = getNormaSpec(tipo);
  return {
    esferaTexto: orgaoTrim || `${esfera}`,
    autoridade: orgaoTrim
      ? orgaoTrim.toUpperCase()
      : spec.defaultAutoridade,
    cargo:
      tipo === 'Resolução' || tipo === 'Deliberação' || tipo === 'Regimento Interno'
        ? 'Presidente do Colegiado'
        : tipo === 'Estatuto'
          ? 'Presidente da Assembleia Geral'
          : 'Autoridade Competente',
    local: '[Cidade/UF], em [dia] de [mês] de [ano].',
  };
}

export function evaluateNecessidadeDiagnostico(
  answers: DiagnosticoAnswers
): DiagnosticoResult {
  const chosenOption = getSubtipoOption(answers.natureza, answers.subtipo);
  const tipoRecomendado = chosenOption.tipo;
  const spec = getNormaSpec(tipoRecomendado);
  const templateIdSugerido = getTemplateIdForSubtipo(chosenOption.id);
  const alternativas = SUBTIPOS_POR_NATUREZA[answers.natureza]
    .filter((item) => item.id !== chosenOption.id)
    .map((item) => ({
      tipo: item.tipo,
      quandoUsar: item.descricao,
    }));

  const isTecnico = isTechnicalOperationalProfile(tipoRecomendado);
  const anexosTipo: DiagnosticoAnexos = answers.anexos || 'nao';
  const possuiAnexos = anexosTipo !== 'nao';
  const descAnexo = (answers.anexosDescricao || '').trim();

  // Caso 1: Auditoria de minuta já redigida
  if (answers.objetivo === 'auditar_minuta') {
    const checklistAudit: DiagnosticoChecklistItem[] = [
      {
        id: 'chk-audit-texto',
        titulo: 'Texto completo da minuta disponível',
        detalhe:
          'Tenha epígrafe, ementa, preâmbulo, articulado e cláusulas finais prontos para colar ou importar no Auditor.',
        obrigatorio: true,
      },
      {
        id: 'chk-audit-especie',
        titulo: `Conferência da espécie (${tipoRecomendado})`,
        detalhe:
          'Verifique se o preâmbulo e a ordem de execução correspondem à autoridade competente e à espécie escolhida.',
        obrigatorio: true,
      },
      {
        id: 'chk-audit-revogacao',
        titulo: 'Eliminação de revogação genérica',
        detalhe:
          'Confirme que não há cláusula "revogam-se as disposições em contrário", vedada pelo art. 9º da LC nº 95/98.',
        obrigatorio: true,
      },
    ];

    const alertasAudit: string[] = [
      'Você pode colar o texto livre na aba "Texto Avulso" do Auditor ou auditar diretamente a minuta aberta no Editor Estruturado.',
      'Se o Auditor apontar muitos ajustes de redação, importe ou estruture o documento no Editor Estruturado para renumeração automática.',
    ];

    if (possuiAnexos) {
      checklistAudit.push({
        id: 'chk-audit-anexos',
        titulo:
          anexosTipo === 'anexo_unico'
            ? 'Vinculação expressa do Anexo Único no articulado'
            : 'Vinculação e numeração romana dos Anexos (I, II...)',
        detalhe:
          anexosTipo === 'anexo_unico'
            ? 'Confira se há artigo integrando expressamente o "Anexo Único" ao texto e se o título do anexo resume seu objeto.'
            : 'Confira se todos os anexos são citados no articulado e numerados em algarismos romanos sequenciais (ANEXO I, ANEXO II...) após a assinatura.',
        obrigatorio: true,
      });
      alertasAudit.push(
        'Anexos sem remissão expressa no articulado (ex.: "Integra este Decreto o Anexo Único...") violam a clareza e a articulação exigidas pela LC nº 95/1998 e pelo Decreto nº 12.002/2024.'
      );
    }

    return {
      moduloDestino: 'auditor',
      moduloTitulo: 'Auditor LC 95/98',
      moduloSubtitulo:
        'Validação formal da minuta já redigida (epígrafe, ementa, articulado e ortografia)',
      tipoRecomendado,
      tiposAlternativos: alternativas,
      enquadramentoLegal:
        'Art. 3º a 11 da LC nº 95/1998 e Decreto nº 12.002/2024',
      resumoDiagnostico: `Para revisar uma minuta existente de ${tipoRecomendado}, utilize o Auditor LC 95/98 para apontar inconsistências formais, numeração de artigos, uso de "Art. 1º" a "Art. 9º" e cláusula de revogação.${possuiAnexos ? ` Verifique também a remissão expressa ${anexosTipo === 'anexo_unico' ? 'ao Anexo Único' : 'aos Anexos I, II...'} no corpo do texto.` : ''}`,
      justificativaTecnica:
        'Quando o texto já foi elaborado em rascunho ou editor externo, a auditoria automática identifica falhas de técnica legislativa, ortografia e clareza antes da publicação ou protocolo.',
      checklistRequisitos: checklistAudit,
      alertasLegistica: alertasAudit,
      templateIdSugerido,
    };
  }

  // Caso 2: Alteração pontual (< 50% dos dispositivos) -> Ajuste e Redação (NR)
  if (answers.objetivo === 'alterar_parcial') {
    const normaRef =
      answers.normaReferencia.trim() || 'norma vigente selecionada';
    const checklistAjuste: DiagnosticoChecklistItem[] = [
      {
        id: 'chk-nr-alvo',
        titulo: 'Identificação exata da norma alterada',
        detalhe:
          'Informe número, data e resumo da ementa da norma vigente que sofrerá alteração ou acréscimo.',
        obrigatorio: true,
      },
      {
        id: 'chk-nr-hierarquia',
        titulo: 'Mesma hierarquia normativa',
        detalhe: `Ato alterador (${tipoRecomendado}) deve possuir hierarquia igual ou superior à norma modificada.`,
        obrigatorio: true,
      },
      {
        id: 'chk-nr-pontilhado',
        titulo: 'Linhas pontilhadas e sigla "(NR)"',
        detalhe:
          'Dispositivos mantidos devem ser suprimidos com "......" e o dispositivo alterado recebe "(NR)" após o fechamento das aspas.',
        obrigatorio: true,
      },
    ];

    const alertasAjuste: string[] = [
      'É vedado renumerar artigos existentes ao inserir novos dispositivos: utilize letras maiúsculas após o número (ex.: Art. 4º-A).',
      'Dispositivos revogados em alteração parcial devem constar expressamente na cláusula de revogação ao final do ato alterador.',
    ];

    if (possuiAnexos) {
      checklistAjuste.push({
        id: 'chk-nr-anexos',
        titulo: 'Atualização ou acréscimo de anexos da norma alterada',
        detalhe:
          'Indique no artigo alterador se o anexo da norma-mãe é substituído integralmente ("passa a vigorar na forma do Anexo...") ou apenas acrescido de novos quadros.',
        obrigatorio: true,
      });
      alertasAjuste.push(
        'Quando a modificação atingir tabelas, formulários ou modelos anexos, reproduza o anexo atualizado ao final do ato alterador ou identifique exatamente os itens alterados.'
      );
    }

    return {
      moduloDestino: 'ajuste',
      moduloTitulo: 'Ajuste e Redação (NR)',
      moduloSubtitulo:
        'Alteração pontual com marcação "(NR)", aspas e linhas pontilhadas (Art. 12 da LC nº 95/98)',
      tipoRecomendado,
      tiposAlternativos: alternativas,
      enquadramentoLegal:
        'Art. 12, III, da LC nº 95/1998 e Art. 14 a 17 do Decreto nº 12.002/2024',
      resumoDiagnostico: `Como a alteração atinge menos da metade dos dispositivos de ${normaRef}, o procedimento obrigatório é editar apenas os dispositivos modificados com sigla "(NR)" no módulo Ajuste e Redação (NR).${possuiAnexos ? ` Se a mudança envolver ${anexosTipo === 'anexo_unico' ? 'o Anexo Único' : 'os Anexos'}, registre a substituição ou acréscimo no dispositivo alterador.` : ''}`,
      justificativaTecnica:
        'Pela LC nº 95/1998 (art. 12, III), alterações parciais devem manter o texto original intacto nos dispositivos não modificados, usando aspas, linhas pontilhadas para omissões e a indicação "(NR)" ao final do artigo alterado.',
      checklistRequisitos: checklistAjuste,
      alertasLegistica: alertasAjuste,
      templateIdSugerido,
    };
  }

  // Caso 3: Nova norma ou Substituição integral (>50% de alterações -> Consolidação/Reedição)
  const isSubstituicao = answers.objetivo === 'substituir_integral';
  const checklistRequisitos: DiagnosticoChecklistItem[] = [];

  if (isSubstituicao) {
    checklistRequisitos.push({
      id: 'chk-sub-revogacao',
      titulo: 'Revogação expressa e integral da norma anterior',
      detalhe:
        'Por alterar mais de 50% dos dispositivos (art. 12, III, "c", da LC nº 95/98), reedite o texto consolidado completo e revogue expressamente o ato anterior.',
      obrigatorio: true,
    });
  }

  if (isTecnico) {
    checklistRequisitos.push(
      {
        id: 'chk-tec-quadro',
        titulo: 'Quadro técnico de identificação (ABNT NBR 6024)',
        detalhe:
          'Defina código/sigla (POP ou IT), versão/revisão, área emitente, responsável técnico e referências normativas.',
        obrigatorio: true,
      },
      {
        id: 'chk-tec-etapas',
        titulo: 'Numeração progressiva das seções (1., 1.1, 1.1.1)',
        detalhe:
          'Estruture Objetivo, Responsabilidades, Materiais e Sequência Operacional sem usar "Art." jurídico.',
        obrigatorio: true,
      },
      {
        id: 'chk-tec-registros',
        titulo: 'Evidências e registros auditáveis',
        detalhe:
          'Indique formulários, frequência de conferência e responsável por validar desvios ou não conformidades.',
        obrigatorio: false,
      }
    );
  } else {
    checklistRequisitos.push(
      {
        id: 'chk-leg-ementa',
        titulo: 'Ementa concisa e fiel ao conteúdo',
        detalhe:
          'Explicite o objeto principal da norma de modo preciso, evitando termos vagos além do realmente regulado.',
        obrigatorio: true,
      },
      {
        id: 'chk-leg-competencia',
        titulo: 'Competência e fundamento legal no preâmbulo',
        detalhe:
          'Aponte o dispositivo da Constituição, Lei Orgânica, Lei ou Regimento que autoriza a autoridade signatária.',
        obrigatorio: true,
      },
      {
        id: 'chk-leg-articulado',
        titulo: 'Um assunto por artigo e ordem lógica',
        detalhe:
          'Agrupe disposições preliminares no início, regras de mérito no corpo e vigência/revogações ao final.',
        obrigatorio: true,
      }
    );
  }

  if (answers.vigencia !== 'imediata') {
    checklistRequisitos.push({
      id: 'chk-vigencia-vacatio',
      titulo: 'Justificativa e contagem do prazo de transição (vacatio)',
      detalhe:
        'Garanta prazo compatível para adaptação dos destinatários e sistemas antes da produção de efeitos.',
      obrigatorio: true,
    });
  } else if (
    tipoRecomendado === 'Lei' ||
    tipoRecomendado === 'Lei Complementar'
  ) {
    checklistRequisitos.push({
      id: 'chk-vigencia-repercussao',
      titulo: 'Avaliar necessidade de vacatio legis',
      detalhe:
        'Pela LC nº 95/98 (art. 8º), a vigência imediata só é recomendada para atos de pequena repercussão.',
      obrigatorio: false,
    });
  }

  if (answers.revogacao !== 'nenhuma') {
    checklistRequisitos.push({
      id: 'chk-rev-explicita',
      titulo: 'Relação nominal das normas/artigos revogados',
      detalhe:
        'Liste espécie, número e data exata dos dispositivos revogados na Parte Final (Art. 9º da LC nº 95/98).',
      obrigatorio: true,
    });
  }

  if (possuiAnexos) {
    checklistRequisitos.push({
      id: 'chk-anexos',
      titulo: isTecnico
        ? 'Vinculação de formulários, diagramas ou modelos anexos'
        : anexosTipo === 'anexo_unico'
          ? 'Artigo integrador e identificação como ANEXO ÚNICO'
          : 'Artigo integrador e numeração romana (ANEXO I, ANEXO II...)',
      detalhe: isTecnico
        ? 'Cite os formulários ou planilhas no corpo da rotina e adicione fluxogramas, selos ou carimbos na Seção 4 ("Imagens, Carimbos e Anexos Gráficos") do Editor.'
        : anexosTipo === 'anexo_unico'
          ? 'Preveja artigo expresso ("Integra este ato o Anexo Único...") e identifique o anexo após as assinaturas como "ANEXO ÚNICO" com título explicativo.'
          : 'Mencione expressamente cada anexo no articulado e numere-os em algarismos romanos ("ANEXO I", "ANEXO II"...) na ordem de citação.',
      obrigatorio: true,
    });
  }

  const alertasLegistica: string[] = [];
  if (isSubstituicao) {
    alertasLegistica.push(
      'Regra de consolidação (Art. 12, III, "c" da LC nº 95/98): quando mais da metade dos artigos muda, edite uma nova norma integral no Editor Estruturado e revogue expressamente a anterior.'
    );
  }
  if (!isTecnico) {
    alertasLegistica.push(
      'Numeração automática aplicada no Editor: Art. 1º a Art. 9º em ordinal e Art. 10. em diante em cardinal com ponto.'
    );
  } else {
    alertasLegistica.push(
      'Perfil técnico-operacional (ABNT NBR 6024): a prévia e a exportação PDF/DOCX aplicam quadro de controle técnico e numeração progressiva (1., 1.1).'
    );
  }
  if (possuiAnexos) {
    alertasLegistica.push(
      isTecnico
        ? 'Você poderá carregar imagens de carimbos, etiquetas, fluxogramas ou formulários na Seção 4 ("Imagens, Carimbos e Anexos Gráficos") do Editor Estruturado.'
        : 'Pelo Decreto nº 12.002/2024, anexos (tabelas, formulários, selos ou organogramas) devem ter remissão expressa em artigo do texto; arquivos gráficos podem ser inseridos na Seção 4 do Editor Estruturado.'
    );
  }
  if (
    tipoRecomendado === 'Decreto' &&
    answers.natureza === 'legislacao_direitos'
  ) {
    alertasLegistica.push(
      'Atenção à reserva legal: decretos não podem criar tributos, penalidades inéditas nem restringir direitos sem previsão em lei.'
    );
  }

  const sufixoAnexo = possuiAnexos
    ? ` A minuta já incluirá dispositivo integrando ${
        anexosTipo === 'anexo_unico' ? 'o Anexo Único' : 'os Anexos I e II'
      }${descAnexo ? ` (${descAnexo})` : ''}.`
    : '';

  const prefixoAcao = isSubstituicao
    ? `Como a revisão é ampla (>50%), o ideal é elaborar um texto consolidado integral de ${tipoRecomendado} no Editor Estruturado e revogar expressamente a norma anterior.${sufixoAnexo}`
    : `A espécie mais adequada para a sua necessidade é ${tipoRecomendado}, estruturada diretamente no Editor Estruturado.${sufixoAnexo}`;

  return {
    moduloDestino: 'editor',
    moduloTitulo: 'Editor Estruturado',
    moduloSubtitulo: isSubstituicao
      ? 'Reedição integral consolidada com revogação expressa'
      : `Elaboração assistida de ${tipoRecomendado} com prévia oficial A4 e exportação PDF/DOCX`,
    tipoRecomendado,
    tiposAlternativos: alternativas,
    enquadramentoLegal: spec.normaRegente,
    resumoDiagnostico: prefixoAcao,
    justificativaTecnica: `${chosenOption.descricao} Formatação aplicada: ${spec.resumoFormatacao}`,
    checklistRequisitos,
    alertasLegistica,
    templateIdSugerido,
  };
}

function resolveVigencia(vigencia: DiagnosticoVigencia): {
  vigenciaTipo: VigenciaTipo;
  vigenciaDias: number;
} {
  switch (vigencia) {
    case 'dias_15':
      return { vigenciaTipo: 'dias', vigenciaDias: 15 };
    case 'dias_30':
      return { vigenciaTipo: 'dias', vigenciaDias: 30 };
    case 'dias_90':
      return { vigenciaTipo: 'dias', vigenciaDias: 90 };
    default:
      return { vigenciaTipo: 'imediata', vigenciaDias: 0 };
  }
}

export function buildNormaDraftFromDiagnostico(
  answers: DiagnosticoAnswers,
  result: DiagnosticoResult
): NormaDocument {
  const tipo = result.tipoRecomendado;
  const spec = getNormaSpec(tipo);
  const templateBase =
    NORMA_TEMPLATES.find((t) => t.id === result.templateIdSugerido) ||
    NORMA_TEMPLATES.find((t) => t.tipo === tipo) ||
    NORMA_TEMPLATES[0];

  const cloned: NormaDocument = JSON.parse(JSON.stringify(templateBase));
  const esferaInfo = getEsferaAutoridadeLabel(
    tipo,
    answers.esfera,
    answers.orgaoEmitente
  );
  const objetoLimpo = answers.objetoResumo.trim();
  const refLimpa = answers.normaReferencia.trim();
  const isTecnico = isTechnicalOperationalProfile(tipo);
  const { vigenciaTipo, vigenciaDias } = resolveVigencia(answers.vigencia);

  const uniqueSuffix = Date.now().toString(36);

  const anexosTipo: DiagnosticoAnexos = answers.anexos || 'nao';
  const possuiAnexos = anexosTipo !== 'nao';
  const descAnexo = (answers.anexosDescricao || '').trim();

  const buildStarterArtigos = (): ArtigoItem[] => {
    const usaTitulos = answers.complexidade === 'titulos_capitulos';
    const usaCapitulos =
      answers.complexidade === 'capitulos' ||
      answers.complexidade === 'titulos_capitulos';

    if (isTecnico) {
      const secoesTecnicas: ArtigoItem[] = [
        {
          id: `art-diag-1-${uniqueSuffix}`,
          titulo: usaTitulos ? 'DISPOSIÇÕES TÉCNICAS GERAIS' : undefined,
          capitulo: 'OBJETIVO E CAMPO DE APLICAÇÃO',
          caput: objetoLimpo
            ? `Estabelecer a sistemática padronizada aplicável a ${objetoLimpo}${refLimpa ? `, em conformidade com ${refLimpa}` : ''}.`
            : cloned.artigos[0]?.caput ||
              'Estabelecer os requisitos operacionais e critérios de controle da rotina descrita.',
          incisos: [],
          paragrafos: [
            {
              id: `par-diag-1-${uniqueSuffix}`,
              texto:
                'Este documento aplica-se a todas as equipes, unidades e responsáveis técnicos envolvidos na atividade.',
            },
          ],
        },
        {
          id: `art-diag-2-${uniqueSuffix}`,
          capitulo: 'RESPONSABILIDADES E REQUISITOS PRÉVIOS',
          caput:
            'Antes de iniciar o procedimento, os responsáveis designados devem assegurar:',
          incisos: [
            {
              id: `inc-diag-2-1-${uniqueSuffix}`,
              texto:
                'disponibilidade dos registros, formulários atualizados e equipamentos aplicáveis',
              alineas: [],
            },
            {
              id: `inc-diag-2-2-${uniqueSuffix}`,
              texto:
                'verificação preliminar de conformidade e condições seguras de execução',
              alineas: [],
            },
          ],
          paragrafos: [],
        },
        {
          id: `art-diag-3-${uniqueSuffix}`,
          titulo: usaTitulos ? 'EXECUÇÃO E CONTROLE DE REGISTROS' : undefined,
          capitulo: 'SEQUÊNCIA EXECUTIVA E VERIFICAÇÃO',
          caput: objetoLimpo
            ? `Executar as etapas técnicas relativas a ${objetoLimpo} na ordem especificada pela coordenação da área.`
            : 'Executar as etapas operacionais na sequência definida, registrando horários e parâmetros observados.',
          incisos: [],
          paragrafos: [
            {
              id: `par-diag-3-1-${uniqueSuffix}`,
              texto:
                'Qualquer desvio ou não conformidade deverá ser registrado imediatamente com abertura de ação corretiva.',
            },
          ],
        },
      ];

      if (possuiAnexos) {
        secoesTecnicas.push({
          id: `art-diag-4-${uniqueSuffix}`,
          capitulo: 'ANEXOS E REGISTROS VINCULADOS',
          caput:
            anexosTipo === 'anexo_unico'
              ? `Integra este documento o Anexo Único${descAnexo ? `, referente a ${descAnexo}` : ', contendo o modelo de formulário, fluxograma ou quadro de referência aplicável'}.`
              : `Integram este documento os Anexos I e II${descAnexo ? ` (${descAnexo})` : ''}, contendo os formulários, quadros ou fluxogramas de apoio operacional.`,
          incisos: [],
          paragrafos: [
            {
              id: `par-diag-4-1-${uniqueSuffix}`,
              texto:
                'Os elementos gráficos, carimbos, selos e diagramas devem ser anexados na Seção 4 ("Imagens, Carimbos e Anexos Gráficos") para composição da prévia e exportação oficial.',
            },
          ],
        });
      }

      return secoesTecnicas;
    }

    const artigo1Caput = objetoLimpo
      ? `${spec.vigenciaPronomePrefix} ${
          answers.natureza === 'regulamentar_lei' && refLimpa
            ? `regulamenta ${refLimpa} e dispõe sobre ${objetoLimpo}`
            : `institui e disciplina ${objetoLimpo}`
        }${answers.esfera !== 'Institucional / Privado' ? `, no âmbito ${answers.esfera === 'Municipal' ? 'do Município' : answers.esfera === 'Estadual' ? 'do Estado' : 'da União'}` : ''}.`
      : cloned.artigos[0]?.caput ||
        `${spec.vigenciaPronomePrefix} disciplina o objeto especificado na ementa.`;

    const artigosNormativos: ArtigoItem[] = [
      {
        id: `art-diag-1-${uniqueSuffix}`,
        titulo: usaTitulos ? 'TÍTULO I - DAS DISPOSIÇÕES PRELIMINARES' : undefined,
        capitulo: usaCapitulos ? 'CAPÍTULO I - DO OBJETO E ABRANGÊNCIA' : undefined,
        caput: artigo1Caput,
        incisos: [],
        paragrafos: refLimpa
          ? [
              {
                id: `par-diag-1-${uniqueSuffix}`,
                texto: `As disposições previstas ${spec.feminino ? 'nesta' : 'neste'} ${tipo} observarão as diretrizes estabelecidas em ${refLimpa}.`,
              },
            ]
          : [],
      },
      {
        id: `art-diag-2-${uniqueSuffix}`,
        titulo: usaTitulos ? 'TÍTULO II - DA EXECUÇÃO E COMPETÊNCIAS' : undefined,
        capitulo: usaCapitulos ? 'CAPÍTULO II - DOS PROCEDIMENTOS E DEVERES' : undefined,
        caput: objetoLimpo
          ? `Para fins de aplicação das medidas relativas a ${objetoLimpo}, compete ao órgão ou unidade responsável:`
          : 'Para o cumprimento das disposições normativas, compete ao órgão responsável:',
        incisos: [
          {
            id: `inc-diag-2-1-${uniqueSuffix}`,
            texto: 'receber, analisar e acompanhar os processos e registros pertinentes',
            alineas: [],
          },
          {
            id: `inc-diag-2-2-${uniqueSuffix}`,
            texto: 'fiscalizar o cumprimento dos prazos e requisitos estabelecidos',
            alineas: [],
          },
        ],
        paragrafos: [],
      },
    ];

    if (possuiAnexos) {
      artigosNormativos.push({
        id: `art-diag-3-${uniqueSuffix}`,
        titulo: usaTitulos
          ? 'TÍTULO III - DOS ANEXOS E DISPOSIÇÕES FINAIS'
          : undefined,
        capitulo: usaCapitulos ? 'CAPÍTULO III - DOS ANEXOS' : undefined,
        caput:
          anexosTipo === 'anexo_unico'
            ? `Integra ${spec.feminino ? 'esta' : 'este'} ${tipo} o Anexo Único${descAnexo ? `, que dispõe sobre ${descAnexo}` : ', contendo os quadros, modelos ou especificações aplicáveis'}.`
            : `Integram ${spec.feminino ? 'esta' : 'este'} ${tipo} os seguintes anexos${descAnexo ? ` (${descAnexo})` : ''}:`,
        incisos:
          anexosTipo === 'multiplos_anexos'
            ? [
                {
                  id: `inc-diag-3-1-${uniqueSuffix}`,
                  texto:
                    'Anexo I - [indicar título resumido do primeiro anexo, tabela ou modelo]',
                  alineas: [],
                },
                {
                  id: `inc-diag-3-2-${uniqueSuffix}`,
                  texto:
                    'Anexo II - [indicar título resumido do segundo anexo, formulário ou quadro]',
                  alineas: [],
                },
              ]
            : [],
        paragrafos: [],
      });
    }

    return artigosNormativos;
  };

  let ementaFinal = cloned.ementa;
  if (objetoLimpo) {
    if (isTecnico) {
      ementaFinal = `Padronizar os procedimentos e critérios aplicáveis a ${objetoLimpo}${refLimpa ? `, com base em ${refLimpa}` : ''}.`;
    } else if (answers.natureza === 'regulamentar_lei' && refLimpa) {
      ementaFinal = `Regulamenta ${refLimpa}, dispondo sobre ${objetoLimpo}, e dá outras providências.`;
    } else if (answers.natureza === 'ato_pessoal_designacao') {
      ementaFinal = `Dispõe sobre ${objetoLimpo}.`;
    } else {
      ementaFinal = `Dispõe sobre ${objetoLimpo}${refLimpa ? ` em conformidade com ${refLimpa}` : ''} e estabelece procedimentos correlatos.`;
    }
  } else if (refLimpa && answers.natureza === 'regulamentar_lei') {
    ementaFinal = `Regulamenta ${refLimpa} e estabelece procedimentos operacionais e administrativos.`;
  }

  let fundamentoFinal = cloned.fundamentoLegal || spec.defaultFundamentoLegal;
  if (refLimpa && !isTecnico) {
    fundamentoFinal =
      tipo === 'Lei' || tipo === 'Lei Complementar'
        ? ''
        : `${spec.defaultFundamentoLegal ? `${spec.defaultFundamentoLegal}, e tendo em vista o disposto em ${refLimpa}` : `tendo em vista o disposto em ${refLimpa}`}`;
  } else if (refLimpa && isTecnico) {
    fundamentoFinal = `ABNT NBR 6024; ${refLimpa}`;
  }

  const revogacoes: string[] = [];
  if (answers.revogacao === 'expressa_total') {
    revogacoes.push(
      refLimpa
        ? `Revoga-se integralmente ${refLimpa}.`
        : 'Revoga-se integralmente o ato normativo anterior que disciplinava integralmente a matéria: [indicar espécie, número e data].'
    );
  } else if (answers.revogacao === 'expressa_parcial') {
    revogacoes.push(
      refLimpa
        ? `Revogam-se os dispositivos incompatíveis especificados de ${refLimpa}: [indicar artigos/incisos exatos].`
        : 'Revogam-se expressamente os seguintes dispositivos: [indicar espécie, número, data e artigos exatos].'
    );
  }

  return {
    ...cloned,
    id: `diag-${uniqueSuffix}`,
    tipo,
    numero: isTecnico ? `${spec.siglaCurta || 'DOC'}-001/2026` : '[NÚMERO]',
    data: isTecnico
      ? 'REVISÃO 00 — NOVEMBRO/2026'
      : cloned.data || 'DE [DIA] DE [MÊS] DE [ANO]',
    esfera: esferaInfo.esferaTexto,
    autoridade: esferaInfo.autoridade,
    fundamentoLegal: fundamentoFinal,
    ementa: ementaFinal,
    ordemExecucao: spec.defaultOrdemExecucao,
    artigos: buildStarterArtigos(),
    vigenciaTipo,
    vigenciaDias,
    vigenciaData: '',
    revogacoes,
    localAssinatura: esferaInfo.local,
    assinante: cloned.assinante || '[NOME DA AUTORIDADE SIGNATÁRIA]',
    cargoAssinante: esferaInfo.cargo,
    imagens: [],
    observacoes: possuiAnexos
      ? `Anexos previstos (${anexosTipo === 'anexo_unico' ? 'Anexo Único' : 'Anexos I, II...'})${descAnexo ? `: ${descAnexo}` : ''}. Utilize a Seção 4 ("Imagens, Carimbos e Anexos Gráficos") para anexar selos, fluxogramas, tabelas gráficas ou modelos que acompanham o documento.`
      : '',
    updatedAt: new Date().toISOString(),
  };
}

export function buildAlteracaoMetaFromDiagnostico(
  answers: DiagnosticoAnswers,
  result: DiagnosticoResult
): Partial<AlteracaoMetadata> {
  const tipo = result.tipoRecomendado;
  const spec = getNormaSpec(tipo);
  const esferaInfo = getEsferaAutoridadeLabel(
    tipo,
    answers.esfera,
    answers.orgaoEmitente
  );

  const vigenciaTexto =
    answers.vigencia === 'dias_15'
      ? `${spec.vigenciaPronomePrefix} entra em vigor após decorridos quinze dias de sua publicação oficial.`
      : answers.vigencia === 'dias_30'
        ? `${spec.vigenciaPronomePrefix} entra em vigor após decorridos trinta dias de sua publicação oficial.`
        : answers.vigencia === 'dias_90'
          ? `${spec.vigenciaPronomePrefix} entra em vigor após decorridos noventa dias de sua publicação oficial.`
          : `${spec.vigenciaPronomePrefix} entra em vigor na data de sua publicação.`;

  return {
    atoAlteradorTipo: tipo,
    atoAlteradorNumero: '[NÚMERO]',
    atoAlteradorData: 'DE [DIA] DE [MÊS] DE [ANO]',
    normaAlvoNome:
      answers.normaReferencia.trim() ||
      `${tipo} nº [XXX], de [dia] de [mês] de [ano]`,
    normaAlvoEmentaResumo: answers.objetoResumo.trim()
      ? `que dispõe sobre ${answers.objetoResumo.trim()}`
      : 'que dispõe sobre [objeto resumido da norma alterada]',
    autoridade: esferaInfo.autoridade,
    fundamentoLegal: spec.defaultFundamentoLegal,
    ordemExecucao: spec.defaultOrdemExecucao,
    vigenciaTexto,
    localAssinatura: esferaInfo.local,
    cargoAssinante: esferaInfo.cargo,
  };
}
