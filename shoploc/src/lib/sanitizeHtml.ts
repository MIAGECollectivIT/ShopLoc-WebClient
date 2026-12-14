const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'a',
  'div',
  'span',
  'blockquote',
  'hr',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
]);

const DROP_WITH_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'template',
  'noscript',
  'form',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'width',
  'height',
  'style',
  'class',
]);

const ALLOWED_CSS_PROPERTIES = new Set([
  'color',
  'background',
  'background-color',
  'margin',
  'margin-top',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'padding',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'border',
  'border-top',
  'border-bottom',
  'border-left',
  'border-right',
  'border-radius',
  'font-size',
  'font-weight',
  'font-family',
  'line-height',
  'text-align',
  'text-decoration',
  'display',
  'max-width',
  'width',
  'height',
  'vertical-align',
]);

const DANGEROUS_CSS_VALUE_PATTERN =
  /(url\s*\(|expression\s*\(|javascript:|vbscript:|@import|behavior\s*:|-moz-binding)/i;

function isAllowedUrl(rawUrl: string, allowMailto: boolean): boolean {
  // Strip ASCII control characters and whitespace that browsers may ignore in URL schemes
  const cleaned = rawUrl.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (cleaned === '{{unsubscribeurl}}') {
    return true;
  }
  return (
    cleaned.startsWith('https://') ||
    cleaned.startsWith('http://') ||
    (allowMailto && cleaned.startsWith('mailto:')) ||
    cleaned.startsWith('#') ||
    cleaned.startsWith('/')
  );
}

function sanitizeInlineStyle(rawStyle: string): string {
  const safeDeclarations: string[] = [];
  for (const declaration of rawStyle.split(';')) {
    const colonIdx = declaration.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = declaration.slice(0, colonIdx).trim().toLowerCase();
    const val = declaration.slice(colonIdx + 1).trim();
    if (!prop || !val) continue;
    if (!ALLOWED_CSS_PROPERTIES.has(prop)) continue;
    if (DANGEROUS_CSS_VALUE_PATTERN.test(val)) continue;
    safeDeclarations.push(`${prop}:${val}`);
  }
  return safeDeclarations.join(';');
}

function sanitizeNodeTree(root: Element): void {
  const children = Array.from(root.children);
  for (const el of children) {
    const tag = el.tagName.toLowerCase();
    if (DROP_WITH_CONTENT_TAGS.has(tag)) {
      el.remove();
      continue;
    }

    sanitizeNodeTree(el);

    if (!ALLOWED_TAGS.has(tag)) {
      el.replaceWith(...Array.from(el.childNodes));
      continue;
    }

    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (!ALLOWED_ATTRIBUTES.has(name)) {
        el.removeAttribute(attr.name);
        continue;
      }

      if (name === 'href') {
        if (!isAllowedUrl(attr.value, true)) {
          el.removeAttribute(attr.name);
        }
        continue;
      }

      if (name === 'src') {
        if (!isAllowedUrl(attr.value, false)) {
          el.removeAttribute(attr.name);
        }
        continue;
      }

      if (name === 'style') {
        const safeStyle = sanitizeInlineStyle(attr.value);
        if (safeStyle) {
          el.setAttribute('style', safeStyle);
        } else {
          el.removeAttribute('style');
        }
      }
    }

    if (tag === 'a' && el.getAttribute('target') === '_blank') {
      el.setAttribute('rel', 'noopener noreferrer');
    }
  }
}

/**
 * Sanitizes HTML strings before rendering via dangerouslySetInnerHTML or innerHTML
 * using a strict tag/attribute/CSS allowlist and protocol validation.
 */
export function sanitizeCampaignHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    // Fail-closed on SSR if DOMParser is unavailable
    return rawHtml
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]*>/g, '');
  }

  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  sanitizeNodeTree(doc.body);
  return doc.body.innerHTML;
}
