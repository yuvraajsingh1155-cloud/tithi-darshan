"""Daily, date-specific PNG for WhatsApp and other Open Graph previews."""
from pathlib import Path
from urllib.request import urlopen
from io import BytesIO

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
        def line(text,y,size,fill='#672c18',width=690):
            font=ImageFont.truetype(BytesIO(font_data),size,layout_engine=ImageFont.Layout.RAQM)
            while draw.textlength(str(text),font=font)>width and size>18:
                size-=1
                font=ImageFont.truetype(BytesIO(font_data),size,layout_engine=ImageFont.Layout.RAQM)
            draw.text((400,y),str(text),font=font,fill=fill,anchor='mt')
        line('ॐ  तिथि दर्शन',48,56,'#fff5dc')
        line('आज का हिंदू पंचांग',122,40,'#fff5dc')
        line(p['city'],218,42)
        line(p['dateHindi']+' • '+p['weekday'],269,29)
        line(p['paksha']+' '+p['tithi'],305,42)
        line('नक्षत्र: '+p['nakshatra']+'  |  योग: '+p['yoga'],365,28)
        line('सूर्योदय: '+p['sunrise']+'  |  सूर्यास्त: '+p['sunset'],390,29)
        draw.rounded_rectangle((40,426,760,616),radius=18,fill='#fffaf0')
        line('आज का व्रत / पर्व',441,34)
        line(festival['title'] if festival else p['weekdayTip']['fast'],493,38)
        line('आराधना: '+p['weekdayTip']['deity']+'  |  वस्त्र: '+p['weekdayTip']['color'],545,30)
        line('अभिजीत: '+p['abhijit']['start']+' – '+p['abhijit']['end'],583,26)
        line('पूरा पंचांग देखने के लिए लिंक खोलें',643,37)
        line('hindu-tithi-darshan.pages.dev',712,31)
        target.parent.mkdir(parents=True,exist_ok=True)
        image.save(target,format='PNG',optimize=True)
        return True
    except Exception as exc:
        print('Social preview unavailable; using site icon:',exc)
        return False
