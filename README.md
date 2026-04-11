# Rolling Sky WebEditor

> 一套完整的 Rolling Sky（滚动的天空）关卡编辑与开发工具集

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Web](https://img.shields.io/badge/platform-Web-brightgreen.svg)](https://github.com/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/)

---

## 📖 项目简介

Rolling Sky WebEditor 是一个基于 Web 的关卡编辑与开发工具集，专为 **Rolling Sky（滚动的天空）** 游戏设计。项目灵感来源于 SQDLDEV，提供了一组完整的可视化工具，涵盖关卡编辑、图像查看、颜色管理、加密解密、主题生成、封面制作和 Tile 查询等核心功能。

### ✨ 特色功能

- 🎨 **现代化 UI**：精美的 macOS 风格界面，支持深色/浅色主题切换
- 🚀 **开箱即用**：纯前端实现，无需后端服务，浏览器即可运行
- 📱 **响应式设计**：完美支持桌面端和移动端
- 🛠️ **工具丰富**：7 个专业工具覆盖完整开发工作流
- ⚡ **高性能**：流畅的动画效果和实时预览

---

## 📁 项目结构

```
RollingSkyWebEditor/
├── index.html                          # 🏠 主页导航（带动画效果）
├── README.md                           # 📖 项目说明文档
├── Assets/                             # 🖼️ 共享资源目录
│   ├── Background1.png                 # 主页背景图
│   ├── MassifIcon.png                  # 主页 Logo
│   └── icon/                           # 工具图标
│       
└── Programs/                           # 🔧 工具程序目录
    ├── Level_Editor/                   # 1️⃣ 关卡编辑器
    ├── CMR_Decryptor/                  # 2️⃣ CMR 图像查看器
    ├── Level_Colorsets/                # 3️⃣ 颜色对照表
    ├── Level_Encryptor/                # 4️⃣ 关卡加密器
    ├── Level_Theme_Generator/          # 5️⃣ 主题生成器
    ├── Level_Thumbnail_Maker/          # 6️⃣ 封面生成器
    └── Level_Tile_LookUP/              # 7️⃣ Tile 查询器
```

---

## 🛠️ 工具列表

### 1. 🎮 关卡编辑器 (Level Editor)

> 可视化关卡编辑工具，支持障碍物放置与地形编辑

**功能特性：**
- 创建空白关卡（可自定义关卡长度）
- 支持导入 `.txt`、`.tmx` 格式关卡文件
- 可视化网格编辑界面
- 多种画笔工具：普通画笔、随机画笔、复制画笔、几何替换画笔
- 锁定滚动 / 编辑模式切换
- 支持自定义 Tileset 和模板功能
- 深色/浅色/灰度多种主题

**路径：** `Programs/Level_Editor/index.html`

---

### 2. 🖼️ CMR 图像查看器 (CMR Decryptor)

> 查看和转换 CMR 格式的图像文件

**功能特性：**
- **查看模式**：解码并预览 `.cmr` 文件的 PNG RGBA 数据
- **转换模式**：将 PNG/JPG/GIF 转换为 CMR 格式
- 支持多尺寸检测，智能识别图像尺寸
- 显示图像元数据（宽度、高度、文件大小）
- 导出 PNG 功能
- 深色/浅色主题切换

**路径：** `Programs/CMR_Decryptor/index.html`

---

### 3. 🎨 颜色对照表 (Level Colorsets)

> 颜色代码快速查询，点击复制颜色值

**功能特性：**
- 30+ 种主题场景颜色配置参考表
- 涵盖所有经典主题：山丘、天空、森林、沙漠、火山、幻想、城市等
- 每个主题包含 30+ 个颜色参数（primary、secondary、GUI 颜色、能量颜色等）
- 颜色可视化显示
- 快速查找和参考

**路径：** `Programs/Level_Colorsets/index.html`

---

### 4. 🔐 关卡加密器 (Level Encryptor)

> 对关卡数据进行加密和解密操作

**功能特性：**
- DES-CBC 算法加密/解密关卡数据
- 密钥：`20150528`，IV：`12345678`
- 输入/输出文本区域
- 下载加密/解密结果文件
- 操作通知提示（成功/失败/警告）
- 深色/浅色主题切换

**路径：** `Programs/Level_Encryptor/index.html`

---

### 5. 🎭 主题生成器 (Level Theme Generator)

> 快速生成关卡主题配置代码

**功能特性：**
- 添加/删除场景（Scene）
- 配置场景参数（行号、主题 ID）
- 14 种场景选项开关：
  - 树、火山塔、无边框机关、四棱锥
  - 沙漠棕榈树、摆杆、城市塔
  - 城市激光灯/激光炮、灰白滤镜
  - 科技电塔、RGB 色散、滤镜效果
- 场景排序（上移/下移）
- 自动生成 `LevelDesigner.cs` 代码
- 一键复制代码功能
- 拖拽排序支持

**路径：** `Programs/Level_Theme_Generator/index.html`

---

### 6. 📸 封面生成器 (Level Thumbnail Maker)

> 制作关卡视频封面，适用于 YouTube、Bilibili

**功能特性：**
- 上传关卡封面图片（325x512）
- 上传关卡背景图片（512x512）
- 丰富的自定义选项：
  - 关卡名称、钻石数量
  - 多种颜色配置
  - 明度调节、长宽比调节
  - 皇冠显示、"New" 标签
  - 镜像翻转
- Canvas 实时预览
- 下载 PNG 图片或工程文件（`.rsthumbnail`）
- 支持上传已有工程

**路径：** `Programs/Level_Thumbnail_Maker/index.html`

---

### 7. 🔍 Tile 查询器 (Level Tile LookUP)

> 查找 Tile ID 对应的地编数值

**功能特性：**
- 输入 Tile ID 快速查询
- 显示 Tile 预览图标
- Tile 详细信息展示
- Geobuffer 调试信息显示
- 深色/浅色主题切换

**路径：** `Programs/Level_Tile_LookUP/index.html`

---

## 🚀 快速开始

### 使用方法

 **直接打开**
   ```bash
   # 在浏览器中打开主页
   open index.html  # macOS
   # 或双击 index.html 文件
   ```
---

## 💻 技术栈

- **前端**：HTML5 + CSS3 + JavaScript (ES6+)
- **UI 库**：jQuery 3.6.0
- **加密**：CryptoJS（DES-CBC）
- **压缩**：pako（GZIP 解压缩）
- **图像处理**：Canvas API
- **设计风格**：macOS 风格 UI

---

## 🎨 界面预览

### 主页导航
- 浮动粒子背景动画
- 鼠标跟随光效
- 流畅的渐入动画
- 毛玻璃效果卡片
- 响应式设计

### 工具界面
- macOS 风格窗口（交通灯按钮）
- 深色/浅色主题切换
- 流畅的交互动画
- 实时预览功能

---

## 📝 开发指南

### 添加新工具

1. 在 `Programs/` 目录下创建新文件夹
2. 创建 `index.html` 及相关文件
3. 在主页 `index.html` 的 `.projects-list` 中添加链接
4. 在 `Assets/icon/` 中添加对应图标

### 自定义主题

各工具支持自定义主题，修改对应的 CSS 文件即可：
- `dark.css` - 深色主题
- `light.css` - 浅色主题
- `dark_grayscale.css` - 灰度主题

---


<div align="center">

**Made with ❤️ by Rolling Sky Community**

[⬆ 返回顶部](#rolling-sky-webeditor)

</div>
