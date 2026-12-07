import { AuditFinding } from '../types/norma';

export interface ParsedInciso {
  roman: string;
  texto: string;
  alineas: Record<string, string>;
}

export interface ParsedParagrafo {
  key: string; // 'unico' or '1', '2', '1-A'
  label: string;
  texto: string;
  incisos: Record<string, ParsedInciso>;
}

export interface ParsedArtigo {
  key: string; // e.g. '1', '4-A'
  num: number;
  sufixo?: string;
  label: string;
  lineStart: number;
  caput: string;
  fullText: string;
  tokens: Set<string>;
  incisos: Record<string, ParsedInciso>;
  paragrafos: Record<string, ParsedParagrafo>;
  hasParagrafoUnico: boolean;
  numberedParagrafoCount: number;
}

export interface CrossReferenceCheckItem {
  id: string;
  origemLocal: string;
  citacaoTexto: string;
  destinoLabel: string;
  status: 'valida' | 'inexistente' | 'incoerente' | 'circular';
  detalhe: string;
}

export interface CrossReferenceAuditResult {
  findings: AuditFinding[];
  items: CrossReferenceCheckItem[];
  totalCitacoes: number;
  totalValidas: number;
  totalInexistentes: number;
  totalIncoerentes: number;
}

const STOPWORDS = new Set([
  'a', 'o', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas',
  'ao', 'aos', 'à', 'às', 'por', 'para', 'com', 'sem', 'sob', 'sobre', 'entre',
  'que', 'se', 'ou', 'nem', 'mas', 'como', 'quando', 'onde', 'qual', 'quais',
  'um', 'uma', 'uns', 'umas', 'este', 'esta', 'estes', 'estas', 'esse', 'essa',
  'aquele', 'aquela', 'seu', 'sua', 'seus', 'suas', 'lhe', 'lhes',
  'ser', 'estar', 'ter', 'haver', 'fazer', 'poder', 'dever', 'ficar', 'passar',
  'art', 'artigo', 'paragrafo', 'unico', 'inciso', 'alinea', 'item', 'capitulo',
  'titulo', 'secao', 'subsecao', 'lei', 'decreto', 'norma', 'portaria', 'resolucao',
  'regimento', 'instrucao', 'disposto', 'disposicoes', 'termos', 'forma', 'casos',
  'caso', 'hipotese', 'hipoteses', 'previsto', 'prevista', 'previstos', 'previstas',
  'estabelecido', 'estabelecida', 'definido', 'definida', 'observado', 'observada',
  'conforme', 'mediante', 'atraves', 'presente', 'deste', 'desta', 'neste', 'nesta',
  'referente', 'relativo', 'relativa', 'trata', 'dispoe', 'cuida', 'regula', 'versa',
  'mencionado', 'indicado', 'constante', 'seguinte', 'seguintes', 'demais', 'outros',
  'outras', 'outro', 'outra', 'todo', 'toda', 'todos', 'todas', 'qualquer', 'quaisquer',
  'ate', 'apos', 'antes', 'desde', 'cada', 'mesmo', 'mesma', 'ainda', 'tambem',
  'somente', 'apenas', 'inclusive', 'respectivo', 'respectiva', 'respectivos',
]);

const DOMAIN_TOPIC_ANCHORS = new Set([
  'prazo', 'prazos', 'multa', 'multas', 'penalidade', 'penalidades',
  'sancao', 'sancoes', 'infracao', 'infracoes', 'advertencia',
  'recurso', 'recursos', 'impugnacao', 'defesa', 'contraditorio',
  'competencia', 'competencias', 'atribuicao', 'atribuicoes',
  'fiscalizacao', 'fiscalizar', 'inspecao', 'inspecionar', 'vistoria',
  'licenca', 'licenciamento', 'alvara', 'autorizacao', 'permissao', 'concessao',
  'cadastro', 'cadastramento', 'registro', 'credenciamento', 'habilitacao',
  'taxa', 'taxas', 'tarifa', 'tarifas', 'tributo', 'tributos', 'isencao', 'pagamento',
  'contrato', 'contratos', 'licitacao', 'convenio', 'parceria',
  'vigencia', 'vigor', 'revogacao', 'revogam', 'publicacao',
  'vedacao', 'proibicao', 'obrigacao', 'obrigacoes', 'deveres', 'direitos',
  'requisito', 'requisitos', 'criterio', 'criterios', 'exigencia', 'documentacao',
  'abate', 'estabelecimento', 'embalagem', 'rotulagem', 'transporte', 'armazenamento',
  'servidor', 'servidores', 'comissao', 'conselho', 'quorum', 'reuniao', 'deliberacao',
  'orcamento', 'receita', 'despesa', 'credito', 'empenho', 'prestacao', 'contas',
  'sigilo', 'dados', 'privacidade', 'transparencia', 'ouvidoria', 'protocolo',
]);

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function stemToken(token: string): string {
  let t = normalizeText(token).replace(/[^a-z0-9]/g, '');
  if (t.length <= 3) return t;
  t = t
    .replace(/(coes|soes|oes)$/, 'ao')
    .replace(/(amentos|imentos)$/, 'amento')
    .replace(/(idades|idade)$/, 'id')
    .replace(/(aveis|ivel)$/, 'av')
    .replace(/(antes|entes)$/, 'ent')
    .replace(/(acoes|acao)$/, 'ac')
    .replace(/(arias|ario|orios|orio)$/, 'ar')
    .replace(/(es|s)$/, '');
  return t;
}

function extractTopicTokens(value: string): Set<string> {
  const norm = normalizeText(value);
  const words = norm.match(/[a-z]{4,}/g) || [];
  const result = new Set<string>();
  for (const w of words) {
    if (STOPWORDS.has(w)) continue;
    result.add(w);
    result.add(stemToken(w));
  }
  return result;
}

function extractStrongDomainTerms(value: string): string[] {
  const norm = normalizeText(value);
  const words = norm.match(/[a-z]{4,}/g) || [];
  const found: string[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    if (STOPWORDS.has(w)) continue;
    if (DOMAIN_TOPIC_ANCHORS.has(w) && !seen.has(w)) {
      seen.add(w);
      found.push(w);
    }
  }
  return found;
}

function makeArtKey(numStr: string, sufixo?: string): string {
  const num = parseInt(numStr, 10);
  const cleanSuf = sufixo?.trim().toUpperCase();
  return cleanSuf ? `${num}-${cleanSuf}` : `${num}`;
}

function formatArtLabel(numStr: string, sufixo?: string): string {
  const num = parseInt(numStr, 10);
  const base = num <= 9 ? `${num}º` : `${num}`;
  const cleanSuf = sufixo?.trim().toUpperCase();
  return cleanSuf ? `Art. ${base}-${cleanSuf}` : `Art. ${base}`;
}

function parseNormaStructure(text: string): {
  artigos: Record<string, ParsedArtigo>;
  artigoOrder: string[];
  capitulos: Set<string>;
  titulos: Set<string>;
  secoes: Set<string>;
  lineToContext: Array<{
    artKey?: string;
    parKey?: string;
    incRoman?: string;
  }>;
} {
  const lines = text.split('\n');
  const artigos: Record<string, ParsedArtigo> = {};
  const artigoOrder: string[] = [];
  const capitulos = new Set<string>();
  const titulos = new Set<string>();
  const secoes = new Set<string>();
  const lineToContext: Array<{
    artKey?: string;
    parKey?: string;
    incRoman?: string;
  }> = [];

  let currentArtKey: string | undefined;
  let currentParKey: string | undefined;
  let currentIncRoman: string | undefined;

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    const isQuotedLine = /^["“]/.test(trimmed);

    const titMatch = trimmed.match(/^T[ÍI]TULO\s+([IVXLCDM]+)\b/i);
    if (titMatch && !isQuotedLine) {
      titulos.add(titMatch[1].toUpperCase());
    }

    const capMatch = trimmed.match(/^CAP[ÍI]TULO\s+([IVXLCDM]+)\b/i);
    if (capMatch && !isQuotedLine) {
      capitulos.add(capMatch[1].toUpperCase());
    }

    const secMatch = trimmed.match(/^SE[ÇC][ÃA]O\s+([IVXLCDM]+)\b/i);
    if (secMatch && !isQuotedLine) {
      secoes.add(secMatch[1].toUpperCase());
    }

    const artMatch = !isQuotedLine
      ? trimmed.match(
          /^Art\.\s*(\d+)[º°]?(?:-([A-Za-z]+))?(?=\s|\.|$)\.?\s*(.*)$/
        )
      : null;
    if (artMatch) {
      const numStr = artMatch[1];
      const sufixo = artMatch[2];
      const key = makeArtKey(numStr, sufixo);
      currentArtKey = key;
      currentParKey = undefined;
      currentIncRoman = undefined;

      if (!artigos[key]) {
        artigos[key] = {
          key,
          num: parseInt(numStr, 10),
          sufixo: sufixo?.toUpperCase(),
          label: formatArtLabel(numStr, sufixo),
          lineStart: idx + 1,
          caput: artMatch[3] || '',
          fullText: artMatch[3] || '',
          tokens: new Set<string>(),
          incisos: {},
          paragrafos: {},
          hasParagrafoUnico: false,
          numberedParagrafoCount: 0,
        };
        artigoOrder.push(key);
      }
      lineToContext[idx] = { artKey: currentArtKey };
      return;
    }

    if (currentArtKey && artigos[currentArtKey] && !isQuotedLine) {
      const art = artigos[currentArtKey];

      const parUnicoMatch = trimmed.match(
        /^Par[áa]grafo\s+[úu]nico\.?\s*(.*)$/i
      );
      if (parUnicoMatch) {
        currentParKey = 'unico';
        currentIncRoman = undefined;
        art.hasParagrafoUnico = true;
        art.paragrafos.unico = {
          key: 'unico',
          label: 'Parágrafo único',
          texto: parUnicoMatch[1] || '',
          incisos: {},
        };
        art.fullText += ` ${parUnicoMatch[1] || ''}`;
        lineToContext[idx] = { artKey: currentArtKey, parKey: currentParKey };
        return;
      }

      const parMatch = trimmed.match(
        /^§\s*(\d+)[º°]?(?:-([A-Za-z]+))?(?=\s|\.|$)\.?\s*(.*)$/
      );
      if (parMatch) {
        const pKey = makeArtKey(parMatch[1], parMatch[2]);
        currentParKey = pKey;
        currentIncRoman = undefined;
        art.numberedParagrafoCount += 1;
        const pNum = parseInt(parMatch[1], 10);
        const pBase = pNum <= 9 ? `§ ${pNum}º` : `§ ${pNum}`;
        const pLabel = parMatch[2]
          ? `${pBase}-${parMatch[2].toUpperCase()}`
          : pBase;
        art.paragrafos[pKey] = {
          key: pKey,
          label: pLabel,
          texto: parMatch[3] || '',
          incisos: {},
        };
        art.fullText += ` ${parMatch[3] || ''}`;
        lineToContext[idx] = { artKey: currentArtKey, parKey: currentParKey };
        return;
      }

      const incMatch = trimmed.match(/^([IVXLCDM]+)\s*[-–]\s*(.*)$/);
      if (incMatch) {
        const roman = incMatch[1].toUpperCase();
        currentIncRoman = roman;
        const incObj: ParsedInciso = {
          roman,
          texto: incMatch[2] || '',
          alineas: {},
        };
        if (currentParKey && art.paragrafos[currentParKey]) {
          art.paragrafos[currentParKey].incisos[roman] = incObj;
        } else {
          art.incisos[roman] = incObj;
        }
        art.fullText += ` ${incMatch[2] || ''}`;
        lineToContext[idx] = {
          artKey: currentArtKey,
          parKey: currentParKey,
          incRoman: currentIncRoman,
        };
        return;
      }

      const alMatch = trimmed.match(/^([a-z])\)\s*(.*)$/);
      if (alMatch && currentIncRoman) {
        const letter = alMatch[1].toLowerCase();
        const incTarget =
          currentParKey && art.paragrafos[currentParKey]
            ? art.paragrafos[currentParKey].incisos[currentIncRoman]
            : art.incisos[currentIncRoman];
        if (incTarget) {
          incTarget.alineas[letter] = alMatch[2] || '';
        }
        art.fullText += ` ${alMatch[2] || ''}`;
        lineToContext[idx] = {
          artKey: currentArtKey,
          parKey: currentParKey,
          incRoman: currentIncRoman,
        };
        return;
      }

      if (trimmed) {
        art.fullText += ` ${trimmed}`;
      }
    }

    lineToContext[idx] = {
      artKey: currentArtKey,
      parKey: currentParKey,
      incRoman: currentIncRoman,
    };
  });

  for (const key of artigoOrder) {
    artigos[key].tokens = extractTopicTokens(artigos[key].fullText);
  }

  return {
    artigos,
    artigoOrder,
    capitulos,
    titulos,
    secoes,
    lineToContext,
  };
}

function isExternalStatuteReference(line: string, matchStart: number, matchEnd: number): boolean {
  const after = line.slice(matchEnd, Math.min(line.length, matchEnd + 90));
  const before = line.slice(Math.max(0, matchStart - 75), matchStart);

  // Explicit internal marker overrides
  if (/^\s*(?:,?\s*(?:inciso|§|parágrafo|alínea)[^.;]*)*\s*dest[ea]\s+(?:lei|decreto|regimento|estatuto|norma|resolução|portaria|instrução|código|artigo)/i.test(after)) {
    return false;
  }

  // e.g., "art. 37 da Constituição", "art. 12 da Lei Complementar nº 95", "art. 5º do Decreto nº 1.234"
  const afterClause = after.split(/[.;]/)[0] || '';
  if (
    /^\s*(?:,?\s*(?:caput|§\s*\d+[º°]?|parágrafo\s+único|inciso\s+[IVXLCDM]+|alínea\s+["'“”]?[a-z]["'“”]?|[IVXLCDM]+)\b[^,;.]*)*\s*d[aoe]s?\s+(?:lei(?:\s+complementar|\s+municipal|\s+estadual|\s+federal)?|lc|decreto|constitui[çc][ãa]o|cf|portaria|resolu[çc][ãa]o|instru[çc][ãa]o|regimento|estatuto|c[óo]digo|medida\s+provis[óo]ria|mp|emenda|norma\s+regulamentadora|nr|abnt)\b/i.test(
      afterClause
    )
  ) {
    return true;
  }

  // e.g., "da Lei nº 8.666, em seu art. 24"
  const beforeClause = before.split(/[.;]/).pop() || '';
  if (
    /\b(?:lei(?:\s+complementar|\s+municipal|\s+estadual|\s+federal)?|decreto|constitui[çc][ãa]o|portaria|resolu[çc][ãa]o|instru[çc][ãa]o|c[óo]digo)\s*(?:n[º°]?\.?\s*[\d./-]+)?[^.;]{0,30}$/i.test(
      beforeClause
    ) &&
    !/\bdest[ae]\s+(?:lei|decreto|norma)/i.test(beforeClause)
  ) {
    return true;
  }

  return false;
}

function getStripPrefixLength(line: string): number {
  const leading = line.match(
    /^\s*(?:Art\.\s*\d+[º°]?(?:-[A-Za-z]+)?\.?|Par[áa]grafo\s+[úu]nico\.?|§\s*\d+[º°]?(?:-[A-Za-z]+)?\.?|[IVXLCDM]+\s*[-–]|[a-z]\)|\d+(?:\.\d+)?\.)\s*/i
  );
  return leading ? leading[0].length : 0;
}

function extractExplicitTopicCue(sentence: string, matchStart: number, matchEnd: number): {
  cueText: string;
  isExplicitDescription: boolean;
} {
  // Look within the same sentence/clause around the citation
  const beforeWindow = sentence.slice(Math.max(0, matchStart - 100), matchStart);
  const afterWindow = sentence.slice(matchEnd, Math.min(sentence.length, matchEnd + 110));
  const afterSameClause = afterWindow.split(/[.;]/)[0] || '';
  const beforeSameClause = beforeWindow.split(/[.;]/).pop() || '';

  const afterDesc = afterSameClause.match(
    /^\s*,?\s*(?:que\s+(?:trata|dispõe|cuida|versa|regula|estabelece|prevê|define|disciplina)\s+(?:d[aeo]s?|sobre)\s+|relativ[oa]s?\s+(?:a|ao|à|aos|às)\s+|referentes?\s+(?:a|ao|à|aos|às)\s+)([^,;()]{4,65})/i
  );
  if (afterDesc) {
    return { cueText: afterDesc[1], isExplicitDescription: true };
  }

  const beforeDesc = beforeSameClause.match(
    /(?:trata\s+d[aeo]s?|relativ[oa]s?\s+(?:a|ao|à)|referentes?\s+(?:a|ao|à)|quanto\s+(?:a|ao|à)|sobre\s+[oa]s?)\s+([^,;()]{4,60})$/i
  );
  if (beforeDesc) {
    return { cueText: beforeDesc[1], isExplicitDescription: true };
  }

  // Fallback: domain anchor words in immediate clause
  const combinedClause = `${beforeSameClause} ${afterSameClause}`;
  return { cueText: combinedClause, isExplicitDescription: false };
}

function summarizeSnippet(text: string, maxLen = 95): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3)}...`;
}

export function auditCrossReferences(rawText: string): CrossReferenceAuditResult {
  const text = rawText.trim();
  const findings: AuditFinding[] = [];
  const items: CrossReferenceCheckItem[] = [];

  if (!text) {
    return {
      findings: [],
      items: [],
      totalCitacoes: 0,
      totalValidas: 0,
      totalInexistentes: 0,
      totalIncoerentes: 0,
    };
  }

  const structure = parseNormaStructure(text);
  const lines = text.split('\n');
  const artigoKeys = structure.artigoOrder;
  const hasParsedArticles = artigoKeys.length > 0;

  if (!hasParsedArticles && structure.capitulos.size === 0 && structure.titulos.size === 0) {
    return {
      findings: [],
      items: [],
      totalCitacoes: 0,
      totalValidas: 0,
      totalInexistentes: 0,
      totalIncoerentes: 0,
    };
  }

  const seenFindingKeys = new Set<string>();

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    // Skip structural headings (TÍTULO I, CAPÍTULO II, SEÇÃO I)
    if (
      /^(?:T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O|LIVRO)\s+[IVXLCDM]+\b/i.test(
        trimmed
      )
    ) {
      return;
    }
    // Skip revocation lines like "Fica revogado o art. 3º do Decreto..." or "Ficam revogados:"
    if (/^(?:Art\.\s*\d+[º°]?\s+)?Fica(?:m)?\s+revogad/i.test(trimmed)) return;
    // Skip preamble / epígrafe / "Altera o Decreto..."
    if (
      /^(LEI|DECRETO|PORTARIA|RESOLUÇÃO|INSTRUÇÃO|REGIMENTO|ESTATUTO)\s+N[º°]/i.test(
        trimmed
      )
    ) {
      return;
    }

    const prefixLen = getStripPrefixLength(line);
    const ctx = structure.lineToContext[lineIdx] || {};
    const enclosingArt = ctx.artKey ? structure.artigos[ctx.artKey] : undefined;
    const origemLocal = enclosingArt
      ? ctx.parKey
        ? `${enclosingArt.label}, ${
            ctx.parKey === 'unico'
              ? 'Parágrafo único'
              : enclosingArt.paragrafos[ctx.parKey]?.label || `§ ${ctx.parKey}`
          }`
        : enclosingArt.label
      : `Linha ${lineIdx + 1}`;

    // Track character spans already matched by composite patterns on this line
    const consumedSpans: Array<[number, number]> = [];
    const overlapsConsumed = (start: number, end: number) =>
      consumedSpans.some(([s, e]) => start < e && end > s);

    const pushCheck = (
      item: CrossReferenceCheckItem,
      finding?: Omit<AuditFinding, 'criterioId'>
    ) => {
      items.push(item);
      if (finding) {
        const dedupKey = `${finding.local}|${finding.descricao}`;
        if (!seenFindingKeys.has(dedupKey)) {
          seenFindingKeys.add(dedupKey);
          findings.push({
            ...finding,
            criterioId: 'remissoes_coerencia',
          });
        }
      }
    };

    // 1. Combined / Article citations:
    // Matches forms like:
    // - "§ 2º do art. 5º"
    // - "parágrafo único do art. 5º"
    // - "inciso III do art. 5º"
    // - "alínea 'b' do inciso II do art. 5º"
    // - "art. 5º, § 2º, inciso I"
    // - "art. 5º-A"
    const compositeRegex =
      /\b(?:al[íi]nea\s+["'“”]?([a-z])["'“”]?\s+d[ao]\s+(?:inciso\s+([IVXLCDM]+)\s+d[ao]\s+)?)?(?:inciso\s+([IVXLCDM]+)\s+d[ao]\s+)?(?:(§\s*\d+[º°]?(?:-[A-Za-z]+)?|par[áa]grafo\s+[úu]nico)\s+d[ao]\s+)?art(?:igo)?\.?\s*(\d+)[º°]?(?:-([A-Za-z]+))?(?:\s*,\s*(?:(§\s*\d+[º°]?(?:-[A-Za-z]+)?|par[áa]grafo\s+[úu]nico)|(?:inciso\s+)?([IVXLCDM]+)\b))?(?:\s*,\s*(?:inciso\s+)?([IVXLCDM]+)\b)?/gi;

    let match: RegExpExecArray | null;
    while ((match = compositeRegex.exec(line)) !== null) {
      const mStart = match.index;
      const mEnd = mStart + match[0].length;
      if (mStart < prefixLen) continue;
      if (isExternalStatuteReference(line, mStart, mEnd)) continue;

      consumedSpans.push([mStart, mEnd]);

      const alineaLetter = match[1]?.toLowerCase();
      const incisoBeforeParOrArt = (match[2] || match[3])?.toUpperCase();
      const parRefBeforeArt = match[4];
      const artNumStr = match[5];
      const artSufixo = match[6];
      const parRefAfterArt = match[7];
      const incisoAfterArt = (match[8] || match[9])?.toUpperCase();

      const targetArtKey = makeArtKey(artNumStr, artSufixo);
      const targetArtLabel = formatArtLabel(artNumStr, artSufixo);
      const targetArt = structure.artigos[targetArtKey];
      const parSpec = parRefBeforeArt || parRefAfterArt;
      const incRoman = incisoBeforeParOrArt || incisoAfterArt;

      const checkId = `rem-${lineIdx + 1}-${mStart}`;
      const destinoParts = [targetArtLabel];
      if (parSpec) destinoParts.push(parSpec.trim());
      if (incRoman) destinoParts.push(`inciso ${incRoman}`);
      if (alineaLetter) destinoParts.push(`alínea "${alineaLetter}"`);
      const destinoLabel = destinoParts.join(', ');

      // A) Missing target article
      if (!targetArt && hasParsedArticles) {
        pushCheck(
          {
            id: checkId,
            origemLocal,
            citacaoTexto: match[0],
            destinoLabel,
            status: 'inexistente',
            detalhe: `O ${targetArtLabel} citado não existe nesta norma (total de ${artigoKeys.length} artigos mapeados).`,
          },
          {
            id: `remissao-inexistente-art-${lineIdx + 1}-${mStart}`,
            severidade: 'erro',
            regra: 'Art. 11, II, "c", da LC nº 95/1998 (Remissão Interna)',
            local: `${origemLocal} (Linha ${lineIdx + 1})`,
            descricao: `Citação a dispositivo inexistente: "${match[0]}" — o ${targetArtLabel} não consta no texto atual.`,
            sugestao: `Verifique se o artigo foi renumerado ou removido. A norma possui atualmente ${artigoKeys.length} artigo(s) (até ${structure.artigos[artigoKeys[artigoKeys.length - 1]].label}).`,
          }
        );
        continue;
      }

      if (!targetArt) continue;

      // B) Circular self-reference to whole article by number (e.g., inside Art. 4º writing "nos termos do art. 4º")
      if (
        enclosingArt &&
        enclosingArt.key === targetArt.key &&
        !parSpec &&
        !incRoman &&
        !alineaLetter
      ) {
        pushCheck(
          {
            id: checkId,
            origemLocal,
            citacaoTexto: match[0],
            destinoLabel,
            status: 'circular',
            detalhe: `O ${enclosingArt.label} faz referência numérica a si mesmo ("${match[0]}").`,
          },
          {
            id: `remissao-circular-${lineIdx + 1}-${mStart}`,
            severidade: 'alerta',
            regra: 'Art. 11, I e II, da LC nº 95/1998 (Clareza e Remissão)',
            local: `${origemLocal} (Linha ${lineIdx + 1})`,
            descricao: `Autorremissão no ${enclosingArt.label}: o dispositivo cita "${match[0]}" pelo próprio número.`,
            sugestao: `Substitua "${match[0]}" por "deste artigo" (ou "deste parágrafo") quando quiser remeter ao próprio dispositivo, ou confira se o número pretendido era outro artigo.`,
          }
        );
        continue;
      }

      // C) Validate cited paragraph inside targetArt
      let resolvedPar: ParsedParagrafo | undefined;
      if (parSpec) {
        if (/par[áa]grafo\s+[úu]nico/i.test(parSpec)) {
          if (!targetArt.hasParagrafoUnico) {
            const motivo =
              targetArt.numberedParagrafoCount > 0
                ? `O ${targetArt.label} possui ${targetArt.numberedParagrafoCount} parágrafos numerados (§ 1º...), e não "Parágrafo único".`
                : `O ${targetArt.label} não possui parágrafos.`;
            pushCheck(
              {
                id: checkId,
                origemLocal,
                citacaoTexto: match[0],
                destinoLabel,
                status: 'inexistente',
                detalhe: motivo,
              },
              {
                id: `remissao-inexistente-parunico-${lineIdx + 1}-${mStart}`,
                severidade: 'erro',
                regra: 'Art. 11, II, "c", da LC nº 95/1998',
                local: `${origemLocal} (Linha ${lineIdx + 1})`,
                descricao: `Remissão incompatível em "${match[0]}": ${motivo}`,
                sugestao: `Corrija a remissão indicando o parágrafo existente no ${targetArt.label} ou ajuste a estrutura do dispositivo citado.`,
              }
            );
            continue;
          }
          resolvedPar = targetArt.paragrafos.unico;
        } else {
          const pNumMatch = parSpec.match(/(\d+)[º°]?(?:-([A-Za-z]+))?/);
          if (pNumMatch) {
            const pKey = makeArtKey(pNumMatch[1], pNumMatch[2]);
            resolvedPar = targetArt.paragrafos[pKey];
            if (!resolvedPar) {
              const motivo = targetArt.hasParagrafoUnico
                ? `O ${targetArt.label} possui apenas "Parágrafo único", e não "${parSpec}".`
                : `O ${targetArt.label} não possui "${parSpec}".`;
              pushCheck(
                {
                  id: checkId,
                  origemLocal,
                  citacaoTexto: match[0],
                  destinoLabel,
                  status: 'inexistente',
                  detalhe: motivo,
                },
                {
                  id: `remissao-inexistente-par-${lineIdx + 1}-${mStart}`,
                  severidade: 'erro',
                  regra: 'Art. 11, II, "c", da LC nº 95/1998',
                  local: `${origemLocal} (Linha ${lineIdx + 1})`,
                  descricao: `Remissão a parágrafo inexistente em "${match[0]}": ${motivo}`,
                  sugestao: targetArt.hasParagrafoUnico
                    ? `Altere a citação para "parágrafo único do ${targetArt.label}".`
                    : `Confira o número do parágrafo citado no ${targetArt.label}.`,
                }
              );
              continue;
            }
          }
        }
      }

      // D) Validate cited inciso inside targetArt or resolvedPar
      let resolvedInc: ParsedInciso | undefined;
      if (incRoman) {
        const incPool = resolvedPar ? resolvedPar.incisos : targetArt.incisos;
        resolvedInc = incPool[incRoman];
        if (!resolvedInc) {
          const available = Object.keys(incPool);
          const containerName = resolvedPar
            ? `${resolvedPar.label} do ${targetArt.label}`
            : targetArt.label;
          pushCheck(
            {
              id: checkId,
              origemLocal,
              citacaoTexto: match[0],
              destinoLabel,
              status: 'inexistente',
              detalhe:
                available.length > 0
                  ? `O ${containerName} possui apenas incisos ${available.join(', ')}, não existindo o inciso ${incRoman}.`
                  : `O ${containerName} não possui incisos.`,
            },
            {
              id: `remissao-inexistente-inc-${lineIdx + 1}-${mStart}`,
              severidade: 'erro',
              regra: 'Art. 11, II, "c", da LC nº 95/1998',
              local: `${origemLocal} (Linha ${lineIdx + 1})`,
              descricao: `Remissão a inciso inexistente: "${match[0]}" — o ${containerName} ${
                available.length > 0
                  ? `possui incisos ${available.join(', ')}`
                  : 'não possui incisos'
              }.`,
              sugestao: `Ajuste o inciso citado para um dispositivo existente ou revise a numeração do ${containerName}.`,
            }
          );
          continue;
        }
      }

      // E) Validate alinea inside resolvedInc
      if (alineaLetter && resolvedInc) {
        if (!resolvedInc.alineas[alineaLetter]) {
          const availableAls = Object.keys(resolvedInc.alineas);
          pushCheck(
            {
              id: checkId,
              origemLocal,
              citacaoTexto: match[0],
              destinoLabel,
              status: 'inexistente',
              detalhe: `A alínea "${alineaLetter})" não existe no inciso ${resolvedInc.roman} do ${targetArt.label}.`,
            },
            {
              id: `remissao-inexistente-al-${lineIdx + 1}-${mStart}`,
              severidade: 'erro',
              regra: 'Art. 11, II, "c", da LC nº 95/1998',
              local: `${origemLocal} (Linha ${lineIdx + 1})`,
              descricao: `Remissão a alínea inexistente: "${match[0]}" (${
                availableAls.length > 0
                  ? `alíneas disponíveis: ${availableAls.join(', ')}`
                  : 'o inciso não possui alíneas'
              }).`,
              sugestao: `Verifique a letra da alínea citada no inciso ${resolvedInc.roman} do ${targetArt.label}.`,
            }
          );
          continue;
        }
      }

      // F) Semantic / Subject-Matter Coherence Check:
      // Does the topic claimed by the citing clause match the actual content of targetArt?
      const targetTextForTopic = resolvedInc
        ? `${resolvedInc.texto} ${Object.values(resolvedInc.alineas).join(' ')}`
        : resolvedPar
          ? resolvedPar.texto
          : targetArt.fullText;

      const targetTopicTokens = extractTopicTokens(targetTextForTopic);
      const { cueText, isExplicitDescription } = extractExplicitTopicCue(
        line,
        mStart,
        mEnd
      );
      const cueDomainTerms = extractStrongDomainTerms(cueText);
      const cueTopicTokens = isExplicitDescription
        ? Array.from(extractTopicTokens(cueText))
        : [];

      const termsToVerify =
        isExplicitDescription && cueTopicTokens.length > 0
          ? Array.from(new Set([...cueDomainTerms, ...cueTopicTokens]))
          : cueDomainTerms;

      if (termsToVerify.length > 0 && targetTopicTokens.size >= 3) {
        const matchedTerms = termsToVerify.filter(
          (term) =>
            targetTopicTokens.has(term) ||
            targetTopicTokens.has(stemToken(term))
        );

        const shouldFlagMismatch = isExplicitDescription
          ? matchedTerms.length === 0 && termsToVerify.length >= 1
          : cueDomainTerms.length >= 2 && matchedTerms.length === 0;

        if (shouldFlagMismatch) {
          // Find whether another article in the same document matches the expected topic
          let bestCandidate: { label: string; score: number } | null = null;
          for (const candidateKey of artigoKeys) {
            if (candidateKey === targetArt.key) continue;
            const cand = structure.artigos[candidateKey];
            const score = termsToVerify.filter(
              (term) =>
                cand.tokens.has(term) || cand.tokens.has(stemToken(term))
            ).length;
            if (
              score >= (isExplicitDescription ? 1 : 2) &&
              (!bestCandidate || score > bestCandidate.score)
            ) {
              bestCandidate = { label: cand.label, score };
            }
          }

          const termosLabel = (
            cueDomainTerms.length > 0 ? cueDomainTerms : termsToVerify
          )
            .slice(0, 3)
            .join(', ');
          const targetSnippet = summarizeSnippet(targetTextForTopic, 90);

          pushCheck(
            {
              id: checkId,
              origemLocal,
              citacaoTexto: match[0],
              destinoLabel,
              status: 'incoerente',
              detalhe: `O trecho cita "${termosLabel}", mas o ${destinoLabel} trata de: "${targetSnippet}".`,
            },
            {
              id: `remissao-incoerente-${lineIdx + 1}-${mStart}`,
              severidade: 'alerta',
              regra: 'Art. 11, II, "c", da LC nº 95/1998 (Coerência de Remissão)',
              local: `${origemLocal} (Linha ${lineIdx + 1})`,
              descricao: `Possível incoerência na citação "${match[0]}": o contexto refere-se a "${termosLabel}", porém o ${destinoLabel} dispõe sobre "${targetSnippet}".`,
              sugestao: bestCandidate
                ? `Confira se a citação deveria apontar para o ${bestCandidate.label}, que aborda esse tema, ou adeque o texto da remissão.`
                : `Confirme se o dispositivo citado (${destinoLabel}) corresponde realmente à regra mencionada neste trecho.`,
            }
          );
          continue;
        }
      }

      pushCheck({
        id: checkId,
        origemLocal,
        citacaoTexto: match[0],
        destinoLabel,
        status: 'valida',
        detalhe: `Dispositivo localizado (${summarizeSnippet(targetTextForTopic, 75)}).`,
      });
    }

    // 2. Standalone internal § or Parágrafo único references (e.g., "nos termos do § 2º", "conforme parágrafo único")
    if (enclosingArt) {
      const standaloneParRegex =
        /\b(§\s*(\d+)[º°]?(?:-([A-Za-z]+))?|par[áa]grafo\s+[úu]nico)\b/gi;
      let pMatch: RegExpExecArray | null;
      while ((pMatch = standaloneParRegex.exec(line)) !== null) {
        const sStart = pMatch.index;
        const sEnd = sStart + pMatch[0].length;
        if (sStart < prefixLen) continue;
        if (overlapsConsumed(sStart, sEnd)) continue;
        if (isExternalStatuteReference(line, sStart, sEnd)) continue;

        consumedSpans.push([sStart, sEnd]);
        const checkId = `rem-par-${lineIdx + 1}-${sStart}`;

        if (/par[áa]grafo\s+[úu]nico/i.test(pMatch[1])) {
          if (!enclosingArt.hasParagrafoUnico) {
            pushCheck(
              {
                id: checkId,
                origemLocal,
                citacaoTexto: pMatch[0],
                destinoLabel: `Parágrafo único do ${enclosingArt.label}`,
                status: 'inexistente',
                detalhe: `O ${enclosingArt.label} não possui "Parágrafo único".`,
              },
              {
                id: `remissao-inexistente-parlocal-${lineIdx + 1}-${sStart}`,
                severidade: 'erro',
                regra: 'Art. 11, II, "c", da LC nº 95/1998',
                local: `${origemLocal} (Linha ${lineIdx + 1})`,
                descricao: `Citação a "parágrafo único" inexistente dentro do ${enclosingArt.label}.`,
                sugestao:
                  enclosingArt.numberedParagrafoCount > 0
                    ? `O ${enclosingArt.label} possui parágrafos numerados (§ 1º...); indique o número correto ou cite o artigo correspondente.`
                    : `Adicione o parágrafo único no ${enclosingArt.label} ou corrija o dispositivo citado.`,
              }
            );
          } else {
            pushCheck({
              id: checkId,
              origemLocal,
              citacaoTexto: pMatch[0],
              destinoLabel: `Parágrafo único do ${enclosingArt.label}`,
              status: 'valida',
              detalhe: 'Parágrafo único localizado no mesmo artigo.',
            });
          }
        } else if (pMatch[2]) {
          const pKey = makeArtKey(pMatch[2], pMatch[3]);
          if (ctx.parKey && ctx.parKey === pKey) {
            pushCheck(
              {
                id: checkId,
                origemLocal,
                citacaoTexto: pMatch[0],
                destinoLabel: `${pMatch[0]} do ${enclosingArt.label}`,
                status: 'circular',
                detalhe: `O ${pMatch[0]} cita a si mesmo.`,
              },
              {
                id: `remissao-circular-par-${lineIdx + 1}-${sStart}`,
                severidade: 'alerta',
                regra: 'Art. 11, I e II, da LC nº 95/1998',
                local: `${origemLocal} (Linha ${lineIdx + 1})`,
                descricao: `Autorremissão circular: o parágrafo cita a si próprio ("${pMatch[0]}").`,
                sugestao: `Use "deste parágrafo" ou indique o parágrafo ou artigo correto.`,
              }
            );
          } else if (!enclosingArt.paragrafos[pKey]) {
            pushCheck(
              {
                id: checkId,
                origemLocal,
                citacaoTexto: pMatch[0],
                destinoLabel: `${pMatch[0]} do ${enclosingArt.label}`,
                status: 'inexistente',
                detalhe: `O ${enclosingArt.label} não possui "${pMatch[0]}".`,
              },
              {
                id: `remissao-inexistente-parnum-${lineIdx + 1}-${sStart}`,
                severidade: 'erro',
                regra: 'Art. 11, II, "c", da LC nº 95/1998',
                local: `${origemLocal} (Linha ${lineIdx + 1})`,
                descricao: `Remissão a "${pMatch[0]}" inexistente no ${enclosingArt.label}.`,
                sugestao: `Verifique se o parágrafo citado pertence a outro artigo (ex.: "${pMatch[0]} do art. ...") ou ajuste a numeração.`,
              }
            );
          } else {
            pushCheck({
              id: checkId,
              origemLocal,
              citacaoTexto: pMatch[0],
              destinoLabel: `${pMatch[0]} do ${enclosingArt.label}`,
              status: 'valida',
              detalhe: `${pMatch[0]} localizado no mesmo artigo.`,
            });
          }
        }
      }

      // 2b. Standalone inciso reference (e.g., "inciso III", "inciso IV deste artigo")
      const standaloneIncRegex = /\binciso\s+([IVXLCDM]+)\b/gi;
      let iMatch: RegExpExecArray | null;
      while ((iMatch = standaloneIncRegex.exec(line)) !== null) {
        const iStart = iMatch.index;
        const iEnd = iStart + iMatch[0].length;
        if (iStart < prefixLen) continue;
        if (overlapsConsumed(iStart, iEnd)) continue;
        if (isExternalStatuteReference(line, iStart, iEnd)) continue;

        consumedSpans.push([iStart, iEnd]);
        const roman = iMatch[1].toUpperCase();
        const incPool =
          ctx.parKey && enclosingArt.paragrafos[ctx.parKey]
            ? enclosingArt.paragrafos[ctx.parKey].incisos
            : enclosingArt.incisos;
        const containerLabel =
          ctx.parKey && enclosingArt.paragrafos[ctx.parKey]
            ? `${enclosingArt.paragrafos[ctx.parKey].label} do ${enclosingArt.label}`
            : enclosingArt.label;
        const checkId = `rem-inc-${lineIdx + 1}-${iStart}`;

        if (ctx.incRoman && ctx.incRoman === roman) {
          pushCheck(
            {
              id: checkId,
              origemLocal,
              citacaoTexto: iMatch[0],
              destinoLabel: `inciso ${roman} (${containerLabel})`,
              status: 'circular',
              detalhe: `O inciso ${roman} faz referência a si próprio.`,
            },
            {
              id: `remissao-circular-inc-${lineIdx + 1}-${iStart}`,
              severidade: 'alerta',
              regra: 'Art. 11, II, "c", da LC nº 95/1998',
              local: `${origemLocal} (Linha ${lineIdx + 1})`,
              descricao: `Autorremissão no inciso ${roman}: o dispositivo cita a si mesmo.`,
              sugestao: `Use "deste inciso" ou aponte para o inciso ou artigo correto.`,
            }
          );
        } else if (!incPool[roman]) {
          const available = Object.keys(incPool);
          pushCheck(
            {
              id: checkId,
              origemLocal,
              citacaoTexto: iMatch[0],
              destinoLabel: `inciso ${roman} (${containerLabel})`,
              status: 'inexistente',
              detalhe:
                available.length > 0
                  ? `O ${containerLabel} possui apenas os incisos ${available.join(', ')}.`
                  : `O ${containerLabel} não possui incisos.`,
            },
            {
              id: `remissao-inexistente-inclocal-${lineIdx + 1}-${iStart}`,
              severidade: 'erro',
              regra: 'Art. 11, II, "c", da LC nº 95/1998',
              local: `${origemLocal} (Linha ${lineIdx + 1})`,
              descricao: `Citação a "${iMatch[0]}" inexistente no ${containerLabel}.`,
              sugestao:
                available.length > 0
                  ? `Ajuste o inciso citado (disponíveis: ${available.join(', ')}) ou explicite o artigo a que ele pertence.`
                  : `O ${containerLabel} não contém incisos; explicite o artigo correto (ex.: "inciso ${roman} do art. ...").`,
            }
          );
        } else {
          pushCheck({
            id: checkId,
            origemLocal,
            citacaoTexto: iMatch[0],
            destinoLabel: `inciso ${roman} (${containerLabel})`,
            status: 'valida',
            detalhe: `Inciso ${roman} localizado no ${containerLabel}.`,
          });
        }
      }
    }

    // 3. References to Capítulo / Título
    const divRegex = /\b(Cap[íi]tulo|T[íi]tulo)\s+([IVXLCDM]+)\b/gi;
    let dMatch: RegExpExecArray | null;
    while ((dMatch = divRegex.exec(line)) !== null) {
      const dStart = dMatch.index;
      const dEnd = dStart + dMatch[0].length;
      if (dStart < prefixLen) continue;
      if (isExternalStatuteReference(line, dStart, dEnd)) continue;

      const isTitulo = /^t/i.test(dMatch[1]);
      const roman = dMatch[2].toUpperCase();
      const exists = isTitulo
        ? structure.titulos.has(roman)
        : structure.capitulos.has(roman);
      const label = `${isTitulo ? 'Título' : 'Capítulo'} ${roman}`;
      const checkId = `rem-div-${lineIdx + 1}-${dStart}`;

      if (!exists) {
        pushCheck(
          {
            id: checkId,
            origemLocal,
            citacaoTexto: dMatch[0],
            destinoLabel: label,
            status: 'inexistente',
            detalhe: `O ${label} citado não foi encontrado na estrutura da norma.`,
          },
          {
            id: `remissao-inexistente-div-${lineIdx + 1}-${dStart}`,
            severidade: 'erro',
            regra: 'Art. 11, II, "c", da LC nº 95/1998',
            local: `${origemLocal} (Linha ${lineIdx + 1})`,
            descricao: `Citação a divisão estrutural inexistente: "${dMatch[0]}".`,
            sugestao: `Confira a numeração romana dos ${isTitulo ? 'Títulos' : 'Capítulos'} existentes no texto.`,
          }
        );
      } else {
        pushCheck({
          id: checkId,
          origemLocal,
          citacaoTexto: dMatch[0],
          destinoLabel: label,
          status: 'valida',
          detalhe: `${label} localizado na estrutura da norma.`,
        });
      }
    }
  });

  const totalCitacoes = items.length;
  const totalValidas = items.filter((i) => i.status === 'valida').length;
  const totalInexistentes = items.filter(
    (i) => i.status === 'inexistente'
  ).length;
  const totalIncoerentes = items.filter(
    (i) => i.status === 'incoerente' || i.status === 'circular'
  ).length;

  return {
    findings,
    items,
    totalCitacoes,
    totalValidas,
    totalInexistentes,
    totalIncoerentes,
  };
}
