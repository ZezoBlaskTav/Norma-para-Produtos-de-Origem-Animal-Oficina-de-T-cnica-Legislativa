import {
  ArtigoItem,
  IncisoItem,
  NormaDocument,
  ParagrafoItem,
} from '../types/norma';
import {
  DEFAULT_AI_MODEL_EMENTA,
  SelectableAiModelPresetId,
} from './aiModels';
import { auth } from './googleAuth';
import { formatArtigoNumero } from './legistica';

export type ArtigoAssistAction =
  | 'redigir_rascunho'
  | 'aprimorar_tecnica'
  | 'desdobrar_incisos'
  | 'simplificar_clareza'
  | 'gerar_paragrafo';

export interface ArtigoAssistActionOption {
  id: ArtigoAssistAction;
  label: string;
  labelTech: string;
  descricao: string;
  descricaoTech: string;
  requiresExistingText: boolean;
}

export const ARTIGO_AI_ACTION_OPTIONS: ArtigoAssistActionOption[] = [
  {
    id: 'redigir_rascunho',
    label: 'Redigir / completar artigo',
    labelTech: 'Redigir / completar item',
    descricao:
      'Gera ou completa o caput e eventuais incisos a partir do contexto da norma e da sua instrução.',
    descricaoTech:
      'Gera ou completa o procedimento técnico a partir do objetivo do documento e da sua instrução.',
    requiresExistingText: false,
  },
  {
    id: 'aprimorar_tecnica',
    label: 'Aprimorar redação (LC 95/98)',
    labelTech: 'Padronizar (ABNT NBR 6024)',
    descricao:
      'Refina clareza, ordem direta, frase única e adequação à técnica legislativa preservando o sentido.',
    descricaoTech:
      'Aprimora objetividade, verbos operacionais e padronização técnica preservando o sentido.',
    requiresExistingText: true,
  },
  {
    id: 'desdobrar_incisos',
    label: 'Desdobrar em incisos',
    labelTech: 'Desdobrar em alíneas',
    descricao:
      'Transforma texto denso em caput conciso seguido de incisos claros e enumerados.',
    descricaoTech:
      'Transforma item extenso em enunciado enxuto seguido de alíneas operacionais ordenadas.',
    requiresExistingText: true,
  },
  {
    id: 'simplificar_clareza',
    label: 'Simplificar e dar clareza',
    labelTech: 'Simplificar linguagem',
    descricao:
      'Elimina redundâncias e ambiguidades com Linguagem Simples (Decreto nº 12.002/2024).',
    descricaoTech:
      'Torna as etapas mais diretas e fáceis de executar sem perda de precisão técnica.',
    requiresExistingText: true,
  },
  {
    id: 'gerar_paragrafo',
    label: 'Sugerir parágrafo (§)',
    labelTech: 'Sugerir subitem (1.1.1)',
    descricao:
      'Propõe parágrafo complementar (exceção, prazo, comprovação ou regra operacional) sem alterar o caput.',
    descricaoTech:
      'Propõe subitem complementar (registro, verificação ou ação corretiva) sem alterar o item principal.',
    requiresExistingText: true,
  },
];

export interface ArtigoAssistSuggestedInciso {
  texto: string;
  alineas: string[];
}

export interface ArtigoAssistSuggestedParagrafo {
  texto: string;
}

export interface ArtigoAssistSuggestion {
  acao: ArtigoAssistAction;
  caputSugerido: string;
  incisosSugeridos: ArtigoAssistSuggestedInciso[];
  paragrafosSugeridos: ArtigoAssistSuggestedParagrafo[];
  observacaoLegistica: string;
  modeloUtilizado?: string;
}

export function artigoHasContent(art: ArtigoItem): boolean {
  return (
    art.caput.trim().length > 0 ||
    art.incisos.some(
      (i) =>
        i.texto.trim().length > 0 ||
        i.alineas.some(
          (a) =>
            a.texto.trim().length > 0 ||
            (a.itens || []).some(
              (it) =>
                it.texto.trim().length > 0 ||
                (it.subitens || []).some((sub) => sub.texto.trim().length > 0)
            )
        )
    ) ||
    art.paragrafos.some((p) => p.texto.trim().length > 0)
  );
}

export interface RequestArtigoAssistParams {
  doc: NormaDocument;
  artigoIndex: number;
  artigoLabel: string;
  acao: ArtigoAssistAction;
  instrucaoUsuario?: string;
  modelPreset?: SelectableAiModelPresetId;
  signal?: AbortSignal;
}

export async function requestArtigoAssist({
  doc,
  artigoIndex,
  artigoLabel,
  acao,
  instrucaoUsuario = '',
  modelPreset = DEFAULT_AI_MODEL_EMENTA,
  signal,
}: RequestArtigoAssistParams): Promise<ArtigoAssistSuggestion> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Faça login para utilizar as opções de IA nos artigos.');
  }

  const idToken = await currentUser.getIdToken();
  if (!idToken) {
    throw new Error('Não foi possível obter sua credencial de sessão.');
  }

  const targetArt = doc.artigos[artigoIndex];
  if (!targetArt) {
    throw new Error('Artigo selecionado não encontrado na minuta.');
  }

  // Seleciona até 6 dispositivos vizinhos e iniciais para manter coerência terminológica
  const neighborIndices = new Set<number>();
  if (artigoIndex > 0) neighborIndices.add(0);
  for (let d = -2; d <= 2; d++) {
    const idx = artigoIndex + d;
    if (d !== 0 && idx >= 0 && idx < doc.artigos.length) {
      neighborIndices.add(idx);
    }
  }

  const artigosVizinhos = Array.from(neighborIndices)
    .sort((a, b) => a - b)
    .slice(0, 6)
    .map((idx) => {
      const a = doc.artigos[idx];
      return {
        numeroLabel: formatArtigoNumero(idx + 1, a.sufixo),
        capitulo: a.capitulo || a.titulo || '',
        caput: a.caput || '',
      };
    })
    .filter((v) => v.caput.trim().length > 0);

  const payload = {
    modelPreset,
    acao,
    instrucaoUsuario,
    tipo: doc.tipo,
    esfera: doc.esfera,
    ementa: doc.ementa,
    fundamentoLegal: doc.fundamentoLegal,
    artigoAlvo: {
      numeroLabel: artigoLabel,
      titulo: targetArt.titulo || '',
      capitulo: targetArt.capitulo || '',
      secao: targetArt.secao || '',
      subsecao: targetArt.subsecao || '',
      caput: targetArt.caput || '',
      paragrafos: targetArt.paragrafos.map((p) => p.texto || ''),
      incisos: targetArt.incisos.map((inc) => ({
        texto: inc.texto || '',
        alineas: inc.alineas.map((al) => {
          const itensText = (al.itens || [])
            .map((it, itIdx) => {
              const subsText = (it.subitens || [])
                .map((s, sIdx) => `${itIdx + 1}.${sIdx + 1}. ${s.texto}`)
                .filter(Boolean)
                .join(' ');
              return `${itIdx + 1}. ${it.texto}${subsText ? ` (${subsText})` : ''}`;
            })
            .filter(Boolean)
            .join('; ');
          return itensText ? `${al.texto || ''} [${itensText}]` : al.texto || '';
        }),
      })),
    },
    artigosVizinhos,
  };

  const response = await fetch('/api/artigo/assistir', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
    signal,
  });

  let data: Partial<ArtigoAssistSuggestion> & { error?: string } = {};
  try {
    data = (await response.json()) as Partial<ArtigoAssistSuggestion> & {
      error?: string;
    };
  } catch {
    // Resposta não JSON
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
        `Erro ao consultar o assistente de artigo (HTTP ${response.status}).`
    );
  }

  return {
    acao: data.acao || acao,
    caputSugerido: typeof data.caputSugerido === 'string' ? data.caputSugerido : '',
    incisosSugeridos: Array.isArray(data.incisosSugeridos)
      ? data.incisosSugeridos
      : [],
    paragrafosSugeridos: Array.isArray(data.paragrafosSugeridos)
      ? data.paragrafosSugeridos
      : [],
    observacaoLegistica:
      typeof data.observacaoLegistica === 'string'
        ? data.observacaoLegistica
        : '',
    modeloUtilizado:
      typeof data.modeloUtilizado === 'string'
        ? data.modeloUtilizado
        : undefined,
  };
}

export type ArtigoApplyMode = 'completo' | 'caput' | 'anexar_subitens';

export function buildUpdatedArtigoFromAiSuggestion(
  art: ArtigoItem,
  suggestion: ArtigoAssistSuggestion,
  mode: ArtigoApplyMode
): Partial<ArtigoItem> {
  const stamp = Date.now().toString(36);

  const mapIncisos = (): IncisoItem[] =>
    suggestion.incisosSugeridos.map((inc, idx) => ({
      id: `inc-ai-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      texto: inc.texto,
      alineas: inc.alineas.map((al, aIdx) => ({
        id: `al-ai-${stamp}-${idx}-${aIdx}-${Math.random().toString(36).slice(2, 6)}`,
        texto: al,
      })),
    }));

  const mapParagrafos = (): ParagrafoItem[] =>
    suggestion.paragrafosSugeridos.map((p, idx) => ({
      id: `par-ai-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      texto: p.texto,
      incisos: [],
    }));

  if (mode === 'caput') {
    return suggestion.caputSugerido ? { caput: suggestion.caputSugerido } : {};
  }

  if (mode === 'anexar_subitens') {
    const patch: Partial<ArtigoItem> = {};
    if (suggestion.incisosSugeridos.length > 0) {
      patch.incisos = [...art.incisos, ...mapIncisos()];
    }
    if (suggestion.paragrafosSugeridos.length > 0) {
      patch.paragrafos = [...art.paragrafos, ...mapParagrafos()];
    }
    return patch;
  }

  // mode === 'completo'
  if (suggestion.acao === 'gerar_paragrafo') {
    if (suggestion.paragrafosSugeridos.length === 0) return {};
    return {
      paragrafos: [...art.paragrafos, ...mapParagrafos()],
    };
  }

  const patch: Partial<ArtigoItem> = {};
  if (suggestion.caputSugerido) {
    patch.caput = suggestion.caputSugerido;
  }

  if (suggestion.incisosSugeridos.length > 0) {
    patch.incisos = mapIncisos();
  } else if (suggestion.acao === 'desdobrar_incisos') {
    patch.incisos = [];
  }

  if (suggestion.paragrafosSugeridos.length > 0) {
    patch.paragrafos = mapParagrafos();
  }

  return patch;
}
