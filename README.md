# Douban Movie Heatmap

A Tampermonkey userscript that embeds a heatmap on Douban profile pages.

## Features

- GitHub-style calendar heatmap on Douban profile pages
- "Recent Year" view plus a year selector for historical records
- Daily movie count, titles, and ratings on hover
- Local caching with incremental sync on subsequent visits
- Per-user cache isolation by Douban UID
- Request throttling to reduce the chance of rate limiting

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the Tampermonkey dashboard and create a new script.
3. Replace the default content with the full contents of [`main.js`](main.js) and save it.
4. Make sure Tampermonkey is allowed to run on `douban.com`.

> **Chrome / Edge users:** Recent Chromium versions require enabling **Allow User Scripts** for Tampermonkey.
> Open `chrome://extensions` (or `edge://extensions`) → Tampermonkey → Details → enable **Allow User Scripts**. If the option is missing, enable **Developer mode** first.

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

1. The script matches Douban profile URLs and extracts the user UID from `/people/<uid>/`.
2. It inserts a container after `#db-usr-profile`.
3. It requests the public "watched" list from `movie.douban.com` via `GM_xmlhttpRequest`.
4. Each page is parsed with `DOMParser` to extract title, subject ID, date, and rating.
5. Records are merged, deduplicated by `id + date`, and stored with `GM_setValue`.
6. Records are grouped by date and rendered as an SVG calendar heatmap with five color levels.

## Data & Privacy

- All data stays in your browser.
- Records are stored in Tampermonkey's extension storage under the key `douban_movie_heatmap_<uid>`.
- No data is sent to any third-party server; the only network requests go to `movie.douban.com`.
- Removing the script or clearing Tampermonkey data deletes the cache.

## Notes

- Only the public "watched" list is fetched.
- The script depends on Douban's current page structure; selector updates may be needed if Douban redesigns the page.
- Sync can be interrupted by network errors or Douban rate limiting; cached data is preserved and you can retry later.

## Project Structure

```text
.
├── main.js            # Tampermonkey userscript
├── README.md          # English documentation
├── README.zh-CN.md    # Chinese documentation
└── LICENSE            # MIT License
```

## License

[MIT](LICENSE) © sitjac
