"""Chromium regression checks for saved locations, themes and sharing."""
import os
import re
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv("TEST_BASE_URL", "http://127.0.0.1:8765")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM_EXECUTABLE"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    for width in (320, 390, 768, 1280):
        context = browser.new_context(viewport={"width": width, "height": 900}, accept_downloads=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(BASE, wait_until="domcontentloaded")
        card = page.locator("#td-city-card")
        expect(card).to_be_visible()
        details = page.locator("#home-explore")
        expect(details.locator("#panchang")).to_be_hidden()
        details.locator("summary").first.click()
        expect(details.locator("#panchang")).to_be_visible()
        details.locator("summary").first.click()
        expect(card.locator("h1")).to_contain_text("आज की तिथि")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        colors = []
        for theme in ("light", "dark"):
            page.evaluate("(theme) => window.TithiPrefs.set({theme})", theme)
            expect(page.locator("html")).to_have_attribute("data-theme", theme)
            colors.append(card.evaluate("el => getComputedStyle(el).backgroundImage"))
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert colors[0] != colors[1] and all(color != "none" for color in colors), colors
        page.reload(wait_until="domcontentloaded")
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")

        card.locator("[data-td-photo-open]").click()
        preview = page.locator("#td-photo-preview")
        expect(preview).to_be_visible(timeout=20000)
        assert preview.evaluate("el => el.naturalWidth === 1080 && el.naturalHeight === 1920")
        with page.expect_download() as saved_photo:
            page.locator("#td-photo-save").click()
        assert saved_photo.value.suggested_filename.startswith("tithi-darshan-delhi-")
        page.locator("#td-photo-close").click()

        def choose_city(query, district=None):
            page.locator("[data-change-location]").click()
            page.locator("#homeStateSelect").select_option("UP")
            search = page.locator("#homeCitySearch")
            expect(search).to_be_enabled(timeout=25000)
            search.fill(query)
            result = page.locator("#homeCityResults [role=option]")
            if district:
                result = result.filter(has_text=district)
            result.first.click()
            page.locator("#homeLocationForm button[type=submit]").click()

        choose_city("हरदोई")
        expect(page).to_have_url(re.compile(r"/shehar/hardoi/$"))
        expect(card).to_contain_text("हरदोई")
        expect(page.locator("html")).to_have_attribute("data-theme", "dark")
        share = urlsplit(card.locator(".home-whatsapp").get_attribute("href"))
        assert share.netloc == "wa.me" and "/panchang/hardoi/" in parse_qs(share.query)["text"][0]
        share_target = parse_qs(share.query)["text"][0].splitlines()[-1]
        assert parse_qs(urlsplit(share_target).query) == {"card": ["1"]}
        share_response = context.request.get(share_target)
        assert share_response.ok and "/social/hardoi/" in share_response.text()
        page.goto(share_target, wait_until="domcontentloaded")
        expect(page.locator("#td-photo-preview")).to_be_visible(timeout=20000)
        page.goto(BASE, wait_until="domcontentloaded")
        expect(page).to_have_url(re.compile(r"/shehar/hardoi/$"))

        choose_city("उन्नाव", "District Unnao")
        expect(page).to_have_url(re.compile(r"/sthan/\?state=UP&id=1253747$"))
        expect(page.locator("#place-results")).to_be_visible(timeout=25000)
        expect(page.locator("#place-sunrise")).to_contain_text("IST")
        page.goto(BASE, wait_until="domcontentloaded")
        expect(page).to_have_url(re.compile(r"/sthan/\?state=UP&id=1253747$"))
        expect(page.locator("#place-results")).to_be_visible(timeout=25000)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        expect(page.locator(".td-header-location")).to_have_attribute("href", "/sthan/?state=UP&id=1253747")

        page.locator('a[href="/?changeLocation=1"]').click()
        expect(page.locator("#home-location-details")).to_have_attribute("open", "")
        expect(page.locator("#homeCitySearch")).to_have_value(re.compile("उन्नाव"))
        choose_city("शाहाबाद", "Hardoi")
        expect(page).to_have_url(re.compile(r"/sthan/\?state=UP&id=1256755$"))
        expect(page.locator("#place-results")).to_be_visible(timeout=25000)
        expect(page.locator("#td-city-card .home-hero-image")).to_be_visible()
        expect(page.locator("#place-tithi")).to_contain_text("सूर्योदय की तिथि")
        page.goto(BASE, wait_until="domcontentloaded")
        expect(page).to_have_url(re.compile(r"/sthan/\?state=UP&id=1256755$"))
        expect(page.locator("#td-city-card .home-hero-image")).to_be_visible()
        expect(page.locator("#place-name")).to_have_text("शाहाबाद")
        town_share = urlsplit(page.locator("#place-results .home-whatsapp").get_attribute("href"))
        town_target = parse_qs(town_share.query)["text"][0].splitlines()[-1]
        assert parse_qs(urlsplit(town_target).query)["card"] == ["1"]
        page.goto(town_target, wait_until="domcontentloaded")
        expect(page.locator("#td-photo-preview")).to_be_visible(timeout=20000)
        assert not errors, (width, errors)
        print(f"PASS {width}px — themes, PNG, WhatsApp URL, Hardoi, Unnao, Shahabad", flush=True)
        context.close()
