import test from "node:test";
import assert from "node:assert/strict";
import { summarizeHistory, historyPage } from "../internal/service/history-summary.js";

test("site statistics count pages, preserve subdomains, and rank the entire result", () => {
  const entries = [
    {url:"https://example.com/one", visitCount:90},
    {url:"https://example.com/two"},
    {url:"http://example.com/three"},
    {url:"https://sub.example.com/one"},
    {url:"https://other.org/"},
  ];
  const summary = summarizeHistory(entries);
  assert.equal(summary.pages, 5);
  assert.equal(summary.siteCount, 3);
  assert.deepEqual(summary.sites[0], {site:"example.com", count:3, percent:60});
  assert.equal(summary.sites.reduce((sum, site) => sum + site.percent, 0), 100);
});

test("empty and unusual URLs do not break the dashboard", () => {
  assert.deepEqual(summarizeHistory([]), {pages:0, siteCount:0, sites:[]});
  assert.equal(summarizeHistory([{url:"file:///tmp/test"}, {url:"bad"}]).pages, 2);
});

test("last page jumps directly to final entries and first page stays bounded", () => {
  const entries = Array.from({length:357}, (_,i) => ({url:String(i)}));
  const last = historyPage(entries, Infinity);
  assert.equal(last.page, 7);
  assert.equal(last.pages, 8);
  assert.equal(last.start, 350);
  assert.equal(last.end, 357);
  assert.equal(last.entries.length, 7);
  assert.equal(last.entries.at(-1).url, "356");
  assert.equal(historyPage(entries, -1).page, 0);
  assert.equal(historyPage(entries, 0).entries.length, 50);
  assert.equal(summarizeHistory(entries).pages, 357);
});

test("pagination handles exact boundaries, empty results, and shrinking after deletion", () => {
  assert.equal(historyPage(Array(100).fill({}), 99).page, 1);
  assert.equal(historyPage([], 8).page, 0);
  assert.equal(historyPage([], 8).end, 0);
  assert.equal(historyPage([{url:"a"}], 8).page, 0);
  assert.throws(() => historyPage([], 0, 0), /Invalid page size/);
});
