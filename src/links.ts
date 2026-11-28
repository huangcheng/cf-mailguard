const MAX_LINKS = 20;
const MAX_LINK_LENGTH = 300;
const TRAILING_PUNCTUATION = /[.,;:!?)\]}>'"]+$/;
const PLAIN_URL = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const ANCHOR = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi;
const DOMAIN_IN_TEXT = /\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i;

function cleanUrl(raw: string): URL | undefined {
  const trimmed = raw
    .trim()
    .replace(/&amp;/gi, "&")
    .replace(TRAILING_PUNCTUATION, "");
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url;
  } catch {
    return undefined;
  }
}

function registrableLabels(host: string): string {
  return host.toLowerCase().split(".").slice(-2).join(".");
}

function visibleDomain(html: string): string | undefined {
  const visible = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return DOMAIN_IN_TEXT.exec(visible)?.[1];
}

/**
 * URLs found in the plain-text body, plus anchors from the HTML part. An anchor
 * whose visible text names a different site than its href is annotated, since
 * that display/target mismatch is a common phishing pattern.
 */
export function extractLinks(text: string, html?: string): string[] {
  const out: string[] = [];
  const seenUrls = new Set<string>();

  const add = (entry: string, url: string): void => {
    if (out.length >= MAX_LINKS || seenUrls.has(url)) return;
    seenUrls.add(url);
    out.push(entry.slice(0, MAX_LINK_LENGTH));
  };

  if (html) {
    for (const match of html.matchAll(ANCHOR)) {
      const url = cleanUrl(match[1] ?? "");
      if (!url) continue;
      const href = url.href;
      const shown = visibleDomain(match[2] ?? "");
      const mismatch =
        shown !== undefined &&
        registrableLabels(shown) !== registrableLabels(url.hostname);
      add(mismatch ? `${href} [shown as ${shown}]` : href, href);
    }
  }

  for (const match of text.matchAll(PLAIN_URL)) {
    const url = cleanUrl(match[0]);
    if (url) add(url.href, url.href);
  }

  return out;
}
