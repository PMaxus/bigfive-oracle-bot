// Big Five Oracle - Main workflow, code node "PDF normalizer".
// Parses the Big Five result PDF (exported from the Big Five test site) into a
// unified JSON: 5 domains x 6 facets, each with score and level.

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(text) {
  return String(text || '')
    .replace(/\r/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanParagraph(text) {
  return String(text || '')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line)
    .filter(line => !/^Read less$/i.test(line))
    .filter(line => !/^https?:\/\//i.test(line))
    .filter(line => !/^\d{1,2}\.\d{2}\.\d{4},\s*\d{1,2}:\d{2}/.test(line))
    .filter(line => !/^Р”РѕРјР°С€РЅСЏСЏ СЃС‚СЂР°РЅРёС†Р°\b/i.test(line))
    .filter(line => !/^Р РµР·СѓР»СЊС‚Р°С‚С‹\b/i.test(line))
    .filter(line => !/^РЎСЂР°РІРЅРёС‚СЊ\b/i.test(line))
    .filter(line => !/^РЎС‚Р°С‚СЊСЏ\b/i.test(line))
    .filter(line => !/^Рћ РЅР°СЃ\b/i.test(line))
    .filter(line => !/^Russian$/i.test(line))
    .filter(line => !/^FAQ$/i.test(line))
    .filter(line => !/^В©/i.test(line))
    .filter(line => !/^\d+\s*\/\s*\d+$/.test(line))
    .filter(line => !/^[\d\s]+$/.test(line))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const DOMAIN_CONFIG = [
  {
    index: 1,
    title: 'РќРµР№СЂРѕС‚РёР·Рј',
    anchor: 'РќРµР№СЂРѕС‚РёР·Рј РѕРїСЂРµРґРµР»СЏРµС‚',
    facets: [
      'РўСЂРµРІРѕР¶РЅРѕСЃС‚СЊ',
      'Р“РЅРµРІ',
      'Р”РµРїСЂРµСЃСЃРёСЏ',
      'Р—Р°СЃС‚РµРЅС‡РёРІРѕСЃС‚СЊ',
      'РќРµСѓРјРµСЂРµРЅРЅРѕСЃС‚СЊ',
      'РЈСЏР·РІРёРјРѕСЃС‚СЊ',
    ],
  },
  {
    index: 2,
    title: 'Р­РєСЃС‚СЂР°РІРµСЂСЃРёСЏ',
    anchor: 'Р­РєСЃС‚СЂР°РІРµСЂСЃРёСЏ С…Р°СЂР°РєС‚РµСЂРёР·СѓРµС‚',
    facets: [
      'Р”СЂСѓР¶РµР»СЋР±РёРµ',
      'РћР±С‰РёС‚РµР»СЊРЅРѕСЃС‚СЊ',
      'РќР°РїРѕСЂРёСЃС‚РѕСЃС‚СЊ',
      'РЈСЂРѕРІРµРЅСЊ Р°РєС‚РёРІРЅРѕСЃС‚Рё',
      'РЎС‚СЂРµРјР»РµРЅРёРµ Рє РІРѕСЃС…РёС‰РµРЅРёСЋ',
      'Р‘РѕРґСЂРѕСЃС‚СЊ',
    ],
  },
  {
    index: 3,
    title: 'РћС‚РєСЂС‹С‚РѕСЃС‚СЊ РѕРїС‹С‚Сѓ',
    anchor: 'РћС‚РєСЂС‹С‚РѕСЃС‚СЊ РѕРїС‹С‚Сѓ РѕРїРёСЃС‹РІР°РµС‚',
    facets: [
      'Р’РѕРѕР±СЂР°Р¶РµРЅРёРµ',
      'РРЅС‚РµСЂРµСЃ Рє РёСЃРєСѓСЃСЃС‚РІСѓ',
      'Р­РјРѕС†РёРѕРЅР°Р»СЊРЅРѕСЃС‚СЊ',
      'РђРІР°РЅС‚СЋСЂРёР·Рј',
      'РРЅС‚РµР»Р»РµРєС‚',
      'Р›РёР±РµСЂР°Р»РёР·Рј',
    ],
  },
  {
    index: 4,
    title: 'Р”РѕР±СЂРѕР¶РµР»Р°С‚РµР»СЊРЅРѕСЃС‚СЊ',
    anchor: 'Р”РѕР±СЂРѕР¶РµР»Р°С‚РµР»СЊРЅРѕСЃС‚СЊ РѕС‚СЂР°Р¶Р°РµС‚',
    facets: [
      'Р”РѕРІРµСЂРёРµ',
      'РСЃРєСЂРµРЅРЅРѕСЃС‚СЊ',
      'РђР»СЊС‚СЂСѓРёР·Рј',
      'РЎРѕС‚СЂСѓРґРЅРёС‡РµСЃС‚РІРѕ',
      'РЎРєСЂРѕРјРЅРѕСЃС‚СЊ',
      'РЎРѕС‡СѓРІСЃС‚РІРёРµ',
    ],
  },
  {
    index: 5,
    title: 'Р Р°СЃСЃСѓРґРёС‚РµР»СЊРЅРѕСЃС‚СЊ',
    anchor: 'Р Р°СЃСЃСѓРґРёС‚РµР»СЊРЅРѕСЃС‚СЊ РѕРїСЂРµРґРµР»СЏРµС‚',
    facets: [
      'РЈРІРµСЂРµРЅРЅРѕСЃС‚СЊ РІ СЃРµР±Рµ',
      'РџРѕСЂСЏРґРѕС‡РЅРѕСЃС‚СЊ',
      'Р§СѓРІСЃС‚РІРѕ РґРѕР»РіР°',
      'РЎС‚СЂРµРјР»РµРЅРёРµ Рє РґРѕСЃС‚РёР¶РµРЅРёСЏРј',
      'РЎР°РјРѕРґРёСЃС†РёРїР»РёРЅР°',
      'РћСЃС‚РѕСЂРѕР¶РЅРѕСЃС‚СЊ',
    ],
  },
];

function extractResultMeta(text) {
  const normalized = normalizeText(text);

  const urlMatch = normalized.match(/https?:\/\/bigfive-site\.com\/ru\/result\/([a-f0-9]{24})/i);
  if (urlMatch) {
    return {
      result_id: urlMatch[1],
      result_url: urlMatch[0],
    };
  }

  const saveIdBlockMatch = normalized.match(
    /РЎРѕС…СЂР°РЅРёС‚Рµ СЌС‚РѕС‚ ID[\s\S]{0,200}?\n([a-f0-9]{24})\b/i
  );
  if (saveIdBlockMatch) {
    const result_id = saveIdBlockMatch[1];
    return {
      result_id,
      result_url: `https://bigfive-site.com/ru/result/${result_id}`,
    };
  }

  const genericMatch = normalized.match(/\b([a-f0-9]{24})\b/i);
  if (genericMatch) {
    const result_id = genericMatch[1];
    return {
      result_id,
      result_url: `https://bigfive-site.com/ru/result/${result_id}`,
    };
  }

  return {
    result_id: null,
    result_url: null,
  };
}

function findDomainSections(text) {
  const starts = DOMAIN_CONFIG
    .map(domain => {
      const re = new RegExp(
        `(?:^|\\n)\\s*${escapeRegex(domain.title)}\\s*(?:\\n|$)[\\s\\S]{0,200}?${escapeRegex(domain.anchor)}`,
        'i'
      );
      const match = re.exec(text);
      return match ? { title: domain.title, start: match.index } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);

  const sections = new Map();

  for (let i = 0; i < starts.length; i++) {
    const current = starts[i];
    const next = starts[i + 1];
    const end = next ? next.start : text.length;
    sections.set(current.title, text.slice(current.start, end));
  }

  return sections;
}

function parseFacet(sectionText, facetTitle, facetIndex) {
  const re = new RegExp(
    `(?:^|\\n)\\s*${escapeRegex(facetTitle)}\\s*(?:\\n|$)[\\s\\S]{0,600}?Р‘Р°Р»Р»С‹:\\s*(\\d+)\\s*\\((high|low|neutral)\\)`,
    'i'
  );

  const match = re.exec(sectionText);
  if (!match) return null;

  const score = Number(match[1]);
  const level = String(match[2]).toLowerCase();

  return {
    index: facetIndex,
    title: facetTitle,
    score,
    level,
    raw_score_text: `Р‘Р°Р»Р»С‹: ${score} (${level})`,
  };
}

function parseResultText(sectionText, firstFacetTitle) {
  const firstFacetRe = new RegExp(
    `(?:^|\\n)\\s*${escapeRegex(firstFacetTitle)}\\s*(?:\\n|$)`,
    'i'
  );
  const firstFacetMatch = firstFacetRe.exec(sectionText);
  const firstFacetIndex = firstFacetMatch ? firstFacetMatch.index : sectionText.length;

  const yourIndex = sectionText.indexOf('Р’Р°С€ ');
  if (yourIndex === -1) return '';

  const raw = sectionText.slice(yourIndex, firstFacetIndex);
  return cleanParagraph(raw);
}

function parseBigFivePdfText(text) {
  const normalized = normalizeText(text);
  const resultMeta = extractResultMeta(normalized);
  const sections = findDomainSections(normalized);

  const domains = DOMAIN_CONFIG
    .map(domain => {
      const sectionText = sections.get(domain.title) || '';

      const facets = domain.facets
        .map((facetTitle, idx) => parseFacet(sectionText, facetTitle, idx + 1))
        .filter(Boolean);

      if (!facets.length) return null;

      const score = facets.reduce((sum, facet) => sum + facet.score, 0);
      const result_text = parseResultText(sectionText, domain.facets[0]);

      return {
        index: domain.index,
        title: domain.title,
        score,
        result_text,
        facets,
      };
    })
    .filter(Boolean);

  return {
    domains,
    meta: {
      result_id: resultMeta.result_id,
      result_url: resultMeta.result_url,
      domain_count: domains.length,
      facets_per_domain: domains[0]?.facets?.length || 0,
      total_facet_count: domains.reduce((sum, domain) => sum + domain.facets.length, 0),
    },
  };
}

return $input.all().map(item => {
  const text = item.json.text || '';
  return {
    json: parseBigFivePdfText(text),
  };
});
