import { spawn } from "node:child_process";
import { mkdtemp, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const root = process.cwd();
const profile = await mkdtemp(path.join(tmpdir(), "history-cleaner-ui-"));
const browser = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=0", "--allow-file-access-from-files",
  "--user-data-dir=" + profile, "about:blank",
], { windowsHide:true, stdio:["ignore","ignore","pipe"] });
let socket;
try {
  const endpoint = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout")), 20000);
    browser.on("error", reject);
    browser.stderr.on("data", chunk => {
      output += chunk;
      const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
  });
  const address = new URL(endpoint);
  const tabs = await (await fetch("http://" + address.host + "/json/list")).json();
  socket = new WebSocket(tabs.find(tab => tab.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve,reject) => {socket.onopen=resolve; socket.onerror=reject;});
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const response = JSON.parse(event.data);
    const handler = pending.get(response.id);
    if (handler) {
      pending.delete(response.id);
      response.error ? handler.reject(new Error(JSON.stringify(response.error))) : handler.resolve(response.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve,reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("CDP timeout: " + method)); }, 15000);
    pending.set(id, {resolve:value => {clearTimeout(timer);resolve(value);}, reject:error => {clearTimeout(timer);reject(error);}});
    socket.send(JSON.stringify({id, method, params}));
  });
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", {expression, awaitPromise:true, returnByValue:true});
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {width:1440,height:1150,deviceScaleFactor:1,mobile:false});
  await send("Emulation.setEmulatedMedia", {features:[{name:"prefers-color-scheme",value:"dark"},{name:"prefers-reduced-motion",value:"reduce"}]});
  await send("Page.addScriptToEvaluateOnNewDocument", {source:`
    window.mockCalls = [];
    window.testErrors = [];
    window.addEventListener("error", event => window.testErrors.push(event.message));
    window.addEventListener("unhandledrejection", event => window.testErrors.push(String(event.reason)));
    const sites = [
      ["developer.mozilla.org", 137], ["stackoverflow.com", 68], ["youtube.com", 51],
      ["github.com", 51], ["css-tricks.com", 24], ["web.dev", 16], ["codepen.io", 9],
      ["single.example", 1],
    ].flatMap(([site, count]) => Array(count).fill(site));
    const topics = ["Responsive layouts", "Named grid areas", "Auto-fit and auto-fill", "Nested grids"];
    window.fixture = Array.from({length:357}, (_,i) => ({
      url:"https://" + sites[i] + "/css-grid/" + i,
      title:"CSS Grid — " + topics[i % topics.length] + " · Part " + (Math.floor(i / topics.length) + 1),
      lastVisitTime:Date.now() - i * 3600000,
    }));

    Object.defineProperty(window, "chrome", {configurable:true,value:{history:{
      search:async () => fixture.map(entry => ({...entry})),
      deleteUrl:async ({url}) => { mockCalls.push(url); },
    }}});
    window.confirm = () => false;
  `});
  await send("Page.navigate", {url:"file:///" + root.replaceAll("\\","/") + "/index.html"});
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "0");
  await evaluate('document.querySelector("#query").value="css grid";document.querySelector("#search-form").requestSubmit()');
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "357");
  assert.equal(await evaluate('document.querySelector("#site-count").textContent'), "8");
  assert.equal(await evaluate('document.querySelectorAll("#chart li").length'), 8);
  assert.equal(await evaluate('document.querySelectorAll("#results li").length'), 50);
  await mkdir("screenshots", {recursive:true});
  const capture = async name => {
    const screenshot = await send("Page.captureScreenshot", {format:"png"});
    await writeFile(path.join(root,"screenshots",name), Buffer.from(screenshot.data,"base64"));
  };
  await evaluate('document.activeElement.blur(); document.querySelectorAll(".site-checkbox")[0].click(); document.querySelectorAll(".site-checkbox")[2].click()');
  assert.equal(await evaluate('document.querySelector("#remove").disabled'), true);
  assert.equal(await evaluate('/[\u0400-\u04ff]/.test(document.body.innerText)'), false);
  await capture("bento-desktop.png");
  await evaluate('document.querySelector("#clear-sites").click()');
  await evaluate('document.querySelector("[data-page=last]").click()');
  assert.equal(await evaluate('document.querySelectorAll("#results li").length'), 7);
  assert.equal(await evaluate('document.querySelector(".page-number").textContent'), "8 / 8");
  assert.match(await evaluate('document.querySelector("#results li:last-child small").textContent'), /356$/);
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "357");

  await evaluate('Array.from(document.querySelectorAll(".site-button")).find(button => button.dataset.site === "youtube.com").click()');
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "51");
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "357");
  assert.equal(await evaluate('document.querySelector("#remove").disabled'), true);
  await evaluate('document.querySelectorAll(".row-checkbox")[0].click(); document.querySelectorAll(".row-checkbox")[2].click(); document.activeElement.blur()');
  assert.equal(await evaluate('document.querySelector("#remove-selected").textContent'), "Delete selected (2)");
  await send("Emulation.setDeviceMetricsOverride", {width:1440,height:705,deviceScaleFactor:1,mobile:false});
  await evaluate('document.querySelector("#results-card").scrollIntoView({block:"start"})');
  await capture("site-review.png");
  await send("Emulation.setDeviceMetricsOverride", {width:1440,height:1150,deviceScaleFactor:1,mobile:false});
  await evaluate('document.querySelector("#select-all").click()');
  assert.equal(await evaluate('document.querySelector("#remove-selected").textContent'), "Delete selected (51)");
  await evaluate('document.querySelector("[data-page=last]").click()');
  assert.equal(await evaluate('document.querySelector(".row-checkbox").checked'), true);
  await evaluate('document.querySelector("#clear-selection").click();document.querySelector("[data-page=first]").click()');

  assert.equal(await evaluate('document.querySelectorAll("#results li").length'), 50);
  assert.equal(await evaluate('Array.from(document.querySelectorAll("#results li small")).every(el => new URL(el.textContent).hostname === "youtube.com")'), true);
  await evaluate('document.querySelector("[data-page=last]").click()');
  assert.equal(await evaluate('document.querySelectorAll("#results li").length'), 1);
  await evaluate('Array.from(document.querySelectorAll(".site-button")).find(button => button.dataset.site === "single.example").click()');
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "1");
  assert.equal(await evaluate('document.querySelector(".page-number").textContent'), "1 / 1");
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".site-button")).find(button => button.dataset.site === "single.example").getAttribute("aria-pressed")'), "true");
  await evaluate('document.querySelector("#clear-site").click()');
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "357");
  assert.equal(await evaluate('document.querySelector("#remove").disabled'), false);
  await evaluate('document.querySelector(".site-button").click();document.querySelector("#query").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.querySelector("#site-filter").hidden'), true);
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "0");
  await evaluate('document.querySelector("#search-form").requestSubmit()');
  await new Promise(resolve => setTimeout(resolve,200));
  await evaluate('document.querySelector("#remove").click()');
  assert.equal(await evaluate("mockCalls.length"), 0);
  await send("Emulation.setDeviceMetricsOverride", {width:390,height:844,deviceScaleFactor:1,mobile:true});
  await evaluate('window.scrollTo(0,0)');
  await evaluate('document.activeElement.blur()');
  await capture("bento-mobile.png");
  assert.equal(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
  await send("Emulation.setEmulatedMedia", {features:[{name:"prefers-color-scheme",value:"light"}]});
  await capture("bento-mobile-light.png");

  await evaluate('Array.from(document.querySelectorAll(".site-button")).find(button => button.dataset.site === "youtube.com").click()');
  await evaluate('document.querySelector(".row-delete").click()');
  assert.equal(await evaluate("mockCalls.length"), 0);
  await evaluate('window.confirm=()=>true;document.querySelector(".row-delete").click()');
  await new Promise(resolve => setTimeout(resolve,100));
  assert.equal(await evaluate("mockCalls.length"), 1);
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "50");
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "356");
  await evaluate('document.querySelectorAll(".row-checkbox")[0].click();document.querySelectorAll(".row-checkbox")[1].click();document.querySelector("#remove-selected").click()');
  await new Promise(resolve => setTimeout(resolve,100));
  assert.equal(await evaluate("mockCalls.length"), 3);
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "48");
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "354");
  assert.equal(await evaluate('mockCalls.every(url => new URL(url).hostname === "youtube.com")'), true);
  await evaluate('document.querySelector("#clear-site").click()');
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "354");
  await evaluate('document.querySelector("#select-all").click()');
  assert.equal(await evaluate('document.querySelector("#remove-selected").textContent'), "Delete selected (354)");
  await evaluate('document.querySelector("[data-page=last]").click()');
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".row-checkbox")).every(box => box.checked)'), true);
  await evaluate('document.querySelector("#clear-selection").click()');
  assert.equal(await evaluate('document.querySelector("#remove-selected").disabled'), true);

  await evaluate('window.confirm=()=>true;document.querySelector("#remove").click()');
  await new Promise(resolve => setTimeout(resolve,200));
  assert.equal(await evaluate("mockCalls.length"), 357);
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "0");

  await evaluate('mockCalls.length=0;document.querySelector("#search-form").requestSubmit()');
  await new Promise(resolve => setTimeout(resolve,100));
  await evaluate('Array.from(document.querySelectorAll(".site-checkbox")).find(box => box.dataset.site === "single.example").click();Array.from(document.querySelectorAll(".site-checkbox")).find(box => box.dataset.site === "github.com").click()');
  assert.equal(await evaluate('document.querySelector("#remove-sites").textContent'), "Delete site matches (52)");
  await evaluate('Array.from(document.querySelectorAll(".site-button")).find(button => button.dataset.site === "youtube.com").click()');
  assert.equal(await evaluate('document.querySelector("#remove-sites").textContent'), "Delete site matches (52)");
  await evaluate('window.confirm=()=>false;document.querySelector("#remove-sites").click()');
  assert.equal(await evaluate("mockCalls.length"), 0);
  await evaluate('window.confirm=()=>true;document.querySelector("#remove-sites").click()');
  await new Promise(resolve => setTimeout(resolve,100));
  assert.equal(await evaluate("mockCalls.length"), 52);
  assert.equal(await evaluate('mockCalls.every(url => ["github.com","single.example"].includes(new URL(url).hostname))'), true);
  assert.equal(await evaluate('document.querySelector("#page-count").textContent'), "305");
  assert.equal(await evaluate('document.querySelector("#result-count").textContent'), "305");
  await evaluate('document.querySelector("#select-sites").click()');
  assert.equal(await evaluate('document.querySelector("#remove-sites").textContent'), "Delete site matches (305)");
  await evaluate('document.querySelector("#clear-sites").click()');
  assert.equal(await evaluate('document.querySelector("#remove-sites").disabled'), true);
  await evaluate('document.querySelector("#select-sites").click();document.querySelector("#remove-sites").click()');
  await new Promise(resolve => setTimeout(resolve,100));
  assert.equal(await evaluate("mockCalls.length"), 357);
  assert.equal(await evaluate('document.querySelectorAll(".site-checkbox").length'), 0);
  assert.equal(await evaluate('document.querySelector("#select-sites").disabled'), true);
  assert.deepEqual(await evaluate("testErrors"), []);
  console.log("PASS: chart, 357 URLs, last page, cancel, delete all pages, mobile overflow, dark/light, no browser errors.");
} finally {
  socket?.close();
  browser.kill();
}
