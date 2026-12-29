/* ==========================================================================
   ColorSet 可视化编辑
   - 数据：colorsets-data.js（由 MaterialManager_colorSets_114.cs 解析出的 114 组、83 参数）
   - 参数顺序严格遵循 ColorSet.cs 构造函数
   - 编辑结果保存在 localStorage；可导出单条/整段 C# 与 JSON
   ========================================================================== */
(() => {
  'use strict';

  const RAW = (window.RS_COLORSET_DATA && Array.isArray(window.RS_COLORSET_DATA.presets))
    ? window.RS_COLORSET_DATA.presets
    : [];

  const $ = (id) => document.getElementById(id);
  const WHITE = [255, 255, 255];
  const SOURCE_FILE = (window.RS_COLORSET_DATA && window.RS_COLORSET_DATA.sourceFile) || 'MaterialManager.cs';
  // 214→114 预设库替换后升级存储键，避免旧 214 组的本地覆盖值污染新数据
  const STORAGE_KEY = 'rs-colorset-editor-v2';
  const N_PARAMS = 83;

  /* ---------- ColorSet 参数索引（ColorSet.cs 构造函数顺序） ---------- */
  const IDX = {
    Primary: 0, Secondary: 3,
    GuiLight: 6, GuiLightAlt: 9, GuiMid: 12, GuiMidAlt: 15, GuiDark: 18,
    GuiButtonText: 21, GuiReveal: 24, GuiOverlay: 27, GuiOverlayAlpha: 30,
    EnergyHigh: 31, Energy: 34, EnergyLow: 37,
    PickupDiff: 40, PickupRefl: 43,
    PickupParticles0: 46, PickupParticles1: 49, PickupParticles2: 52,
    PickupParticles3: 55, PickupParticles4: 58,
    BallDiff: 61, BallSpec: 64, BallSpecAmbi: 67,
    BackgroundFog: 70, ForegroundFog: 73,
    EnemySpec: 76, EnemySpecAmnt: 79, EnemyGloss: 80,
    FogStart: 81, FogEnd: 82
  };

  const c = (key, idx, label, hint) => ({ key, idx, kind: 'color', label, hint });
  const s = (key, idx, label, hint, min, max, step) => ({ key, idx, kind: 'scalar', label, hint, min, max, step });

  const GROUPS = [
    {
      id: 'scene', label: '场景',
      intro: '场景组决定镜头背景、地面棋盘与雾效。<code>BackgroundFog</code> 是相机清屏色；<code>ForegroundFog</code> 同时用于雾、地面与轨道调色；雾距在游戏内是相机到雾边界的距离。',
      fields: [
        c('Primary', IDX.Primary, '主题主色', 'Primary · 地面棋盘主色与轨道亮边'),
        c('Secondary', IDX.Secondary, '主题副色', 'Secondary · 地面棋盘副色'),
        c('BackgroundFog', IDX.BackgroundFog, '背景雾色', 'BackgroundFog · 相机背景 / 远景'),
        c('ForegroundFog', IDX.ForegroundFog, '前景雾色', 'ForegroundFog · 雾色、地面与分数文字基色'),
        s('FogStart', IDX.FogStart, '雾起始距离', 'FogStart · 开始起雾的世界距离', 0, 60, 1),
        s('FogEnd', IDX.FogEnd, '雾结束距离', 'FogEnd · 完全被雾覆盖的距离（应大于起始距离）', 1, 120, 1)
      ]
    },
    {
      id: 'ball', label: '球体',
      intro: '<code>BallDiff</code> 是球体漫反射基色，<code>BallSpec</code> 与 <code>BallSpecAmbi</code> 叠出玻璃高光；能量色从球心向外过渡，也就是 Rolling Sky 标志性的滚动光球。',
      fields: [
        c('BallDiff', IDX.BallDiff, '球体漫反射', 'BallDiff · 球体基色'),
        c('BallSpec', IDX.BallSpec, '球体高光', 'BallSpec · 镜面高光 / 钻石高光（PickupSpec 引用它）'),
        c('BallSpecAmbi', IDX.BallSpecAmbi, '球体环境高光', 'BallSpecAmbi · 轮廓与氛围光'),
        c('EnergyHigh', IDX.EnergyHigh, '能量高光色', 'EnergyHigh · 球内能量最亮处'),
        c('Energy', IDX.Energy, '能量主色', 'Energy · 球内能量主色'),
        c('EnergyLow', IDX.EnergyLow, '能量低光色', 'EnergyLow · 能量边缘与低光')
      ]
    },
    {
      id: 'pickup', label: '钻石',
      intro: '钻石由 <code>PickupDiff</code> 漫反射与 <code>PickupRefl</code> 反射描边构成；五组粒子色中，原版把 0 与 4 的透明度设为 0，实际可见的是 1–3。',
      fields: [
        c('PickupDiff', IDX.PickupDiff, '钻石漫反射', 'PickupDiff · 钻石本体主色'),
        c('PickupRefl', IDX.PickupRefl, '钻石反射描边', 'PickupRefl · 切面线与外描边'),
        c('PickupParticles0', IDX.PickupParticles0, '粒子色 0', 'PickupParticles0 · 原版 α = 0'),
        c('PickupParticles1', IDX.PickupParticles1, '粒子色 1', 'PickupParticles1 · 原版 α ≈ 50%'),
        c('PickupParticles2', IDX.PickupParticles2, '粒子色 2', 'PickupParticles2 · 原版 α ≈ 50%'),
        c('PickupParticles3', IDX.PickupParticles3, '粒子色 3', 'PickupParticles3 · 原版 α ≈ 50%'),
        c('PickupParticles4', IDX.PickupParticles4, '粒子色 4', 'PickupParticles4 · 原版 α = 0')
      ]
    },
    {
      id: 'enemy', label: '敌人',
      intro: '敌人整体使用 <code>EnemySpec</code> 基色，并叠加高光强度与光泽度：数值越高，棱线越亮、高光越锐利。',
      fields: [
        c('EnemySpec', IDX.EnemySpec, '敌人基色', 'EnemySpec · 敌人材质主色'),
        s('EnemySpecAmnt', IDX.EnemySpecAmnt, '高光强度', '_Specular · 原版常见 0.5 – 2', 0, 4, 0.05),
        s('EnemyGloss', IDX.EnemyGloss, '光泽度', '_Gloss · 原版常见 0.1 – 2', 0, 4, 0.05)
      ]
    },
    {
      id: 'gui', label: '界面',
      intro: '界面组控制 HUD 文字、暂停菜单、按钮、揭示环与遮罩染色。遮罩透明度为 0 时不会染色；<code>GuiOverlayAlpha</code> 是唯一位于颜色中间的浮点参数（index 30）。',
      fields: [
        c('GuiLight', IDX.GuiLight, '亮色文字', 'GuiLight · 主要文字与进度滑块'),
        c('GuiLightAlt', IDX.GuiLightAlt, '次亮文字', 'GuiLightAlt · 次要文字 / 钻石计数'),
        c('GuiMid', IDX.GuiMid, '中间色', 'GuiMid · 菜单标题条 / 控件描边'),
        c('GuiMidAlt', IDX.GuiMidAlt, '按钮底色', 'GuiMidAlt · 菜单按钮填充'),
        c('GuiDark', IDX.GuiDark, '暗色底', 'GuiDark · 面板底色'),
        c('GuiButtonText', IDX.GuiButtonText, '按钮文字', 'GuiButtonText · 按钮上的文字'),
        c('GuiReveal', IDX.GuiReveal, '揭示环', 'GuiReveal · 菜单揭示环 / 高亮标记'),
        c('GuiOverlay', IDX.GuiOverlay, '遮罩染色', 'GuiOverlay · 菜单遮罩颜色'),
        s('GuiOverlayAlpha', IDX.GuiOverlayAlpha, '遮罩透明度', 'GuiOverlayAlpha · 0 = 完全透明，1 = 完全不透明', 0, 1, 0.01)
      ]
    },
    { id: 'derived', label: '派生', intro: '', fields: [] }
  ];

  const FIELDS = [];
  GROUPS.forEach((g) => {
    g.fields.forEach((f) => { f.group = g.id; FIELDS.push(f); });
  });
  const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f]));
  const COLOR_INDEX = new Set();
  FIELDS.forEach((f) => { if (f.kind === 'color') { COLOR_INDEX.add(f.idx); COLOR_INDEX.add(f.idx + 1); COLOR_INDEX.add(f.idx + 2); } });

  /* ---------- 派生色定义（ColorSet.cs 构造函数内计算） ---------- */
  const DERIVED_DEFS = [
    { key: 'Camera', label: '相机背景', formula: '= BackgroundFog', get: (v) => colAt(v, IDX.BackgroundFog) },
    { key: 'Score', label: '分数文字', formula: 'ForegroundFog → 白 65%', get: (v) => mixRgb(colAt(v, IDX.ForegroundFog), WHITE, 0.65) },
    { key: 'PickupSpec', label: '钻石高光', formula: '= BallSpec', get: (v) => colAt(v, IDX.BallSpec) },
    { key: 'EnergyMidHigh', label: '能量中高光', formula: 'Energy → EnergyHigh 50%', get: (v) => mixRgb(colAt(v, IDX.Energy), colAt(v, IDX.EnergyHigh), 0.5) },
    { key: 'EnergyMidLow', label: '能量中低光', formula: 'Energy → EnergyLow 50%', get: (v) => mixRgb(colAt(v, IDX.Energy), colAt(v, IDX.EnergyLow), 0.5) },
    { key: 'EnergyP1', label: '能量粒子 1', formula: 'EnergyMidHigh · α 100%', get: (v) => mixRgb(colAt(v, IDX.Energy), colAt(v, IDX.EnergyHigh), 0.5) },
    { key: 'EnergyP2', label: '能量粒子 2', formula: 'Energy · α 66.7%', get: (v) => colAt(v, IDX.Energy) },
    { key: 'EnergyP3', label: '能量粒子 3', formula: 'EnergyMidLow · α 33.3%', get: (v) => mixRgb(colAt(v, IDX.Energy), colAt(v, IDX.EnergyLow), 0.5) },
    { key: 'PickupP1', label: '钻石粒子 1', formula: 'PickupParticles1 · α ≈ 50%', get: (v) => colAt(v, IDX.PickupParticles1) },
    { key: 'PickupP2', label: '钻石粒子 2', formula: 'PickupParticles2 · α ≈ 50%', get: (v) => colAt(v, IDX.PickupParticles2) },
    { key: 'PickupP3', label: '钻石粒子 3', formula: 'PickupParticles3 · α ≈ 50%', get: (v) => colAt(v, IDX.PickupParticles3) }
  ];
  const DERIVED_BY_KEY = Object.fromEntries(DERIVED_DEFS.map((d) => [d.key, d]));

  /* ---------- 小型工具 ---------- */
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const pad3 = (n) => String(n).padStart(3, '0');
  const cleanName = (str) => String(str == null ? '' : str).replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const esc = (str) => String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function colAt(v, idx) {
    return [
      clamp(Math.round(Number(v[idx]) || 0), 0, 255),
      clamp(Math.round(Number(v[idx + 1]) || 0), 0, 255),
      clamp(Math.round(Number(v[idx + 2]) || 0), 0, 255)
    ];
  }
  const getRGB = colAt;

  function rgbToHex(rgb) {
    return '#' + rgb.map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function mixRgb(a, b, t) {
    const k = clamp(t, 0, 1);
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  }
  function luminance(rgb) {
    const lin = rgb.map((x) => { const c2 = (clamp(x, 0, 255) / 255); return c2 <= 0.03928 ? c2 / 12.92 : Math.pow((c2 + 0.055) / 1.055, 2.4); });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  function contrastColor(rgb) { return luminance(rgb) > 0.42 ? '#101318' : '#ffffff'; }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function parseHexLoose(hex) {
    const str = String(hex || '').trim();
    let m = /^#?([0-9a-f]{6})$/i.exec(str);
    if (m) {
      const n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    m = /^#([0-9a-f]{3})$/i.exec(str);
    if (m) {
      return m[1].split('').map((ch) => parseInt(ch + ch, 16));
    }
    return null;
  }

  function fmtScalar(value, f) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    if (f && f.step >= 1) return String(Math.round(n));
    const fixed = Number(n.toFixed(3));
    return String(fixed);
  }

  function fmtNumber(n, idx) {
    if (!Number.isFinite(n)) return '0';
    if (COLOR_INDEX.has(idx) || idx === IDX.FogStart || idx === IDX.FogEnd) return String(Math.round(n));
    if (Number.isInteger(n)) return String(n);
    return String(Number(n.toFixed(4))) + 'f';
  }

  function normalizeValues(arr) {
    if (!Array.isArray(arr) || arr.length !== N_PARAMS) return null;
    const out = new Array(N_PARAMS);
    for (let i = 0; i < N_PARAMS; i++) {
      const n = Number(arr[i]);
      if (!Number.isFinite(n)) return null;
      out[i] = n;
    }
    return out;
  }
  function sameArr(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  /* ---------- 状态 ---------- */
  const state = {
    presets: [],
    byId: new Map(),
    currentId: null,
    filter: 'all',
    query: '',
    group: 'scene',
    history: [],
    redo: [],
    lastPushId: null,
    lastPushKey: null,
    lastPushAt: 0,
    saveTimer: null,
    warnedQuota: false,
    customSeq: 1,
    paletteBuilt: false
  };

  function current() { return state.byId.get(state.currentId) || null; }
  function isDirty(p) {
    if (!p) return false;
    if (p.custom) return !sameArr(p.v, p.base);
    return p.name !== '' || !sameArr(p.v, p.base);
  }
  function isAffected(p) { return p.custom || isDirty(p); }

  function initPresets() {
    state.presets = [];
    RAW.forEach((raw, index) => {
      const base = normalizeValues(raw.v);
      if (!base) return;
      const no = Number.isFinite(raw.i) ? raw.i : index + 1;
      state.presets.push({
        id: 'p' + no, origNo: no, sourceIndex: no - 1,
        custom: false, base, v: base.slice(), name: '',
        note: raw.note ? String(raw.note) : '', line: raw.line || null
      });
    });
    state.byId = new Map(state.presets.map((p) => [p.id, p]));
    state.customSeq = 1;
    state.currentId = state.presets[0] ? state.presets[0].id : null;

    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (stored && stored.version === 2) {
        if (stored.overrides && typeof stored.overrides === 'object') {
          Object.keys(stored.overrides).forEach((id) => {
            const p = state.byId.get(id);
            const ov = stored.overrides[id];
            if (!p || p.custom || !ov) return;
            const v = normalizeValues(ov.v);
            if (v) p.v = v;
            if (typeof ov.name === 'string') p.name = cleanName(ov.name);
          });
        }
        if (Array.isArray(stored.custom)) {
          stored.custom.forEach((item) => {
            if (!item) return;
            const v = normalizeValues(item.v);
            if (!v) return;
            const base = normalizeValues(item.base) || v.slice();
            let id = (typeof item.id === 'string' && /^c\d+$/.test(item.id)) ? item.id : null;
            let seq = Number.isFinite(Number(item.createdSeq)) ? Number(item.createdSeq) : null;
            if (id) {
              const num = Number(id.slice(1));
              if (seq == null) seq = num;
              state.customSeq = Math.max(state.customSeq, num + 1);
            } else {
              while (state.byId.has('c' + state.customSeq)) state.customSeq++;
              id = 'c' + state.customSeq;
              if (seq == null) seq = state.customSeq;
              state.customSeq++;
            }
            if (state.byId.has(id)) {
              while (state.byId.has('c' + state.customSeq)) state.customSeq++;
              id = 'c' + state.customSeq++;
            }
            state.customSeq = Math.max(state.customSeq, (seq || 0) + 1);
            const cp = {
              id, custom: true, origNo: null,
              sourceIndex: Number.isFinite(Number(item.sourceIndex)) ? Number(item.sourceIndex) : null,
              base, v, name: cleanName(item.name),
              note: String(item.note || ''), line: item.line || null,
              createdSeq: seq == null ? state.customSeq : seq
            };
            state.presets.push(cp);
            state.byId.set(id, cp);
          });
        }
        if (stored.currentId && state.byId.has(stored.currentId)) state.currentId = stored.currentId;
      }
    } catch (e) { /* 忽略损坏的本地存储 */ }

    if (!state.byId.has(state.currentId)) state.currentId = state.presets[0] ? state.presets[0].id : null;
  }

  /* ---------- 持久化 ---------- */
  function saveNow() {
    const overrides = {};
    const custom = [];
    state.presets.forEach((p) => {
      if (p.custom) {
        custom.push({
          id: p.id, name: p.name, v: p.v, base: p.base, note: p.note,
          line: p.line, sourceIndex: p.sourceIndex, createdSeq: p.createdSeq
        });
      } else if (isDirty(p)) {
        overrides[p.id] = { v: p.v, name: p.name };
      }
    });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 2, currentId: state.currentId, overrides, custom
      }));
    } catch (e) {
      if (!state.warnedQuota) {
        state.warnedQuota = true;
        toast('本地存储空间不足，本次修改未能自动保存');
      }
    }
  }
  function scheduleSave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(saveNow, 260);
  }

  /* ---------- 预设列表 ---------- */
  function searchMatch(p, tokens) {
    // 索引/名称与颜色分开：“#005” 这类 #纯数字 只匹配预设编号，避免误中任意颜色里的 005
    const indexParts = [p.name || '', p.note || '', p.custom ? '自定义 custom' : ''];
    if (!p.custom) indexParts.push('#' + pad3(p.origNo), '#' + p.origNo, pad3(p.origNo));
    const indexHay = indexParts.join(' ').toLowerCase();
    const colorParts = [];
    FIELDS.forEach((f) => {
      if (f.kind !== 'color') return;
      const hx = rgbToHex(colAt(p.v, f.idx));
      colorParts.push(hx, hx.slice(1), hx.toLowerCase(), hx.slice(1).toLowerCase());
    });
    const fullHay = indexHay + ' ' + colorParts.join(' ');
    return tokens.every((t) => /^#\d+$/.test(t) ? indexHay.includes(t) : fullHay.includes(t));
  }

  function visiblePresets() {
    const tokens = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = state.presets.filter((p) => {
      if (state.filter === 'modified' && (p.custom || !isDirty(p))) return false;
      if (state.filter === 'custom' && !p.custom) return false;
      if (tokens.length && !searchMatch(p, tokens)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (a.custom !== b.custom) return a.custom ? -1 : 1;
      if (a.custom) return a.createdSeq - b.createdSeq;
      return a.origNo - b.origNo;
    });
    return list;
  }

  function presetLabel(p) {
    if (p.custom) return p.name || 'custom';
    const no = '#' + pad3(p.origNo);
    const extra = p.name || p.note || '';
    return extra ? `${no} ${extra}` : no;
  }

  function presetItemHTML(p) {
    const swKeys = ['BackgroundFog', 'BallDiff', 'PickupDiff', 'Energy'];
    const sw = swKeys.map((k) => {
      const f = FIELD_BY_KEY[k];
      return `<i style="background:${rgbToHex(colAt(p.v, f.idx))}"></i>`;
    }).join('');
    const active = p.id === state.currentId;
    const extra = p.custom ? esc(p.name || '未命名') : (p.name || p.note ? `<em>${esc(p.name || p.note)}</em>` : '');
    const tag = p.custom ? `<span class="preset-tag">自定义</span>` : `<span>#${pad3(p.origNo)}</span>`;
    const sub = `BG ${rgbToHex(colAt(p.v, IDX.BackgroundFog))} · FOG ${Math.round(Number(p.v[IDX.FogStart]) || 0)}-${Math.round(Number(p.v[IDX.FogEnd]) || 0)}`;
    return `<button type="button" class="preset-item${active ? ' is-active' : ''}" data-id="${p.id}" role="option" aria-selected="${active}">
      <span class="preset-swatches">${sw}</span>
      <span class="preset-text"><strong>${tag}${extra}</strong><small>${sub}</small></span>
      ${isDirty(p) ? '<span class="preset-badge" title="已修改"></span>' : ''}
    </button>`;
  }

  function updatePresetCount(list) {
    const vis = list || visiblePresets();
    const filtering = state.filter !== 'all' || state.query.trim() !== '';
    $('presetCount').textContent = filtering ? `${vis.length}/${state.presets.length}` : String(vis.length);
  }

  function renderPresetList(opts = {}) {
    const { preserveScroll = true, revealActive = false } = opts;
    const list = visiblePresets();
    const scroller = $('presetList');
    const top = preserveScroll ? scroller.scrollTop : 0;
    if (!list.length) {
      let msg = '没有匹配的 ColorSet<br>试试 #编号、名称或 #RRGGBB';
      if (!state.query.trim()) {
        msg = state.filter === 'modified' ? '还没有修改过的预设' : '还没有自定义预设<br>点击下方「复制当前」创建';
      }
      scroller.innerHTML = `<div class="preset-empty">${msg}</div>`;
    } else {
      scroller.innerHTML = list.map(presetItemHTML).join('');
    }
    updatePresetCount(list);
    syncListActive();
    if (preserveScroll) scroller.scrollTop = top;
    if (revealActive) scrollActiveIntoView();
  }

  function syncListActive() {
    const items = $('presetList').querySelectorAll('.preset-item');
    items.forEach((el) => {
      const on = el.dataset.id === state.currentId;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function refreshPresetItem(id) {
    const scroller = $('presetList');
    const el = scroller.querySelector(`.preset-item[data-id="${id}"]`);
    const p = state.byId.get(id);
    if (!el || !p) return;
    const oldTop = scroller.scrollTop;
    el.outerHTML = presetItemHTML(p);
    scroller.scrollTop = oldTop;
  }

  function scrollActiveIntoView() {
    requestAnimationFrame(() => {
      const scroller = $('presetList');
      const el = scroller.querySelector('.preset-item.is-active');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      if (r.top < sr.top + 4) scroller.scrollTop += r.top - sr.top - 6;
      else if (r.bottom > sr.bottom - 4) scroller.scrollTop += r.bottom - sr.bottom + 6;
    });
  }

  function updatePosition() {
    const p = current();
    const vis = visiblePresets();
    if (!p) {
      $('presetPosition').textContent = '—';
      if ($('paletteCurrent')) $('paletteCurrent').textContent = '—';
      $('prevPreset').disabled = true;
      $('nextPreset').disabled = true;
      return;
    }
    const i = vis.findIndex((x) => x.id === p.id);
    $('presetPosition').textContent = i >= 0 ? `${i + 1} / ${vis.length}` : '—';
    $('prevPreset').disabled = i <= 0;
    $('nextPreset').disabled = i < 0 || i >= vis.length - 1;
  }

  function stepPreset(dir) {
    const vis = visiblePresets();
    if (!vis.length) return;
    let i = vis.findIndex((x) => x.id === state.currentId);
    if (i < 0) i = dir > 0 ? -1 : vis.length;
    const j = clamp(i + dir, 0, vis.length - 1);
    if (j === i || j < 0) return;
    selectPreset(vis[j].id);
    scrollActiveIntoView();
  }

  function ensureCurrentVisible() {
    const vis = visiblePresets();
    if (!vis.length) return;
    if (!vis.some((p) => p.id === state.currentId)) {
      selectPreset(vis[0].id);
      scrollActiveIntoView();
    }
  }

  /* ---------- 选择 / 头部 / 历史 ---------- */
  function selectPreset(id, opts = {}) {
    if (!state.byId.has(id)) return;
    if (state.currentId === id && !opts.force) { syncListActive(); return; }
    state.currentId = id;
    state.history = [];
    state.redo = [];
    state.lastPushId = null;
    state.lastPushKey = null;
    state.lastPushAt = 0;
    updateEditorHeader();
    renderEditor();
    syncListActive();
    if (state.paletteBuilt) updatePaletteValues();
    updatePosition();
    updateUndoRedo();
    if (opts.reveal) scrollActiveIntoView();
    scheduleSave();
  }

  function updateEditorHeader() {
    const p = current();
    if (!p) return;
    $('editorIndex').textContent = p.custom ? '自定义' : '#' + pad3(p.origNo);
    if ($('paletteCurrent')) $('paletteCurrent').textContent = presetLabel(p);
    const nameInput = $('editorName');
    nameInput.disabled = false;
    nameInput.value = p.name || '';
    nameInput.placeholder = p.custom
      ? '自定义配色名称…'
      : ('#' + pad3(p.origNo) + (p.note ? ' · ' + p.note : ' · 未命名'));
    $('btnDeleteCustom').hidden = !p.custom;
    updateEditorMeta();
  }

  function updateEditorMeta() {
    const p = current();
    if (!p) return;
    const parts = [];
    if (p.custom) {
      parts.push(p.sourceIndex != null ? `基于 colorSets[${p.sourceIndex}]` : '自定义预设');
    } else {
      parts.push(`colorSets[${p.origNo - 1}]`);
    }
    if (p.line) parts.push(`${esc(SOURCE_FILE)}:${p.line}`);
    if (p.note && !p.custom) parts.push(esc(p.note));
    if (isDirty(p)) parts.push(`<span class="meta-flag">已修改</span>`);
    let html = parts.join('<span class="meta-dot"></span>');
    if (isDirty(p)) {
      html += `<button class="btn btn-ghost btn-sm" id="btnReset" type="button" style="margin-left:auto;min-height:24px;padding:2px 8px;font-size:11px">${p.custom ? '恢复初始值' : '恢复原版'}</button>`;
    }
    $('editorMeta').innerHTML = html;
  }

  function snapshotOf(p) { return { id: p.id, v: p.v.slice(), name: p.name }; }

  function pushHistory() {
    const p = current();
    if (!p) return;
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (state.history.length && state.lastPushId === p.id && state.lastPushKey === state.lastFieldKey && now - state.lastPushAt < 800) {
      state.lastPushAt = now;
      return;
    }
    state.history.push(snapshotOf(p));
    if (state.history.length > 120) state.history.shift();
    state.redo = [];
    state.lastPushId = p.id;
    state.lastPushKey = state.lastFieldKey;
    state.lastPushAt = now;
    updateUndoRedo();
  }

  function updateUndoRedo() {
    $('btnUndo').disabled = state.history.length === 0;
    $('btnRedo').disabled = state.redo.length === 0;
  }

  function undo() {
    const p = current();
    if (!p || !state.history.length) return;
    const snap = state.history.pop();
    state.redo.push(snapshotOf(p));
    p.v = snap.v.slice();
    p.name = snap.name;
    state.lastPushAt = 0;
    state.lastPushKey = null;
    afterBulkChange();
  }

  function redo() {
    const p = current();
    if (!p || !state.redo.length) return;
    const snap = state.redo.pop();
    state.history.push(snapshotOf(p));
    p.v = snap.v.slice();
    p.name = snap.name;
    state.lastPushAt = 0;
    state.lastPushKey = null;
    afterBulkChange();
  }

  /* ---------- 参数编辑器 ---------- */
  function updateGroupTabs() {
    const tabs = $('groupTabs');
    tabs.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.group === state.group;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderGroupTabs() {
    $('groupTabs').innerHTML = GROUPS.map((g) => {
      const count = g.id === 'derived' ? '自动' : String(g.fields.length);
      return `<button type="button" role="tab" data-group="${g.id}" aria-selected="${g.id === state.group}" class="${g.id === state.group ? 'is-active' : ''}">${esc(g.label)}<small>${count}</small></button>`;
    }).join('');
  }

  function fieldRowHTML(f) {
    const p = current();
    if (f.kind === 'color') {
      const [r, g, b] = getRGB(p.v, f.idx);
      const hx = rgbToHex([r, g, b]);
      const raw = [0, 1, 2].map((k) => Number(p.v[f.idx + k]));
      const over = raw.some((x) => Number.isFinite(x) && (x < 0 || x > 255));
      const warnText = over
        ? `原值 ${raw.map((x) => Number.isFinite(x) ? x : '?').join(' / ')}：超出 0–255，色板显示与编辑按钳制值处理；未编辑该颜色时导出保留原值。`
        : '';
      return `<div class="field-row" data-field="${f.key}" data-kind="color" data-idx="${f.idx}">
        <div class="field-head">
          <div><span class="field-label">${esc(f.label)}<code class="field-key">${f.key}</code></span><span class="field-hint">${esc(f.hint)}</span><span class="field-hint field-hint--warn"${over ? '' : ' hidden'}>${esc(warnText)}</span></div>
        </div>
        <div class="color-controls">
          <input class="color-picker" type="color" value="${hx.toLowerCase()}" aria-label="${f.key} 颜色选择器">
          <input class="hex-input" type="text" value="${hx}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${f.key} HEX">
          <div class="rgb-inputs">
            <label class="rgb-input">R<input type="number" min="0" max="255" step="1" value="${r}" data-ch="0"></label>
            <label class="rgb-input">G<input type="number" min="0" max="255" step="1" value="${g}" data-ch="1"></label>
            <label class="rgb-input">B<input type="number" min="0" max="255" step="1" value="${b}" data-ch="2"></label>
          </div>
        </div>
      </div>`;
    }
    const val = Number(p.v[f.idx]);
    return `<div class="field-row" data-field="${f.key}" data-kind="scalar" data-idx="${f.idx}">
      <div class="field-head">
        <div><span class="field-label">${esc(f.label)}<code class="field-key">${f.key}</code></span><span class="field-hint">${esc(f.hint)}</span></div>
      </div>
      <div class="scalar-controls">
        <input class="scalar-range" type="range" min="${f.min}" max="${f.max}" step="${f.step}" value="${val}" aria-label="${f.key} 滑块">
        <input class="num-input" type="number" min="${f.min}" max="${f.max}" step="${f.step}" value="${fmtScalar(val, f)}" aria-label="${f.key} 数值">
      </div>
    </div>`;
  }

  function derivedCardsHTML() {
    const p = current();
    if (!p) return '';
    return DERIVED_DEFS.map((def) => {
      const rgb = def.get(p.v);
      const hx = rgbToHex(rgb);
      return `<button type="button" class="swatch-card" data-copy-key="derived:${def.key}" title="点击复制 ${hx}">
        <span class="swatch-card-color" style="background:${hx};color:${contrastColor(rgb)}">${hx}</span>
        <span class="swatch-card-body"><strong>${esc(def.label)}</strong><small>${esc(def.formula)}</small></span>
      </button>`;
    }).join('');
  }

  function renderEditor() {
    const p = current();
    const scroller = $('editorScroll');
    if (!p) { scroller.innerHTML = ''; return; }
    updateGroupTabs();
    const g = GROUPS.find((x) => x.id === state.group) || GROUPS[0];
    if (g.id === 'derived') {
      scroller.innerHTML = `<div class="group-intro">以下颜色由 ColorSet 构造函数自动计算，不能直接修改；点击卡片可以复制 HEX。修改任意输入分组后它们会同步更新。</div>
        <div class="palette-grid" style="margin-top:12px">${derivedCardsHTML()}</div>`;
    } else {
      scroller.innerHTML = (g.intro ? `<div class="group-intro">${g.intro}</div>` : '') + g.fields.map(fieldRowHTML).join('');
    }
    scroller.scrollTop = 0;
  }

  function syncRow(row, f, source) {
    const p = current();
    if (!p || !row || !f) return;
    if (f.kind === 'color') {
      const rgb = getRGB(p.v, f.idx);
      const hx = rgbToHex(rgb);
      const picker = row.querySelector('.color-picker');
      if (picker) picker.value = hx.toLowerCase();
      const hexIn = row.querySelector('.hex-input');
      if (hexIn && source !== 'hex') hexIn.value = hx;
      row.querySelectorAll('.rgb-input input').forEach((inp) => {
        const ch = Number(inp.dataset.ch);
        if (source === 'rgb' + ch) return;
        inp.value = rgb[ch];
      });
      const warn = row.querySelector('.field-hint--warn');
      if (warn) {
        const raw = [0, 1, 2].map((k) => Number(p.v[f.idx + k]));
        const over = raw.some((x) => Number.isFinite(x) && (x < 0 || x > 255));
        warn.hidden = !over;
        warn.textContent = over
          ? `原值 ${raw.map((x) => Number.isFinite(x) ? x : '?').join(' / ')}：超出 0–255，色板显示与编辑按钳制值处理；未编辑该颜色时导出保留原值。`
          : '';
      }
    } else {
      const val = Number(p.v[f.idx]);
      const range = row.querySelector('.scalar-range');
      const num = row.querySelector('.num-input');
      if (range && source !== 'scalar-range') range.value = String(val);
      if (num && source !== 'scalar-number') num.value = fmtScalar(val, f);
    }
  }

  function syncAllRows() {
    $('editorScroll').querySelectorAll('.field-row').forEach((row) => {
      const f = FIELD_BY_KEY[row.dataset.field];
      if (f) syncRow(row, f, 'all');
    });
  }

  /* ---------- 编辑后的同步 ---------- */
  function afterPresetEdited(f) {
    const p = current();
    if (!p) return;
    updateEditorMeta();
    if (state.paletteBuilt) updatePaletteValues();
    updatePosition();
    scheduleSave();
    if (state.filter !== 'all' || state.query.trim()) {
      renderPresetList({ preserveScroll: true });
    } else {
      refreshPresetItem(p.id);
    }
  }

  function afterBulkChange() {
    const p = current();
    if (!p) return;
    updateEditorHeader();
    renderEditor();
    if (state.filter !== 'all' || state.query.trim()) renderPresetList({ preserveScroll: true });
    else {
      refreshPresetItem(p.id);
      updatePresetCount();
      syncListActive();
    }
    if (state.paletteBuilt) updatePaletteValues();
    updatePosition();
    updateUndoRedo();
    scheduleSave();
  }

  function refreshListAfterName() {
    const p = current();
    if (!p) return;
    updateEditorMeta();
    if (state.filter !== 'all' || state.query.trim()) renderPresetList({ preserveScroll: true });
    else {
      refreshPresetItem(p.id);
      updatePresetCount();
      syncListActive();
    }
    if (state.paletteBuilt) updatePaletteValues();
    scheduleSave();
  }

  function resetCurrent() {
    const p = current();
    if (!p || !isDirty(p)) return;
    state.lastFieldKey = 'reset';
    pushHistory();
    p.v = p.base.slice();
    if (!p.custom) p.name = '';
    afterBulkChange();
    toast(p.custom ? '已恢复初始数值' : '已恢复原版 ColorSet');
  }

  /* ---------- 颜色 / 数值输入事件 ---------- */
  function applyColorEdit(f, rgb, row, source) {
    const p = current();
    if (!p) return;
    state.lastFieldKey = f.key + ':' + source;
    pushHistory();
    const next = rgb.map((x) => clamp(Math.round(Number(x) || 0), 0, 255));
    p.v[f.idx] = next[0];
    p.v[f.idx + 1] = next[1];
    p.v[f.idx + 2] = next[2];
    syncRow(row, f, source);
    afterPresetEdited(f);
  }

  function applyScalarEdit(f, value, row, source) {
    const p = current();
    if (!p) return;
    state.lastFieldKey = f.key + ':' + source;
    pushHistory();
    p.v[f.idx] = Number(value);
    syncRow(row, f, source);

    // 雾距约束：FogEnd 必须大于 FogStart，否则自动同步另一项。
    let coupledKey = null, coupledHint = '';
    if (f.key === 'FogStart' && p.v[IDX.FogEnd] <= p.v[f.idx]) {
      p.v[IDX.FogEnd] = Math.min(120, p.v[f.idx] + 1);
      if (p.v[IDX.FogEnd] <= p.v[f.idx]) p.v[f.idx] = p.v[IDX.FogEnd] - 1;
      coupledKey = 'FogEnd';
      coupledHint = `雾结束距离需大于起始距离，已自动调整为 ${fmtScalar(p.v[IDX.FogEnd], FIELD_BY_KEY.FogEnd)}`;
    } else if (f.key === 'FogEnd' && p.v[f.idx] <= p.v[IDX.FogStart]) {
      p.v[IDX.FogStart] = Math.max(0, p.v[f.idx] - 1);
      coupledKey = 'FogStart';
      coupledHint = `雾结束距离需大于起始距离，已自动调整起始距离为 ${fmtScalar(p.v[IDX.FogStart], FIELD_BY_KEY.FogStart)}`;
    }
    if (coupledKey) {
      const cRow = $('editorScroll').querySelector(`.field-row[data-field="${coupledKey}"]`);
      if (cRow) {
        syncRow(cRow, FIELD_BY_KEY[coupledKey], 'coupled');
        syncRow(row, f, 'coupled');
      }
      toast(coupledHint);
    }
    afterPresetEdited(f);
  }

  function bindEditorEvents() {
    const scroller = $('editorScroll');

    scroller.addEventListener('input', (e) => {
      const row = e.target.closest('.field-row');
      if (!row) return;
      const f = FIELD_BY_KEY[row.dataset.field];
      if (!f) return;
      const t = e.target;

      if (f.kind === 'color') {
        if (t.classList.contains('color-picker')) {
          const rgb = hexToRgb(t.value);
          if (rgb) applyColorEdit(f, rgb, row, 'picker');
        } else if (t.classList.contains('hex-input')) {
          const rgb = hexToRgb(t.value); // 输入时只接受完整 6 位
          if (rgb) applyColorEdit(f, rgb, row, 'hex');
        } else if (t.matches('.rgb-input input')) {
          if (t.value === '') return;
          const n = Number(t.value);
          if (!Number.isFinite(n) || n < 0 || n > 255) return;
          const rgb = getRGB(current().v, f.idx);
          rgb[Number(t.dataset.ch)] = n;
          applyColorEdit(f, rgb, row, 'rgb' + t.dataset.ch);
        }
      } else {
        if (t.classList.contains('scalar-range')) {
          const val = Number(t.value);
          if (Number.isFinite(val)) applyScalarEdit(f, val, row, 'scalar-range');
        } else if (t.classList.contains('num-input')) {
          if (t.value === '') return;
          const val = Number(t.value);
          if (!Number.isFinite(val) || val < f.min || val > f.max) return;
          applyScalarEdit(f, val, row, 'scalar-number');
        }
      }
    });

    scroller.addEventListener('change', (e) => {
      const row = e.target.closest('.field-row');
      if (!row) return;
      const f = FIELD_BY_KEY[row.dataset.field];
      if (!f) return;
      const t = e.target;

      if (f.kind === 'color') {
        if (t.classList.contains('hex-input')) {
          const rgb = parseHexLoose(t.value);
          if (rgb) {
            const cur = getRGB(current().v, f.idx);
            if (rgb[0] !== cur[0] || rgb[1] !== cur[1] || rgb[2] !== cur[2]) applyColorEdit(f, rgb, row, 'hex');
            else syncRow(row, f, 'all');
          } else {
            syncRow(row, f, 'all');
          }
        } else if (t.matches('.rgb-input input')) {
          const n = clamp(Math.round(Number(t.value) || 0), 0, 255);
          const rgb = getRGB(current().v, f.idx);
          const ch = Number(t.dataset.ch);
          if (rgb[ch] !== n) { rgb[ch] = n; applyColorEdit(f, rgb, row, 'rgb' + ch); }
          else syncRow(row, f, 'all');
        } else if (t.classList.contains('color-picker')) {
          const rgb = hexToRgb(t.value);
          if (rgb) {
            const cur = getRGB(current().v, f.idx);
            if (rgb[0] !== cur[0] || rgb[1] !== cur[1] || rgb[2] !== cur[2]) applyColorEdit(f, rgb, row, 'picker');
          }
        }
      } else if (t.classList.contains('num-input')) {
        const raw = Number(t.value);
        const n = Number.isFinite(raw) ? clamp(raw, f.min, f.max) : Number(current().v[f.idx]);
        if (n !== Number(current().v[f.idx])) applyScalarEdit(f, n, row, 'scalar-number');
        else syncRow(row, f, 'all');
      } else if (t.classList.contains('scalar-range')) {
        // 拖动结束后值已经应用；这里只做一次规范化显示
        syncRow(row, f, 'all');
      }
    });

    scroller.addEventListener('click', (e) => {
      const card = e.target.closest('.swatch-card[data-copy-key]');
      if (card) copyCardKey(card.dataset.copyKey);
    });

    $('groupTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-group]');
      if (!b) return;
      state.group = b.dataset.group;
      renderEditor();
    });

    $('editorMeta').addEventListener('click', (e) => {
      if (e.target.closest('#btnReset')) resetCurrent();
    });

    $('editorName').addEventListener('input', () => {
      const p = current();
      if (!p) return;
      const val = $('editorName').value.trim();
      if (val === p.name) return;
      state.lastFieldKey = 'name';
      pushHistory();
      p.name = val;
      refreshListAfterName();
    });

    $('editorName').addEventListener('blur', () => {
      const p = current();
      if (!p) return;
      const val = $('editorName').value.trim();
      if (val !== $('editorName').value) $('editorName').value = val;
    });
  }

  /* ---------- 自定义预设操作 ---------- */
  function addCustomPreset(values, name, sourceIndex = null, meta = {}) {
    let seq = state.customSeq++;
    while (state.byId.has('c' + seq)) seq = state.customSeq++;
    const id = 'c' + seq;
    const base = values.slice();
    const p = {
      id, custom: true, origNo: null, sourceIndex,
      base, v: base.slice(), name: cleanName(name),
      note: meta.note || '', line: meta.line || null, createdSeq: seq
    };
    state.presets.push(p);
    state.byId.set(id, p);
    return p;
  }

  // 新建自定义预设后，如果当前筛选/搜索把它藏起来了，就切回全部并清空搜索，避免"编辑着看不见的项"
  function revealForNewPreset(p) {
    if (visiblePresets().some((x) => x.id === p.id)) return;
    state.filter = 'all';
    state.query = '';
    const searchEl = $('presetSearch');
    if (searchEl) searchEl.value = '';
    $('presetFilter').querySelectorAll('button[data-filter]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.filter === 'all');
    });
  }

  function duplicateCurrent() {
    const src = current();
    if (!src) return;
    let name;
    if (src.name) name = src.name + ' 副本';
    else if (src.custom) name = '自定义副本';
    else if (src.note) name = src.note + ' 副本';
    else name = '#' + pad3(src.origNo) + ' 副本';
    name = cleanName(name);
    const p = addCustomPreset(src.v, name, src.sourceIndex, { note: src.note, line: src.line });
    revealForNewPreset(p);
    selectPreset(p.id, { force: true });
    renderPresetList({ preserveScroll: false });
    scrollActiveIntoView();
    toast('已复制为自定义预设');
  }

  function openConfirm(title, messageHTML, okLabel, onOk) {
    openModalShell(title, `<p class="modal-note">${messageHTML}</p>`,
      `<button class="btn btn-ghost" type="button" data-close>取消</button><button class="btn btn-primary" id="confirmOk" type="button">${esc(okLabel)}</button>`);
    const ok = $('confirmOk');
    if (ok) ok.addEventListener('click', () => { closeModal(); onOk(); });
  }

  function deleteCurrentCustom() {
    const p = current();
    if (!p || !p.custom) return;
    openConfirm('删除自定义预设', `确定删除「${esc(p.name || '未命名')}」吗？删除后无法撤销。`, '删除', () => {
      state.presets = state.presets.filter((x) => x.id !== p.id);
      state.byId.delete(p.id);
      if (state.filter === 'custom' && !state.presets.some((x) => x.custom)) {
        state.filter = 'all';
        $('presetFilter').querySelectorAll('button[data-filter]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.filter === 'all');
        });
      }
      const vis = visiblePresets();
      const basePreset = p.sourceIndex != null
        ? state.presets.find((x) => !x.custom && x.origNo === p.sourceIndex + 1)
        : null;
      const next = (basePreset && vis.includes(basePreset))
        ? basePreset
        : (vis[0] || state.presets.find((x) => !x.custom) || state.presets[0] || null);
      state.history = [];
      state.redo = [];
      state.lastPushAt = 0;
      if (next) {
        state.currentId = null;
        selectPreset(next.id, { force: true });
        renderPresetList({ preserveScroll: true, revealActive: true });
      } else {
        state.currentId = null;
        $('presetList').innerHTML = '<div class="preset-empty">没有可编辑的预设</div>';
        $('editorScroll').innerHTML = '';
        $('editorMeta').innerHTML = '';
        $('editorName').value = '';
        $('editorName').disabled = true;
        updatePosition();
        updatePaletteValues();
        updateUndoRedo();
      }
      scheduleSave();
      toast('已删除自定义预设');
    });
  }

  /* ---------- 色板总览 ---------- */
  function swatchCardHTML(f) {
    return `<button type="button" class="swatch-card" data-copy-key="${f.key}" data-palette-color="${f.key}" title="点击复制 HEX">
      <span class="swatch-card-color"></span>
      <span class="swatch-card-body"><strong>${esc(f.label)}</strong><small>${f.key} · idx ${f.idx}</small></span>
    </button>`;
  }
  function derivedCardHTML(def) {
    return `<button type="button" class="swatch-card" data-copy-key="derived:${def.key}" data-palette-derived="${def.key}" title="派生色 · 点击复制 HEX">
      <span class="swatch-card-color"></span>
      <span class="swatch-card-body"><strong>${esc(def.label)}</strong><small>${esc(def.formula)}</small></span>
    </button>`;
  }
  function scalarCardHTML(f) {
    return `<div class="swatch-card is-derived" data-palette-scalar="${f.key}" title="${esc(f.hint)}">
      <span class="swatch-card-color swatch-card-color--scalar"><span class="swatch-card-value"></span></span>
      <span class="swatch-card-body"><strong>${esc(f.label)}</strong><small>${f.key} · idx ${f.idx}</small></span>
    </div>`;
  }

  function buildPaletteBoard() {
    if (state.paletteBuilt) return;
    const parts = [];
    GROUPS.forEach((g) => {
      const colorFields = g.fields.filter((f) => f.kind === 'color');
      if (!colorFields.length) return;
      parts.push(`<section><h3 class="palette-group-title">${esc(g.label)} <small>${g.id.toUpperCase()}</small></h3><div class="palette-grid">`);
      colorFields.forEach((f) => parts.push(swatchCardHTML(f)));
      parts.push('</div></section>');
    });
    const scalarFields = FIELDS.filter((f) => f.kind === 'scalar');
    parts.push(`<section><h3 class="palette-group-title">数值参数 <small>SCALARS</small></h3><div class="palette-grid">`);
    scalarFields.forEach((f) => parts.push(scalarCardHTML(f)));
    parts.push('</div></section>');
    parts.push(`<section><h3 class="palette-group-title">派生色 <small>ColorSet 自动计算</small></h3><div class="palette-grid">`);
    DERIVED_DEFS.forEach((def) => parts.push(derivedCardHTML(def)));
    parts.push('</div></section>');
    $('paletteBoard').innerHTML = parts.join('');
    state.paletteBuilt = true;
    updatePaletteValues();
  }

  function paintSwatchCard(card, rgb) {
    const hx = rgbToHex(rgb);
    const colorEl = card.querySelector('.swatch-card-color');
    if (colorEl) {
      colorEl.style.background = hx;
      colorEl.style.color = contrastColor(rgb);
      colorEl.textContent = hx;
    }
  }

  function updatePaletteValues() {
    if (!state.paletteBuilt) return;
    const p = current();
    const empty = $('paletteEmpty');
    const board = $('paletteBoard');
    if (empty) empty.hidden = !!p;
    if (board) board.hidden = !p;
    if (!p) return;
    const v = p.v;
    board.querySelectorAll('[data-palette-color]').forEach((card) => {
      const f = FIELD_BY_KEY[card.dataset.paletteColor];
      if (f) paintSwatchCard(card, colAt(v, f.idx));
    });
    board.querySelectorAll('[data-palette-derived]').forEach((card) => {
      const def = DERIVED_BY_KEY[card.dataset.paletteDerived];
      if (def) paintSwatchCard(card, def.get(v));
    });
    board.querySelectorAll('[data-palette-scalar]').forEach((card) => {
      const f = FIELD_BY_KEY[card.dataset.paletteScalar];
      const valueEl = card.querySelector('.swatch-card-value');
      if (f && valueEl) valueEl.textContent = fmtScalar(v[f.idx], f);
    });
  }

  function copyCardKey(key) {
    if (!key) return;
    const p = current();
    if (!p) return;
    let rgb = null;
    let label = '';
    if (key.startsWith('derived:')) {
      const def = DERIVED_BY_KEY[key.slice(8)];
      if (!def) return;
      rgb = def.get(p.v);
      label = def.label;
    } else {
      const f = FIELD_BY_KEY[key];
      if (!f || f.kind !== 'color') return;
      rgb = colAt(p.v, f.idx);
      label = f.key;
    }
    const hx = rgbToHex(rgb);
    copyText(hx).then((ok) => toast(ok ? `已复制 ${label} ${hx}` : '复制失败，请手动选择文本'));
  }

  /* ---------- 导入 / 导出 ---------- */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 使用降级方案 */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function downloadText(filename, text, mime) {
    try {
      const blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    } catch (e) {
      toast('下载失败，请尝试复制内容');
    }
  }

  function fileSlug(p) {
    if (!p) return 'colorset';
    if (!p.custom) return 'colorset-' + pad3(p.origNo);
    const base = (p.name || 'custom').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 32);
    return 'colorset-' + (base || 'custom');
  }

  function orderedAll() {
    return state.presets.slice().sort((a, b) => {
      if (a.custom !== b.custom) return a.custom ? 1 : -1;
      if (a.custom) return a.createdSeq - b.createdSeq;
      return a.origNo - b.origNo;
    });
  }

  function csharpArgs(v) {
    return v.map((n, i) => fmtNumber(n, i)).join(', ');
  }

  function currentCs(p) {
    return `// ${presetLabel(p)}\nnew ColorSet(${csharpArgs(p.v)})`;
  }

  function csArrayFor(list) {
    const lines = ['private static ColorSet[] colorSets = new ColorSet[]', '{'];
    list.forEach((p) => {
      lines.push(`    new ColorSet(${csharpArgs(p.v)}), // ${presetLabel(p)}`);
    });
    lines.push('};');
    return lines.join('\n');
  }

  function jsonItem(p) {
    return {
      index: p.custom ? null : p.origNo,
      name: p.name || p.note || (p.custom ? 'custom' : ''),
      custom: !!p.custom,
      values: p.v.slice()
    };
  }

  function currentJson(p) {
    return JSON.stringify({
      source: 'MaterialManager.colorSets',
      count: 1,
      colorsets: [jsonItem(p)]
    }, null, 2);
  }

  function changedJson() {
    const list = orderedAll().filter(isAffected);
    return JSON.stringify({
      source: 'MaterialManager.colorSets',
      count: list.length,
      colorsets: list.map(jsonItem)
    }, null, 2);
  }

  function parseCSharpNumber(s) {
    if (typeof s === 'number') return s;
    let t = String(s).trim();
    if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[fFdDmM]$/.test(t)) t = t.slice(0, -1);
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
  }

  function stripComments(src) {
    let out = '', i = 0, quote = null;
    while (i < src.length) {
      const ch = src[i], nx = src[i + 1];
      if (quote) {
        out += ch;
        if (ch === '\\') { out += nx || ''; i += 2; continue; }
        if (ch === quote) quote = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; out += ch; i++; continue; }
      if (ch === '/' && nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (ch === '/' && nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
      out += ch; i++;
    }
    return out;
  }

  function splitArgs(inner) {
    const parts = [];
    let cur = '', depth = 0, quote = null;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (quote) {
        cur += ch;
        if (ch === '\\') { cur += inner[++i] || ''; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim() !== '' || parts.length) parts.push(cur);
    return parts;
  }

  function parseColorSetCalls(text) {
    const out = [];
    const re = /new\s+ColorSet\s*\(/g;
    let m;
    while ((m = re.exec(text)) && out.length < 600) {
      const start = re.lastIndex;
      let i = start, depth = 1, quote = null;
      for (; i < text.length; i++) {
        const ch = text[i], nx = text[i + 1];
        if (quote) {
          if (ch === '\\') { i++; continue; }
          if (ch === quote) quote = null;
          continue;
        }
        if (ch === '"' || ch === "'") { quote = ch; continue; }
        if (ch === '/' && nx === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
        if (ch === '/' && nx === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i++; continue; }
        if (ch === '(') depth++;
        else if (ch === ')') { depth--; if (depth === 0) break; }
      }
      if (depth !== 0) break;
      const inner = stripComments(text.slice(start, i));
      re.lastIndex = i + 1;
      const parts = splitArgs(inner);
      if (parts.length !== N_PARAMS) continue;
      const nums = parts.map(parseCSharpNumber);
      if (!nums.every(Number.isFinite)) continue;
      out.push({ name: '', values: nums, sourceIndex: null });
    }
    return out;
  }

  function normalizeJsonImport(obj) {
    const out = [];
    function add(item) {
      if (Array.isArray(item)) {
        if (item.length !== N_PARAMS) return;
        const nums = item.map(parseCSharpNumber);
        if (nums.every(Number.isFinite)) out.push({ name: '', values: nums, sourceIndex: null });
        return;
      }
      if (!item || typeof item !== 'object') return;
      const vals = item.values || item.v || item.params || item.colorSet;
      if (!Array.isArray(vals) || vals.length !== N_PARAMS) return;
      const nums = vals.map(parseCSharpNumber);
      if (!nums.every(Number.isFinite)) return;
      out.push({
        name: String(item.name || ''),
        values: nums,
        sourceIndex: Number.isFinite(Number(item.index)) ? Number(item.index) : null
      });
    }
    if (Array.isArray(obj)) {
      if (obj.length === N_PARAMS && obj.every((x) => typeof x === 'number' || typeof x === 'string')) add(obj);
      else obj.forEach(add);
    } else if (obj && typeof obj === 'object') {
      if (Array.isArray(obj.colorsets)) obj.colorsets.forEach(add);
      else if (Array.isArray(obj.presets)) obj.presets.forEach(add);
      else add(obj);
    }
    return out;
  }

  function parseImportText(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) throw new Error('内容为空，请先粘贴 C# 或 JSON 文本。');
    if (trimmed[0] === '{' || trimmed[0] === '[') {
      let obj;
      try { obj = JSON.parse(trimmed); } catch (e) { obj = undefined; }
      if (obj !== undefined) {
        const items = normalizeJsonImport(obj);
        if (!items.length) throw new Error('JSON 中未找到包含 83 个参数的 ColorSet 数据。');
        return items;
      }
    }
    if (/new\s+ColorSet\s*\(/.test(trimmed)) {
      const items = parseColorSetCalls(trimmed);
      if (!items.length) throw new Error('找到了 new ColorSet(...)，但没有参数恰好为 83 个的调用。');
      return items;
    }
    const parts = trimmed.replace(/[\[\]()]/g, '').split(/[\s,;]+/).filter(Boolean);
    if (parts.length === N_PARAMS) {
      const nums = parts.map(parseCSharpNumber);
      if (nums.every(Number.isFinite)) return [{ name: '', values: nums, sourceIndex: null }];
    }
    throw new Error('无法识别：请粘贴 new ColorSet(...)、导出的 JSON，或 83 个以逗号分隔的数值。');
  }

  function openModalShell(title, bodyHTML, footHTML) {
    closeModal();
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHTML;
    $('modalFoot').innerHTML = footHTML;
    $('modalBackdrop').hidden = false;
  }

  function closeModal() {
    const backdrop = $('modalBackdrop');
    if (backdrop) backdrop.hidden = true;
    const body = $('modalBody');
    if (body) body.innerHTML = '';
    const foot = $('modalFoot');
    if (foot) foot.innerHTML = '';
  }

  function openExportModal() {
    const cur = current();
    if (!cur) return;
    const all = orderedAll();
    const customCount = all.filter((p) => p.custom).length;
    const affected = all.filter(isAffected);
    const tabs = [
      {
        label: '当前 · C#', filename: fileSlug(cur) + '.cs.txt', mime: 'text/plain',
        note: `当前预设 <code>${esc(presetLabel(cur))}</code> 的单条 C# 构造调用。`,
        get: () => currentCs(cur)
      },
      {
        label: '当前 · JSON', filename: fileSlug(cur) + '.json', mime: 'application/json',
        note: '当前预设的完整 83 参数 JSON，可直接再次导入。',
        get: () => currentJson(cur)
      },
      {
        label: '全部 · C#', filename: 'MaterialManager.colorSets.cs.txt', mime: 'text/plain',
        note: `基础 ${RAW.length} 组 + 自定义 ${customCount} 组，可整段替换 <code>MaterialManager.cs</code> 中的 <code>colorSets</code> 声明。自定义预设追加在末尾，不改变基础数组下标。`,
        get: () => csArrayFor(all)
      },
      {
        label: '变更 · JSON', filename: 'colorsets-changed.json', mime: 'application/json',
        note: `仅包含被修改的原版预设与全部自定义预设（当前 ${affected.length} 组）。`,
        get: () => changedJson()
      }
    ];
    let active = 0;
    openModalShell('导出 / 生成代码',
      `<div class="modal-tabs" id="exportTabs"></div>
       <p class="modal-note" id="exportNote"></p>
       <textarea class="code-area" id="exportArea" readonly spellcheck="false"></textarea>`,
      `<button class="btn btn-ghost" type="button" data-close>关闭</button>
       <button class="btn" id="modalDownload" type="button">下载文件</button>
       <button class="btn btn-primary" id="modalCopy" type="button">复制内容</button>`);
    const tabsEl = $('exportTabs');
    const noteEl = $('exportNote');
    const areaEl = $('exportArea');
    tabsEl.innerHTML = tabs.map((t, i) => `<button type="button" class="modal-tab" data-tab="${i}">${esc(t.label)}</button>`).join('');
    function show(i) {
      active = clamp(i, 0, tabs.length - 1);
      tabsEl.querySelectorAll('.modal-tab').forEach((b, j) => b.classList.toggle('is-active', j === active));
      areaEl.value = tabs[active].get();
      noteEl.innerHTML = tabs[active].note;
    }
    tabsEl.addEventListener('click', (e) => {
      const b = e.target.closest('.modal-tab');
      if (b) show(Number(b.dataset.tab));
    });
    $('modalCopy').addEventListener('click', async () => {
      const ok = await copyText(areaEl.value);
      if (ok) {
        toast('已复制到剪贴板');
      } else {
        areaEl.focus();
        areaEl.select();
        toast('自动复制不可用，已选中内容，请按 Ctrl/⌘+C');
      }
    });
    $('modalDownload').addEventListener('click', () => {
      const t = tabs[active];
      downloadText(t.filename, areaEl.value, t.mime);
      toast('已开始下载 ' + t.filename);
    });
    show(0);
  }

  function openImportModal() {
    openModalShell('导入 ColorSet',
      `<p class="modal-note">支持粘贴 <code>new ColorSet(...)</code>、整段 <code>MaterialManager.cs</code>、导出的 JSON，或选择文本文件。每组必须恰好 83 个参数。</p>
       <div class="import-row">
         <label class="btn btn-sm file-btn">选择文件…<input type="file" id="importFile" accept=".txt,.cs,.json,application/json,text/plain"></label>
         <span class="modal-note" id="importFileName">未选择文件</span>
       </div>
       <textarea class="code-area" id="importArea" spellcheck="false" placeholder="在此粘贴 new ColorSet(...) 或 JSON …"></textarea>
       <p class="modal-note" id="importStatus">粘贴或选择文件后会自动解析。</p>`,
      `<button class="btn btn-ghost" type="button" data-close>取消</button>
       <button class="btn" id="btnImportApply" type="button" disabled>应用到当前预设</button>
       <button class="btn btn-primary" id="btnImportNew" type="button" disabled>导入为自定义预设</button>`);
    const area = $('importArea');
    const status = $('importStatus');
    const applyBtn = $('btnImportApply');
    const newBtn = $('btnImportNew');
    let parsed = [];

    function refresh() {
      parsed = [];
      applyBtn.disabled = true;
      newBtn.disabled = true;
      if (!area.value.trim()) {
        status.textContent = '粘贴或选择文件后会自动解析。';
        status.style.color = '';
        return;
      }
      try {
        parsed = parseImportText(area.value);
        status.textContent = `识别到 ${parsed.length} 组 ColorSet，每组 83 个参数。`;
        status.style.color = 'var(--ok)';
        applyBtn.disabled = parsed.length !== 1;
        newBtn.disabled = parsed.length < 1;
      } catch (err) {
        status.textContent = err.message;
        status.style.color = 'var(--md-error)';
      }
    }

    area.addEventListener('input', refresh);
    $('importFile').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      $('importFileName').textContent = file.name;
      const reader = new FileReader();
      reader.onload = () => { area.value = String(reader.result || ''); refresh(); };
      reader.onerror = () => { status.textContent = '读取文件失败。'; status.style.color = 'var(--md-error)'; };
      reader.readAsText(file, 'utf-8');
    });

    applyBtn.addEventListener('click', () => {
      if (parsed.length !== 1) return;
      const p = current();
      if (!p) return;
      state.lastFieldKey = 'import';
      pushHistory();
      p.v = parsed[0].values.slice();
      afterBulkChange();
      closeModal();
      toast('已应用到当前预设');
    });

    newBtn.addEventListener('click', () => {
      if (!parsed.length) return;
      let last = null;
      parsed.forEach((item, i) => {
        const fallback = item.name || `导入预设 ${state.customSeq + i}`;
        last = addCustomPreset(item.values, fallback, item.sourceIndex == null ? null : item.sourceIndex);
      });
      if (!last) return;
      revealForNewPreset(last);
      selectPreset(last.id, { force: true });
      renderPresetList({ preserveScroll: false });
      scrollActiveIntoView();
      closeModal();
      toast(`已导入 ${parsed.length} 组为自定义预设`);
    });
  }

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2300);
  }

  /* ---------- 初始化与事件绑定 ---------- */
  function bindGlobalEvents() {
    $('presetList').addEventListener('click', (e) => {
      const item = e.target.closest('.preset-item');
      if (!item) return;
      selectPreset(item.dataset.id);
    });

    $('presetSearch').addEventListener('input', (e) => {
      state.query = e.target.value || '';
      renderPresetList({ preserveScroll: false });
      ensureCurrentVisible();
      updatePosition();
    });

    $('presetFilter').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-filter]');
      if (!b) return;
      state.filter = b.dataset.filter;
      $('presetFilter').querySelectorAll('button').forEach((x) => x.classList.toggle('is-active', x === b));
      renderPresetList({ preserveScroll: false });
      ensureCurrentVisible();
      updatePosition();
    });

    $('btnDuplicate').addEventListener('click', duplicateCurrent);
    $('btnDeleteCustom').addEventListener('click', deleteCurrentCustom);
    $('btnUndo').addEventListener('click', undo);
    $('btnRedo').addEventListener('click', redo);

    $('btnImport').addEventListener('click', openImportModal);
    $('btnExport').addEventListener('click', openExportModal);
    $('btnCopyCs').addEventListener('click', async () => {
      const p = current();
      if (!p) return;
      const ok = await copyText(currentCs(p));
      if (ok) {
        toast(`已复制 ${presetLabel(p)} 的 C# ColorSet`);
      } else {
        openExportModal();
        const a = $('exportArea');
        if (a) { a.focus(); a.select(); }
        toast('自动复制不可用，已打开导出面板并选中内容');
      }
    });

    $('prevPreset').addEventListener('click', () => stepPreset(-1));
    $('nextPreset').addEventListener('click', () => stepPreset(1));

    $('paletteBoard').addEventListener('click', (e) => {
      const card = e.target.closest('.swatch-card[data-copy-key]');
      if (card) copyCardKey(card.dataset.copyKey);
    });

    $('modalClose').addEventListener('click', closeModal);
    $('modalBackdrop').addEventListener('mousedown', (e) => {
      if (e.target === $('modalBackdrop')) closeModal();
    });
    $('modalFoot').addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('modalBackdrop').hidden) { closeModal(); return; }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const active = document.activeElement;
      const typing = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
      if (typing) return;
      const key = e.key.toLowerCase();
      if (key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (key === 'y') { e.preventDefault(); redo(); }
    });

    window.addEventListener('beforeunload', () => {
      if (state.saveTimer) { clearTimeout(state.saveTimer); saveNow(); }
    });
  }

  function init() {
    if (!RAW.length) {
      document.body.innerHTML = '<main style="padding:40px;font-family:sans-serif"><h1>ColorSet 可视化编辑</h1><p>未找到 colorsets-data.js 中的数据，请确认该文件与 index.html 位于同一目录。</p></main>';
      return;
    }
    initPresets();
    renderGroupTabs();
    bindEditorEvents();
    bindGlobalEvents();
    buildPaletteBoard();

    updateEditorHeader();
    renderEditor();
    renderPresetList({ preserveScroll: false, revealActive: true });
    updatePosition();
    updateUndoRedo();
  }

  init();
})();
