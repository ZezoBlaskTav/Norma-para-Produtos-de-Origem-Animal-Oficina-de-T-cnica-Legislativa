import {
  AlineaItem,
  ArtigoItem,
  IncisoItem,
  ItemDispositivo,
  NormaDocument,
  NormaTipo,
  ParagrafoItem,
  VigenciaTipo,
} from '../types/norma';
import { parseRoman } from './legistica';
import { getNormaSpec } from './normaProfiles';

export type ImportTextMode = 'replace' | 'append' | 'new_draft';

export interface ParseNormativeTextOptions {
  fallbackTipo?: NormaTipo;
  tipoOverride?: NormaTipo | 'auto';
  stripPlanaltoNotes?: boolean;
}

export interface ImportedNormaStats {
  titulos: number;
  capitulos: number;
  secoes: number;
  subsecoes: number;
  artigos: number;
  paragrafos: number;
  incisos: number;
  alineas: number;
  itens: number;
  subitens: number;
  revogacoes: number;
  cleanedNotesCount: number;
}

export interface ParsedNormativeTextResult {
  hasMetadata: boolean;
  hasEpigrafe: boolean;
  hasEmenta: boolean;
  hasPreambulo: boolean;
  hasFecho: boolean;
  detectedTipo: NormaTipo;
  metadataPatch: Partial<
    Pick<
      NormaDocument,
      | 'tipo'
      | 'numero'
      | 'data'
      | 'esfera'
      | 'autoridade'
      | 'fundamentoLegal'
      | 'ementa'
      | 'ordemExecucao'
      | 'vigenciaTipo'
      | 'vigenciaDias'
      | 'vigenciaData'
      | 'revogacoes'
      | 'localAssinatura'
      | 'assinante'
      | 'cargoAssinante'
    >
  >;
  artigos: ArtigoItem[];
  sourceArticleLabels: string[];
  stats: ImportedNormaStats;
  warnings: string[];
}

function makeImportId(prefix: string, seq: number): string {
  return `${prefix}-${Date.now().toString(36)}-${seq}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

const PLANALTO_NOTE_REGEX =
  /\s*\((?:Redação dada|Incluíd[oa]|Acrescid[oa]|Alterad[oa]|Revogad[oa]|Vetad[oa]|Vide|Vigência|Regulamento|Produção de efeitos|Promulgação|Texto compilado)[^()\n]{0,220}\)/gi;

const SIMPLE_NR_SUFFIX_REGEX = /\s*\(NR\)\s*$/i;

function cleanLineAnnotations(
  raw: string,
  stripPlanaltoNotes: boolean
): { text: string; removedCount: number } {
  let text = raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  let removedCount = 0;

  if (stripPlanaltoNotes) {
    text = text.replace(PLANALTO_NOTE_REGEX, () => {
      removedCount += 1;
      return '';
    });
    if (SIMPLE_NR_SUFFIX_REGEX.test(text)) {
      text = text.replace(SIMPLE_NR_SUFFIX_REGEX, '');
      removedCount += 1;
    }
    text = text.replace(/\s+/g, ' ').trim();
  }

  return { text, removedCount };
}

function cleanListItemBody(raw: string): string {
  return raw
    .trim()
    .replace(/\s*(?:;\s*(?:e|ou)|[.;:])\s*$/i, '')
    .trim();
}

const EPIGRAFE_PATTERNS: Array<{ pattern: RegExp; tipo: NormaTipo }> = [
  {
    pattern: /^LEI\s+COMPLEMENTAR\b/i,
    tipo: 'Lei Complementar',
  },
  {
    pattern: /^PROJETO\s+DE\s+LEI\b/i,
    tipo: 'Projeto de Lei',
  },
  {
    pattern: /^INSTRUÇÃO\s+NORMATIVA\b/i,
    tipo: 'Instrução Normativa',
  },
  {
    pattern: /^INSTRUÇÃO\s+DE\s+TRABALHO\b/i,
    tipo: 'Instrução de Trabalho',
  },
  {
    pattern: /^PROCEDIMENTO\s+OPERACIONAL\s+PADRÃO\b/i,
    tipo: 'Procedimento Operacional Padrão',
  },
  {
    pattern: /^REGIMENTO\s+INTERNO\b/i,
    tipo: 'Regimento Interno',
  },
  {
    pattern: /^ORDEM\s+DE\s+SERVIÇO\b/i,
    tipo: 'Ordem de Serviço',
  },
  {
    pattern: /^NORMA\s+INTERNA\b/i,
    tipo: 'Norma Interna',
  },
  {
    pattern: /^DELIBERAÇÃO\b/i,
    tipo: 'Deliberação',
  },
  {
    pattern: /^RESOLUÇÃO\b/i,
    tipo: 'Resolução',
  },
  {
    pattern: /^PORTARIA\b/i,
    tipo: 'Portaria',
  },
  {
    pattern: /^DECRETO\b/i,
    tipo: 'Decreto',
  },
  {
    pattern: /^ESTATUTO\b/i,
    tipo: 'Estatuto',
  },
  {
    pattern: /^LEI\b/i,
    tipo: 'Lei',
  },
];

function matchEpigrafe(line: string): {
  tipo: NormaTipo;
  numero: string;
  data: string;
} | null {
  const trimmed = line.trim();
  for (const entry of EPIGRAFE_PATTERNS) {
    if (!entry.pattern.test(trimmed)) continue;

    // Ex.: DECRETO Nº 9.013, DE 29 DE MARÇO DE 2017
    const afterTipo = trimmed.replace(entry.pattern, '').trim();
    if (!afterTipo) {
      return { tipo: entry.tipo, numero: '', data: '' };
    }

    // Verifica se parece epígrafe (tem Nº / N° / número ou data ou traço)
    const numDataMatch = afterTipo.match(
      /^(?:\([A-Z]+\)\s*)?(?:N[º°o.]?\s*)?([A-Za-z0-9./-]+(?:\s*[-/]\s*[A-Za-z0-9]+)?)\s*(?:,\s*(.+))?$/i
    );
    if (
      /N[º°]|\d{1,5}/.test(afterTipo) ||
      entry.tipo === 'Regimento Interno' ||
      entry.tipo === 'Estatuto'
    ) {
      if (numDataMatch) {
        return {
          tipo: entry.tipo,
          numero: (numDataMatch[1] || '').trim(),
          data: (numDataMatch[2] || '').trim(),
        };
      }
      return { tipo: entry.tipo, numero: afterTipo, data: '' };
    }
  }
  return null;
}

const ORDEM_SPLIT_REGEX =
  /^(.*?)(Faço\s+saber\s+que\s+[^:]+:\s*|DECRETA:|RESOLVE:|ESTABELECE:|PROMULGA:|DELIBERA:|DETERMINA:|APROVA\s+E\s+ESTABELECE:|APROVAÇÃO\s+E\s+CUMPRIMENTO:|PADRONIZAÇÃO\s+E\s+EXECUÇÃO\s+OBRIGATÓRIA:)\s*$/i;

const TITULO_LINE_REGEX = /^(?:LIVRO|T[ÍI]TULO|PARTE)\s+[IVXLCDM0-9]+.*$/i;
const CAPITULO_LINE_REGEX = /^CAP[ÍI]TULO\s+[IVXLCDM0-9]+.*$/i;
const SECAO_LINE_REGEX = /^SE[ÇC][ÃA]O\s+[IVXLCDM0-9]+.*$/i;
const SUBSECAO_LINE_REGEX = /^SUBSE[ÇC][ÃA]O\s+[IVXLCDM0-9]+.*$/i;

const ARTIGO_LINE_REGEX =
  /^Art\.?\s*(\d+)[º°]?(?:\s*-\s*([A-Za-z]+))?\.?\s*(.*)$/i;
const PARAGRAFO_UNICO_REGEX =
  /^Par[áa]grafo\s+[úu]nico(?:\s*[-–—:.])?\s*(.*)$/i;
const PARAGRAFO_NUM_REGEX =
  /^§\s*(\d+)[º°]?(?:\s*-\s*([A-Za-z]+))?(?:\s*[-–—:.])?\s*(.*)$/i;
const INCISO_LINE_REGEX = /^([IVXLCDM]+)\s*[-–—.]\s+(.*)$/;
const ALINEA_LINE_REGEX = /^([a-z]{1,2})\)\s*(.*)$/;
const ALINEA_DASH_REGEX = /^([a-z])\s+[-–—]\s+(.*)$/;
const SUBITEM_LINE_REGEX = /^(\d+)\.(\d+)\.?\s+(.*)$/;
const ITEM_LINE_REGEX = /^(\d+)\.\s+(?!\d)(.*)$/;

const LOCAL_DATA_REGEX =
  /^(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÀ-ÿ\s.-]+,\s*(?:em\s+)?\d{1,2}º?\s+de\s+[a-zç]+\s+de\s+\d{4}\.?|Bras[íi]lia,\s*\d{1,2}º?\s+de\s+[a-zç]+\s+de\s+\d{4}.*)$/i;

type ActiveNode =
  | { kind: 'caput'; art: ArtigoItem }
  | { kind: 'paragrafo'; art: ArtigoItem; par: ParagrafoItem }
  | { kind: 'inciso'; inc: IncisoItem }
  | { kind: 'alinea'; al: AlineaItem }
  | { kind: 'item'; it: ItemDispositivo }
  | { kind: 'subitem'; sub: { id: string; texto: string } };

function appendWrappedText(existing: string, nextChunk: string): string {
  const cleanChunk = nextChunk.trim();
  if (!cleanChunk) return existing;
  if (!existing.trim()) return cleanChunk;
  if (existing.endsWith('-')) {
    return `${existing.slice(0, -1)}${cleanChunk}`;
  }
  return `${existing.trimEnd()} ${cleanChunk}`;
}

function isStandaloneUpperSubtitle(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 130) return false;
  if (
    ARTIGO_LINE_REGEX.test(trimmed) ||
    PARAGRAFO_UNICO_REGEX.test(trimmed) ||
    PARAGRAFO_NUM_REGEX.test(trimmed) ||
    INCISO_LINE_REGEX.test(trimmed) ||
    ALINEA_LINE_REGEX.test(trimmed) ||
    ITEM_LINE_REGEX.test(trimmed) ||
    SUBITEM_LINE_REGEX.test(trimmed) ||
    TITULO_LINE_REGEX.test(trimmed) ||
    CAPITULO_LINE_REGEX.test(trimmed) ||
    SECAO_LINE_REGEX.test(trimmed) ||
    SUBSECAO_LINE_REGEX.test(trimmed)
  ) {
    return false;
  }
  // Maioria em maiúsculas (comuns nas linhas separadas do Planalto)
  const letters = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length < 3) return false;
  const upperLetters = trimmed.replace(/[^A-ZÁÉÍÓÚÂÊÔÃÕÇ]/g, '');
  return upperLetters.length / letters.length >= 0.7;
}

function stripEditorialPreambleHeading(heading: string): boolean {
  return /^(?:T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O|LIVRO|PARTE)\s+[IVXLCDM0-9]+\s*$/i.test(
    heading.trim()
  );
}

function extractClosingVigencia(
  caput: string
): {
  vigenciaTipo: VigenciaTipo;
  vigenciaDias?: number;
  vigenciaData?: string;
} | null {
  const clean = caput.trim();
  if (!/entra\s+em\s+vigor/i.test(clean)) return null;

  if (/na\s+data\s+de\s+sua\s+publica[çc][ãa]o/i.test(clean)) {
    return { vigenciaTipo: 'imediata' };
  }

  const diasMatch = clean.match(
    /entra\s+em\s+vigor\s+(\d+)\s*(?:\([^)]+\)\s*)?dias?\s+ap[óo]s/i
  );
  if (diasMatch) {
    return {
      vigenciaTipo: 'dias',
      vigenciaDias: Math.max(1, parseInt(diasMatch[1], 10) || 30),
    };
  }

  const dataMatch = clean.match(
    /entra\s+em\s+vigor\s+(?:em|a\s+partir\s+de|no\s+dia)\s+(.+?)\.?$/i
  );
  if (dataMatch) {
    return {
      vigenciaTipo: 'data_certa',
      vigenciaData: dataMatch[1].trim().replace(/\.$/, ''),
    };
  }

  return null;
}

function extractClosingRevogacoes(art: ArtigoItem): string[] | null {
  const caput = art.caput.trim();
  if (!/^Fica(?:m)?\s+revogad[oa]s?\b/i.test(caput)) return null;
  if (art.paragrafos.length > 0) return null;

  if (art.incisos.length > 0) {
    const items = art.incisos
      .map((i) => cleanListItemBody(i.texto))
      .filter(Boolean);
    return items.length > 0 ? items : null;
  }

  const singleMatch = caput.match(
    /^Fica\s+revogad[oa]\s+(?:o|a|os|as)?\s*(.+?)\.?$/i
  );
  if (singleMatch && singleMatch[1].trim()) {
    return [singleMatch[1].trim().replace(/\.$/, '')];
  }
  return null;
}

export function parseNormativeTextToDocument(
  rawText: string,
  options: ParseNormativeTextOptions = {}
): ParsedNormativeTextResult {
  const stripPlanaltoNotes = options.stripPlanaltoNotes ?? true;
  const fallbackTipo = options.fallbackTipo || 'Decreto';
  const warnings: string[] = [];

  let cleanedNotesCount = 0;
  let seq = 0;
  const nextId = (prefix: string) => {
    seq += 1;
    return makeImportId(prefix, seq);
  };

  const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const lines = rawLines.map((l) => {
    const res = cleanLineAnnotations(l, stripPlanaltoNotes);
    cleanedNotesCount += res.removedCount;
    return res.text;
  });

  let idx = 0;
  while (idx < lines.length && !lines[idx]) idx++;

  // Ignora linhas decorativas do Planalto / cabeçalhos genéricos de site
  while (
    idx < lines.length &&
    (/^(?:Presid[êe]ncia da Rep[úu]blica|Casa Civil|Subchefia|Texto compilado|Vig[êe]ncia|Mensagem de veto|Regulamento|Atos do Poder)/i.test(
      lines[idx]
    ) ||
      /^=+$/.test(lines[idx]) ||
      !lines[idx])
  ) {
    idx++;
  }

  let hasEpigrafe = false;
  let hasEmenta = false;
  let hasPreambulo = false;
  let hasFecho = false;
  let detectedTipo: NormaTipo =
    options.tipoOverride && options.tipoOverride !== 'auto'
      ? options.tipoOverride
      : fallbackTipo;

  const metadataPatch: ParsedNormativeTextResult['metadataPatch'] = {};

  if (idx < lines.length) {
    const epi = matchEpigrafe(lines[idx]);
    if (epi) {
      hasEpigrafe = true;
      detectedTipo =
        options.tipoOverride && options.tipoOverride !== 'auto'
          ? options.tipoOverride
          : epi.tipo;
      metadataPatch.tipo = detectedTipo;
      if (epi.numero) metadataPatch.numero = epi.numero;
      if (epi.data) metadataPatch.data = epi.data;
      idx++;
    }
  }

  if (options.tipoOverride && options.tipoOverride !== 'auto') {
    detectedTipo = options.tipoOverride;
    metadataPatch.tipo = detectedTipo;
  }

  // Coleta linhas preliminares até encontrar divisão ou Art.
  const preBodyLines: string[] = [];
  while (idx < lines.length) {
    const line = lines[idx];
    if (
      ARTIGO_LINE_REGEX.test(line) ||
      TITULO_LINE_REGEX.test(line) ||
      CAPITULO_LINE_REGEX.test(line) ||
      SECAO_LINE_REGEX.test(line) ||
      SUBSECAO_LINE_REGEX.test(line) ||
      PARAGRAFO_UNICO_REGEX.test(line) ||
      PARAGRAFO_NUM_REGEX.test(line) ||
      INCISO_LINE_REGEX.test(line) ||
      ALINEA_LINE_REGEX.test(line)
    ) {
      break;
    }
    preBodyLines.push(line);
    idx++;
  }

  // Analisa preBodyLines -> ementa + autoridade + fundamentoLegal + ordemExecucao
  const preNonEmpty = preBodyLines.filter((l) => l.trim().length > 0);
  if (preNonEmpty.length > 0) {
    const preambuloStartIdx = preNonEmpty.findIndex(
      (l) =>
        /^(?:O\s+|A\s+|OS\s+|AS\s+)?(?:PRESIDENTE|GOVERNADOR|PREFEITO|MINISTRO|SECRET[ÁA]RIO|DIRETOR|CONSELHO|PLEN[ÁA]RIO|ASSEMBLEIA|C[ÂA]MARA|CHEFIA|COORDENA[ÇC][ÃA]O|AUTORIDADE|RESPONS[ÁA]VEL)/i.test(
          l
        ) || ORDEM_SPLIT_REGEX.test(l)
    );

    const ementaLines =
      preambuloStartIdx > 0
        ? preNonEmpty.slice(0, preambuloStartIdx)
        : preambuloStartIdx === 0
          ? []
          : hasEpigrafe
            ? preNonEmpty
            : [];

    if (ementaLines.length > 0) {
      metadataPatch.ementa = ementaLines.join(' ').trim();
      hasEmenta = true;
    }

    if (preambuloStartIdx >= 0) {
      const preambuloBlock = preNonEmpty.slice(preambuloStartIdx).join(' ').trim();
      if (preambuloBlock) {
        hasPreambulo = true;
        const ordemMatch = preambuloBlock.match(ORDEM_SPLIT_REGEX);
        const beforeOrdem = (ordemMatch ? ordemMatch[1] : preambuloBlock).trim();
        if (ordemMatch && ordemMatch[2]) {
          metadataPatch.ordemExecucao = ordemMatch[2].trim();
        }

        if (beforeOrdem) {
          const commaIdx = beforeOrdem.indexOf(',');
          if (commaIdx > 0 && commaIdx < 90) {
            metadataPatch.autoridade = beforeOrdem.slice(0, commaIdx).trim();
            const rest = beforeOrdem
              .slice(commaIdx + 1)
              .trim()
              .replace(/,\s*$/, '');
            if (rest) {
              metadataPatch.fundamentoLegal = rest;
            }
          } else {
            metadataPatch.autoridade = beforeOrdem;
          }
        }
      }
    }
  }

  // Parsing do corpo articulado
  const artigos: ArtigoItem[] = [];
  const sourceArticleLabels: string[] = [];

  let pendingTitulo: string | undefined;
  let pendingCapitulo: string | undefined;
  let pendingSecao: string | undefined;
  let pendingSubsecao: string | undefined;
  let pendingHeadingTarget:
    | 'titulo'
    | 'capitulo'
    | 'secao'
    | 'subsecao'
    | null = null;

  let currentArt: ArtigoItem | null = null;
  let currentPar: ParagrafoItem | null = null;
  let currentInciso: IncisoItem | null = null;
  let currentAlinea: AlineaItem | null = null;
  let currentItem: ItemDispositivo | null = null;
  let activeNode: ActiveNode | null = null;

  const trailingLinesAfterArtigos: string[] = [];
  let inFecho = false;

  const ensureImplicitArtigo = (): ArtigoItem => {
    if (currentArt) return currentArt;
    const art: ArtigoItem = {
      id: nextId('art'),
      ...(pendingTitulo !== undefined ? { titulo: pendingTitulo } : {}),
      ...(pendingCapitulo !== undefined ? { capitulo: pendingCapitulo } : {}),
      ...(pendingSecao !== undefined ? { secao: pendingSecao } : {}),
      ...(pendingSubsecao !== undefined ? { subsecao: pendingSubsecao } : {}),
      caput: '',
      incisos: [],
      paragrafos: [],
    };
    pendingTitulo = undefined;
    pendingCapitulo = undefined;
    pendingSecao = undefined;
    pendingSubsecao = undefined;
    pendingHeadingTarget = null;
    artigos.push(art);
    sourceArticleLabels.push('Trecho importado');
    currentArt = art;
    currentPar = null;
    currentInciso = null;
    currentAlinea = null;
    currentItem = null;
    activeNode = { kind: 'caput', art };
    warnings.push(
      'O texto colado iniciou sem "Art." explícito; foi criado um artigo inicial para acomodar os incisos/alíneas/itens detectados.'
    );
    return art;
  };

  const ensureImplicitInciso = (art: ArtigoItem): IncisoItem => {
    if (currentInciso) return currentInciso;
    const targetList = currentPar
      ? (currentPar.incisos = currentPar.incisos || [])
      : art.incisos;
    const inc: IncisoItem = {
      id: nextId('inc'),
      texto: '',
      alineas: [],
    };
    targetList.push(inc);
    currentInciso = inc;
    currentAlinea = null;
    currentItem = null;
    activeNode = { kind: 'inciso', inc };
    warnings.push(
      'Foram encontradas alíneas sem um inciso pai explícito; um inciso de agrupamento foi criado para manter a hierarquia editável.'
    );
    return inc;
  };

  const ensureImplicitAlinea = (art: ArtigoItem): AlineaItem => {
    if (currentAlinea) return currentAlinea;
    const inc = ensureImplicitInciso(art);
    const al: AlineaItem = {
      id: nextId('al'),
      texto: '',
      itens: [],
    };
    inc.alineas.push(al);
    currentAlinea = al;
    currentItem = null;
    activeNode = { kind: 'alinea', al };
    return al;
  };

  for (let i = idx; i < lines.length; i++) {
    const line = lines[i];

    if (!line) {
      pendingHeadingTarget = null;
      continue;
    }

    if (inFecho) {
      trailingLinesAfterArtigos.push(line);
      continue;
    }

    if (LOCAL_DATA_REGEX.test(line) && artigos.length > 0) {
      inFecho = true;
      trailingLinesAfterArtigos.push(line);
      continue;
    }

    // Subtítulo em linha separada logo após TÍTULO I / CAPÍTULO II / SEÇÃO I
    if (pendingHeadingTarget && isStandaloneUpperSubtitle(line)) {
      if (pendingHeadingTarget === 'titulo') {
        pendingTitulo = `${pendingTitulo} - ${line}`;
      } else if (pendingHeadingTarget === 'capitulo') {
        pendingCapitulo = `${pendingCapitulo} - ${line}`;
      } else if (pendingHeadingTarget === 'secao') {
        pendingSecao = `${pendingSecao} - ${line}`;
      } else if (pendingHeadingTarget === 'subsecao') {
        pendingSubsecao = `${pendingSubsecao} - ${line}`;
      }
      pendingHeadingTarget = null;
      continue;
    }
    pendingHeadingTarget = null;

    if (TITULO_LINE_REGEX.test(line)) {
      pendingTitulo = line;
      pendingHeadingTarget = stripEditorialPreambleHeading(line) ? 'titulo' : null;
      continue;
    }
    if (CAPITULO_LINE_REGEX.test(line)) {
      pendingCapitulo = line;
      pendingHeadingTarget = stripEditorialPreambleHeading(line) ? 'capitulo' : null;
      continue;
    }
    if (SECAO_LINE_REGEX.test(line)) {
      pendingSecao = line;
      pendingHeadingTarget = stripEditorialPreambleHeading(line) ? 'secao' : null;
      continue;
    }
    if (SUBSECAO_LINE_REGEX.test(line)) {
      pendingSubsecao = line;
      pendingHeadingTarget = stripEditorialPreambleHeading(line)
        ? 'subsecao'
        : null;
      continue;
    }

    const artMatch = line.match(ARTIGO_LINE_REGEX);
    if (artMatch) {
      const artNumRaw = artMatch[1];
      const artSufixo = artMatch[2]?.trim().toUpperCase();
      const caputText = (artMatch[3] || '').trim();
      const newArt: ArtigoItem = {
        id: nextId('art'),
        ...(pendingTitulo !== undefined ? { titulo: pendingTitulo } : {}),
        ...(pendingCapitulo !== undefined ? { capitulo: pendingCapitulo } : {}),
        ...(pendingSecao !== undefined ? { secao: pendingSecao } : {}),
        ...(pendingSubsecao !== undefined ? { subsecao: pendingSubsecao } : {}),
        ...(artSufixo ? { sufixo: artSufixo } : {}),
        caput: caputText,
        incisos: [],
        paragrafos: [],
      };
      pendingTitulo = undefined;
      pendingCapitulo = undefined;
      pendingSecao = undefined;
      pendingSubsecao = undefined;

      artigos.push(newArt);
      sourceArticleLabels.push(
        `Art. ${artNumRaw}${parseInt(artNumRaw, 10) <= 9 ? 'º' : ''}${
          artSufixo ? `-${artSufixo}` : ''
        }`
      );
      currentArt = newArt;
      currentPar = null;
      currentInciso = null;
      currentAlinea = null;
      currentItem = null;
      activeNode = { kind: 'caput', art: newArt };
      continue;
    }

    const parUnicoMatch = line.match(PARAGRAFO_UNICO_REGEX);
    if (parUnicoMatch) {
      const art = ensureImplicitArtigo();
      const newPar: ParagrafoItem = {
        id: nextId('par'),
        texto: (parUnicoMatch[1] || '').trim(),
        incisos: [],
      };
      art.paragrafos.push(newPar);
      currentPar = newPar;
      currentInciso = null;
      currentAlinea = null;
      currentItem = null;
      activeNode = { kind: 'paragrafo', art, par: newPar };
      continue;
    }

    const parNumMatch = line.match(PARAGRAFO_NUM_REGEX);
    if (parNumMatch) {
      const art = ensureImplicitArtigo();
      const parSufixo = parNumMatch[2]?.trim().toUpperCase();
      const newPar: ParagrafoItem = {
        id: nextId('par'),
        texto: (parNumMatch[3] || '').trim(),
        ...(parSufixo ? { sufixo: parSufixo } : {}),
        incisos: [],
      };
      art.paragrafos.push(newPar);
      currentPar = newPar;
      currentInciso = null;
      currentAlinea = null;
      currentItem = null;
      activeNode = { kind: 'paragrafo', art, par: newPar };
      continue;
    }

    const incMatch = line.match(INCISO_LINE_REGEX);
    if (incMatch && parseRoman(incMatch[1]) !== null) {
      const art = ensureImplicitArtigo();
      const newInc: IncisoItem = {
        id: nextId('inc'),
        texto: (incMatch[2] || '').trim(),
        alineas: [],
      };
      if (currentPar) {
        currentPar.incisos = [...(currentPar.incisos || []), newInc];
      } else {
        art.incisos.push(newInc);
      }
      currentInciso = newInc;
      currentAlinea = null;
      currentItem = null;
      activeNode = { kind: 'inciso', inc: newInc };
      continue;
    }

    const alMatch =
      line.match(ALINEA_LINE_REGEX) || line.match(ALINEA_DASH_REGEX);
    if (alMatch) {
      const art = ensureImplicitArtigo();
      const parentInc = ensureImplicitInciso(art);
      const newAl: AlineaItem = {
        id: nextId('al'),
        texto: (alMatch[2] || '').trim(),
        itens: [],
      };
      parentInc.alineas.push(newAl);
      currentAlinea = newAl;
      currentItem = null;
      activeNode = { kind: 'alinea', al: newAl };
      continue;
    }

    const subMatch = line.match(SUBITEM_LINE_REGEX);
    if (subMatch) {
      const art = ensureImplicitArtigo();
      let parentItem: ItemDispositivo | null = currentItem;
      if (!parentItem) {
        const parentAl = ensureImplicitAlinea(art);
        parentItem = {
          id: nextId('it'),
          texto: '',
          subitens: [],
        };
        parentAl.itens = [...(parentAl.itens || []), parentItem];
        currentItem = parentItem;
      }
      const newSub = {
        id: nextId('sub'),
        texto: (subMatch[3] || '').trim(),
      };
      parentItem.subitens = [...(parentItem.subitens || []), newSub];
      activeNode = { kind: 'subitem', sub: newSub };
      continue;
    }

    const itemMatch = line.match(ITEM_LINE_REGEX);
    if (itemMatch) {
      const art = ensureImplicitArtigo();
      const parentAl = ensureImplicitAlinea(art);
      const newItem: ItemDispositivo = {
        id: nextId('it'),
        texto: (itemMatch[2] || '').trim(),
        subitens: [],
      };
      parentAl.itens = [...(parentAl.itens || []), newItem];
      currentItem = newItem;
      activeNode = { kind: 'item', it: newItem };
      continue;
    }

    // Linha de continuação do dispositivo ativo
    if (activeNode) {
      switch (activeNode.kind) {
        case 'caput':
          activeNode.art.caput = appendWrappedText(activeNode.art.caput, line);
          break;
        case 'paragrafo':
          activeNode.par.texto = appendWrappedText(activeNode.par.texto, line);
          break;
        case 'inciso':
          activeNode.inc.texto = appendWrappedText(activeNode.inc.texto, line);
          break;
        case 'alinea':
          activeNode.al.texto = appendWrappedText(activeNode.al.texto, line);
          break;
        case 'item':
          activeNode.it.texto = appendWrappedText(activeNode.it.texto, line);
          break;
        case 'subitem':
          activeNode.sub.texto = appendWrappedText(activeNode.sub.texto, line);
          break;
      }
    }
  }

  // Extrai fecho (local e data, assinante, cargo) se presente
  if (trailingLinesAfterArtigos.length > 0) {
    hasFecho = true;
    const filteredTrail = trailingLinesAfterArtigos.filter(
      (l) => !/^Este texto não substitui/i.test(l)
    );
    if (filteredTrail[0]) {
      metadataPatch.localAssinatura = filteredTrail[0].trim();
    }
    if (filteredTrail[1]) {
      metadataPatch.assinante = filteredTrail[1].trim();
    }
    if (filteredTrail[2]) {
      metadataPatch.cargoAssinante = filteredTrail[2].trim();
    }
  }

  // Extrai cláusula de vigência e de revogação do final apenas quando há contexto de norma completa (ou >= 2 artigos + cláusula final explícita)
  if (artigos.length > 0 && (hasEpigrafe || hasFecho || artigos.length >= 2)) {
    const lastArt = artigos[artigos.length - 1];
    if (lastArt.incisos.length === 0 && lastArt.paragrafos.length === 0) {
      const vig = extractClosingVigencia(lastArt.caput);
      if (vig) {
        metadataPatch.vigenciaTipo = vig.vigenciaTipo;
        if (vig.vigenciaDias !== undefined) {
          metadataPatch.vigenciaDias = vig.vigenciaDias;
        }
        if (vig.vigenciaData !== undefined) {
          metadataPatch.vigenciaData = vig.vigenciaData;
        }
        artigos.pop();
        sourceArticleLabels.pop();
      }
    }

    if (artigos.length > 0) {
      const maybeRev = artigos[artigos.length - 1];
      const extractedRev = extractClosingRevogacoes(maybeRev);
      if (extractedRev) {
        metadataPatch.revogacoes = extractedRev;
        artigos.pop();
        sourceArticleLabels.pop();
      }
    }
  }

  // Limpeza final de pontuação redundante em incisos/alíneas/itens/subitens e caputs com incisos
  const normalizeIncisosList = (list: IncisoItem[]) => {
    for (const inc of list) {
      if (inc.alineas.length > 0) {
        inc.texto = cleanListItemBody(inc.texto);
      } else {
        inc.texto = cleanListItemBody(inc.texto);
      }
      for (const al of inc.alineas) {
        al.texto = cleanListItemBody(al.texto);
        for (const it of al.itens || []) {
          it.texto = cleanListItemBody(it.texto);
          for (const sub of it.subitens || []) {
            sub.texto = cleanListItemBody(sub.texto);
          }
        }
      }
    }
  };

  for (const art of artigos) {
    art.caput = art.caput.trim();
    if (art.incisos.length > 0 && art.caput.endsWith(':')) {
      art.caput = art.caput.replace(/:+$/, '').trim();
    }
    normalizeIncisosList(art.incisos);
    for (const par of art.paragrafos) {
      par.texto = par.texto.trim();
      if ((par.incisos || []).length > 0 && par.texto.endsWith(':')) {
        par.texto = par.texto.replace(/:+$/, '').trim();
      }
      if (par.incisos) {
        normalizeIncisosList(par.incisos);
      }
    }
  }

  // Aviso amigável caso o trecho importado comece em artigo > 1 (ex.: Art. 209 do RIISPOA)
  if (
    sourceArticleLabels.length > 0 &&
    /^Art\.\s*([2-9]|\d{2,})/i.test(sourceArticleLabels[0])
  ) {
    warnings.push(
      `O trecho colado começa em "${sourceArticleLabels[0]}". No editor estruturado, a numeração oficial é recalculada automaticamente em sequência (Art. 1º, Art. 2º...) conforme o corpo do documento.`
    );
  }

  if (artigos.length === 0) {
    warnings.push(
      'Nenhum artigo ou dispositivo normativo foi identificado no texto informado. Verifique se o texto possui linhas com "Art.", parágrafos, incisos ou alíneas.'
    );
  }

  // Estatísticas
  const stats: ImportedNormaStats = {
    titulos: 0,
    capitulos: 0,
    secoes: 0,
    subsecoes: 0,
    artigos: artigos.length,
    paragrafos: 0,
    incisos: 0,
    alineas: 0,
    itens: 0,
    subitens: 0,
    revogacoes: metadataPatch.revogacoes?.length || 0,
    cleanedNotesCount,
  };

  const countIncisos = (incs: IncisoItem[]) => {
    stats.incisos += incs.length;
    for (const inc of incs) {
      stats.alineas += inc.alineas.length;
      for (const al of inc.alineas) {
        const itens = al.itens || [];
        stats.itens += itens.length;
        for (const it of itens) {
          stats.subitens += (it.subitens || []).length;
        }
      }
    }
  };

  for (const art of artigos) {
    if (art.titulo?.trim()) stats.titulos += 1;
    if (art.capitulo?.trim()) stats.capitulos += 1;
    if (art.secao?.trim()) stats.secoes += 1;
    if (art.subsecao?.trim()) stats.subsecoes += 1;
    stats.paragrafos += art.paragrafos.length;
    countIncisos(art.incisos);
    for (const par of art.paragrafos) {
      if (par.incisos) countIncisos(par.incisos);
    }
  }

  const hasMetadata = Boolean(hasEpigrafe || hasEmenta || hasPreambulo || hasFecho);

  return {
    hasMetadata,
    hasEpigrafe,
    hasEmenta,
    hasPreambulo,
    hasFecho,
    detectedTipo,
    metadataPatch,
    artigos,
    sourceArticleLabels,
    stats,
    warnings,
  };
}

export function buildDocumentFromImport(
  currentDoc: NormaDocument,
  parsed: ParsedNormativeTextResult,
  mode: ImportTextMode
): NormaDocument {
  const nowIso = new Date().toISOString();

  if (mode === 'append') {
    return {
      ...currentDoc,
      artigos: [...currentDoc.artigos, ...parsed.artigos],
      ...(parsed.metadataPatch.revogacoes &&
      parsed.metadataPatch.revogacoes.length > 0
        ? {
            revogacoes: [
              ...currentDoc.revogacoes,
              ...parsed.metadataPatch.revogacoes,
            ],
          }
        : {}),
      updatedAt: nowIso,
    };
  }

  const targetTipo = parsed.metadataPatch.tipo || parsed.detectedTipo || currentDoc.tipo;
  const spec = getNormaSpec(targetTipo);
  const isTech = spec.profile === 'tecnico_operacional';

  const baseForNew: NormaDocument =
    mode === 'new_draft'
      ? {
          id: makeImportId('doc', 1),
          tipo: targetTipo,
          numero: isTech ? `${spec.siglaCurta || 'DOC'}-001/2026` : '___',
          data: isTech
            ? 'REVISÃO 00 — NOVEMBRO/2026'
            : 'DE ___ DE __________ DE _____',
          esfera: isTech
            ? 'Setor / Unidade Técnica Emitente'
            : 'Administração Pública',
          autoridade: spec.defaultAutoridade,
          fundamentoLegal: spec.defaultFundamentoLegal,
          ementa: '',
          ordemExecucao: spec.defaultOrdemExecucao,
          artigos: [],
          vigenciaTipo: 'imediata',
          vigenciaDias: 30,
          vigenciaData: '',
          revogacoes: [],
          localAssinatura: '',
          assinante: '',
          cargoAssinante: '',
          updatedAt: nowIso,
        }
      : currentDoc;

  return {
    ...baseForNew,
    tipo: targetTipo,
    numero: parsed.metadataPatch.numero ?? baseForNew.numero,
    data: parsed.metadataPatch.data ?? baseForNew.data,
    esfera: parsed.metadataPatch.esfera ?? baseForNew.esfera,
    autoridade: parsed.metadataPatch.autoridade ?? baseForNew.autoridade,
    fundamentoLegal:
      parsed.metadataPatch.fundamentoLegal ?? baseForNew.fundamentoLegal,
    ementa: parsed.metadataPatch.ementa ?? baseForNew.ementa,
    ordemExecucao:
      parsed.metadataPatch.ordemExecucao ??
      (parsed.hasEpigrafe ? spec.defaultOrdemExecucao : baseForNew.ordemExecucao),
    artigos: parsed.artigos.length > 0 ? parsed.artigos : baseForNew.artigos,
    vigenciaTipo: parsed.metadataPatch.vigenciaTipo ?? baseForNew.vigenciaTipo,
    vigenciaDias: parsed.metadataPatch.vigenciaDias ?? baseForNew.vigenciaDias,
    vigenciaData: parsed.metadataPatch.vigenciaData ?? baseForNew.vigenciaData,
    revogacoes: parsed.metadataPatch.revogacoes ?? baseForNew.revogacoes,
    localAssinatura:
      parsed.metadataPatch.localAssinatura ?? baseForNew.localAssinatura,
    assinante: parsed.metadataPatch.assinante ?? baseForNew.assinante,
    cargoAssinante:
      parsed.metadataPatch.cargoAssinante ?? baseForNew.cargoAssinante,
    updatedAt: nowIso,
  };
}
