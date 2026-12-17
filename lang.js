/* 极简本地化兼容层（原项目引用的 lang.js 已缺失，这里保留编辑器所需的 Lang 接口） */
var Lang = {
  lang: "zh-CN",
  events: {},
  dict: {
    "": "",
    "webeditor.alerts.invalidname": "关卡名称格式无效。",
    "webeditor.alerts.loadinvalidlevel": "无法载入该关卡，文件可能已损坏。",
    "webeditor.alerts.overwritesessionlevel.one": "将会覆盖已保存的会话关卡，确定继续？",
    "webeditor.alerts.overwritesessionlevel.two": "会话关卡已保存。",
    "webeditor.alerts.previouslevelnone": "没有找到上次编辑的关卡。",
    "webeditor.alerts.saveinsession": "关卡已保存在会话中。",
    "webeditor.alerts.translationwarning": "检测到浏览器自动翻译，界面与坐标可能错位，建议关闭翻译后使用。",
    "webeditor.alerts.widescreenlevelwarn": "该关卡为宽屏关卡，已切换为宽屏显示。",
    "webeditor.main.objectcount.title": "物件数量",
    "webeditor.main.objectcount.tutorial": "当前关卡中的物件统计。",
    "webeditor.prompts.backtohome": "确定要返回首页吗？未导出的改动将丢失。",
    "webeditor.prompts.findtile": "输入要查找的 tile 编号",
    "webeditor.prompts.tiletobrush": "点击画布上的 tile 以选取为笔刷",
    "webeditor.prompts.tiletobrusherror": "该位置没有可选取的 tile。",
    "webeditor.stencilWarn.hide": "隐藏提示",
    "webeditor.stencilWarn.hideForever": "不再提示",
    "webeditor.stencilWarn.title": "该 tile 属于模板类素材，绘制效果可能受缩放影响。",
    "webeditor.tilepallet.favorites.edit": "编辑收藏",
    "webeditor.tilepallet.favorites.set.enter": "保存",
    "webeditor.tilepallet.favorites.set.title": "收藏夹",
    "webeditor.tilepallet.favorites.title": "收藏",
    "webeditor.tilepallet.favorites.tutorial": "把常用 tile 编号用英文逗号分隔填在这里：\n"
  },
  resolve: function (key) {
    if (key === undefined || key === null) return "";
    return Object.prototype.hasOwnProperty.call(this.dict, key) ? this.dict[key] : key;
  },
  setLang: function () {},
  onChange: function () {}
};
