# Douban Movie Heatmap

A standalone browser extension that embeds a GitHub-style viewing heatmap on Douban profile pages.

[中文说明](README.zh-CN.md) · [Release Notes](RELEASE_NOTES.md)

## Features

- GitHub-style calendar heatmap on Douban profile pages
- "Recent Year" view plus a year selector for historical records
- Daily movie count, titles, and ratings on hover
- Local caching with incremental sync on subsequent visits
- Per-user cache isolation by Douban UID
- Request throttling to reduce the chance of rate limiting
- Standalone Manifest V3 extension for Chrome / Edge

## Installation

### Load unpacked

1. Clone or download this repository.
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the repository root folder.
5. Pin **Douban Movie Heatmap** to the toolbar if desired.

No Tampermonkey or other userscript manager is needed.

## Usage

1. Open a Douban profile page, for example:
   `https://www.douban.com/people/your-uid/`
2. On first use, click **Sync Records** in the heatmap panel.
   - The first sync fetches the full "watched" history, so it may take several minutes.
   - Douban returns 15 items per page, and the script waits 1.5–2.3 seconds between pages.
3. After syncing, hover over a cell to see the titles watched on that day.
4. Use the dropdown to switch between **Recent Year** and a specific calendar year.
5. On later visits, cached records are rendered immediately and a silent incremental sync checks for new records automatically.

> **Note:** The "Recent Year" option only controls the display range. The first sync downloads the full history so that older years are available in the year selector.

## How It Works

1. `content.js` matches Douban profile URLs and extracts the user UID from `/people/<uid>/`.
2. It inserts a container after `#db-usr-profile`.
3. It asks the background service worker (`background.js`) to fetch the public "watched" list from `movie.douban.com`.
4. The background worker performs the cross-origin request using the extension's `host_permissions`.
5. Each page is parsed with `DOMParser` to extract title, subject ID, date, and rating.
6. Records are merged, deduplicated by `id + date`, and stored with `chrome.storage.local`.
7. Records are grouped by date and rendered as an SVG calendar heatmap with five color levels.

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage` | Store synced viewing records locally in the browser |
| `https://movie.douban.com/*` | Fetch the public "watched" list from Douban |

The extension only runs content scripts on Douban profile pages.

## Data & Privacy

- All data stays in your browser.
- Records are stored in `chrome.storage.local` under the key `douban_movie_heatmap_<uid>`.
- No data is sent to any third-party server; the only network requests go to `movie.douban.com`.
- Removing the extension or clearing extension data deletes the cache.

## Notes

- Only the public "watched" list is fetched.
- The extension depends on Douban's current page structure; selector updates may be needed if Douban redesigns the page.
- Sync can be interrupted by network errors or Douban rate limiting; cached data is preserved and you can retry later.
- A Chrome Web Store listing is not yet published; load unpacked is the current installation method.

## Project Structure

```text
.
├── manifest.json
├── background.js
├── content.js
├── icons/
├── README.md
├── README.zh-CN.md
├── RELEASE_NOTES.md
└── LICENSE
```

## License

[MIT](LICENSE) © sitjac
