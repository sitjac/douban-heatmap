# Douban Books, Movies & Music Heatmap

A standalone browser extension that embeds a GitHub-style books, movies, and music activity heatmap on Douban profile pages.

[中文说明](README.zh-CN.md) · [Release Notes](RELEASE_NOTES.md)

## Features

- GitHub-style calendar heatmap on Douban profile pages
- Movies, books, and music, including wishlist, in-progress, and completed statuses
- Three-color cells: blue for movies, green for books, orange for music
- Days with multiple media types are split into colored segments
- Month labels, color legend, and explanatory info panel
- Type and status filters
- "Recent Year" view plus a year selector for historical records
- Daily counts, titles, types, statuses, and ratings on hover
- Daily details grouped by media type and status, with one category per row and items kept on a single line
- Drag the handle next to the title to reposition the heatmap among Douban modules; the saved layout is restored on later visits
- Sync progress tracking with synced / total record counts and a progress bar
- Chinese UI optimized for the Douban web layout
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
5. Pin **Douban Books, Movies & Music Heatmap** to the toolbar if desired.

No Tampermonkey or other userscript manager is needed.

## Usage

1. Open a Douban profile page, for example:
   `https://www.douban.com/people/your-uid/`
2. On first use, click **同步记录** in the heatmap panel.
   - The first sync fetches all nine lists: movies, books, and music across wishlist, in-progress, and completed statuses. It may take several minutes.
   - Douban returns 15 items per page, and the script waits 1.5–2.3 seconds between pages.
3. After syncing, hover over a cell to see the titles, types, statuses, and ratings for that day. A cell is split into colored segments when more than one media type was recorded on the same day.
4. Use the dropdowns to filter by type and status, and to switch between **近一年** and a specific calendar year.
5. On later visits, cached records are rendered immediately and a silent incremental sync checks for new records automatically.
6. Drag the handle to the left of **书影音记录** to move the module before or after other Douban profile modules; the position is saved automatically.

> **Note:** The "Recent Year" option only controls the display range. The first sync downloads the full history so that older years are available in the year selector.

## How It Works

1. `content.js` matches Douban profile URLs and extracts the user UID from `/people/<uid>/`.
2. It inserts a container after `#db-usr-profile`.
3. It asks the background service worker (`background.js`) to fetch the public lists from `movie.douban.com`, `book.douban.com`, and `music.douban.com`.
4. The background worker performs the cross-origin requests using the extension's `host_permissions`.
5. Each page is parsed with `DOMParser` to extract title, subject ID, date, rating, media type, and status.
6. Records are merged, deduplicated by `type + status + id + date`, and stored with `chrome.storage.local`.
7. Records are filtered by type and status, grouped by date, and rendered as a three-color SVG calendar heatmap. Each media type has three intensity levels, and a day with multiple types is split into stacked colored segments.
8. Sync progress shows the current list, page, synced count, total count, and a progress bar.

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage` | Store synced records locally in the browser |
| `https://movie.douban.com/*` | Fetch public movie lists from Douban |
| `https://book.douban.com/*` | Fetch public book lists from Douban |
| `https://music.douban.com/*` | Fetch public music lists from Douban |

The extension only runs content scripts on Douban profile pages.

## Data & Privacy

- All data stays in your browser.
- Records are stored in `chrome.storage.local` under the key `douban_movie_heatmap_<uid>`, the last known total count under `douban_movie_heatmap_total_<uid>`, and the module layout under `douban_movie_heatmap_layout_<uid>`.
- No data is sent to any third-party server; network requests only go to `movie.douban.com`, `book.douban.com`, and `music.douban.com`.
- Removing the extension or clearing extension data deletes the cache.

## Notes

- Only public movie, book, and music lists are fetched.
- The extension depends on Douban's current page structure; selector updates may be needed if Douban redesigns the page.
- Sync can be interrupted by network errors or Douban rate limiting; partial progress and cached data are preserved and you can retry later.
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
