/**
 * @typedef {{url: string, title?: string, lastVisitTime?: number}} HistoryEntry
 * @typedef {{search(text: string): Promise<HistoryEntry[]>,
 *   deleteUrl(url: string): Promise<void>}} HistoryRepository
 */

export class HistoryCleaner {
  #repository;
  #matches = [];
  #busy = false;

  /** @param {HistoryRepository} repository */
  constructor(repository) {
    this.#repository = repository;
  }

  clear() {
    if (this.#busy) throw new Error("Wait for the current operation to finish.");
    this.#matches = [];
  }

  async search(query) {
    if (this.#busy) throw new Error("Wait for the current operation to finish.");
    this.#matches = [];
    const text = query.trim();
    if (!text) throw new Error("Enter a keyword or part of a URL.");
    this.#busy = true;
    try {
      const entries = await this.#repository.search(text);
      this.#matches = [...new Map(entries
        .filter(entry => typeof entry.url === "string" && entry.url.length > 0)
        .map(entry => [entry.url, { ...entry }])).values()];
      return this.#matches.map(entry => ({ ...entry }));
    } finally {
      this.#busy = false;
    }
  }

  // Delete only the snapshot the user previewed, without running a fresh query.
  async removeMatches(onProgress = () => {}) {
    return this.removeUrls(this.#matches.map(entry => entry.url), onProgress);
  }

  async removeUrls(urls, onProgress = () => {}) {
    if (this.#busy) throw new Error("Wait for the current operation to finish.");
    const requested = new Set(urls);
    const known = new Set(this.#matches.map(entry => entry.url));
    if ([...requested].some(url => !known.has(url))) throw new Error("This URL is not in the search results.");
    if (!this.#matches.length) throw new Error("Search first.");
    if (!requested.size) throw new Error("Select pages to delete.");
    this.#busy = true;
    const snapshot = this.#matches.filter(entry => requested.has(entry.url));
    const failed = [];
    let deleted = 0;
    try {
      for (const entry of snapshot) {
        try {
          await this.#repository.deleteUrl(entry.url);
          deleted++;
        } catch {
          failed.push(entry);
        }
        // UI notification must not interrupt the deletion lifecycle.
        try {
          onProgress({ processed: deleted + failed.length, total: snapshot.length });
        } catch { /* The results remain available even if rendering fails. */ }
      }
      const failedUrls = new Set(failed.map(entry => entry.url));
      this.#matches = this.#matches.filter(entry => !requested.has(entry.url) || failedUrls.has(entry.url));
      return { deleted, failed: failed.map(entry => ({ ...entry })), remaining: this.#matches.map(entry => ({ ...entry })) };
    } finally {
      this.#busy = false;
    }
  }
}
