<img src="icons/icon-128.png" width="88" alt="">

# Chrome History Cleaner

Remove one search topic from your Chrome history, even when it spans dozens of sites. Search once, review the matches by site, then choose individual pages, multiple sites, or the full result set.

**[Download the extension ZIP](https://github.com/Jhnvlglmlbrt/chrome-history-cleaner/releases/latest/download/chrome-history-cleaner.zip)** · [Installation](#install) · [Privacy](#privacy) · [Release notes](https://github.com/Jhnvlglmlbrt/chrome-history-cleaner/releases)

![Chrome History Cleaner showing search results grouped by site](screenshots/bento-desktop.png)

## Why use it?

Imagine finishing a CSS Grid course. You want to remove tutorials and examples while keeping a few reference pages.

Search for **CSS Grid**. The chart shows which sites appear most often, down to sites with just one match. Check several sites to remove **only the matching URLs on those sites**. If you want to keep a particular page, open its site and use the individual page checkboxes instead.

| If you want to… | A good fit |
| --- | --- |
| Review a topic across sites and decide which matching pages to remove | **Chrome History Cleaner** |
| Preview a keyword search and erase every match from a popup | [History Cleaner](https://chromewebstore.google.com/detail/history-cleaner/phhkmcbhkgjkgfmefninhckplokpbpeg) |
| Clear entire domains within a date range | [Domain History Cleaner](https://chromewebstore.google.com/detail/domain-history-cleaner-by/cidmegiimjefekfjdgbpcinkhpkoibag) |
| Schedule keyword cleanup that also clears cache and site data | [History Cleaner by Keyword](https://chromewebstore.google.com/detail/history-cleaner-by-keywor/fgggdcomhpcmconipemoaigmoiebiiil) |

The alternatives above are described in their Chrome Web Store listings. This extension runs on demand and leaves cookies, cache, downloads and bookmarks alone.

## Install

1. [Download chrome-history-cleaner.zip](https://github.com/Jhnvlglmlbrt/chrome-history-cleaner/releases/latest/download/chrome-history-cleaner.zip) and extract it to a folder you plan to keep.
2. Open `chrome://extensions/` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Open **Chrome History Cleaner** from Chrome’s Extensions menu.

Requires Chrome 96 or later. No build step, account or package installation is needed. To update, replace the files in the same folder and click **Reload** on the extension card.

## Review before deleting

Chrome searches your available history. The chart counts unique URLs, so visiting the same page ten times adds one result. Subdomains appear separately.

- **By site** — Check sites in the chart. Select all and uncheck the ones you want to keep. The site action includes matches on every checked site, even when you’re viewing just one.
- **By page** — Click a site name to inspect its links. Select individual URLs or the entire filtered list. Page selections persist as you move through results and reset when you change sites or start another search.
- **All matches** — Clear both selections and return to the full list to enable the global action.

> **Site and page selections are separate.** Unchecking a page does not exclude it from a checked site. Use the page action for exceptions. Check the count before confirming.

Deletion removes every visit to each chosen URL and cannot be undone. Keep the tab open while it submits requests. Chrome may still be processing them when the counter finishes. Repeat your search to check the result.

![Review individual URLs on a single site](screenshots/site-review.png)

## Light and dark themes

The interface follows your system theme and adapts to narrow windows. All screenshots use synthetic history.

<p>
  <img src="screenshots/bento-mobile-light.png" width="320" alt="Light theme in a narrow window">
  <img src="screenshots/bento-mobile.png" width="320" alt="Dark theme in a narrow window">
</p>

## Privacy

[Privacy policy](https://jhnvlglmlbrt.github.io/chrome-history-cleaner/) · [Chrome Web Store listing and permissions](store-assets/listing.md)

The only permission is [history](https://developer.chrome.com/docs/extensions/reference/api/history). It lets the extension search and delete browsing history. The [Chrome adapter](internal/infra/chrome-history.js) calls `search` and `deleteUrl`. Results stay in the extension tab’s memory. No analytics, external servers or third-party runtime dependencies.

Chrome manages history sync. Deletions can affect other synced devices. This tool does not manage Google My Activity.

## Development

The extension uses Manifest V3 and plain JavaScript. Load the repository root as an unpacked extension to run the source directly.

Run the unit tests with Node.js 24 and regenerate screenshots with the browser check.

```sh
node --test
node scripts/browser-check.mjs
```

The browser check uses Chrome at its default Windows install location, a temporary profile and a simulated History API. It tests the interface without touching personal browsing history.

## License

[MIT](LICENSE) © 2026 Jhnvlglmlbrt
