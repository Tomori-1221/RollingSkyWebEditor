# Rolling Sky WebEditor

> 站点对外名称为 **Rolling Sky Toolbox**。

一套跑在浏览器里的 **Rolling Sky（滚动的天空）** 关卡编辑、开发与视觉创作工具集 —— **11 个工具**，纯前端、零安装、零构建，所有数据都在本地浏览器里处理。

> 灵感与初版来自 [SQDLDEV](https://github.com/sqdldev)，本仓库在其基础上重做了界面与交互，并补齐了若干工具。

---

## 目录

- [快速开始](#快速开始)
- [工具一览](#工具一览)
- [工具详解](#工具详解)
  - [01 关卡编辑器](#01-关卡编辑器)
  - [02 CMR 图像查看器](#02-cmr-图像查看器)
  - [03 颜色对照表](#03-颜色对照表)
  - [04 ColorSet 可视化编辑](#04-colorset-可视化编辑)
  - [05 关卡加密器](#05-关卡加密器)
  - [06 主题生成器](#06-主题生成器)
  - [07 封面生成器](#07-封面生成器)
  - [08 Tile 查询器](#08-tile-查询器)
  - [09 图标编辑器](#09-图标编辑器)
  - [10 音频 BPM / 节拍表](#10-音频-bpm--节拍表)
  - [11 音乐可视化](#11-音乐可视化)
- [设计系统](#设计系统)
- [目录结构](#目录结构)
- [技术细节](#技术细节)
- [二次开发](#二次开发)
- [已知限制](#已知限制)
- [致谢与版权](#致谢与版权)

---

## 快速开始

工具页面用的是无构建的原生脚本 + 相对资源路径，建议用任意静态服务器打开（直接双击 `index.html` 在部分浏览器里会因为本地文件策略而失效）：

```bash
# 仓库根目录
python3 -m http.server 8765
# 然后访问 http://localhost:8765/
```

也可以直接双击 `index.html` —— Chrome / Edge 下大部分工具可用，Safari 建议用上面的方式。

**环境要求**：任一现代浏览器（Chrome / Edge / Safari / Firefox，已在 Chromium 与 WebKit 内核下验证）。少数功能依赖 CDN，见「[已知限制](#已知限制)」。

---

## 工具一览

| # | 工具 | 入口 | 一句话 |
|---|------|------|--------|
| 01 | 关卡编辑器 | `Programs/Level_Editor/index.html` | 可视化编辑关卡地形与障碍物，导入 / 导出 / 加密关卡文件 |
| 02 | CMR 图像查看器 | `Programs/CMR_Decryptor/index.html` | 解码 CMR 图像并预览，也可把普通图片批量转成 CMR |
| 03 | 颜色对照表 | `Programs/Level_Colorsets/index.html` | 75 套主题 × 31 个颜色参数，点击色块即复制 |
| 04 | ColorSet 可视化编辑 | `Programs/ColorSet_Editor/index.html` | 以色板总览编辑 `MaterialManager.colorSets` 的 301 组预设与 83 项参数，导出 C# / JSON |
| 05 | 关卡加密器 | `Programs/Level_Encryptor/index.html` | 关卡数据加密 / 解密，结果可直接下载 |
| 06 | 主题生成器 | `Programs/Level_Theme_Generator/index.html` | 按行号与主题 ID 排列场景，生成 `LevelDesigner` 的 C# 代码 |
| 07 | 封面生成器 | `Programs/Level_Thumbnail_Maker/index.html` | 制作关卡视频封面，6 套模板，导出 PNG 或可继续编辑的工程文件 |
| 08 | Tile 查询器 | `Programs/Level_Tile_LookUP/index.html` | 查 Tile ID 对应的名称、GeoBuffer 与预览图 |
| 09 | 图标编辑器 | `Programs/Game_IconTemplateMaker/index.html` | 拼装滚天商店图标（背景 / 球皮 / 球影 / 文字板），导出 1024² |
| 10 | 音频 BPM / 节拍表 | `Programs/Audio_Beat_Analyzer/index.html` | 导入本地音频自动检测 BPM 与首拍，按原版球速换算游戏行号；可载入现有关卡做音画对轴，或按节拍导出关卡骨架 |
| 11 | 音乐可视化 | `Programs/Music_Visualizer/index.html` | 上传音乐、中心图案与多张背景，实时生成随节拍律动的圆形可视化舞台；每张背景可自定义切换时刻、转场效果与时长；支持蓄力水波、疾速模糊等 9 种转场、MP4 导出与 PNG 截图 |

首页 `index.html` 是这 11 个工具的入口，也是唯一带站点顶栏的页面。

---

## 工具详解

### 01 关卡编辑器

**基本操作**

- 创建空白关卡（自定义长度，1 行 = 1 格），或导入 `.txt` / `.tmx`
- 画布按 `tilewidth=tileheight=64` 的网格渲染，行号每 5 格标注一次
- 调色板收录 2809 个 Tile（地编 1–2840，剔除 31 个保留号），位置可选 **底部 / 右侧 / 左侧**（记忆在 `localStorage`）
- 笔刷托盘：橡皮、输入地编值、吸管、Geo Start、Geo End；同一时刻只有一个是选中态
- **输入地编值**：直接输入 1–2840 的地编号，确认后在画布上点击 / 拖动即可批量摆放
- 菜单：文件（导出关卡）、编辑（返回、调色板模式）、关卡（查找 / 选取 Tile、保存到会话、传送门透明度、物件数量）
- 快捷键：`Ctrl/Cmd + S` 导出、`Ctrl/Cmd + F` 按编号定位调色板里的地编、`Ctrl/Cmd + G` 把画布上的地编取为当前笔刷、`Ctrl/Cmd + O` 物件统计、`Esc` 关弹层 / 返回

**扩展工具条**（右上角浮动，`editor-tools.js`）：再点一次已激活的工具即可退出，回到普通笔刷

- **撤销 / 重做**：一次拖动算一步，最多保留 300 步；`Ctrl/Cmd + Z` 撤销、`Ctrl/Cmd + Shift + Z` 或 `Ctrl/Cmd + Y` 重做，「编辑」菜单里也有对应项
- **矩形填充**：拖出一个矩形，整块填成当前笔刷的地编
- **直线**：从一个格子拖到另一个格子，沿连线摆放当前笔刷的地编（拖动时实时预览，抬键才生效，按 `Esc` 可取消）
- **选区**：拖拽框选；在选区内部拖动可移动选区框而不动关卡内容。`Ctrl/Cmd + C` 复制、`X` 剪切、`V` 粘贴、`Shift + V` 镜像粘贴（左右翻转）、`A` 全选、`Delete` 清空；粘贴落在当前选区框的位置
- **小地图**：左上角显示整个关卡的缩略图，按列排布，每列上下两端标出行号范围；已放置的地块用实心色块打底再叠 Tile 缩略图；白框是当前视口，点击或拖动可跳到对应行，也可以在下方输入框直接输行号跳转；标题实时显示当前视口所在的行段；开关状态会记住

换用吸管、Geo Start / End 或「输入地编值」时会自动退出扩展工具；直接在调色板选地编则只有选区工具会退出，矩形 / 直线会改用新选的地编。

**导出**

- 导出格式为 Tiled 风格的纯文本（`[header]` / `[tilesets]` / `[layer]`），可选择同时输出加密版本
- 另有「GeoBuffers」导出（按 z 值生成 `z坐标,geotype,#` 行，可直接复制）

**其它**

- 自带一份中文使用手册：`Programs/Level_Editor/instructional-manual/index.html`
- 性能上做过针对性处理：移除大面积 `backdrop-filter`、去掉 6000 个格子的 `will-change`、笔刷落子不再强制同步重排；1200 行满关卡滚动稳定在 16–17 ms/帧

### 02 CMR 图像查看器

- **查看**：解压 CMR（deflate 流）→ 按候选宽高匹配 RGBA 数据 → Y 轴翻转 → 渲染到 Canvas
- **转换**：把 PNG / JPG / GIF 编码为 CMR
- **批量转换**：一次拖入多张图（或按住 Ctrl / Shift 多选），会列出待转换清单，可逐个移除；点「全部转换为 ZIP」得到一个压缩包。同名的文件会自动加序号，不会互相覆盖。只拖一张图时仍是「预览 → 单独转换」的原流程
- 显示尺寸、通道、文件体积等元信息，可导出 PNG

### 03 颜色对照表

- 75 套主题 × 31 列（primary / secondary / guiLight / guiDark / guiButtonText / guiReveal …）
- 点击任意色块复制 `rgb(...)` 值
- 色块文字颜色按背景亮度自动选深 / 浅，深浅主题下都可读
- 表头与首列吸附，横向滚动查看全部列

### 04 ColorSet 可视化编辑

面向 `MaterialManager.colorSets`（游戏 5.7.0）的可视化编辑器，数据源为 `MaterialManager_colorSets.cs`。

- **色板总览**：301 组预设的列表，支持搜索、按筛选条件过滤、上一个 / 下一个跳转、复制预设、删除自定义预设
- **参数编辑**：每组预设 83 项参数，分 6 组 —— 场景（主色 / 副色 / 背景雾 / 前景雾 / 雾起止距离）、球体（漫反射 / 高光 / 环境高光 / 能量三色）、钻石（漫反射 / 反射 / 5 档粒子色）、敌人（基色 / 高光强度 / 光泽度）、界面（9 项 GUI 配色与遮罩透明度）、派生（相机背景、分数文字、钻石高光、能量粒子等 11 项由其它参数推导的只读项）
- **撤销 / 重做**：`Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z`
- **导出**：当前预设 C#、当前预设 JSON、全部预设 C#（`MaterialManager.colorSets.cs.txt`）、变更清单 JSON（`colorsets-changed.json`）；也可直接复制代码
- 改动自动写入 `localStorage`（`rs-colorset-editor-v3`），关掉页面再回来仍在

### 05 关卡加密器

- 与编辑器同一套算法：`TripleDES / CBC`，key `20150528`（8 字节，等价 DES），iv `12345678`，输出 Base64
- 加密结果可直接粘进编辑器，编辑器导出的密文也能在这里解回来（已做双向校验）
- 结果可一键下载为 `.txt`；非法密文与空输入都有明确提示

### 06 主题生成器

- 场景 = 一行 `LevelDesigner.Theme(row, themeId, ...)`，可增删、上移下移
- 14 个可选场景要素：树、火山塔、无边框机关、四棱锥、沙漠棕榈树、摆杆、城市塔、城市激光、灰白滤镜、科技电塔、RGB 色散、绿色 / 红色滤镜等
- 右侧实时生成 C# 代码，带语法高亮与「复制代码」

### 07 封面生成器

六套样式模板，界面统一命名为 **模板一 ~ 模板六**，顶部「样式模板」随时切换，默认仍为模板一。**六套模板共用「画布比例」开关：16:9（1024×576，默认）或 4:3（1024×768）**，切换后所有模板按所选比例重新排版，工程文件会保存该选择。

| 模板 | 名称 | 视觉风格 |
|------|------|----------|
| 一 | 经典横幅 | 封面图（325×512）+ 背景图（512×512），可调关卡名、钻石数、百分比、各类颜色、顶部 / 底部方块透明度、背景明度、镜像、皇冠与 “New” 角标；封面支持自定义圆角（0–80px） |
| 二 | 关卡卡片 | 左侧圆角封面（带投影）+ 底部压暗模糊背景 + 右侧圆角卡片（220–380 × 150–420），卡内含皇冠、关卡名、作者名、分割线、钻石、星级；9 项可调颜色 + 4 项独立字号（30%–250%）；元素间距随卡片高度等比伸缩，字号过大自动等比缩小 |
| 三 | 星幕海报 | 主题色渐变 + 光晕 + 斜向光带 + 圆环 + 暗角；左侧白边相框封面，右侧左对齐文字区（皇冠 → 关卡名 → 作者名 → 钻石 / 星级），无卡片底板与分割线 |
| 四 | 蓝图铭牌 | 白蓝科技风；切角白框封面 + 浅灰蓝渐变铭牌堆叠（标题牌 → 星级牌 → 皇冠牌 → 钻石牌 → 联合作者排）；支持 1–5 位联合作者，各自的名称与头像 |
| 五 | 关卡列表 | 移植自 Rolling Sky Thumbnail Maker 的 Level List：黑底内嵌面板，关卡名、星级条、皇冠、钻石当前 / 上限、百分比、右下角「当前关 / 总关数」 |
| 六 | 新版 RSGD | 移植自 Alternate / New RSGD Style：斜切封面 + 主画面截图 + 斜面板，可选 NEW 标签、白色斜向星条、Co-Level 徽标与 `Lv.编号` |

通用说明：

- 模板一 / 二 / 三各自保存「封面圆角」设置（模板一默认 0、模板二默认 5、模板三默认 12），并随工程保存
- 卡片模板的 New / Love 角标互斥，再次点击可关闭
- 每个模板各自记忆文字与图标颜色（关卡名 / 作者名 / 钻石 / 星级 / 百分比 / 计数 / 渐变等），切换模板互不影响
- 模板五 / 六素材全部内嵌在 `rsgd-assets.js`（源自 Rolling Sky Thumbnail Maker），模板二素材内嵌在 `card-assets.js`，均无需联网；字体 Sen Bold 位于 `Assets/font/Sen-Bold.ttf`
- Canvas 实时预览，导出 PNG 或 `.rsthumbnail` 工程文件（包含模板选择、画布比例、各模板的封面 / 背景 / 圆角 / 主题色 / 颜色 / 字体、模板四的联合作者、模板五的关卡计数与百分比、模板六的附加标识与主画面，可再导入继续改）

### 08 Tile 查询器

- 输入 0–2840 的地编值，实时显示名称、GeoBuffer、GeoType 与 64×64 预览
- 也支持 `?t=33` 直接打开某个地编
- 数据来自共享的 `Programs/Level_Editor/rsdata.js`（obstacledat 1.14.514）

### 09 图标编辑器

- 46 款球体皮肤 + 2 套地面（取自 `RollingSkyIcon_Template.psd`），皮肤列表可折叠，折叠时只显示当前皮肤 + 可换背景 + 球影 / 泡泡 / 猎豹移动 Logo / 文字板 / 地面三面配色
- 球、球影、地面各自带「位置与大小」调节（X / Y 坐标 + 大小百分比，可单独复位，与导出 PNG 完全一致）
- 文字板跟随地面同步平移与缩放，始终与地面左侧对齐
- 1024×1024 画布，等比缩放预览，可把图片直接拖进画布换背景
- 导出 PNG；资源内联在 `data.js`（WebP 编码，整目录约 2 MB）

### 10 音频 BPM / 节拍表

- 本地解码音频（MP3 / WAV / M4A / AAC / OGG / FLAC / WebM），不上传；自动检测 BPM、首拍偏移与置信度（纯 JS 加权谱通量 + 频谱梳状打分与拍点覆盖度粗筛多个候选速度，再对候选做粗→细三段梳状细化 + 抛物线插值，长曲精度可到 ±0.01 BPM），自动检测范围限定在 **80–210 BPM**（低于 80 的曲子会报成两倍速，可点「½ 减半」）；手动输入 / TAP 打拍仍允许 30–300 BPM
- 波形 Canvas 叠加小节 / 拍点线，支持缩放（按钮 / 滚轮）、拖动定位、点击跳转；空格播放 / 暂停，← → 5 秒，T 键打拍
- 手动修正：直接输入 BPM、±10 ms 微调首拍、½ 减半 / ×2 加倍、重新对齐、以播放位置为首拍
- 节拍表可按「每拍 / 每小节」切换，列出行号：输入原版球速百分比（如 `0.825`）按 `3.75 + 4.25 × 球速` 换算每秒行数（0.825 → 7.25625 行/秒，每行约 0.138 s），行号 = `round(起始行 + 秒 × 每秒行数)`；原版球从 y=2 起步，若按 `RowOf()` 的 +3 口径把起始行设为 3。支持手动改每秒行数反推球速、球速预设 0.525 / 0.825 / 1.0 / 1.2，以及复制表格、导出 CSV / JSON
- 分析时把音频重采样到 22.05 kHz、最多取前 180 秒（整首歌约 2–3 秒出结果），整首曲子的段落都参与速度判定
- 关卡对轴：载入「关卡编辑器」导出的 `.txt` 关卡（`[layer] data=` 每行 5 个数值；也可载入原生 `End*.txt` 格式），自动识别跳跃板 / 障碍行，在波形上标出这些行，并逐行给出「最近拍点 / 偏差 ms / 踩点或偏离」，默认容差 ±90 ms，可勾选「只看偏离」
- 节拍 → 关卡骨架：按已标定的 BPM、首拍偏移、球速与起始行，把拍点（或每小节）映射成关卡行号，地面 `#1` 铺满、标记行居中列放跳跃板 `#2`，导出为关卡编辑器可直接打开的 `.txt`，也可导出标记清单 CSV；把导出的文件再载入本工具即可验证是否全部踩点

### 11 音乐可视化

- 以参考视频为灵感的圆形音乐可视化舞台：中心图案（默认 `RollingSkyIcon.png`）+ 四根彩色环形频谱弦（内→外为紫 / 黄 / 白 / 青，可分别自定义）+ 胶片式连续分格环带（外带 36 格、每 3 格带一枚向内指针，内带 24 格；默认与中心图标同角速度顺时针滚动，速度可单独调节，0% 时静止）
- 四根弦是 AE Audio Spectrum 的 Analog Lines 效果：实时频谱沿圆周固定映射成径向位移 —— 从正上方 12 点方向开始，逆时针经左侧低频、底部中频到右侧高频，再以径向直线回到顶部起点；四根弦共用同一瞬间的频谱形状，只是振幅由内向外递增（约 0.32 / 0.48 / 0.66 / 0.86 R），同步伸缩、彼此嵌套。频谱值与频率位置绑定，不做时间上的环向传播，整组弦花不会旋转；不播放或暂停时归零为严格同心圆
- 屏幕中轴是一条向上起伏的音频频谱曲线：横轴按对数频率固定排布、低频在左，能量形成圆润山丘；底部可选对数分频频谱柱；Canvas 2D 纯前端绘制，无第三方库
- 音乐：点击或拖入本地音频，Web Audio `AnalyserNode` 实时取频谱；用全频带加权 spectral flux + 自适应阈值 + 180 ms 不应期检测重拍，节拍驱动弦的起伏与中心光晕
- 中心图案：默认使用 `Programs/Music_Visualizer/RollingSkyIcon.png`（可直接替换该文件更换默认图；若希望直接双击 `file://` 打开时也能截图 / 导出，请同步重新生成同目录的 `RollingSkyIconData.js`，它是该图的 data URL 副本）；也可上传 PNG / JPG / WebP（≤30 MB），自动裁成圆形并按「中心图标转速」旋转，PNG 透明区域透出底色，可一键恢复默认。中心图标与外环分格带各有一个转速滑块（0–100%，默认均为 20%），互不影响。图案外围有一圈随播放进度顺时针充能的发光进度环
- 背景：不提供内置预设，全部由用户上传（单张 ≤30 MB，最多 12 张，可多选或拖入）；没有背景时舞台使用素色底，首次上传后立即以当前默认转场显示；之后追加的背景保持待命，直到到达它自己的切换时刻。从背景图自动提取主色与暖色点亮外环；面板右上有 ← / → 手动切换按钮（键盘 ← / → 同效），暂停或播放中都可用
- 转场：全局默认 9 种具体效果（叠化、柔焦溶接、推镜叠化、蓄力水波、疾速模糊、圆环展开、百叶窗、故障切片、闪白）外加「随机转场」；默认转场时长 0.4–3.5 s，仅作为未单独设置时的缺省值
  - **蓄力水波**：整帧先左右 / 上下抖动并亮起能量环蓄力，随后从中心向四周快速扩散水波，背景图像被环状推挤产生扭曲
  - **疾速模糊**：整帧从轻模糊迅速加重，在峰值处白闪硬切到新背景，再迅速恢复清晰
- 按场景独立设置：点击背景卡片打开「场景设置」，可为这张背景单独填写切换时刻（如 `0:20.5`，可一键填入当前播放时间）、覆盖默认的转场效果与时长；每张背景只有一个切换时刻，保存后与「场景自动切换时间表」同步显示
- 自动切换：只按自定义时间点触发，到达时刻就切到对应背景并使用它自己的转场；同一时刻只触发一张。没有填写时刻的背景不会自动出现。回到开头、重播或单曲循环会使全部时刻重新生效；跳过式拖动不会补触发过期时刻，并会同步到目标时刻对应的场景；转场进行中会等它结束后再触发下一个；暂停时不会自动切换（手动 ← / → 不受影响）。系统开启「减少动态效果」时全局默认转场变为叠化并缩短时长
- 传输条：播放 / 暂停、回到开头、拖动进度、音量与静音、单曲循环、全屏（F 键），空格播放 / 暂停
- 画面调节：画面比例（16:9 / 4:3 / 1:1 / 9:16 / 21:9 / 实际视口）、弦波四色、律动响应、中心大小、中心图标转速、外环图案转速、背景压暗、屏幕频谱、氛围粒子、底部频谱，均可实时调节并一键重置
- 导出：截图保存当前画面 PNG；视频优先导出 **MP4（H.264 High + AAC 48 kHz）**，可选 1080p / 720p / 原始尺寸与 24 / 30 / 50 / 60 fps（只录舞台画面、不含界面）；浏览器没有 MP4 编码器时自动回退 WebM（VP9 / VP8 + Opus）。通过本地 HTTP 服务打开时可稳定导出 1080p60；直接双击 `file://` 打开时，图片改用 data URL 载入、默认图标使用 `RollingSkyIconData.js`，同样能截图与导出
- 适配 390–1440 px 的单列 / 双栏布局与深浅主题；实现位于 `Programs/Music_Visualizer/`：`visualizer.js` 为舞台引擎（含 9 种转场），`app.js` 负责上传、播放、场景调度与 MP4 导出

---

## 设计系统

全站采用 **Google Material Design 3（Material You）** 的设计语言，定义在 `Programs/flat.css`（工具页 + 首页）与 `Programs/Level_Editor/m3.css`（编辑器）：

```css
/* 颜色角色（种子 #0B57D0，深浅两套） */
--md-primary / --md-on-primary / --md-primary-container / --md-on-primary-container
--md-secondary / --md-tertiary      /* 以及各自的 container 角色 */
--md-surface / --md-on-surface / --md-on-surface-variant
--md-surface-container-lowest … --md-surface-container-highest   /* 5 级容器 */
--md-outline / --md-outline-variant
/* 形状 · 海拔 · 动效 */
--md-shape-xs/sm/md/lg/xl = 4 / 8 / 12 / 16 / 28 px
--md-elev-1/2/3
--md-ease = cubic-bezier(.2, 0, 0, 1)
```

- **字体**：Roboto（自托管 `Assets/font/Roboto-Variable.woff2`，300–700）为主字体，中文回退 Noto Sans SC / PingFang SC；代码与数据用 `Assets/font/RobotoMono-Variable.woff2`；封面工具另有 Outfit / Sen Bold / Urbanist
- **颜色体系**：以 `#0B57D0` 为种子色生成 Material 3 色板；`html[data-theme="light"]` 切换整套浅色角色：首次访问跟随系统 `prefers-color-scheme`，手动切换后写入 `localStorage.theme` 并固定下来（未手动选择时会继续跟随系统变化）。`Programs/theme.js` 负责读取偏好、注入 light / dark 图标，并在首页滚动时给顶栏加海拔
- **兼容别名**：`--bg / --surface / --surface-alt / --field / --ink / --ink-2 / --ink-3 / --line / --line-2 / --accent* / --radius*` 保留为上面颜色角色的别名，各工具页的私有样式无需改动即可跟随主题
- **形状与海拔**：面板 28px 圆角（`surface-container-low`，无描边）、次级卡片 24px、输入框 12px 填充式；按钮、芯片、FAB 全部为全圆角并带状态层。浮层（菜单 / 底部导航 / 工具托盘）使用 elevation 阴影
- **顶栏**：首页为 64px 毛玻璃顶栏 + pill 导航 tabs（选中态 `secondary-container`），滚动后加上 `elevation-2` 阴影；工具页为 `.page-nav`（返回胶囊 + 可横向滚动的 text tabs + 圆形主题按钮），窄屏下 tabs 横向滚动。锚点跳转留有 88px 的 `scroll-padding-top`
- **底部导航**：首页在 ≤720px 显示 Material 底部导航栏（首页 / 编辑器 / 查询 / 手册），指示器为 64×32 的状态药丸
- **首页卡片**：12 列栅格，按语义着色的 Material 卡片 —— `.tool--feature`（primary-container，6×2）、`.tool--showcase`（tertiary-container，5×2）、`.tool--wide`、`.tool--strip` / `.tool--medium` / `.tool--portrait` / `.tool--small`；≤1040px 收为 6 列，≤760px 两列，≤560px 单列列表
- **图标**：使用 Material Symbols 风格的实心路径，少量内联为 SVG sprite（`#i-home`、`#i-edit`、`#i-search`、`#i-book`、`#i-arrow`、`#i-map`），避免加载整套图标字体
- **编辑器**：自带样式表（`light.css`、`flat-override.css`、`editor-tools.css`），最后加载 `Programs/Level_Editor/m3.css` 把 `--flat-* / --mainbg / --inputbg / --buttonbg-*` 等变量映射到 Material 3 色板，并把开始页改成 28px 圆角卡片 + 填充式输入框 + 胶囊按钮；工作区托盘、底部面板与调色板继承同一套令牌
- **响应式**：1040 / 860 / 760 / 560 / 420 px 断点，双栏自动堆叠
- **动效与无障碍**：`Programs/snow.js` 已停用（保留为空 IIFE 以兼容旧引用），装饰性动画让位于 Material 状态层（hover 8% / active 12%）与过渡；统一 3px `:focus-visible` 焦点环、`::selection` 取 primary-container，并在 `prefers-reduced-motion` 下关闭过渡。使用手册目录为 M3 navigation drawer 列表，滚动时自动高亮当前章节

---

## 目录结构

```
RollingSkyWebEditor-main/
├── index.html                    # 工具总览（唯一带顶栏的页面）
├── README.md
├── lang.js                       # 编辑器多语言兼容层（补齐缺失的 Lang API）
├── Assets/
│   ├── icon/                     # 首页工具卡图标（favicon、AudioBeat、MusicVisualizer…）
│   ├── font/                     # Roboto / Roboto Mono / Outfit / Sen Bold / Urbanist（自托管）
│   └── MassifIcon.webp           # 站点装饰图
├── Programs/
│   ├── flat.css                  # 全站设计令牌与通用组件
│   ├── tileset.css               # Tile 切割规则（0–2840，编辑器与 Tile 查询共用）
│   ├── theme.js                  # 深浅主题切换
│   ├── font-picker.js            # 字体选择器（封面 / 图标工具共用）
│   ├── snow.js                   # 已停用（保留为兼容用的空脚本）
│   ├── Level_Editor/             # 01 编辑器
│   │   ├── index.html            #   开始页与画布骨架
│   │   ├── analytics.js          #   核心编辑逻辑
│   │   ├── editor-tools.js       #   撤销 / 矩形 / 直线 / 选区 / 小地图
│   │   ├── global.js             #   LevelEncryptor 等公共能力
│   │   ├── rsdata.js             #   obstacledat 1.14.514（Tile 名称 / GeoBuffer）
│   │   ├── m3.css                #   Material 3 皮肤
│   │   ├── stencils/             #   传送门 / 激光 / 俄罗斯方块等笔刷贴图
│   │   ├── tileset_custom/       #   自定义图集占位
│   │   └── instructional-manual/ #   中文使用手册（含配图）
│   ├── CMR_Decryptor/            # 02
│   ├── Level_Colorsets/          # 03
│   ├── ColorSet_Editor/          # 04（colorsets-data.js 为 301 组预设数据）
│   ├── Level_Encryptor/          # 05
│   ├── Level_Theme_Generator/    # 06
│   ├── Level_Thumbnail_Maker/    # 07（card-assets.js / rsgd-assets.js 内嵌素材）
│   ├── Level_Tile_LookUP/        # 08（tileset/TileSet.avif 为图集源）
│   ├── Game_IconTemplateMaker/   # 09（data.js 内嵌 46 款球皮 + 2 套地面）
│   ├── Audio_Beat_Analyzer/      # 10（analyzer.js 为 BPM 检测算法）
│   └── Music_Visualizer/         # 11（visualizer.js 舞台引擎 + app.js 交互）
```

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

**技术栈**：原生 HTML / CSS / JavaScript（无构建步骤；编辑器不使用 jQuery），CryptoJS 4.1.1（编辑器 / 加密器按需从 CDN 加载）、pako 2.1（CMR）、Canvas API、Web Audio API、MediaRecorder + WebCodecs。没有框架，也没有打包器 —— 改完刷新即可看到效果。

**性能约定**：画布格子不使用 `will-change` / `transition`，浮层避免大面积模糊，笔刷落子不做强制重排。当前 1200 行（6000 格）关卡在 1440×900 下滚动约 17 ms/帧。

**外部依赖**：仅两处 CDN —— CryptoJS（关卡加密相关）与 pako（CMR 解压）。其余功能完全离线可用。关卡编辑器内含一个可选的 Google Analytics 埋点（`global.js`），如不需要可自行移除。

---

## 二次开发

**加一个工具**

1. 在 `Programs/` 下新建目录与 `index.html`
2. 引入 `../flat.css` 与 `../theme.js`，套用 `.page` / `.page-nav` / `.page-head` 骨架，放一个 `<button data-theme-toggle>`；组件用 `.panel` / `.btn.btn-primary` / `.field` / `.tag`
3. 在首页 `index.html` 的 `.tool-grid` 里加一张卡片（图标放 `Assets/icon/`），按内容量选择 `.tool--feature / --showcase / --wide / --medium / --small / --strip / --portrait`，并同步更新「全部工具」旁的数量徽标
4. 在其他工具页的 `.page-nav-links` 里补上入口

**改主题色**：修改 `Programs/flat.css` 中 `:root`（深色）与 `html[data-theme="light"]`（浅色）里的 `--md-*` 角色（`--md-primary` 及其 container / on-* 配套），页面与工具会自动跟随；编辑器另在 `Programs/Level_Editor/m3.css` 的 `--m3-*` 和 `--flat-*` 映射里同步。

**改 Tile 图集**：替换 `Programs/Level_Tile_LookUP/tileset/TileSet.avif`（保持 2048×8000、32 列 × 64px 排布），必要时同步 `Programs/tileset.css` 顶部的 `--tileset01`。

---

## 已知限制

- 关卡编辑器的加密导出、加密器页面依赖 CDN 上的 CryptoJS；离线时会给出提示而不是静默失败。CMR 工具的解压依赖 CDN 上的 pako。其余工具离线可用。
- 关卡编辑器的加密 / 解密只做 Base64 层面的兼容，不校验收缩格式，密文被截断时会解密失败。
- 颜色对照表的数据是原站静态整理的，个别色块本身对比度就低（例如深色系 guiDark），文字色已按亮度自动处理。
- ColorSet 编辑器的数据快照自游戏 5.7.0；游戏更新后需要重新采集 `MaterialManager_colorSets.cs`。
- 音乐可视化导出 MP4 依赖浏览器的 H.264 编码器；缺失时自动回退 WebM。

---

## 致谢与版权

- **SQDLDEV** —— 初版编辑器与工具集的作者
- **Cyanoty** —— 关卡加密器
- 以及 Rolling Sky 社区里提供配色、Tile 数据与素材整理的朋友

游戏素材（贴图、图标）版权归原游戏及其权利人所有，本仓库仅用于社区工具与学习交流。
