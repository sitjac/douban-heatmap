# 豆瓣观影热力图

一个独立的浏览器扩展，在豆瓣个人主页嵌入 GitHub 风格观影热力图。

## 功能

- 在豆瓣个人主页展示 GitHub 风格的日历热力图
- 支持「近一年」和按年份查看历史记录
- 鼠标悬停查看当天观影数量、片名和评分
- 本地缓存，后续访问自动增量同步
- 按豆瓣 UID 隔离缓存
- 抓取节流，降低被豆瓣限制的风险
- 基于 Manifest V3，支持 Chrome / Edge

## 安装

### 加载已解压的扩展

1. 克隆或下载本仓库。
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）。
3. 开启右上角的 **开发者模式**。
4. 点击 **加载已解压的扩展程序**，选择本仓库根目录。
5. 可选：将 **Douban Movie Heatmap** 固定到工具栏。

无需安装 Tampermonkey 或其他用户脚本管理器。

## 使用

1. 打开任意豆瓣个人主页，例如：
   `https://www.douban.com/people/your-uid/`
2. 首次使用时，点击热力图面板右上角的 **Sync Records**。
   - 首次同步会抓取全部「看过」历史，可能需要几分钟。
   - 豆瓣列表每页返回 15 条，脚本在翻页之间随机等待 1.5–2.3 秒。
3. 同步完成后，将鼠标悬停在格子上即可查看当天看过的片名和评分。
4. 通过下拉框在 **Recent Year** 和具体年份之间切换。
5. 之后每次访问页面，扩展会立即渲染缓存数据，并自动执行一次静默增量同步检查新记录。

> **说明：**「近一年」只控制显示范围。首次同步会下载全部历史记录，这样年份下拉框才能查看更早的年份。

## 原理

1. `content.js` 匹配豆瓣个人主页 URL，从 `/people/<uid>/` 中提取用户 UID。
2. 在 `#db-usr-profile` 后插入热力图容器。
3. 通过 `chrome.runtime.sendMessage` 请求后台 Service Worker 抓取 `movie.douban.com` 上的公开「看过」列表。
4. 后台脚本利用扩展的 `host_permissions` 完成跨域请求。
5. 使用 `DOMParser` 解析每一页，提取标题、条目 ID、观看日期和评分。
6. 合并记录，按 `id + date` 去重，并通过 `chrome.storage.local` 保存。
7. 按日期聚合记录，用 SVG 绘制五档颜色的日历热力图。

## 权限

| 权限                         | 用途                             |
| ---------------------------- | -------------------------------- |
| `storage`                    | 在浏览器本地保存同步后的观影记录 |
| `https://movie.douban.com/*` | 请求豆瓣公开的「看过」列表       |

扩展只在豆瓣个人主页注入内容脚本。

## 数据与隐私

- 所有数据都保存在本地浏览器中。
- 记录保存在 `chrome.storage.local` 中，键名为 `douban_movie_heatmap_<uid>`。
- 不会向任何第三方服务器发送数据；网络请求仅发往 `movie.douban.com`。
- 删除扩展或清除扩展数据会同时删除缓存。

## 注意事项

- 仅抓取公开的「看过」列表。
- 扩展依赖豆瓣当前的页面结构；如果豆瓣改版，可能需要更新选择器。
- 网络错误或豆瓣限流可能导致同步中断；已缓存的数据不会丢失，可以稍后重试。
- 目前尚未上架 Chrome Web Store，需要通过「加载已解压的扩展程序」安装。

## 项目结构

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

## 许可证

[MIT](LICENSE) © sitjac
