export function siteName(url) {
  try {
    const parsed = new URL(url);
    return parsed.hostname || parsed.protocol;
  } catch {
    return "Other addresses";
  }
}

// Each entry is one unique URL, not one visit. Subdomains stay separate.
export function summarizeHistory(entries) {
  const counts = new Map();
  for (const entry of entries) {
    const site = siteName(entry.url);
    counts.set(site, (counts.get(site) || 0) + 1);
  }
  const sites = [...counts].map(([site, count]) => ({
    site, count, percent: count / entries.length * 100,
  })).sort((a, b) => b.count - a.count || a.site.localeCompare(b.site));
  return { pages: entries.length, siteCount: sites.length, sites };
}

export function historyPage(entries, requestedPage, pageSize = 50) {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error("Invalid page size");
  const pages = Math.max(1, Math.ceil(entries.length / pageSize));
  const page = Math.min(pages - 1, Math.max(0, Math.trunc(requestedPage) || 0));
  const start = page * pageSize;
  return { page, pages, start, end: Math.min(start + pageSize, entries.length),
    entries: entries.slice(start, start + pageSize) };
}
