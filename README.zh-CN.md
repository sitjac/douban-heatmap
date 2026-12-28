# 豆瓣观影热力图

一个在豆瓣个人主页嵌入 GitHub 风格观影热力图的 Tampermonkey 用户脚本。

[English](README.md)

## 功能

- 在豆瓣个人主页展示 GitHub 风格的日历热力图
- 支持「近一年」和按年份查看历史记录
- 鼠标悬停查看当天观影数量、片名和评分
- 本地缓存，后续访问自动增量同步
- 按豆瓣 UID 隔离缓存
- 抓取节流，降低被豆瓣限制的风险

## 安装

1. 在浏览器中安装 [Tampermonkey](https://www.tampermonkey.net/)。
2. 打开 Tampermonkey 管理面板，新建一个脚本。
3. 将默认内容替换为 [`main.js`](main.js) 的完整代码并保存。
4. 确认 Tampermonkey 已被允许在 `douban.com` 上运行。

> **Chrome / Edge 用户：** 较新的 Chromium 版本需要为 Tampermonkey 开启 **「允许用户脚本 / Allow User Scripts」**。
> 打开 `chrome://extensions`（Edge 为 `edge://extensions`）→ Tampermonkey → 详情 → 开启 **允许用户脚本**；如果没有该选项，请先开启右上角的 **开发者模式**。

## 使用

1. 打开任意豆瓣个人主页，例如：
   `https://www.douban.com/people/your-uid/`
2. 首次使用时，点击热力图面板右上角的 **Sync Records**。
   - 首次同步会抓取全部「看过」历史，可能需要几分钟。
   - 豆瓣列表每页返回 15 条，脚本在翻页之间随机等待 1.5–2.3 秒。
3. 同步完成后，将鼠标悬停在格子上即可查看当天看过的片名和评分。
4. 通过下拉框在 **Recent Year（近一年）** 和具体年份之间切换。
5. 之后每次访问页面，脚本会立即渲染缓存数据，并自动执行一次静默增量同步检查新记录。

> **注意：**「近一年」只控制显示范围。首次同步会下载全部历史记录，这样年份下拉框才能查看更早的年份。

## 工作原理

1. 脚本匹配豆瓣个人主页 URL，从 `/people/<uid>/` 中提取用户 UID。
2. 在 `#db-usr-profile` 后插入热力图容器。
3. 通过 `GM_xmlhttpRequest` 请求 `movie.douban.com` 上的公开「看过」列表。
4. 使用 `DOMParser` 解析每一页，提取标题、条目 ID、观看日期和评分。
5. 合并记录，按 `id + date` 去重，并通过 `GM_setValue` 保存。
6. 按日期聚合记录，用 SVG 绘制五档颜色的日历热力图。

## 数据与隐私

- 所有数据都保存在本地浏览器中。
- 记录保存在 Tampermonkey 扩展存储中，键名为 `douban_movie_heatmap_<uid>`。
- 不会向任何第三方服务器发送数据；网络请求仅发往 `movie.douban.com`。
- 删除脚本或清除 Tampermonkey 扩展数据会同时删除缓存。

## 注意事项

- 仅抓取公开的「看过」列表。
- 脚本依赖豆瓣当前的页面结构；如果豆瓣改版，可能需要更新选择器。
- 网络错误或豆瓣限流可能导致同步中断；已缓存的数据不会丢失，可以稍后重试。

## 项目结构

```text
.
├── main.js            # Tampermonkey 用户脚本
├── README.md          # 英文文档
├── README.zh-CN.md    # 中文文档
└── LICENSE            # MIT 许可证
```

## 许可证

[MIT](LICENSE) © sitjac
