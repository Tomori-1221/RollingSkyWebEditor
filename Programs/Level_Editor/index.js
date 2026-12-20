var cst1 = window.location.search,
  cst2 = new URLSearchParams(cst1),
  cst3 = cst2.get("key");
const cst4 = "BO0DlcDEGaLyAvBil2ONkvLvbbxnvlbOVBNHAe9R",
  discord = "https://discord.gg/HWcxZfes2H";
var newurl = "https://sqdldev.github.io/rolling-sky/";
function LOGIN() {
  function A(A, e) {
    return Math.floor(Math.random() * (e - A)) + A;
  }
  function e(e, b, s = 0, u = 99) {
    (document.body.style.overflow = "hidden auto"),
      (document.body.scrollTop = 0),
      (document.documentElement.scrollTop = 0),
      window.scrollTo(0, 0),
      (document.body.style.overflow = "hidden"),
      (t.style.display = "flex"),
      (num = s - 1),
      (i.innerHTML = "0%");
    var l = A(6, 7),
      d = A(0, 2);
    if ("0" == e) {
      i.innerHTML = num + "%";
      var r = setInterval(function () {
        140 > num
          ? (num++,
            100 == num && (n.classList = ["a"]),
            101 > num && (i.innerHTML = num + "%"),
            120 == num && (t.style.opacity = 0))
          : (clearInterval(r),
            (document.body.style.overflow = "hidden auto"),
            (t.style.display = "none"));
      }, l + d);
    }
    if ("1" == e)
      var r = setInterval(function () {
        num < u
          ? (num++, 23 == num, (i.innerHTML = num + "%"))
          : (clearInterval(r), b && o());
      }, l);
  }
  function o() {
    console.log("Successful Login"),
      sqdldev.runjs("analytics.js"),
      (document.getElementById("doc").style.opacity = 1),
      e("0", !1, s + 1);
  }
  var i = document.getElementById("percent"),
    t = document.getElementById("loader"),
    n = document.getElementById("splash");
  n.classList = ["a"];







































  var a = [
    "Tips: 这是一条提示",
    "Tips: 请在Editor Feedback中反馈问题",
    "希望你们能忍受各种bug哈哈哈",
    "你说得对,但是你说得对",
    "非常好编辑器,使我的笔刷旋转",
  ];
  null == localStorage.getItem("lastSplash") &&
    localStorage.setItem("lastSplash", "0");
  var b = (function (A, e) {
    return (
      (newRand = Math.floor(Math.random() * e)),
      newRand >= A && (newRand += 1),
      newRand
    );
  })(localStorage.getItem("lastSplash"), a.length - 1);
  localStorage.setItem("lastSplash", b),
    (n.innerHTML = a[b]
      .replaceAll("%splashTotal%", a.length)
      .replaceAll("<a href=", '<a target="_blank" href=')),
    (n.classList = ["t"]);
  var s = A(83, 91);
  e("1", !0, 0, s);
}
function WINDOWEXITALERT(A) {
  alert(A), (window.location.href = "https://sqdldev.github.io/rolling-sky/");
}
function delay(A) {
  return new Promise((e) => setTimeout(e, A));
}
function amogus() {
  const A = new Date();
  let e = A.getHours();
  if (3 == e) {
    return "Wait... did I do this at 3 AM? Wait.. hold on... didn't he tell me not to do this?";
  } else return "Hmm... I don't think this does anything...";
}
function openInstructionalManual() {
  var A =
      window.location.href.replace("index.html", "") + "instructional-manual/",
    e = window.open(A, "", "width=760, height=850");
  if (!e || e.closed || "undefined" == typeof e.closed) {
    var o = document.createElement("a");
    (o.href = A), o.click();
  }
}





