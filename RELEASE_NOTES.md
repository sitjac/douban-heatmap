# Release Notes

## 0.2.0 - 2026-12-28

### Added

- Support for movies, books, and music across wishlist, in-progress, and completed statuses.
- Type and status filters for the heatmap.
- Three-color heatmap: blue for movies, green for books, and orange for music, with three intensity levels per type.
- Split cells with stacked color segments when multiple media types are recorded on the same day.
- Month labels, color legend, and explanatory info panel.
- Hover details now show media type, status, title, and rating.
- Daily details are grouped by media type and status, with one category per row and items kept on a single line.
- Draggable heatmap module using a title handle; the chosen position among Douban profile modules is persisted.
- Sync progress tracker showing synced / total record counts and a progress bar.
- Chinese UI text adapted to the Douban web layout.

### Changed

- Renamed the extension to "Douban Books, Movies & Music Heatmap".
- Right-aligned filter and action controls; sync status moved to a dedicated progress row.
- Background worker permissions now cover `movie.douban.com`, `book.douban.com`, and `music.douban.com`.
- Sync processes all nine lists sequentially and persists partial progress after each list.
- Legacy cached records are normalized as movies with completed status.
- Updated English and Chinese documentation for the new media types, colors, and filters.

## 0.1.0 - 2026-12-28

### Changed

- Migrated from a Tampermonkey userscript to a standalone Manifest V3 browser extension.
- Updated English and Chinese documentation for extension installation and usage.
- Added release notes.

## 0.0.1 - 2026-12-28

### Added

- Initial Tampermonkey userscript release.
- GitHub-style viewing heatmap on Douban profile pages.
- Recent-year and per-year views with hover details.
- Full and incremental sync with local caching.
- English UI, bilingual README, and MIT license.
