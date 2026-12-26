# 参与 RNGenius

[English](CONTRIBUTING.md) · 简体中文 · [首页](README.zh-CN.md) · [界面检查](docs/qa.zh-CN.md) · [数据来源与致谢](docs/credits.zh-CN.md)

## 反馈问题

在 [Issues](https://github.com/taxi-exhaust/RNGenius/issues) 说明期望结果、实际结果和复现步骤。如果推荐看起来不对，请附上玩法、楼层或难度、准确 XP、目标、优化目标、加成、交易模式和手动报价。附上**推荐依据**截图和**行情与税费**里的更新时间会更方便复查。单独分享楼层链接不会带上这些设置。

如果缺少掉落或数据有误，请附游戏内物品名、保底所需 XP 和菜单截图或来源链接。遇到排版问题，请写明浏览器、界面语言和屏幕大小。请先从截图中裁掉个人信息。

## 本地运行

建议使用 Node.js 24 或 22.x 中的 22.12 及以上版本，另需 npm 和现代浏览器。在仓库根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 Vite 输出的网址即可。项目自带掉落数据和行情快照，无需 API 密钥或手动导入数据。按 Ctrl+C 停止开发服务器。

## 验证改动

| 改动内容             | 检查方式                                                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 文档                 | 在 Markdown 预览里检查两种语言、切换链接、章节跳转和图片。运行 `npx prettier --check "*.md" "docs/**/*.md"`。                |
| 应用或数据           | `npm run verify` 依次运行单元测试、TypeScript 检查、生产构建和路由生成。开发中可单独运行 `npm test` 或 `npm run typecheck`。 |
| 策略或 XP 区间       | `npm run check:guide` 对照图表与完整排行。`npm run check:corpses` 验证两种选目标模式下的各种开启组合。                       |
| 界面、导航或设置保存 | 先运行 `npm run verify` 构建，再运行下方的浏览器测试。按[手动检查清单](docs/qa.zh-CN.md)复查相关页面。                       |

浏览器测试会启动自己的服务器，将 `dist/` 挂在 `/RNGenius/` 路径下，并使用模拟的 API 响应。首次使用时可先安装 Playwright 的 Chromium。

```sh
npx playwright install chromium
npm run test:ui
```

已有兼容的 Chromium 时，直接运行 `CHROMIUM=/path/to/chromium npm run test:ui`，把路径换成本机浏览器路径。需要手动检查时，构建后运行 `npm run preview`。

## 准备提交

- **文档** — [快速上手](README.zh-CN.md)、[通用操作](docs/guide.zh-CN.md)、[各玩法示例](docs/activities.zh-CN.md)、致谢和界面检查分别维护。英文文件默认不加语言后缀，中文版用 `.zh-CN.md`。同步更新两版，确保语言链接可以在对应页面之间切换。
- **界面** — 同步更新各语言的[词典](src/i18n)。保留游戏内名称以便搜索。在窄屏手机和宽屏上分别检查各语言。
- **计算逻辑** — 在 [tests](tests) 中加入可复现的用例，注明行情、加成和 XP。规则尚未确认时，请给出依据并说明该假设会怎样影响结果。
- **拉取请求** — 目标分支选 `main`。概述改动和完成的检查。界面有变化时，请附改动前后的截图。[AI 维护说明](AGENTS.md)可查阅实现细节与模型参考。

## 翻译界面

[英文词典](src/i18n/en.ts)定义了文案键和参数。[简体中文词典](src/i18n/zh-CN.ts)和其他语言都使用相同的键。组件可直接读取 `t.boosts.allOn`，或调用带参数的 `t.board.collapse({ shown, total })`。尽量把完整句子放在词典里，方便译者调整语序。

新增语言时，可复制中文词典的结构，修改导出名称并保留 `typeof en` 类型标注。在[语言注册表](src/i18n/index.ts)中导入词典，向 `locales` 添加一项。键名用于保存语言偏好，唯一的 BCP 47 标签用于页面目录和 HTML 语言标记。若还没有对应的指南或预览图，可将 `docsSuffix` 设为空字符串，`preview` 设为 `start.webp`，沿用英文版。

运行 `npm run verify` 和浏览器测试，检查语言菜单、直接访问新语言目录以及切换语言后刷新的效果。

## 更新数据或素材

下列维护步骤会覆盖部分已纳入版本控制的文件，按需执行即可。[导入脚本](scripts/import_wiki.py)需要 Python 3.10 及以上版本、lxml 和 curl。脚本会复用 `.cache/` 中的文件，刷新时先移走对应的过期缓存。

1. 运行 `python3 scripts/import_wiki.py` 重新生成物品和掉落表。检查变更中的物品 ID、Wiki 别名、可选目标和掉落池权重。
2. 导入后运行 `npm run check:chests`。该命令依赖导入时生成的 `.cache/wiki-odds.json`，新克隆的仓库没有这个文件。复查两列品质对应的差异。
3. 更新图片时，导入后运行 `node scripts/artwork.mjs`。一并检查图标映射、图片和[素材来源清单](public/art/sources.txt)。
4. 更新备用行情时，确保已安装 curl，再运行 `npm run snapshot`。该命令会下载全部拍卖行分页。更新后请复查依赖价格的示例。
5. 运行 `npm run verify` 和上方相关检查。提交前复查生成文件的变更。

重建英文标题字体时，先运行 `npm ci`，再在 Python 环境中安装 `fonttools[woff]`，运行 `python3 scripts/pixel-fonts.py`。中文使用系统字体。

## 发布网站

`npm run build` 会在 `dist/` 下生成英文首页和五个玩法页面，在 `dist/zh-CN/` 下生成对应的简体中文页面，同时生成 `dist/.nojekyll` 和 `dist/sitemap.xml`。

通过 HTTP 提供整个 `dist/` 目录即可。资源使用相对路径，在 `/` 和 `/RNGenius/` 下都能加载。页面的规范网址和[站点地图](https://taxi-exhaust.github.io/RNGenius/sitemap.xml)中的网址始终指向正式站点 `https://taxi-exhaust.github.io/RNGenius/`。

项目使用 **Settings → Pages → Deploy from a branch → gh-pages → /(root)**。发布网站时，有推送权限的维护者先运行 `npm run verify`，检查构建结果，再用 `npx gh-pages -d dist --dotfiles` 发布。分享预览图取自 `docs/qa/start.webp` 和 `docs/qa/start.zh-CN.webp`。替换这两张截图后需重新构建并发布。只更新其他文档时无需重新部署 Pages。
