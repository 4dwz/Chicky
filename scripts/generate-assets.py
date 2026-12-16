"""Generates the demo assets: sample task photos (flat drawings), the alarm
sound and the app icon. Run: python3 scripts/generate-assets.py
Needs Pillow. Output goes to assets/."""
import math
import os
import struct
import wave

from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets')
SAMPLES = os.path.join(ROOT, 'samples')
SOUNDS = os.path.join(ROOT, 'sounds')
os.makedirs(SAMPLES, exist_ok=True)
os.makedirs(SOUNDS, exist_ok=True)

W, H = 640, 480
PRIMARY = (14, 94, 85)
STEEL = (176, 182, 186)
STEEL_DARK = (120, 128, 134)
WALL = (232, 228, 219)
FLOOR = (205, 198, 186)
WHITE = (250, 250, 248)


def base(wall=WALL, floor=FLOOR, horizon=330):
    im = Image.new('RGB', (W, H), wall)
    d = ImageDraw.Draw(im)
    d.rectangle([0, horizon, W, H], fill=floor)
    return im, d


def tiles(d, box, size, color, line):
    x0, y0, x1, y1 = box
    d.rectangle(box, fill=color)
    for x in range(x0, x1, size):
        d.line([x, y0, x, y1], fill=line, width=2)
    for y in range(y0, y1, size):
        d.line([x0, y, x1, y], fill=line, width=2)


def save(im, name):
    im.save(os.path.join(SAMPLES, f'{name}.jpg'), quality=78)


def fryer():
    im, d = base()
    tiles(d, (0, 0, W, 330), 40, (238, 236, 230), (220, 216, 208))
    d.rectangle([110, 170, 530, 450], fill=STEEL, outline=STEEL_DARK, width=4)
    d.rectangle([140, 190, 310, 290], fill=(201, 140, 38))
    d.rectangle([330, 190, 500, 290], fill=(201, 140, 38))
    for x0 in (140, 330):
        for i in range(6):
            d.line([x0 + 10, 200 + i * 15, x0 + 160, 200 + i * 15], fill=(226, 170, 70), width=2)
    for x in (225, 415):
        d.rectangle([x - 50, 120, x + 50, 175], outline=(60, 60, 60), width=6)
        d.line([x, 120, x, 60], fill=(60, 60, 60), width=8)
    d.rectangle([150, 320, 490, 360], fill=STEEL_DARK)
    for x in (200, 320, 440):
        d.ellipse([x - 14, 326, x + 14, 354], fill=(40, 40, 40))
    save(im, 'fryer')


def fridge():
    im, d = base()
    d.rectangle([140, 40, 500, 450], fill=(222, 226, 228), outline=STEEL_DARK, width=5)
    d.rectangle([165, 65, 475, 425], fill=(244, 248, 250))
    for y in (150, 240, 330):
        d.line([165, y, 475, y], fill=STEEL, width=6)
    colors = [(200, 70, 60), (240, 200, 80), (90, 150, 80), (230, 230, 225), (180, 110, 70)]
    k = 0
    for row, y in enumerate((150, 240, 330, 420)):
        x = 180
        while x < 440:
            w = 50 + (k * 13) % 30
            h = 40 + (k * 7) % 30
            d.rectangle([x, y - h, x + w, y - 4], fill=colors[k % len(colors)], outline=(90, 90, 90))
            x += w + 12
            k += 1
    save(im, 'fridge')


def thermo():
    im, d = base(wall=(236, 233, 226), floor=STEEL, horizon=300)
    d.rounded_rectangle([210, 90, 430, 300], radius=26, fill=(250, 250, 250), outline=(70, 70, 70), width=5)
    d.rounded_rectangle([240, 120, 400, 200], radius=8, fill=(60, 78, 72))
    for i, x in enumerate((262, 302, 342)):
        d.rectangle([x, 138, x + 28, 182], outline=(170, 230, 200), width=5)
    d.ellipse([370, 132, 384, 146], outline=(170, 230, 200), width=3)
    d.ellipse([290, 225, 350, 285], fill=PRIMARY)
    d.polygon([(312, 300), (328, 300), (322, 450), (318, 450)], fill=(150, 150, 150))
    save(im, 'thermo')


def pizza_table():
    im, d = base(wall=(235, 231, 222), floor=STEEL, horizon=200)
    toppings = [(245, 240, 225), (190, 50, 40), (40, 40, 40), (90, 160, 70), (200, 170, 120), (240, 200, 60)]
    for i, c in enumerate(toppings):
        x = 40 + i * 95
        d.rectangle([x, 60, x + 80, 170], fill=STEEL_DARK)
        d.rectangle([x + 6, 66, x + 74, 164], fill=c)
        for j in range(10):
            px = x + 12 + (j * 17) % 56
            py = 74 + (j * 23) % 80
            d.ellipse([px, py, px + 8, py + 8], fill=tuple(max(0, v - 40) for v in c))
    d.ellipse([170, 240, 470, 450], fill=(226, 196, 140), outline=(196, 160, 100), width=6)
    d.ellipse([195, 262, 445, 428], fill=(196, 64, 46))
    for (px, py) in [(250, 300), (330, 290), (390, 330), (280, 370), (360, 390), (310, 340)]:
        d.ellipse([px - 18, py - 18, px + 18, py + 18], fill=(170, 40, 30))
    save(im, 'pizza_table')


def dough():
    im, d = base(wall=(236, 233, 226), floor=(196, 170, 130), horizon=180)
    d.rectangle([60, 200, 580, 450], fill=STEEL, outline=STEEL_DARK, width=4)
    for r in range(2):
        for c in range(4):
            x = 110 + c * 120
            y = 250 + r * 100
            d.ellipse([x - 45, y - 35, x + 45, y + 40], fill=(244, 232, 205), outline=(220, 200, 165), width=3)
    d.ellipse([430, 40, 600, 160], fill=STEEL_DARK)
    d.ellipse([445, 50, 585, 140], fill=(244, 232, 205))
    save(im, 'dough')


def sandwich():
    im, d = base(wall=(235, 231, 222), floor=STEEL, horizon=210)
    items = [(110, 180, 80), (210, 60, 50), (245, 240, 230), (140, 160, 60), (240, 200, 60), (230, 120, 60)]
    for i, c in enumerate(items):
        x = 40 + i * 95
        d.rectangle([x, 70, x + 80, 180], fill=STEEL_DARK)
        d.rectangle([x + 6, 76, x + 74, 174], fill=c)
    for i in range(3):
        x = 120 + i * 150
        d.ellipse([x, 280, x + 120, 340], fill=(214, 160, 90))
        d.rectangle([x, 310, x + 120, 330], fill=(214, 160, 90))
        d.ellipse([x + 5, 320, x + 115, 360], fill=(200, 140, 70))
    save(im, 'sandwich')


def bathroom():
    im, d = base(wall=(226, 233, 235), floor=(200, 205, 208), horizon=360)
    tiles(d, (0, 0, W, 360), 48, (236, 242, 244), (210, 220, 224))
    d.rectangle([70, 60, 270, 220], fill=(205, 222, 228), outline=STEEL_DARK, width=6)
    d.line([110, 90, 170, 150], fill=WHITE, width=6)
    d.rounded_rectangle([80, 250, 260, 300], radius=10, fill=WHITE, outline=STEEL_DARK, width=3)
    d.rectangle([150, 300, 190, 360], fill=WHITE, outline=STEEL_DARK, width=3)
    d.rectangle([160, 232, 180, 252], fill=STEEL_DARK)
    d.rounded_rectangle([400, 180, 520, 260], radius=8, fill=WHITE, outline=STEEL_DARK, width=3)
    d.ellipse([380, 250, 540, 360], fill=WHITE, outline=STEEL_DARK, width=3)
    d.ellipse([405, 270, 515, 340], fill=(225, 235, 238))
    d.rectangle([555, 130, 600, 175], fill=(30, 30, 30))
    for (x, y) in [(560, 135), (585, 135), (560, 160), (572, 148)]:
        d.rectangle([x, y, x + 10, y + 10], fill=WHITE)
    save(im, 'bathroom')


def electric():
    im, d = base(wall=(232, 229, 220), floor=(190, 182, 168), horizon=380)
    for x in (120, 320, 520):
        d.ellipse([x - 55, 20, x + 55, 70], fill=(255, 236, 150))
        d.ellipse([x - 35, 28, x + 35, 62], fill=(255, 250, 220))
    d.rectangle([180, 130, 460, 360], fill=(210, 212, 214), outline=STEEL_DARK, width=5)
    for r in range(3):
        for c in range(6):
            x = 205 + c * 42
            y = 160 + r * 65
            d.rectangle([x, y, x + 30, y + 48], fill=(60, 60, 60))
            d.rectangle([x + 8, y + 6, x + 22, y + 22], fill=(120, 200, 140))
    save(im, 'electric')


def clean():
    im, d = base(wall=(234, 231, 224), floor=(210, 204, 192), horizon=230)
    tiles(d, (0, 230, W, H), 64, (214, 208, 196), (196, 188, 174))
    for (x, y) in [(150, 300), (330, 360), (480, 290), (240, 420)]:
        d.line([x - 12, y, x + 12, y], fill=WHITE, width=4)
        d.line([x, y - 12, x, y + 12], fill=WHITE, width=4)
    d.rectangle([470, 330, 580, 440], fill=(240, 196, 60), outline=(150, 120, 30), width=4)
    d.line([520, 330, 560, 120], fill=(110, 80, 50), width=8)
    d.rectangle([60, 80, 300, 200], fill=STEEL, outline=STEEL_DARK, width=4)
    save(im, 'clean')


def uniform():
    im, d = base(wall=(226, 230, 228), floor=(226, 230, 228), horizon=480)
    d.ellipse([255, 70, 385, 210], fill=(214, 172, 136))
    d.chord([250, 50, 390, 150], 180, 360, fill=PRIMARY)
    d.rectangle([250, 98, 390, 112], fill=PRIMARY)
    d.chord([280, 150, 360, 215], 0, 180, fill=(70, 50, 40))
    d.rounded_rectangle([170, 220, 470, 480], radius=40, fill=WHITE, outline=(200, 200, 200), width=3)
    d.rectangle([240, 250, 400, 480], fill=PRIMARY)
    d.rectangle([380, 260, 440, 285], fill=(240, 240, 240), outline=(150, 150, 150))
    save(im, 'uniform')


def alarm_sound():
    rate = 22050
    frames = []
    pattern = [(988, 0.18), (0, 0.06), (1319, 0.18), (0, 0.14)] * 4
    for freq, dur in pattern:
        n = int(rate * dur)
        for i in range(n):
            if freq == 0:
                v = 0
            else:
                env = min(1, i / 300, (n - i) / 300)
                v = 0.6 * env * (math.sin(2 * math.pi * freq * i / rate) + 0.25 * math.sin(6 * math.pi * freq * i / rate))
            frames.append(struct.pack('<h', int(max(-1, min(1, v)) * 32000)))
    with wave.open(os.path.join(SOUNDS, 'alarm.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b''.join(frames))


def check_mark(d, cx, cy, s, color, width):
    d.line([(cx - 0.32 * s, cy + 0.02 * s), (cx - 0.08 * s, cy + 0.26 * s), (cx + 0.36 * s, cy - 0.24 * s)], fill=color, width=width, joint='curve')


def clipboard(d, cx, cy, s, fg, bg):
    w, h = 0.62 * s, 0.78 * s
    d.rounded_rectangle([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], radius=int(0.06 * s), outline=fg, width=int(0.055 * s))
    d.rounded_rectangle([cx - 0.16 * s, cy - h / 2 - 0.06 * s, cx + 0.16 * s, cy - h / 2 + 0.08 * s], radius=int(0.03 * s), fill=fg)
    check_mark(d, cx, cy + 0.04 * s, 0.6 * s, fg, int(0.07 * s))


def icons():
    s = 1024
    im = Image.new('RGB', (s, s), PRIMARY)
    clipboard(ImageDraw.Draw(im), s / 2, s / 2 + 20, 620, (255, 255, 255), PRIMARY)
    im.save(os.path.join(ROOT, 'icon.png'))
    fg = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    clipboard(ImageDraw.Draw(fg), s / 2, s / 2 + 14, 440, (255, 255, 255, 255), None)
    fg.save(os.path.join(ROOT, 'android-icon-foreground.png'))
    mono = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    clipboard(ImageDraw.Draw(mono), s / 2, s / 2 + 14, 440, (0, 0, 0, 255), None)
    mono.save(os.path.join(ROOT, 'android-icon-monochrome.png'))
    Image.new('RGB', (s, s), PRIMARY).save(os.path.join(ROOT, 'android-icon-background.png'))
    splash = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    clipboard(ImageDraw.Draw(splash), s / 2, s / 2, 700, PRIMARY + (255,), None)
    splash.save(os.path.join(ROOT, 'splash-icon.png'))
    im.resize((48, 48), Image.LANCZOS).save(os.path.join(ROOT, 'favicon.png'))


if __name__ == '__main__':
    for f in (fryer, fridge, thermo, pizza_table, dough, sandwich, bathroom, electric, clean, uniform):
        f()
    alarm_sound()
    icons()
    print('assets written')
