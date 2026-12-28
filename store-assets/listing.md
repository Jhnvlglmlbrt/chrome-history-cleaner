# Chrome Web Store listing

## Name

Chrome History Cleaner

## Short description

Search Chrome history by keyword, group results by site, and remove visits to selected URLs.

## Detailed description

Finished a research project, a job hunt or a shopping trip? Find the pages you no longer need and keep the rest of your browsing history.

Type a keyword or part of a URL. See which sites appear most often and how many unique pages each one contributes. A page you visited ten times counts as one result.

Choose how much to remove

- Click a site name to review its matching pages, titles and last visit dates.
- Check individual URLs across multiple result pages.
- Check several sites to remove only the pages that match your search on those sites.
- Select all sites and uncheck the ones you want to keep.
- Clear all matches for the current search after reviewing the count.

Site and page checkboxes work independently. If you want to keep a particular URL on a site, use the page selection controls. Confirming deletion removes every visit to the chosen URLs. This cannot be undone.

The interface follows your light or dark theme. There is no account to create, no analytics and no advertising. Searches and selections stay in the extension tab. Chrome may sync deletions across your devices if history sync is enabled.

## Single purpose

Help users find, review and delete selected entries in their Chrome browsing history.

## Permission justification for history

The extension uses chrome.history.search to retrieve matching history records after the user enters a query. It displays titles, URLs and last visit dates, groups the results by hostname and counts unique URLs. After explicit confirmation, chrome.history.deleteUrl removes visits to the selected URLs. The extension needs this permission for both the search and deletion steps. It requests no host permissions.

## Remote code

No. All executable code ships in the extension package. The extension does not fetch or execute remote scripts.

## Data handling

The extension processes web history and the search text locally in memory. It does not transmit this data to the developer or third parties, store a separate copy, or use it for advertising or analytics. Chrome manages browser sync independently.

## Links

- Privacy policy: https://jhnvlglmlbrt.github.io/chrome-history-cleaner/
- Support: https://github.com/Jhnvlglmlbrt/chrome-history-cleaner/issues
- Homepage: https://github.com/Jhnvlglmlbrt/chrome-history-cleaner

## Reviewer instructions

No login is required. In a disposable Chrome profile, visit several test URLs containing a common word. Open the extension and search for that word. Click a site to inspect the matches. Select one URL, cancel the confirmation and verify that the list is unchanged. Confirm deletion only for test URLs. Repeat the search after Chrome finishes processing the request to verify that unrelated pages remain.
