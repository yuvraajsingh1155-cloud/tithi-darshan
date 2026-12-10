from pathlib import Path
from bs4 import BeautifulSoup
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parent.parent
DIST=ROOT/'dist'

def test_main_page_and_navigation_exist():
    assert (DIST/'index.html').exists()
    html=BeautifulSoup((DIST/'index.html').read_text(encoding='utf-8'),'html.parser')
    assert html.h1 is not None
    # The nationwide location picker uses state-scoped JSON and a searchable
    # combobox, rather than a fixed city <select>.
    import json
    form = html.select_one('form#homeLocationForm')
    assert form is not None
    state_codes = [option['value'] for option in form.select('#homeStateSelect option')]
    assert len(state_codes) == len(set(state_codes)) == 36
    city = form.select_one('input#homeCitySearch[role="combobox"]')
    assert city is not None and city.has_attr('required')
    assert city.get('aria-controls') == 'homeCityResults'
    assert form.select_one('#homeCityResults[role="listbox"]') is not None
    assert form.select_one('button[type="submit"]') is not None
    assert any(urlsplit(s.get('src', '')).path == '/assets/home-location.js'
               for s in html.select('script[src]'))
    assert (DIST/'assets/home-location.js').is_file()
    detailed = html.select_one('script#homeDetailedCities[type="application/json"]')
    assert detailed is not None
    cities = json.loads(detailed.get_text())
    assert isinstance(cities, list) and cities
    for item in cities:
        assert item['state'] in state_codes
        assert (DIST/'shehar'/item['slug']/'index.html').is_file(), item['slug']
    directory = DIST/'india-locations'
    index = json.loads((directory/'index.json').read_text(encoding='utf-8'))
    assert index['version'] == 2
    assert set(state_codes) == set(index['counts'])
    assert index['total'] == sum(index['counts'].values())
    for code in state_codes:
        payload = json.loads((directory/f'{code}.json').read_text(encoding='utf-8'))
        assert payload['version'] == 2 and payload['state'] == code
        assert isinstance(payload['places'], list)
        assert len(payload['places']) == payload['count'] == index['counts'][code] > 0, code
    assert (DIST/'sthan/index.html').is_file()
    for a in html.select('a[href]'):
        parsed=urlsplit(a['href'])
        if parsed.scheme or parsed.netloc:continue
        path=parsed.path
        if not path.startswith('/') or path=='/':continue
        if '.' in path.rsplit('/',1)[-1]:
            assert (DIST/path.lstrip('/')).exists(), path
        else:
            assert (DIST/path.lstrip('/')/'index.html').exists(), path

def test_all_main_assets_present():
    for filename in ['style.css','site.js','favicon.svg']:
        assert (DIST/'assets'/filename).exists()

def test_editorial_articles_and_navigation():
    from bs4 import BeautifulSoup
    from urllib.parse import urlsplit
    import json
    catalog=json.loads((ROOT/'data/articles.json').read_text(encoding='utf-8'))
    hub=BeautifulSoup((DIST/'lekh/index.html').read_text(encoding='utf-8'),'html.parser')
    published=[a for a in catalog['articles'] if a['status']=='published']
    assert len(hub.select('.article-card'))==len(published)
    for a in published:
        page=DIST/'lekh'/a['slug']/'index.html'
        assert page.exists(),a['slug']
        soup=BeautifulSoup(page.read_text(encoding='utf-8'),'html.parser')
        assert soup.h1 and a['title'] in soup.h1.get_text()
        assert soup.find('link',rel='canonical')
    assert (DIST/'kundli-milan/index.html').exists()
    assert (DIST/'devi-devta/index.html').exists()
    for asset in ['deity-ganesha.svg','deity-shiva.svg','deity-vishnu.svg','deity-lakshmi.svg','deity-saraswati.svg']:
        assert (DIST/'assets'/asset).exists()
    home=BeautifulSoup((DIST/'index.html').read_text(encoding='utf-8'),'html.parser')
    assert len(home.select('.deity-section .deity-card'))==5
    assert len(home.select('.home-articles .article-card'))>0

def test_empty_topics_not_in_sitemap():
    import json
    catalog=json.loads((ROOT/'data/articles.json').read_text(encoding='utf-8'))
    sitemap=(DIST/'sitemap.xml').read_text(encoding='utf-8')
    active={a['category'] for a in catalog['articles'] if a['status']=='published'}
    for topic in catalog['topics']:
        route=f"/vishay/{topic['slug']}/"
        assert (DIST/route.lstrip('/')/'index.html').exists()
        if topic['slug'] not in active:
            assert route not in sitemap
            html=(DIST/route.lstrip('/')/'index.html').read_text(encoding='utf-8')
            assert 'noindex' in html


def test_sitemap_keeps_public_archives_but_excludes_place_picker():
    from xml.etree import ElementTree as ET

    root = ET.parse(DIST/'sitemap.xml')
    paths = [urlsplit(loc.text).path for loc in root.findall('.//{*}loc')]
    route_set = set(paths)
    assert len(paths) == len(route_set)
    assert {'/', '/shehar/hardoi/', '/janam-kundli/'} <= route_set

    # Keep the picker and dynamic share route working, but do not invite
    # Google to index the generic query-dependent location page.
    assert '/sthan/' not in route_set
    picker = BeautifulSoup((DIST/'sthan/index.html').read_text(encoding='utf-8'), 'html.parser')
    assert 'noindex' in picker.find('meta', attrs={'name': 'robots'})['content']
    delhi_archive = DIST/'panchang'/'delhi'
    date_pages = sorted(p.parent.name for p in delhi_archive.glob('*/index.html'))
    assert date_pages
    for name in date_pages:
        assert f'/panchang/delhi/{name}/' in route_set
    delhi_calendar = DIST/'calendar'/'delhi'
    month_pages = sorted(p.parent.name for p in delhi_calendar.glob('*/index.html'))
    assert month_pages
    for name in month_pages:
        assert f'/calendar/delhi/{name}/' in route_set
