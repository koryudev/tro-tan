from PIL import Image, ImageDraw
import sys
out, dst, slugs = sys.argv[1], sys.argv[2], sys.argv[3:]
W = 500; cols = 4
S = Image.new('RGB', (W * cols, (W) * ((len(slugs) * 2 + cols - 1) // cols)), (120, 120, 128)); d = ImageDraw.Draw(S)
for i, s in enumerate(slugs):
    for j, v in enumerate('fs'):
        k = i * 2 + j; x0 = k % cols * W; y0 = k // cols * W
        im = Image.open(f'{out}/{s}_{v}.png').convert('RGBA').resize((W, W)); S.paste(im, (x0, y0), im)
        for g in range(11):  # cao 0..1
            y = y0 + W - (g / 10 + .1) / 1.2 * W; d.line((x0, y, x0 + W, y), fill=(255, 255, 0) if g % 5 == 0 else (150, 150, 60)); d.text((x0 + 2, y - 11), f'{g/10:.1f}', fill='yellow')
        for g in range(-5, 6):
            x = x0 + (g / 10 + .6) / 1.2 * W; d.line((x, y0, x, y0 + W), fill=(0, 255, 255) if g == 0 else (60, 130, 140)); d.text((x + 1, y0 + W - 11), f'{g/10:.1f}', fill='cyan')
        d.text((x0 + 30, y0 + 2), s + ' ' + v, fill='white')
S.save(dst)
