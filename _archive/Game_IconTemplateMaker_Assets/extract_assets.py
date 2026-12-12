import base64
import io
import json
import os
import warnings

from PIL import Image, ImageChops
from psd_tools import PSDImage
from psd_tools.psd.tagged_blocks import Tag

warnings.filterwarnings("ignore")

PSD = "RollingSkyIcon_Template.psd"
psd = PSDImage.open(PSD)


def all_layers():
    out = []

    def walk(layer):
        out.append(layer)
        if layer.is_group():
            for child in layer:
                walk(child)

    for layer in psd:
        walk(layer)
    return out


LAYERS = all_layers()
ORIGINAL_VISIBILITY = {id(l): l.visible for l in LAYERS}


def only_visible(target):
    ancestors = set()
    parent = target.parent
    while parent is not None:
        ancestors.add(id(parent))
        parent = getattr(parent, "parent", None)
    for layer in LAYERS:
        layer.visible = (layer is target) or (id(layer) in ancestors)


def reset_visibility():
    for layer in LAYERS:
        layer.visible = ORIGINAL_VISIBILITY[id(layer)]


def render_layer(layer):
    only_visible(layer)
    try:
        return psd.composite(force=True)
    finally:
        reset_visibility()


def find(group_name, layer_name):
    group = [l for l in psd if l.name == group_name][0]
    return [l for l in group if l.name == layer_name][0]


def soco(layer):
    tbs = layer.tagged_blocks
    if not tbs:
        return None
    blk = tbs.get(Tag.SOLID_COLOR_SHEET_SETTING)
    if not blk:
        return None
    v = blk.data.get(b"Clr ")
    if not v:
        return None
    return "#%02X%02X%02X" % tuple(round(v.get(k, 0)) for k in (b"Rd  ", b"Grn ", b"Bl  "))


def data_uri(img, lossless=False, quality=92):
    buf = io.BytesIO()
    if lossless:
        img.save(buf, "WEBP", lossless=True, method=6)
    else:
        img.save(buf, "WEBP", quality=quality, method=6)
    return "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def slug(name):
    return name.lower().replace(" ", "-").replace("_", "-")


data = {"canvas": [psd.width, psd.height]}

background = [l for l in psd if l.name == "background8b"][0]
data["background"] = {"default": data_uri(background.topil().convert("RGBA"), quality=95)}

balls_group = [l for l in psd if l.name == "BALLS"][0]
balls = []
EXCLUDED_BALLS = {"Ball-Effect-Orange"}

for layer in balls_group:
    name = layer.name
    if name in EXCLUDED_BALLS:
        continue
    img = layer.topil().convert("RGBA")
    file = data_uri(img)
    x1, y1, x2, y2 = layer.bbox
    balls.append({
        "id": slug(name),
        "name": name,
        "file": file,
        "x": x1, "y": y1,
        "w": img.width, "h": img.height,
        "visible": bool(layer.visible),
    })
data["balls"] = list(reversed(balls))
data["defaultBall"] = "ball-gold"

ball_shadow = [l for l in psd if l.name == "BallShadow"][0]
sha = render_layer(ball_shadow).crop(ball_shadow.bbox)
alpha = sha.getchannel("A")
shadow_mask = Image.new("RGBA", alpha.size, (255, 255, 255, 255))
shadow_mask.putalpha(alpha)
solid = [px[:3] for px in sha.getdata() if px[3] > 0]
median = tuple(sorted(c[i] for c in solid)[len(solid) // 2] for i in range(3))
x1, y1, x2, y2 = ball_shadow.bbox
data["ballShadow"] = {
    "mask": data_uri(shadow_mask, lossless=True),
    "color": "#%02X%02X%02X" % median,
    "x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1,
}

logo = [l for l in psd if l.name == "CheetahMobile_LOGO"][0]
logo_child = list(logo)[0]
logo_img = logo_child.topil().convert("RGBA")
logo_mask = logo.mask.topil().convert("L").crop(logo.bbox)
logo_alpha = logo_img.getchannel("A")
logo_alpha = ImageChops.multiply(logo_alpha, logo_mask)
logo_img.putalpha(logo_alpha)
x1, y1, x2, y2 = logo.bbox
data["logo"] = {"file": data_uri(logo_img, quality=95), "x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1}

pop_group = [l for l in psd if l.name == "PopEffect"][0]
pop_layers = list(pop_group)
base = None
for layer in pop_layers:
    img = layer.topil().convert("RGBA")
    alpha = img.getchannel("A").point(lambda v: round(v * layer.opacity / 255))
    img.putalpha(alpha)
    if base is None:
        base = img
    else:
        base.alpha_composite(img)
x1, y1, x2, y2 = pop_layers[0].bbox
data["popEffect"] = {"file": data_uri(base), "x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1}

GROUND_LABELS = {
    "Fill": "顶面",
    "Top": "顶部边缘",
    "Bottom": "底部边缘",
    "Bottom_B": "前立面",
    "Left": "左侧面",
    "Right": "右侧面",
    "BottomShadow": "底部阴影",
}

grounds = []
for group_name, key in (("Ground1", "ground1"), ("Ground2", "ground2")):
    group = [l for l in psd if l.name == group_name][0]
    pieces = []
    for layer in group:
        piece_key = slug(layer.name)
        mask_img = render_layer(layer).getchannel("A").crop(layer.bbox)
        mask = Image.new("RGBA", mask_img.size, (255, 255, 255, 255))
        mask.putalpha(mask_img)
        x1, y1, x2, y2 = layer.bbox
        pieces.append({
            "id": piece_key,
            "name": layer.name,
            "label": GROUND_LABELS[layer.name],
            "file": data_uri(mask, lossless=True),
            "x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1,
            "color": soco(layer) or "#808080",
        })
    grounds.append({"id": key, "name": group_name, "pieces": pieces})
data["grounds"] = grounds

text_layer = [l for l in psd if l.name == "TextBoard"][0]
text = [l for l in text_layer if l.name == "Text"][0]
text_bg = [l for l in text_layer if l.name == "TextBackground"][0]
run = text.engine_dict["StyleRun"]["RunArray"][0]["StyleSheet"]["StyleSheetData"]
fill_values = run["FillColor"]["Values"]
text_color = "#%02X%02X%02X" % tuple(max(0, min(255, round(c * 255))) for c in fill_values[1:])
tx1, ty1, tx2, ty2 = text.bbox
bx1, by1, bx2, by2 = text_background_bbox = text_bg.bbox
data["textboard"] = {
    "x": bx1, "y": by1, "w": bx2 - bx1, "h": by2 - by1,
    "radius": 21,
    "strokeWidth": 16,
    "strokeColor": "#949494",
    "fillColor": soco(text_bg),
    "text": text.text.strip(),
    "font": "Urbanist",
    "fontWeight": 700,
    "fontSize": float(run["FontSize"]),
    "color": text_color,
    "paddingLeft": round(tx1 - bx1),
    "baselineOffset": round(float(text.transform[5]) - (by1 + (by2 - by1) / 2)),
    "textBbox": [tx1, ty1, tx2, ty2],
}

with open("../data.js", "w") as f:
    f.write("window.ICON_DATA = ")
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write(";\n")

print("balls:", len(data["balls"]))
print("ground pieces:", sum(len(g["pieces"]) for g in data["grounds"]))
print("logo:", data["logo"])
print("pop:", data["popEffect"])
print("textboard:", {k: v for k, v in data["textboard"].items() if k != "textBbox"})
