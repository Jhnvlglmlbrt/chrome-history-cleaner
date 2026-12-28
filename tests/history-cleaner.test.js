import test from "node:test";
import assert from "node:assert/strict";
import { HistoryCleaner } from "../internal/service/history-cleaner.js";
import { ChromeHistory } from "../internal/infra/chrome-history.js";

test("Chrome adapter searches all time and requests more than the default 100", async () => {
  const adapter = new ChromeHistory({
    async search(options) {
      assert.equal(options.startTime, 0);
      assert.equal(options.text, "example");
      assert.ok(options.maxResults > 10000);
      return [];
    },
    async deleteUrl(options) { assert.deepEqual(options, { url: "https://example.com" }); },
  });
  await adapter.search("example");
  await adapter.deleteUrl("https://example.com");
});

test("blank search cannot delete a previously previewed snapshot", async () => {
  const service = new HistoryCleaner({ async search() { return [{ url: "https://a" }]; } });
  await service.search("a");
  await assert.rejects(service.search("   "), /Введите/);
  await assert.rejects(service.removeMatches(), /Сначала/);
});

test("deletes all 350 matching URLs, deduplicates and preserves unrelated URLs", async () => {
  const history = new Map(Array.from({ length: 350 }, (_, i) => [`https://match/${i}`, 3]));
  history.set("https://unrelated", 2);
  const service = new HistoryCleaner({
    async search(text) {
      assert.equal(text, "match");
      return [...[...history.keys()].filter(url => url.includes(text)).map(url => ({ url })),
        ...(history.has("https://match/1") ? [{ url: "https://match/1" }] : []), { title: "missing URL" }];
    },
    async deleteUrl(url) { history.delete(url); },
  });
  const found = await service.search(" match ");
  assert.equal(found.length, 350);
  found[0].url = "https://unrelated";
  const outcome = await service.removeMatches();
  assert.equal(outcome.deleted, 350);
  assert.deepEqual([...history], [["https://unrelated", 2]]);
  assert.deepEqual(await service.search("match"), []);
});

test("failed URLs are retained for retry; successful ones are not deleted again", async () => {
  let fail = true;
  const calls = [];
  const service = new HistoryCleaner({
    async search() { return [{ url: "https://a" }, { url: "https://b" }]; },
    async deleteUrl(url) {
      calls.push(url);
      if (url === "https://a" && fail) throw new Error("API error");
    },
  });
  await service.search("word");
  const first = await service.removeMatches();
  assert.equal(first.deleted, 1);
  assert.deepEqual(first.failed, [{ url: "https://a" }]);
  fail = false;
  assert.equal((await service.removeMatches()).deleted, 1);
  assert.deepEqual(calls, ["https://a", "https://b", "https://a"]);
});

test("failed search and editing the query invalidate the old snapshot", async () => {
  let fail = false;
  const service = new HistoryCleaner({
    async search() {
      if (fail) throw new Error("search failed");
      return [{ url: "https://a" }];
    },
  });
  await service.search("a");
  service.clear();
  await assert.rejects(service.removeMatches(), /Сначала/);
  await service.search("a");
  fail = true;
  await assert.rejects(service.search("b"), /search failed/);
  await assert.rejects(service.removeMatches(), /Сначала/);
});

test("concurrent operations are rejected while deletion is pending", async () => {
  let finish;
  const service = new HistoryCleaner({
    async search() { return [{ url: "https://a" }]; },
    deleteUrl() { return new Promise(resolve => { finish = resolve; }); },
  });
  await service.search("a");
  const pending = service.removeMatches();
  await assert.rejects(service.search("b"), /Дождитесь/);
  await assert.rejects(service.removeMatches(), /Дождитесь/);
  assert.throws(() => service.clear(), /Дождитесь/);
  finish();
  assert.equal((await pending).deleted, 1);
});

test("an exception in progress rendering does not stop deletion", async () => {
  const removed = [];
  const service = new HistoryCleaner({
    async search() { return [{ url: "https://a" }, { url: "https://b" }]; },
    async deleteUrl(url) { removed.push(url); },
  });
  await service.search("word");
  const outcome = await service.removeMatches(() => { throw new Error("render failed"); });
  assert.equal(outcome.deleted, 2);
  assert.equal(removed.length, 2);
});

test("selected deletion preserves unselected URLs, including the same site", async () => {
  const calls = [];
  const service = new HistoryCleaner({
    async search() { return [{url:"https://a/1"},{url:"https://a/2"},{url:"https://b/1"}]; },
    async deleteUrl(url) { calls.push(url); },
  });
  await service.search("a");
  const result = await service.removeUrls(["https://a/1", "https://a/1"]);
  assert.deepEqual(calls, ["https://a/1"]);
  assert.deepEqual(result.remaining.map(x=>x.url), ["https://a/2","https://b/1"]);
  await service.removeMatches();
  assert.deepEqual(calls, ["https://a/1","https://a/2","https://b/1"]);
});

test("unknown or empty selection cannot delete anything", async () => {
  const calls = [];
  const service = new HistoryCleaner({
    async search() { return [{url:"https://a/1"}]; },
    async deleteUrl(url) { calls.push(url); },
  });
  await service.search("a");
  await assert.rejects(service.removeUrls(["https://a/1","https://unknown"]), /отсутствует/);
  await assert.rejects(service.removeUrls([]), /Выберите/);
  assert.deepEqual(calls, []);
});

test("partial selection failure retains failures and untouched entries", async () => {
  const service = new HistoryCleaner({
    async search() { return [{url:"a"},{url:"b"},{url:"c"}]; },
    async deleteUrl(url) { if(url === "b") throw Error("failed"); },
  });
  await service.search("a");
  const result = await service.removeUrls(["a","b"]);
  assert.equal(result.deleted, 1);
  assert.deepEqual(result.failed, [{url:"b"}]);
  assert.deepEqual(result.remaining, [{url:"b"},{url:"c"}]);
});
