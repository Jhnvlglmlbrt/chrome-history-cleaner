// The adapter owns Chrome-specific options; service code only knows the port.
export class ChromeHistory {
  constructor(api) {
    this.api = api;
  }

  search(text) {
    return this.api.search({
      text,
      startTime: 0,
      // Chrome defaults to 100 entries and the last 24 hours.
      maxResults: 2147483647,
    });
  }

  deleteUrl(url) {
    return this.api.deleteUrl({ url });
  }
}
