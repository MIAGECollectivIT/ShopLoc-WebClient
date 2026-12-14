const FORBIDDEN_TAGS = ['script', 'iframe', 'object', 'embed', 'form', 'style', 'link', 'meta'];

/**
 * Sanitizes HTML strings before rendering via dangerouslySetInnerHTML by stripping
 * dangerous tags, inline event handlers (on*), and javascript:/data: URLs.
 */
export function sanitizeCampaignHtml(rawHtml: string): string {
  if (!rawHtml) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return rawHtml
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/\son\w+="[^"]*"/gi, '')
      .replace(/\son\w+='[^']*'/gi, '');
  }

  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  for (const tag of FORBIDDEN_TAGS) {
    for (const el of Array.from(doc.body.querySelectorAll(tag))) {
      el.remove();
    }
  }

  for (const el of Array.from(doc.body.querySelectorAll('*'))) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === 'href' || name === 'src') &&
        (val.startsWith('javascript:') || val.startsWith('data:'))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  }

  return doc.body.innerHTML;
}
