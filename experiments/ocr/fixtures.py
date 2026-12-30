from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).parent / 'target'
out.mkdir(exist_ok=True)
rows = [
    ['Product', 'Units', 'Price', 'Total'],
    ['Office chair', '12', '$45.00', '$540.00'],
    ['Desk lamp', '24', '$16.50', '$396.00'],
    ['Mouse pad', '', '$10.00', ''],
    ['USB cable', '30', '$12.00', '$360.00'],
]
for name, size, grid in [('large', 24, False), ('small', 14, True), ('grid', 24, True)]:
    scale = size / 24
    font = ImageFont.truetype('segoeui.ttf', size)
    image = Image.new('RGB', (round(960*scale), round(300*scale)), 'white')
    draw = ImageDraw.Draw(image)
    for i, row in enumerate(rows):
        for j, value in enumerate(row):
            if grid:
                draw.rectangle(((10+235*j)*scale, (10+56*i)*scale, (245+235*j)*scale, (66+56*i)*scale), outline='#bbbbbb')
            x = [30, 265, 690, 925][j]
            draw.text((round(x*scale), round((20+56*i)*scale)), value, font=font, fill='black', anchor='la' if j < 2 else 'ra')
    image.save(out / (name + '.png'))
    (out / (name + '.tsv')).write_text('\n'.join('\t'.join(row) for row in rows) + '\n')

sheet = Image.new('RGB', (1920,1080), 'white')
sheet.paste(Image.open(out / 'grid.png'), (30,30))
sheet.save(out / 'screen.png')
small = Image.open(out / 'small.png')
small.resize((1120,350), Image.Resampling.LANCZOS).save(out / 'lanczos.png')
text = 'Copy the selected text into the report.'
image = Image.new('RGB', (640,80), 'white')
ImageDraw.Draw(image).text((15,16), text, font=font, fill='black')
image.save(out / 'text.png')

import sys
if '--chromium' in sys.argv:
    import base64
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page()
        data = page.evaluate('''async png => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + png;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width * 2;
            c.height = img.height * 2;
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL().split(',')[1];
        }''', base64.b64encode((out / 'small.png').read_bytes()).decode())
        (out / 'canvas.png').write_bytes(base64.b64decode(data))
        browser.close()
