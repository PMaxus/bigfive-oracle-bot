// Big Five Oracle - Main workflow, code node "HTML normalizer".
// Parses the result page (fetched by ID from the Big Five test site) into the
// same unified JSON shape. The Pairing workflow uses an identical node.

const inputItem = $input.first();

if (!inputItem) {
  throw new Error('РќР° РІС…РѕРґ Code node РЅРёС‡РµРіРѕ РЅРµ РїСЂРёС€Р»Рѕ.');
}

const {
  domain_titles,
  domain_result_texts,
  facet_titles,
  facet_scores,
  result_url,
  result_id,
} = inputItem.json;

const DOMAINS_EXPECTED = 5;
const FACETS_PER_DOMAIN = 6;

function ensureArray(value, fieldName) {
  if (!Array.isArray(value)) {
    throw new Error(`РџРѕР»Рµ "${fieldName}" РґРѕР»Р¶РЅРѕ Р±С‹С‚СЊ РјР°СЃСЃРёРІРѕРј.`);
  }
  return value;
}

function cleanText(value) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractResultMeta(rawUrl, rawId) {
  const url = cleanText(rawUrl || '');
  const idFromField = cleanText(rawId || '');

  const idFromUrlMatch = url.match(/\/result\/([a-f0-9]{24})\/?$/i);
  const idFromUrl = idFromUrlMatch ? idFromUrlMatch[1] : '';

  const finalId = idFromField || idFromUrl || null;
  const finalUrl = url || (finalId ? `https://bigfive-site.com/ru/result/${finalId}` : null);

  return {
    result_id: finalId,
    result_url: finalUrl,
  };
}

function parseFacetScore(rawValue) {
  const raw = cleanText(rawValue);

  // РџСЂРёРјРµСЂС‹:
  // "Р‘Р°Р»Р»С‹: 17 (high)"
  // "17 (high)"
  // "17"
  const match =
    raw.match(/(\d+)\s*\(\s*([^)]+)\s*\)/) ||
    raw.match(/(\d+)/);

  if (!match) {
    throw new Error(`РќРµ СѓРґР°Р»РѕСЃСЊ РёР·РІР»РµС‡СЊ Р±Р°Р»Р» РёР· СЃС‚СЂРѕРєРё: "${raw}"`);
  }

  return {
    score: Number(match[1]),
    level: match[2] ? cleanText(match[2]).toLowerCase() : null,
    raw,
  };
}

const domains = ensureArray(domain_titles, 'domain_titles').map(cleanText);
const domainTexts = ensureArray(domain_result_texts, 'domain_result_texts').map(cleanText);
const facets = ensureArray(facet_titles, 'facet_titles').map(cleanText);
const facetScoreRows = ensureArray(facet_scores, 'facet_scores');

if (domains.length !== domainTexts.length) {
  throw new Error(
    `РљРѕР»РёС‡РµСЃС‚РІРѕ domain_titles (${domains.length}) РЅРµ СЃРѕРІРїР°РґР°РµС‚ СЃ РєРѕР»РёС‡РµСЃС‚РІРѕРј domain_result_texts (${domainTexts.length}).`
  );
}

if (domains.length !== DOMAINS_EXPECTED) {
  throw new Error(
    `РћР¶РёРґР°Р»РѕСЃСЊ ${DOMAINS_EXPECTED} РґРѕРјРµРЅРѕРІ, РЅРѕ РїРѕР»СѓС‡РµРЅРѕ ${domains.length}.`
  );
}

if (facets.length !== facetScoreRows.length) {
  throw new Error(
    `РљРѕР»РёС‡РµСЃС‚РІРѕ facet_titles (${facets.length}) РЅРµ СЃРѕРІРїР°РґР°РµС‚ СЃ РєРѕР»РёС‡РµСЃС‚РІРѕРј facet_scores (${facetScoreRows.length}).`
  );
}

if (facets.length !== domains.length * FACETS_PER_DOMAIN) {
  throw new Error(
    `РћР¶РёРґР°Р»РѕСЃСЊ ${domains.length * FACETS_PER_DOMAIN} РїРѕРґРґРѕРјРµРЅРѕРІ, РЅРѕ РїРѕР»СѓС‡РµРЅРѕ ${facets.length}.`
  );
}

const metaResult = extractResultMeta(result_url, result_id);

const result = domains.map((domainTitle, domainIndex) => {
  const start = domainIndex * FACETS_PER_DOMAIN;
  const end = start + FACETS_PER_DOMAIN;

  const domainFacets = facets.slice(start, end).map((facetTitle, facetIndex) => {
    const parsed = parseFacetScore(facetScoreRows[start + facetIndex]);

    return {
      index: facetIndex + 1,
      title: facetTitle,
      score: parsed.score,
      level: parsed.level,
      raw_score_text: parsed.raw,
    };
  });

  const domainScore = domainFacets.reduce((sum, facet) => sum + facet.score, 0);

  return {
    index: domainIndex + 1,
    title: domainTitle,
    score: domainScore,
    result_text: domainTexts[domainIndex],
    facets: domainFacets,
  };
});

return [
  {
    json: {
      domains: result,
      meta: {
        result_id: metaResult.result_id,
        result_url: metaResult.result_url,
        domain_count: result.length,
        facets_per_domain: FACETS_PER_DOMAIN,
        total_facet_count: facets.length,
      },
    },
  },
];
