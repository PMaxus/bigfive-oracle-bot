// Big Five Oracle - Main workflow, code node "Code in JavaScript1".
// Splits a long HTML message into Telegram-sized chunks (<= ~3800 visible chars)
// without breaking HTML tags: open tags are closed and re-opened across chunks.

const MAX_VISIBLE = 3800;

// РџС‹С‚Р°РµРјСЃСЏ СѓРЅРёРІРµСЂСЃР°Р»СЊРЅРѕ РґРѕСЃС‚Р°С‚СЊ С‚РµРєСЃС‚ РёР· item.json
function getSourceText(item, index) {
  const json = item.json ?? {};

  // 1. РЎР°РјС‹Рµ РѕР¶РёРґР°РµРјС‹Рµ РїРѕР»СЏ
  const preferredFields = [
    'text',
    'content',
    'message',
    'section',
    'value.sections',
  ];

  for (const field of preferredFields) {
    if (typeof json[field] === 'string' && json[field].trim()) {
      return json[field];
    }
  }

  // 2. Р•СЃР»Рё РїСЂРёС€С‘Р» РѕР±СЉРµРєС‚ value СЃ section_1 / section_2 / ...
  if (json.value && typeof json.value === 'object' && !Array.isArray(json.value)) {
    const sectionKeys = Object.keys(json.value)
      .filter(key => /^section_\d+$/.test(key))
      .sort((a, b) => {
        const na = Number(a.replace('section_', ''));
        const nb = Number(b.replace('section_', ''));
        return na - nb;
      });

    if (sectionKeys.length === 1) {
      const value = json.value[sectionKeys[0]];
      if (typeof value === 'string' && value.trim()) {
        return value;
      }
    }
  }

  // 3. Р•СЃР»Рё РІ item С‚РѕР»СЊРєРѕ РѕРґРЅРѕ РЅРµРїСѓСЃС‚РѕРµ СЃС‚СЂРѕРєРѕРІРѕРµ РїРѕР»Рµ вЂ” Р±РµСЂС‘Рј РµРіРѕ
  const stringFields = Object.entries(json)
    .filter(([_, value]) => typeof value === 'string' && value.trim());

  if (stringFields.length === 1) {
    return stringFields[0][1];
  }

  throw new Error(
    `Item ${index}: РЅРµ СѓРґР°Р»РѕСЃСЊ РѕРґРЅРѕР·РЅР°С‡РЅРѕ РѕРїСЂРµРґРµР»РёС‚СЊ С‚РµРєСЃС‚РѕРІРѕРµ РїРѕР»Рµ РґР»СЏ СЃРїР»РёС‚С‚РµСЂР°`
  );
}

function parseTag(tag) {
  const closeMatch = tag.match(/^<\s*\/\s*([a-zA-Z0-9:-]+)\s*>$/);
  if (closeMatch) {
    return { type: 'close', name: closeMatch[1].toLowerCase() };
  }

  const openMatch = tag.match(/^<\s*([a-zA-Z0-9:-]+)(\s[^>]*)?>$/);
  if (!openMatch) {
    return { type: 'other' };
  }

  const name = openMatch[1].toLowerCase();
  const selfClosing =
    /\/\s*>$/.test(tag) ||
    ['br', 'hr', 'img', 'input', 'meta', 'link'].includes(name);

  if (selfClosing) {
    return { type: 'self', name };
  }

  return {
    type: 'open',
    name,
    openTag: tag,
  };
}

function closeTags(stack) {
  return stack
    .slice()
    .reverse()
    .map(tag => `</${tag.name}>`)
    .join('');
}

function reopenTags(stack) {
  return stack.map(tag => tag.openTag).join('');
}

function splitHtmlTokens(html) {
  const regex = /(<[^>]+>|&[a-zA-Z0-9#]+;)/g;
  const tokens = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        value: html.slice(lastIndex, match.index),
      });
    }

    const value = match[0];

    if (value.startsWith('<')) {
      tokens.push({ type: 'tag', value });
    } else {
      tokens.push({ type: 'entity', value });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < html.length) {
    tokens.push({
      type: 'text',
      value: html.slice(lastIndex),
    });
  }

  return tokens;
}

function findBestCut(text, limit) {
  if (text.length <= limit) return text.length;

  const slice = text.slice(0, limit);

  const rules = [
    '\n\n',
    '\n',
    '. ',
    '! ',
    '? ',
    '; ',
    ': ',
    ', ',
    ' ',
  ];

  const minPos = Math.floor(limit * 0.55);

  for (const sep of rules) {
    const idx = slice.lastIndexOf(sep);
    if (idx >= minPos) {
      return idx + sep.length;
    }
  }

  return limit;
}

function splitPlainTextNicely(text, limit) {
  const parts = [];
  let rest = text;

  while (rest.length > limit) {
    const cut = findBestCut(rest, limit);
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }

  if (rest.length > 0) {
    parts.push(rest);
  }

  return parts;
}

function splitOneHtmlMessage(html, limit) {
  const tokens = splitHtmlTokens(html);
  const result = [];

  let current = '';
  let visible = 0;
  const openTags = [];

  function flushChunk() {
    if (visible === 0) return;

    result.push(current + closeTags(openTags));
    current = reopenTags(openTags);
    visible = 0;
  }

  for (const token of tokens) {
    if (token.type === 'tag') {
      current += token.value;

      const info = parseTag(token.value);

      if (info.type === 'open') {
        openTags.push({
          name: info.name,
          openTag: info.openTag,
        });
      } else if (info.type === 'close') {
        for (let i = openTags.length - 1; i >= 0; i--) {
          if (openTags[i].name === info.name) {
            openTags.splice(i, 1);
            break;
          }
        }
      }

      continue;
    }

    if (token.type === 'entity') {
      if (visible + 1 > limit) {
        flushChunk();
      }

      current += token.value;
      visible += 1;
      continue;
    }

    const pieces = splitPlainTextNicely(token.value, limit);

    for (const piece of pieces) {
      if (piece.length > limit) {
        throw new Error('Р’РЅСѓС‚СЂРµРЅРЅСЏСЏ РѕС€РёР±РєР° СЃРїР»РёС‚С‚РµСЂР°: РєСѓСЃРѕРє С‚РµРєСЃС‚Р° РґР»РёРЅРЅРµРµ Р»РёРјРёС‚Р°');
      }

      if (visible > 0 && visible + piece.length > limit) {
        flushChunk();
      }

      current += piece;
      visible += piece.length;

      if (visible === limit) {
        flushChunk();
      }
    }
  }

  if (visible > 0) {
    result.push(current + closeTags(openTags));
  }

  return result;
}

const output = [];

$input.all().forEach((item, index) => {
  const sourceText = getSourceText(item, index);
  const parts = splitOneHtmlMessage(sourceText, MAX_VISIBLE);

  for (const part of parts) {
    output.push({
      json: {
        text: part,
      },
    });
  }
});

return output;
