





(function () {
  "use strict";

  var script = document.currentScript;
  var FONT_BASE = script && script.src
    ? new URL("../Assets/font/", script.src).href
    : new URL("../../Assets/font/", window.location.href).href;

  var FALLBACK_STACK =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", ' +
    '"Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif';

  var BUILTINS = [
    { key: "allo", label: "Allo Bold", file: "Allo-Bold.otf", family: "RS Allo" },
    { key: "outfit", label: "Outfit Variable", file: "Outfit-Variable.ttf", family: "RS Outfit" },
    { key: "urbanist", label: "Urbanist Bold", file: "Urbanist-Bold.ttf", family: "RS Urbanist" },
    { key: "sen", label: "Sen Bold", file: "Sen-Bold.ttf", family: "RS Sen" }
  ];

  var registry = Object.create(null);
  var loadPromises = Object.create(null);
  var uploadSeq = 0;

  BUILTINS.forEach(function (item) {
    registry[item.key] = {
      key: item.key,
      label: item.label,
      family: item.family,
      url: FONT_BASE + item.file,
      builtin: true,
      custom: false,
      dataUrl: ""
    };
  });

  function ensureLoaded(def) {
    if (!def) return Promise.reject(new Error("未知字体"));
    if (!loadPromises[def.key]) {
      var source;
      if (def.arrayBuffer) {
        source = def.arrayBuffer;
      } else {
        source = 'url("' + (def.dataUrl || def.url) + '")';
      }
      var face;
      try {
        face = new FontFace(def.family, source, { weight: "100 900", style: "normal" });
      } catch (err) {
        return Promise.reject(err);
      }
      loadPromises[def.key] = face.load().then(function (loadedFace) {
        document.fonts.add(loadedFace);
        return def;
      });
    }
    return loadPromises[def.key];
  }

  function readAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(reader.error || new Error("读取字体文件失败")); };
      reader.readAsDataURL(file);
    });
  }

  function readAsArrayBuffer(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error("读取字体文件失败")); };
      reader.readAsArrayBuffer(file);
    });
  }

  function stripExtension(name) {
    return String(name || "自定义字体").replace(/\.[^.]+$/, "");
  }

  function registerCustom(arrayBuffer, dataUrl, label) {
    uploadSeq += 1;
    var def = {
      key: "custom:" + uploadSeq,
      label: label || ("自定义字体 " + uploadSeq),
      family: "RS Custom " + uploadSeq,
      url: "",
      builtin: false,
      custom: true,
      dataUrl: dataUrl || "",
      arrayBuffer: arrayBuffer || null
    };
    registry[def.key] = def;
    return def;
  }

  function getDef(key) {
    return registry[key] || registry.allo;
  }

  function familyOf(key) {
    return '"' + getDef(key).family + '", ' + FALLBACK_STACK;
  }

  function fontString(key, sizePx, weight) {
    return (weight || 700) + " " + sizePx + "px " + familyOf(key);
  }

  function ensure(key) {
    return ensureLoaded(getDef(key));
  }

  function addFile(file) {
    if (!file) return Promise.reject(new Error("未选择字体文件"));
    return Promise.all([readAsArrayBuffer(file), readAsDataUrl(file)]).then(function (parts) {
      var def = registerCustom(parts[0], parts[1], stripExtension(file.name));
      return ensureLoaded(def).then(function () { return def; });
    });
  }

  function attach(options) {
    options = options || {};
    var select = options.select;
    var upload = options.upload;
    var status = options.status;
    var onChange = typeof options.onChange === "function" ? options.onChange : function () {};

    if (!select) throw new Error("RSFonts.attach: select 元素必填");

    var selectToken = 0;

    function setStatus(text, isError) {
      if (!status) return;
      status.textContent = text || "";
      if (status.classList) status.classList.toggle("is-error", !!isError);
    }

    function renderOptions() {
      var previous = select.value;
      select.innerHTML = "";
      Object.keys(registry).forEach(function (key) {
        var def = registry[key];
        var option = document.createElement("option");
        option.value = def.key;
        option.textContent = def.label;
        select.appendChild(option);
      });
      if (previous && registry[previous]) select.value = previous;
    }

    function selectKey(key, notify) {
      var def = getDef(key);
      var token = ++selectToken;
      setStatus("正在加载字体…");
      return ensureLoaded(def).then(function () {
        if (token !== selectToken) return registry[select.value] || def;
        select.value = def.key;
        setStatus(def.custom ? "已上传：" + def.label : "当前：" + def.label);
        if (notify) onChange(def);
        return def;
      }).catch(function (err) {
        console.error("[RSFonts] 字体加载失败", err);
        if (token !== selectToken) return registry[select.value] || def;
        setStatus("字体加载失败，请检查字体文件", true);
        var fallback = registry.allo;
        if (def.key !== "allo") {
          ensureLoaded(fallback).then(function () {
            if (token !== selectToken) return;
            select.value = fallback.key;
            if (notify) onChange(fallback);
          }).catch(function () {});
        }
        return fallback;
      });
    }

    renderOptions();
    var initialKey = options.defaultKey && registry[options.defaultKey] ? options.defaultKey : "allo";
    select.value = initialKey;
    selectKey(initialKey, !!options.notifyInitial);

    select.addEventListener("change", function () {
      selectKey(select.value, true);
    });

    if (upload) {
      upload.addEventListener("change", function () {
        var file = upload.files && upload.files[0];
        if (!file) return;
        var uploadToken = ++selectToken;
        setStatus("正在读取字体…");
        addFile(file).then(function (def) {
          renderOptions();
          if (uploadToken !== selectToken) return def;
          return selectKey(def.key, true);
        }).catch(function (err) {
          console.error("[RSFonts] 字体上传失败", err);
          if (uploadToken !== selectToken) return;
          setStatus("无法使用该字体文件：" + (err && err.message ? err.message : "格式不受支持"), true);
        }).then(function () {
          upload.value = "";
        });
      });
    }

    return {
      selectKey: selectKey,
      refreshOptions: renderOptions,
      addFile: addFile,
      addDataUrl: function (dataUrl, label) {
        if (!dataUrl) return Promise.reject(new Error("字体数据为空"));
        var def = registerCustom(null, dataUrl, label || "自定义字体");
        var token = ++selectToken;
        renderOptions();
        return ensureLoaded(def).then(function () {
          if (token === selectToken) select.value = def.key;
          return def;
        });
      }
    };
  }

  window.RSFonts = {
    defaultKey: "allo",
    builtins: BUILTINS.slice(),
    attach: attach,
    ensure: ensure,
    addFile: addFile,
    familyOf: familyOf,
    fontString: fontString,
    labelOf: function (key) { return getDef(key).label; },
    dataUrlOf: function (key) { return getDef(key).dataUrl || ""; },
    isCustom: function (key) { return !!getDef(key).custom; }
  };
})();
