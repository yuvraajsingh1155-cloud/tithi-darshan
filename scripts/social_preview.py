"""Daily, date-specific PNG for WhatsApp and other Open Graph previews."""
from pathlib import Path
from urllib.request import urlopen
from io import BytesIO
from functools import lru_cache


@lru_cache(maxsize=1)
def temple_banner():
    from PIL import Image, ImageOps
    path = Path(__file__).resolve().parent.parent / "assets/devotional/temple.webp"
    with Image.open(path) as art:
        crop = ImageOps.fit(art.convert("RGB"), (420, 272))
    banner = Image.new("RGB", (752, 272), "#561327")
    banner.paste(crop, (332, 0))
    fade = Image.new("L", (752, 1))
    fade.putdata([round(255 * max(.25, 1 - max(0, x - 270) / 640)) for x in range(752)])
    banner.paste("#561327", (0, 0, 752, 272), fade.resize(banner.size))
    return banner


def make_social_preview(p, festival, dist, city_slug='delhi'):
    target = Path(dist) / 'social' / city_slug / (p['date'] + '.png')
    try:
        from PIL import Image, ImageDraw, ImageFont, features
        if not features.check_feature('raqm'):
            raise RuntimeError('Devanagari shaping unavailable')
        font_path = next((f for f in (
            Path('/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf'),
            Path('/usr/share/fonts/truetype/lohit-devanagari/Lohit-Devanagari.ttf')
        ) if f.exists()), None)
        if font_path:
            font_data = font_path.read_bytes()
        else:
            with urlopen('https://raw.githubusercontent.com/google/fonts/main/ofl/hind/Hind-Regular.ttf', timeout=12) as response:
                font_data = response.read(2000000)
        image = Image.new('RGB', (800, 800), '#fff0cf')
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((15,15,785,785), radius=26, outline='#b88239', width=5)
        draw.rounded_rectangle((32,32,768,205), radius=20, fill='#82331e')
        def line(text,y,size,fill='#672c18',width=690,x=400,anchor='mt'):
            font=ImageFont.truetype(BytesIO(font_data),size,layout_engine=ImageFont.Layout.RAQM)
            while draw.textlength(str(text),font=font)>width and size>18:
                size-=1
                font=ImageFont.truetype(BytesIO(font_data),size,layout_engine=ImageFont.Layout.RAQM)
            draw.text((x,y),str(text),font=font,fill=fill,anchor=anchor)
        line('तिथि दर्शन',54,51,'#ffe0aa',x=55,anchor='lt')
        line(p['city']+' · '+p['dateHindi'],116,31,'#fff1df',620,x=55,anchor='lt')
        line('सूर्योदय की तिथि',164,28,'#ffd397',x=55,anchor='lt')
        line(p['paksha']+' '+p['tithi'],211,50,'#fff8e6',710,x=55,anchor='lt')
        line('व्रत / पर्व',323,29,'#8b3640')
        line(festival['title'] if festival else p['weekdayTip']['fast'],370,44)
        draw.rounded_rectangle((40,435,760,629),radius=18,fill='#f5e6d3')
        line('सूर्योदय · '+p['sunrise']+'  |  सूर्यास्त · '+p['sunset'],460,29)
        line('राहुकाल · '+p['rahu']['start']+' – '+p['rahu']['end'],514,28)
        line('नक्षत्र · '+p['nakshatra']+'  |  योग · '+p['yoga']+'  |  करण · '+p['karana'],567,28)
        line('पंचांग की एक बात',658,31,'#8b3640')
        line('सूर्य और चंद्रमा के कोणीय अंतर के हर 12° से एक तिथि बनती है।',714,29)
        target.parent.mkdir(parents=True,exist_ok=True)
        image.save(target,format='PNG',optimize=True)
        return True
    except Exception as exc:
        print('Social preview unavailable; using site icon:',exc)
        return False
