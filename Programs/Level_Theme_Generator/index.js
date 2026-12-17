function drag() {
  let a, b, c, d, e;
  document.addEventListener("dragstart", ({ target: d }) => {
    (a = d), (b = d.id), (e = d.parentNode.children);
    for (let b = 0; b < e.length; b += 1) e[b] === a && (c = b);
    d.classList.add('dragging');
  }),
    document.addEventListener("dragover", (a) => {
      a.preventDefault();
    }),
    document.addEventListener("drop", ({ target: f }) => {
      if (a) a.classList.remove('dragging');
      if ("list" == f.parentElement.id && f.id !== b) {
        a.remove(a);
        for (let a = 0; a < e.length; a += 1) e[a] === f && (d = a);
        console.log(c, d), c > d ? f.before(a) : f.after(a);
      }
    });
}
drag();
function createElementFromHTML(a) {
  var b = document.createElement("div");
  return (b.innerHTML = a.trim()), b.firstChild;
}
var list = document.getElementById("list"),
  template = list.innerHTML;
const offset = 1;
var id, pos;
setInterval(function () {
  for (var a, b = 0; b < list.children.length; b++)
    (a = list.children[b]),
      0 < a.children[2].value.length
        ? ((pos = "0"),
          0 < a.children[1].value.length
            ? (0 > parseInt(a.children[0].value) && (a.children[1].value = "0"),
              (pos = a.children[1].value),
              (a.children[1].value = parseInt(a.children[1].value)))
            : (a.children[1].value = 0),
          (id = 1),
          116 < parseInt(a.children[2].value) && (a.children[2].value = "116"),
          0 > parseInt(a.children[2].value) && (a.children[2].value = "0"),
          (id = a.children[2].value),
          (a.children[2].value = parseInt(a.children[2].value)),
          (a.children[0].innerText = themesdata.themename[parseInt(id)]))
        : (a.children[2].value = "0");
});
function update() {
  // 1) 归一化每个场景的行号 / 主题 ID，并刷新主题名
  var scenes = [];
  for (var i = 0; i < list.children.length; i++) {
    var li = list.children[i];
    var posInput = li.children[1];
    var idInput = li.children[2];

    var posVal = parseInt(posInput.value, 10);
    if (isNaN(posVal) || posVal < 0) posVal = 0;
    posInput.value = posVal;

    var idVal = parseInt(idInput.value, 10);
    if (isNaN(idVal) || idVal < 0) idVal = 0;
    if (idVal > 116) idVal = 116;
    idInput.value = idVal;
    li.children[0].innerText = themesdata.themename[idVal] || "";

    var flags = [];
    for (var c = 0; c < 14; c++) {
      flags.push(!!li.children[3].children[c].children[0].checked);
    }
    scenes.push({ pos: posVal, id: idVal, flags: flags });
  }

  // 2) 生成代码文本
  var output = [];
  if (isrsuMode()) {
    // RSU 模式：一行一个 Theme，带全部 14 个开关
    for (var a = 0; a < scenes.length; a++) {
      var sc = scenes[a];
      if (sc.id < 1) continue;
      output.push("new LevelDesigner.Theme(" + sc.pos + ", " + sc.id + ", 1f, " + sc.flags.join(", ") + ");");
    }
  } else {
    // WorldTheme 模式：按需裁剪末尾的 false 参数
    var lines = [];
    for (var b = 0; b < scenes.length; b++) {
      var s2 = scenes[b];
      if (s2.id < 1) continue;
      var args = trimTrailingFalse(s2.flags);
      lines.push("new LevelDesigner.Theme(" + s2.pos + ", " + s2.id + ", 1f" + (args.length ? ", " + args.join(", ") : "") + "),");
    }
    output.push("new LevelDesigner.WorldTheme(new LevelDesigner.Theme[" + lines.length + "]");
    output.push("{");
    for (var k = 0; k < lines.length; k++) output.push("    " + lines[k]);
    output.push("});");
  }

  var text = output.join("\n");
  var m = document.getElementById("content");
  var html = syntaxHighlight(text);
  if (m.dataset.raw !== text) {
    m.dataset.raw = text;
    m.innerHTML = html;
  }
}

// 从末尾开始去掉多余的 false，保持 C# 可选参数默认行为
function trimTrailingFalse(flags) {
  var end = flags.length;
  while (end > 0 && flags[end - 1] === false) end--;
  return flags.slice(0, end);
}

function isrsuMode() {
  var el = document.getElementById("isrsucheck");
  return !!(el && el.checked);
}


// ---------- C# 语法高亮（单遍扫描，字符串/注释内部的数字不会被误着色） ----------
var CS_KEYWORDS = new Set([
  "new","class","struct","namespace","using","public","private","protected","internal",
  "static","readonly","const","void","return","var","true","false","null","this","base",
  "if","else","for","foreach","while","do","switch","case","break","continue","default",
  "int","float","double","bool","string","char","byte","long","object","params","ref","out",
  "get","set","override","virtual","abstract","sealed","interface","enum","try","catch","finally","throw","in","is","as"
]);

function escapeHTML(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function syntaxHighlight(code) {
  var pattern = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(\b\d+(?:\.\d+)?f?\b)|([A-Za-z_][A-Za-z0-9_]*)|([{}()\[\];,.<>=+\-*\/%!&|?:]+)/g;
  var out = "";
  var last = 0;
  var m;

  while ((m = pattern.exec(code)) !== null) {
    out += escapeHTML(code.slice(last, m.index));
    var token = m[0];

    if (m[1]) {
      out += '<span class="tok-str">' + escapeHTML(token) + "</span>";
    } else if (m[2]) {
      out += '<span class="tok-com">' + escapeHTML(token) + "</span>";
    } else if (m[3]) {
      out += '<span class="tok-num">' + escapeHTML(token) + "</span>";
    } else if (m[4]) {
      if (CS_KEYWORDS.has(token)) {
        out += '<span class="tok-kw">' + escapeHTML(token) + "</span>";
      } else if (/^[A-Z]/.test(token)) {
        out += '<span class="tok-type">' + escapeHTML(token) + "</span>";
      } else {
        out += escapeHTML(token);
      }
    } else {
      out += '<span class="tok-punc">' + escapeHTML(token) + "</span>";
    }

    last = m.index + token.length;
  }

  out += escapeHTML(code.slice(last));
  return out;
}

// 复制代码函数
function copyCode() {
  const content = document.getElementById("content");
  // 获取纯文本内容（去除HTML标签）
  const textContent = content.innerText;
  
  if (!textContent || textContent.trim() === "") {
    return;
  }
  
  navigator.clipboard.writeText(textContent).then(() => {
    // 显示复制成功反馈
    const button = document.querySelector('.copy-button');
    const originalHTML = button.innerHTML;
    
    button.classList.add('copied');
    button.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M13.5 4.5L6 12L2.5 8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <span>已复制!</span>
    `;
    
    setTimeout(() => {
      button.classList.remove('copied');
      button.innerHTML = originalHTML;
    }, 2000);
  }).catch(err => {
    console.error('复制失败:', err);
  });
}
var Theme = {
    addNew(
      a = 0,
      b = 1,
      c = 1,
      d = !1,
      e = !1,
      f = !1,
      g = !1,
      h = !1,
      i = !1,
      j = !1,
      k = !1,
      l = !1,
      m = !1,
      n = !1,
      o = !1,
      p = !1,
      q = !1
    ) {
      function r(a) {
        return s.children[3].children[a].children[0].checked ? 1 : 0;
      }
      var s, t;
      (s = createElementFromHTML(template)),
        (t = s.children[3]),
        (t.children[0].children[0].checked = d),
        (t.children[1].children[0].checked = e),
        (t.children[2].children[0].checked = f),
        (t.children[3].children[0].checked = g),
        (t.children[4].children[0].checked = h),
        (t.children[5].children[0].checked = i),
        (t.children[6].children[0].checked = j),
        (t.children[7].children[0].checked = k),
        (t.children[8].children[0].checked = l),
        (t.children[9].children[0].checked = m),
        (t.children[10].children[0].checked = n),
        (t.children[11].children[0].checked = o),
        (t.children[12].children[0].checked = p),
        (t.children[13].children[0].checked = q),
        (s.children[1].value = a),
        (s.children[2].value = b);
      var u =
        "TD-" +
        b +
        "-" +
        r(0) +
        r(1) +
        r(2) +
        r(3) +
        r(4) +
        r(5) +
        r(6) +
        r(7) +
        r(8) +
        r(9) +
        r(10) +
        r(11) +
        r(12) +
        r(13) +
        "-" +
        a +
        "-" +
        parseInt(Math.random().toString().replace(".", ""));
      return (s.id = u), list.appendChild(s), Organization.updateButtons(), u;
    },
    addFromInput() {
      var a = document.getElementById("rsuinp");
      "" == a.value
        ? Theme.addNew()
        : "" != a.value && (Theme.importRsu(a.value), (a.value = ""));
    },
    importRsu(b) {
      for (var c = b.split(","), a = 0; a < c.length; a++)
        "true" == c[a] ? (c[a] = !0) : "false" == c[a] && (c[a] = !1);
      return Theme.addNew(
        c[0],
        c[1],
        c[2],
        c[4],
        c[5],
        c[6],
        c[7],
        c[8],
        c[9],
        c[10],
        c[11],
        c[12],
        c[13],
        c[14],
        c[15],
        c[16],
        c[17]
      );
    },
  },
  Organization = {
    updateButtons() {
      for (var a = 0; a < list.children.length; a++)
        (list.children[a].getElementsByClassName("down")[0].disabled =
          list.children.length - 1 == a),
          (list.children[a].getElementsByClassName("up")[0].disabled = 0 == a);
      update();
    },
  },
  Move = {
    up(a = this) {
      Move.mct(a, -1);
    },
    down(a = this) {
      Move.mct(a, 1);
    },
    mct(a, b) {
      var c = a.parentElement,
        d = c.parentElement;
      -1 === b && c.previousElementSibling
        ? d.insertBefore(c, c.previousElementSibling)
        : 1 == b &&
          c.nextElementSibling &&
          d.insertBefore(c, c.nextElementSibling.nextElementSibling),
        Organization.updateButtons();
    },
  };
(list.innerHTML = "");
