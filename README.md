# Rolling Sky WebEditor

> 站点对外名称为 **Rolling Sky Toolbox**。

一套跑在浏览器里的 **Rolling Sky（滚动的天空）** 关卡编辑与开发工具集 —— 八个工具，纯前端，零安装，所有数据都在本地处理。

> 灵感与初版来自 [SQDLDEV](https://github.com/sqdldev)，本仓库在其基础上重做了界面与交互，并补齐了若干工具。

---

## 工具一览

| # | 工具 | 入口 | 一句话 |
|---|------|------|--------|
| 01 | 关卡编辑器 | `Programs/Level_Editor/index.html` | 可视化编辑关卡地形与障碍物，导入 / 导出 / 加密关卡文件 |
| 02 | CMR 图像查看器 | `Programs/CMR_Decryptor/index.html` | 解码 CMR 图像并预览，也可把普通图片转成 CMR |
| 03 | 颜色对照表 | `Programs/Level_Colorsets/index.html` | 75 套主题 × 31 个颜色参数，点击色块即复制 |
| 04 | 关卡加密器 | `Programs/Level_Encryptor/index.html` | 关卡数据加密 / 解密，结果可直接下载 |
| 05 | 主题生成器 | `Programs/Level_Theme_Generator/index.html` | 按行号与主题 ID 排列场景，生成 `LevelDesigner` 的 C# 代码 |
| 06 | 封面生成器 | `Programs/Level_Thumbnail_Maker/index.html` | 制作关卡视频封面，导出 PNG 或可继续编辑的工程文件 |
| 07 | Tile 查询器 | `Programs/Level_Tile_LookUP/index.html` | 查 Tile ID 对应的名称、GeoBuffer 与预览图 |
| 08 | 图标编辑器 | `Programs/Game_IconTemplateMaker/index.html` | 拼装滚天商店图标（背景 / 球皮 / 球影 / 文字板），导出 1024² |

首页 `index.html` 是这八个工具的入口，也是唯一带站点顶栏的页面。

---

## 快速开始

工具页面用的是无构建的原生脚本 + 相对资源路径，建议用任意静态服务器打开（直接双击 `index.html` 在部分浏览器里会因为本地文件策略而失效）：

```bash
# 仓库根目录
python3 -m http.server 8765
# 然后访问 http://localhost:8765/
```

也可以直接双击 `index.html` —— Chrome / Edge 下大部分工具可用，Safari 建议用上面的方式。

**环境要求**：任一现代浏览器（Chrome / Edge / Safari / Firefox，已在 Chromium 与 WebKit 内核下验证）。少数功能依赖 CDN，见下方「已知限制」。

---

## 设计系统

全站共用一套平面风格的设计语言，定义在 `Programs/flat.css`：

```css
--bg / --surface / --surface-alt / --field     /* 四级底色 */
--ink / --ink-2 / --ink-3                      /* 三级文字 */
--line / --line-2                              /* 两级描边 */
--accent / --accent-ink / --accent-soft        /* 强调色及其配套 */
--accent-fill / --accent-fill-hov              /* 实心按钮 */
```

- **没有窗口拟物**：早期版本照搬了 macOS 窗口（交通灯按钮、毛玻璃、圆角阴影），现在全部改为「页面 + 细边框分区」，阴影只用于浮层。
- **深浅双主题**：`Programs/theme.js` 读取 `localStorage.theme`，用 `<html data-theme="light">` 表示浅色，默认深色。每个页面放一个 `<button data-theme-toggle>` 即可，脚本会自动注入太阳 / 月亮图标并同步 `aria-label`。编辑器另有一套 `--flat-*` 变量，在 `Programs/Level_Editor/light.css` 里做浅色覆盖。
- **统一页面骨架**：`.page` + `.page-nav`（返回 / 兄弟工具 / 主题按钮）+ `.page-head`（eyebrow、标题、说明、右侧操作）+ 内容区。工具页不再有独立顶栏。
- **响应式**：960 / 1100 / 760 px 三个断点，窄屏下导航折行、双栏自动堆叠。

---

## 工具详解

### 01 关卡编辑器

- 创建空白关卡（自定义长度，1 行 = 1 格），或导入 `.txt` / `.tmx`
- 画布按 `tilewidth=tileheight=64` 的网格渲染，行号每 5 格标注一次
- 调色板 2809 个 Tile（地编 1–2840，剔除 31 个保留号），位置可选 **底部 / 右侧 / 左侧**（记忆在 `localStorage`）
- 笔刷托盘：橡皮、输入地编值、吸管、Geo Start、Geo End；同一时刻只有一个是选中态
- **输入地编值**：直接输入 1–2840 的地编号，确认后在画布上点击 / 拖动即可批量摆放
- 菜单：文件（导出关卡）、编辑（返回、调色板模式）、关卡（查找 / 选取 Tile、保存到会话、传送门透明度、物件数量）
- 快捷键：`Ctrl/Cmd + S` 导出、`Ctrl/Cmd + F` 按编号定位调色板里的地编、`Ctrl/Cmd + G` 把画布上的地编取为当前笔刷、`Ctrl/Cmd + O` 物件统计、`Esc` 关弹层 / 返回
- 导出格式为 Tiled 风格的纯文本（`[header]` / `[tilesets]` / `[layer]`），可选择同时输出加密版本；另有「GeoBuffers」导出（按 z 值生成 `z坐标,geotype,#` 行，可直接复制）
- 自带一份中文使用手册：`Programs/Level_Editor/instructional-manual/index.html`

性能上做过针对性处理：移除大面积 `backdrop-filter`、去掉 6000 个格子的 `will-change`、笔刷落子不再强制同步重排；1200 行满关卡滚动稳定在 16–17 ms/帧。

### 02 CMR 图像查看器

- **查看**：解压 CMR（deflate 流）→ 按候选宽高匹配 RGBA 数据 → Y 轴翻转 → 渲染到 Canvas
- **转换**：把 PNG / JPG / GIF 编码为 CMR
- 显示尺寸、通道、文件体积等元信息，可导出 PNG

### 03 颜色对照表

- 75 套主题 × 31 列（primary / secondary / guiLight / guiDark / guiButtonText / guiReveal …）
- 点击任意色块复制 `rgb(...)` 值
- 色块文字颜色按背景亮度自动选深 / 浅，深浅主题下都可读
- 表头与首列吸附，横向滚动查看全部列

### 04 关卡加密器

- 与编辑器同一套算法：`TripleDES / CBC`，key `20150528`（8 字节，等价 DES），iv `12345678`，输出 Base64
- 加密结果可直接粘进编辑器，编辑器导出的密文也能在这里解回来（已做双向校验）
- 结果可一键下载为 `.txt`；非法密文与空输入都有明确提示

### 05 主题生成器

- 场景 = 一行 `LevelDesigner.Theme(row, themeId, ...)`，可增删、上移下移
- 14 个可选场景要素：树、火山塔、无边框机关、四棱锥、沙漠棕榈树、摆杆、城市塔、城市激光、灰白滤镜、科技电塔、RGB 色散、绿色 / 红色滤镜等
- 右侧实时生成 C# 代码，带语法高亮与「复制代码」

### 06 封面生成器

- 两套样式模板，顶部「样式模板」随时切换，默认仍为经典横幅
  - **经典横幅**（1024×577，默认）：上传封面图（325×512）与背景图（512×512）；可调关卡名、钻石数、百分比、各类颜色、顶部 / 底部方块透明度、背景明度、长宽比、镜像、皇冠与 “New” 角标；封面支持自定义圆角
  - 两套模板共用「封面圆角」设置（0–80px，按 1024 宽画布像素计；经典默认 0、卡片默认 5），各自记住自己的取值并随工程保存
  - **关卡卡片**（1024×768，4:3，样式参考 `Level.png`）：左侧圆角关卡封面（用户上传，带投影），底部压暗模糊的背景（明暗度 / 模糊程度可调，背景可上传），右侧圆角卡片（尺寸 220–380 × 150–420、背景色可自定义，描边随背景色自动提亮）内含：皇冠（可整体显示 / 隐藏，数量 1–3）、关卡名称（第一行）、作者名称（第二行）、分割线、钻石（数量自定义）、分割线、星级（1–10 颗）
  - 卡片可调颜色：卡片背景色、分割线颜色、关卡名称颜色、作者名称颜色、标签文字颜色（Diamonds / Difficulty）、钻石数值文字颜色、钻石图标颜色、星级图标颜色
  - 卡片可调字号（各自独立，30%–250%）：关卡名称字号、作者名称字号、标签文字字号、钻石数值字号
  - 自适应排版：卡片宽度 / 高度变化或字号变化时，皇冠—名称—作者等距排列，内容整体在卡片内垂直居中；**各元素之间的上下间距随卡片高度等比伸缩**（间距权重参考原图比例，卡片越高间距越舒展，过矮时保底并等比缩小内容），**卡片与封面的水平间距随剩余空间等比伸缩**（始终保持原图的 间距:右边距 比例），字号过大或卡片过小时自动等比缩小，文字过长自动缩字，皇冠 / 星级 / 图标按内容宽度自动适配，永不溢出
  - 卡片封面角标：两个按钮「New 角标」（`NewLevel.png`）/「Love 角标」（`NiceLevel.png`），圆形角标压在封面左上角；两者互斥、再次点击可关闭
  - 卡片默认素材：`Background1.png`、`MassifCover.png`、`Diamond.png`、`Crown.png`、`LevelStar.png`、`NewLevel.png`、`NiceLevel.png`（全部内嵌在 `card-assets.js`，无需联网）
  - 卡片默认参数（即开即用的当前样式）：`Massif` / `Tomori1221_`、不显示皇冠（数量 3，勾选即显示）、20 钻石、3 星、背景亮度 65% / 模糊 20px、卡片 322×266、背景色 `#357f86`、分割线与文字全白、字号 100% / 129% / 129% / 100%
  - 卡片模板字体默认 Outfit（可在「文字字体」中切换 / 上传），工程文件会一并保存上述颜色、字号与角标选择
- Canvas 实时预览，导出 PNG 或 `.rsthumbnail` 工程文件（包含模板选择与两套模板各自的封面 / 背景，可再导入继续改）

### 07 Tile 查询器

- 输入 0–2840 的地编值，实时显示名称、GeoBuffer、GeoType 与 64×64 预览
- 也支持 `?t=33` 直接打开某个地编
- 数据来自共享的 `Programs/Level_Editor/rsdata.js`（obstacledat 1.14.514）

### 08 图标编辑器

- 33 款球体皮肤（取自 `RollingSkyIcon_Template.psd`）+ 可换背景 + 球影 / 泡泡 / 猎豹移动 Logo / 文字板 / 地面三面配色
- 1024×1024 画布，等比缩放预览，可把图片直接拖进画布换背景
- 导出 PNG；资源内联在 `data.js`（WebP 编码，整目录约 2 MB）

---

## 目录结构

```
RollingSkyWebEditor-main/
├── index.html                    # 工具总览（唯一带顶栏的页面）
├── README.md
├── lang.js                       # 编辑器多语言兼容层（补齐缺失的 Lang API）
├── Assets/
│   ├── icon/                     # 首页工具卡图标
│   └── *.png                     # 站点装饰图
├── Programs/
│   ├── flat.css                  # 全站设计令牌与通用组件
│   ├── tileset.css               # Tile 切割规则（0–2840，编辑器与 Tile 查询共用）
│   ├── theme.js                  # 深浅主题切换
│   ├── Level_Editor/             # 01 编辑器（analytics.js 为核心逻辑）
│   ├── CMR_Decryptor/            # 02
│   ├── Level_Colorsets/          # 03
│   ├── Level_Encryptor/          # 04
│   ├── Level_Theme_Generator/    # 05
│   ├── Level_Thumbnail_Maker/    # 06
│   ├── Level_Tile_LookUP/        # 07
│   └── Game_IconTemplateMaker/   # 08
```

编辑器相关：`index.html` 是开始页与画布骨架，`analytics.js` 是编辑逻辑，`global.js` 提供 `LevelEncryptor` 等公共能力，`light.css` / `flat-override.css` 负责主题与去窗口化的样式覆盖。

**Tile 切割**：`Programs/tileset.css` 用基础规则统一设置 `background-image`，再用 2841 条 `.N { background-position: ... }` 覆盖 0–2840 号地编；图是 `Programs/Level_Tile_LookUP/tileset/TileSet.avif`（2048×8000，32 列 × 64px，AVIF 4:4:4）。公式：`col=(N-1)%32`、`row=floor((N-1)/32)`，偏移 `-(col*64)px -(row*64)px`；0 号为空白占位。编辑器与 Tile 查询都只引这一份 CSS，改图只改 `tileset.css` 顶部的 `--tileset01`。

---

## 技术细节

**关卡文件**

```
[header]
width=5      height=1200    tilewidth=64   tileheight=64   orientation=orthogonal

[tilesets]
tileset=../tileset/tileset01.png,64,64,0,0

[layer]
0,0,0,0,0
```

**加密**：`CryptoJS.TripleDES` + CBC，key `20150528`、iv `12345678`，输出 Base64。编辑器与加密器页共用同一实现，可互相解密。

**技术栈**：原生 HTML / CSS / JavaScript（无构建步骤），jQuery 3.6（编辑器）、CryptoJS 4.0（编辑器 / 加密器）、pako 2.1（CMR）、Canvas API。没有框架，也没有打包器 —— 改完刷新即可看到效果。

**性能约定**：画布格子不使用 `will-change` / `transition`，浮层避免大面积模糊，笔刷落子不做强制重排。当前 1200 行（6000 格）关卡在 1440×900 下滚动约 17 ms/帧。

---

## 二次开发

**加一个工具**

1. 在 `Programs/` 下新建目录与 `index.html`
2. 引入 `../flat.css` 与 `../theme.js`，套用 `.page` / `.page-nav` / `.page-head` 骨架，放一个 `<button data-theme-toggle>`
3. 在首页 `index.html` 的 `.tool-grid` 里加一张卡片（图标放 `Assets/icon/`）
4. 在其他工具页的 `.page-nav-links` 里补上入口

**改主题色**：只改 `Programs/flat.css` 里的两段 `:root`（深 / 浅）即可，所有页面与编辑器（`light.css` 里另有 `--flat-*` 映射）会一起生效。

---

## 已知限制

- 编辑器的加密导出、加密器页面依赖 CDN 上的 CryptoJS；离线时会给出提示而不是静默失败。其余工具离线可用。
- 关卡编辑器的加密 / 解密只做 Base64 层面的兼容，不校验收缩格式，密文被截断时会解密失败。
- 颜色对照表的数据是原站静态整理的，个别色块本身对比度就低（例如深色系 guiDark），文字色已按亮度自动处理。

---

## 致谢

- **SQDLDEV** —— 初版编辑器与工具集的作者
- **Cyanoty** —— 关卡加密器
- 以及 Rolling Sky 社区里提供配色、Tile 数据与素材整理的朋友

游戏素材（贴图、图标）版权归原游戏及其权利人所有，本仓库仅用于社区工具与学习交流。
