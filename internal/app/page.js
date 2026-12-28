import { HistoryCleaner } from "../service/history-cleaner.js";
import { ChromeHistory } from "../infra/chrome-history.js";
import { summarizeHistory, historyPage, siteName } from "../service/history-summary.js";

const cleaner = new HistoryCleaner(new ChromeHistory(chrome.history));
const query = document.querySelector("#query");
const search = document.querySelector("#search");
const remove = document.querySelector("#remove");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const progress = document.querySelector("#progress");
const navigation = [...document.querySelectorAll("[data-page]")];
const number = new Intl.NumberFormat("en-US");
const date = new Intl.DateTimeFormat("en-US", { day:"numeric", month:"short", year:"numeric" });
let matches = [];
let page = 0;
let selectedSite = null;
const selectedUrls = new Set();
const selectedSites = new Set();
let busy = false;
let deleting = false;

function visibleMatches() {
  return selectedSite === null ? matches : matches.filter(entry => siteName(entry.url) === selectedSite);
}

function updateNavigation() {
  const current = historyPage(visibleMatches(), page);
  for (const button of navigation) {
    const backwards = ["first", "prev"].includes(button.dataset.page);
    button.disabled = busy || (backwards ? current.page === 0 : current.page === current.pages - 1);
  }
}

function setBusy(value) {
  busy = value;
  query.disabled = value;
  search.disabled = value;

  document.querySelector("#clear-site").disabled = value;

  for (const button of document.querySelectorAll(".site-button")) button.disabled = value;
  document.querySelector("#results-card").setAttribute("aria-busy", String(value));
  updateNavigation();
  updateSelection();
}

function renderSummary() {
  const summary = summarizeHistory(matches);
  document.querySelector("#page-count").textContent = number.format(summary.pages);
  document.querySelector("#site-count").textContent = number.format(summary.siteCount);
  document.querySelector("#chart-total").textContent = "SITES: " + number.format(summary.siteCount);
  document.querySelector("#chart-empty").hidden = matches.length > 0;
  const chart = document.querySelector("#chart");
  chart.replaceChildren();
  for (const site of summary.sites) {
    const li = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "site-checkbox";
    checkbox.dataset.site = site.site;
    checkbox.setAttribute("aria-label", "Select site " + site.site);
    checkbox.checked = selectedSites.has(site.site);
    checkbox.disabled = busy;
    checkbox.addEventListener("change", () => {
      if (busy) return;
      if (checkbox.checked) selectedSites.add(site.site);
      else selectedSites.delete(site.site);
      updateSiteSelection();
    });
    const button = document.createElement("button");
    button.className = "site-button";
    button.type = "button";
    button.dataset.site = site.site;
    button.disabled = busy;
    button.setAttribute("aria-pressed", String(selectedSite === site.site));
    button.setAttribute("aria-controls", "results-card");
    button.setAttribute("aria-label", site.site + ": " + site.count + " matching URLs. View pages");
    button.addEventListener("click", () => selectSite(site.site));
    const label = document.createElement("div");
    label.className = "bar-label";
    const name = document.createElement("span");
    name.className = "bar-site";
    name.textContent = site.site;
    name.title = site.site;
    const count = document.createElement("span");
    count.className = "bar-count";
    count.textContent = number.format(site.count);
    const percent = document.createElement("small");
    percent.textContent = new Intl.NumberFormat("en-US", { maximumFractionDigits:1 }).format(site.percent) + "%";
    count.append(percent);
    label.append(name, count);
    const track = document.createElement("div");
    track.className = "bar-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = site.percent + "%";
    track.append(fill);
    button.append(label, track);
    li.append(checkbox, button);
    chart.append(li);
  }
  document.querySelector("#chart-note").textContent = "Site checkboxes apply to all matches on each checked site, independently of page selections below.";
}

function renderResults() {
  const filtered = visibleMatches();
  document.querySelector("#result-count").textContent = number.format(filtered.length);
  document.querySelector("#site-filter").hidden = selectedSite === null;
  document.querySelector("#selected-site").textContent = selectedSite || "";
  const current = historyPage(visibleMatches(), page);
  page = current.page;
  results.replaceChildren();
  results.start = current.start + 1;
  const fragment = document.createDocumentFragment();
  for (const entry of current.entries) {
    const li = document.createElement("li");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "row-checkbox";
    checkbox.dataset.url = entry.url;
    checkbox.checked = selectedUrls.has(entry.url);
    checkbox.disabled = busy;
    checkbox.setAttribute("aria-label", "Select " + (entry.title || entry.url));
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedUrls.add(entry.url);
      else selectedUrls.delete(entry.url);
      updateSelection();
    });
    const icon = document.createElement("span");
    icon.className = "result-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = siteName(entry.url).charAt(0).toUpperCase();
    const copy = document.createElement("div");
    copy.className = "result-copy";
    const title = document.createElement("strong");
    title.textContent = entry.title || entry.url;
    const url = document.createElement("small");
    url.textContent = entry.url;
    copy.append(title, url);
    const visited = document.createElement("span");
    visited.className = "result-date";
    const timestamp = new Date(entry.lastVisitTime);
    visited.textContent = Number.isFinite(timestamp.getTime()) ? date.format(timestamp) : "";
    const deleteButton = document.createElement("button");
    deleteButton.className = "ghost row-delete";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete " + (entry.title || entry.url));
    deleteButton.disabled = busy;
    deleteButton.addEventListener("click", () => deleteEntries([entry.url], false));
    li.append(checkbox, icon, copy, visited, deleteButton);
    fragment.append(li);
  }
  results.append(fragment);
  document.querySelector("#list-empty").hidden = filtered.length > 0;
  document.querySelector(".pagination-bottom").hidden = !filtered.length;
  for (const range of document.querySelectorAll(".page-range")) {
    range.textContent = filtered.length
      ? `${number.format(current.start + 1)}–${number.format(current.end)} of ${number.format(filtered.length)}`
      : "No results";
  }
  for (const label of document.querySelectorAll(".page-number")) {
    label.textContent = `${number.format(page + 1)} / ${number.format(current.pages)}`;
  }
  updateNavigation();
  updateSelection();
}

function render() {
  renderSummary();
  renderResults();
}

function selectSite(site) {
  if (busy) return;
  selectedUrls.clear();
  selectedSite = site;
  page = 0;
  for (const button of document.querySelectorAll(".site-button")) {
    button.setAttribute("aria-pressed", String(button.dataset.site === site));
  }
  renderResults();
  setBusy(false);
  document.querySelector("#results-title").focus({ preventScroll:true });
  document.querySelector("#results-card").scrollIntoView({ block:"start" });
}

document.querySelector("#clear-site").addEventListener("click", () => selectSite(null));

navigation.forEach(button => button.addEventListener("click", () => {
  if (busy) return;
  const current = historyPage(visibleMatches(), page);
  const target = { first:0, prev:page - 1, next:page + 1, last:current.pages - 1 };
  page = target[button.dataset.page];
  renderResults();
  document.querySelector("#results-title").focus({ preventScroll:true });
  document.querySelector("#results-card").scrollIntoView({ block:"start" });
}));

query.addEventListener("input", () => {
  cleaner.clear();
  matches = [];
  selectedSites.clear();
  document.querySelector("#sites-operation-status").textContent = "";
  selectedUrls.clear();
  selectedSite = null;
  page = 0;
  render();
  remove.disabled = true;
  status.textContent = "Click Search to refresh results.";
});

document.querySelector("#search-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  matches = [];
  selectedSites.clear();
  document.querySelector("#sites-operation-status").textContent = "";
  selectedUrls.clear();
  selectedSite = null;
  page = 0;
  render();
  setBusy(true);
  status.textContent = "Searching all saved history…";
  try {
    matches = await cleaner.search(query.value);
    matches.sort((a, b) => (b.lastVisitTime || 0) - (a.lastVisitTime || 0));
    render();
    status.textContent = matches.length
      ? `Matching URLs across all pages: ${number.format(matches.length)}.`
      : "No matches. Try another search.";
  } catch (error) {
    status.textContent = `Search failed: ${error.message}`;
  } finally {
    setBusy(false);
  }
});

function updateSelection() {
  updateSiteSelection();
  document.querySelector("#remove-selected").disabled = busy || !selectedUrls.size;
  document.querySelector("#remove-selected").textContent = "Delete selected (" + number.format(selectedUrls.size) + ")";
  document.querySelector("#clear-selection").disabled = busy || !selectedUrls.size;
  const available = visibleMatches();
  document.querySelector("#select-page").disabled = busy || !available.length;
  const selectAll = document.querySelector("#select-all");
  selectAll.disabled = busy || !available.length;
  selectAll.textContent = (selectedSite === null ? "Select all matches (" : "Select all on this site (") + number.format(available.length) + ")";
  selectAll.title = selectedSite === null ? "Select matches across all result pages" : "Select all matches on this site";

  for (const checkbox of document.querySelectorAll(".row-checkbox")) {
    checkbox.disabled = busy;
    checkbox.checked = selectedUrls.has(checkbox.dataset.url);
  }
  for (const button of document.querySelectorAll(".row-delete")) button.disabled = busy;
}

document.querySelector("#select-all").addEventListener("click", () => {
  if (busy) return;
  for (const entry of visibleMatches()) selectedUrls.add(entry.url);
  updateSelection();
});
document.querySelector("#select-page").addEventListener("click", () => {
  if (busy) return;
  for (const entry of historyPage(visibleMatches(), page).entries) selectedUrls.add(entry.url);
  updateSelection();
});
document.querySelector("#clear-selection").addEventListener("click", () => {
  if (busy) return;
  selectedUrls.clear();
  updateSelection();
});
document.querySelector("#remove-selected").addEventListener("click", () => deleteEntries([...selectedUrls], false));
remove.addEventListener("click", () => {
  if (selectedSite !== null || selectedSites.size || selectedUrls.size) return;
  deleteEntries(matches.map(entry => entry.url), true);
});

function updateSiteSelection() {
  const available = new Set(matches.map(entry => siteName(entry.url)));
  for (const site of selectedSites) if (!available.has(site)) selectedSites.delete(site);
  const restricted = selectedSite !== null || selectedSites.size > 0 || selectedUrls.size > 0;
  remove.disabled = busy || !matches.length || restricted;
  document.querySelector("#delete-scope").hidden = !restricted;
  const count = matches.filter(entry => selectedSites.has(siteName(entry.url))).length;
  for (const checkbox of document.querySelectorAll(".site-checkbox")) {
    checkbox.checked = selectedSites.has(checkbox.dataset.site);
    checkbox.disabled = busy;
  }
  document.querySelector("#select-sites").disabled = busy || !available.size;
  document.querySelector("#clear-sites").disabled = busy || !selectedSites.size;
  document.querySelector("#remove-sites").disabled = busy || !count;
  document.querySelector("#remove-sites").textContent = "Delete site matches (" + number.format(count) + ")";
  document.querySelector("#sites-selection-count").textContent = selectedSites.size
    ? "Sites selected: " + number.format(selectedSites.size) + " · URLs: " + number.format(count)
    : "No sites selected";
}

document.querySelector("#select-sites").addEventListener("click", () => {
  if (busy) return;
  for (const entry of matches) selectedSites.add(siteName(entry.url));
  updateSiteSelection();
});
document.querySelector("#clear-sites").addEventListener("click", () => {
  if (busy) return;
  selectedSites.clear();
  updateSiteSelection();
});
document.querySelector("#remove-sites").addEventListener("click", () => {
  const urls = matches.filter(entry => selectedSites.has(siteName(entry.url))).map(entry => entry.url);
  deleteEntries(urls, false, "Matching URLs from checked sites (" + selectedSites.size + "): ");
});

async function deleteEntries(urls, all, siteScope = null) {
  if (busy || !urls.length) return;
  const scope = siteScope || (all ? "ALL matching URLs: " : "Selected URLs only: ");
  const detail = urls.length === 1 ? "\n" + urls[0] : "";
  if (!window.confirm(scope + urls.length + detail + "\nDelete all visits to these URLs? This cannot be undone.")) return;
  setBusy(true);
  deleting = true;
  progress.hidden = false;
  progress.max = urls.length;
  progress.value = 0;
  const localStatus = document.querySelector("#selection-status");
  try {
    const outcome = await cleaner.removeUrls(urls, ({ processed, total }) => {
      progress.value = processed;
      const message = "Processed: " + number.format(processed) + " of " + number.format(total) + ". Keep this tab open.";
      status.textContent = message;
      localStatus.textContent = message;
      if (siteScope) document.querySelector("#sites-operation-status").textContent = message;
    });
    matches = outcome.remaining;
    if (siteScope || (selectedSite !== null && !visibleMatches().length)) {
      selectedSite = null;
      page = 0;
    }
    selectedUrls.clear();
    for (const entry of outcome.failed) selectedUrls.add(entry.url);
    render();
    const message = "Deletion requests sent to Chrome: " + number.format(outcome.deleted) + "." +
      (outcome.failed.length ? " Failed requests: " + outcome.failed.length + ". These URLs are selected for retry." : "") +
      " Chrome may still be processing requests. Search again to check.";
    status.textContent = message;
    localStatus.textContent = message;
    if (siteScope) document.querySelector("#sites-operation-status").textContent = message;
  } catch (error) {
    status.textContent = "Deletion failed: " + error.message;
    localStatus.textContent = status.textContent;
    if (siteScope) document.querySelector("#sites-operation-status").textContent = status.textContent;
  } finally {
    deleting = false;
    progress.hidden = true;
    setBusy(false);
  }
}

window.addEventListener("beforeunload", event => {
  if (!deleting) return;
  event.preventDefault();
  event.returnValue = "";
});
render();
