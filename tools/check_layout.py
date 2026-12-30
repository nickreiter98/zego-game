"""Phone layout check for the complete game: a real browser, a mocked server.

jsdom has no layout, so this is not part of test.sh. With the dev server running (cd frontend && npm run dev):
    uv run --with playwright playwright install chromium   # once
    uv run --with playwright python tools/check_layout.py [http://localhost:5173]
"""
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173"
WIDTHS = [(320, 568), (360, 640), (390, 740), (720, 900), (721, 800), (1280, 800)]
CARDS = [{"id": i, "name": f"Karte {i}", "img": f"/cards/{i}.png"} for i in range(1, 55)]
LONG = "zwei verschiedene Leere"
CONTRACT = {"id": "zweiVerschiedene", "kind": "leger", "name": LONG, "factor": 6, "value": None, "declarer": 2,
            "ulti": None, "gegensolo": True}


def view(**over):
    return {"seat": 0, "phase": "play", "to_move": 0, "dealer": 3, "vorhand": 0, "hand": list(range(1, 12)),
            "hand_sizes": [11] * 4, "leger_size": 0, "bidding": None, "contract": CONTRACT, "declarer": 2,
            "shown": [20, 21], "laid_open": [20, 21], "open_hand": None, "trick": [],
            "last_trick": {"winner": 1, "cards": [{"seat": s, "card": 30 + s} for s in range(4)]},
            "tricks_won": [3, 3, 3, 2], "legal_actions": [{"type": "karte", "card": 1}], "result": None,
            "round": 12, "totals": [-1600, 520, 360, 720],
            "history": [{"round": n, "contract": LONG, "declarer": 2, "payments": [-150, 50, 50, 50]}
                        for n in range(1, 13)], "game_over": False, **over}


SCENES = {
    "announcements": view(phase="bid", contract=None, declarer=None, shown=[], laid_open=[], last_trick=None,
                          leger_size=10, legal_actions=[{"type": "gut"}, {"type": "hoeher"}],
                          bidding={"stage": "steigern", "holder": 2, "name": LONG, "factor": 5,
                                   "next": {"name": "eine Leere", "factor": 6},
                                   "said": {s: {"type": "selbst", "seat": s, "name": LONG} for s in range(4)}}),
    "play": view(),
    "trick": view(trick=[{"seat": s, "card": 40 + s} for s in range(4)]),
    "end": view(phase="done", legal_actions=[], hand=[], game_over=True, tricks_won=[11, 0, 0, 0],
                result={"kind": "leger", "won": False, "declarer_points": 34, "tricks_taken": 3, "fach": 2,
                        "factor": 6, "game": -60, "ulti_won": None, "ulti": 0, "payments": [60, 60, -180, 60]}),
}

CHECK = """() => {
  const found = [];
  const outside = (r) => r.left < -1 || r.right > innerWidth + 1;
  for (const e of document.querySelectorAll('.bubble, .slate, .slate dd, .buttons button, .prompt button'))
    if (outside(e.getBoundingClientRect())) found.push(`off screen: ${e.className || e.tagName} ${e.textContent}`);
  // Contract and current bid stay visible: nothing lies on top of the line.
  const contract = document.querySelector('.contract');
  if (contract && !document.querySelector('.overlay')) {
    const range = document.createRange();
    range.selectNodeContents(contract);
    for (const line of range.getClientRects())
      for (const fx of [.03, .2, .5, .8, .97]) {
        const top = document.elementFromPoint(line.left + line.width * fx, line.top + line.height / 2);
        if (top !== contract) found.push(`contract line covered by ${top.closest('[class]').className}`);
      }
  }
  // The line must not hide your own card in the trick either.
  const own = document.querySelector('.played.slot-0');
  if (contract && own && !document.querySelector('.overlay')) {
    const a = own.getBoundingClientRect(), b = contract.getBoundingClientRect();
    if (Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4)
      found.push(`contract line hides your card by ${Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) | 0}px`);
  }
  const plaque = document.querySelector('.plaque');
  if (plaque && plaque.scrollWidth > plaque.clientWidth + 1) found.push(`plaque too wide: ${plaque.scrollWidth}px`);
  return found;
}"""

failures = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width, height in WIDTHS:
        for name, scene in SCENES.items():
            page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
            game = {"id": "g1", "version": 0, "events": [], "view": scene}
            page.route("**/api/**", lambda route, request, game=game: route.fulfill(
                json=CARDS if request.url.endswith("/api/cards") else game))
            page.goto(f"{URL}/#spielen")
            page.wait_for_selector(".slate")
            page.wait_for_timeout(1200)
            failures += [f"{width}x{height} {name}: {text}" for text in dict.fromkeys(page.evaluate(CHECK))]
            if name == "end":
                page.get_by_role("button", name="Tisch ansehen").click()
                page.get_by_role("button", name="Tafel").click()
                failures += [f"{width}x{height} sheet: {text}" for text in page.evaluate(CHECK)]
            page.close()
    # Start page, textbook and Spielformen at phone width: no sideways scrolling, the switch reachable.
    page = browser.new_page(viewport={"width": 390, "height": 740}, reduced_motion="reduce")
    game = {"id": "g1", "version": 0, "events": [], "view": next(iter(SCENES.values()))}
    page.route("**/api/**", lambda route, request: route.fulfill(
        json=CARDS if request.url.endswith("/api/cards") else game))
    for address in ["", "#spielen", *[f"#training/{n}" for n in range(12)], "#training/1/uebung", "#training/3/uebung"]:
        page.goto(f"{URL}/{address}")
        page.wait_for_timeout(600)
        if address == "#spielen":
            page.get_by_role("button", name="Spielformen").click()
        wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        if wide > 1:
            failures.append(f"390 {address}: scrolls sideways by {wide}px")
        if address.startswith("#training"):
            for name in ["Spielen", "Kapitel"]:
                box = page.get_by_role("navigation", name="Bereich" if name == "Spielen" else name).bounding_box()
                if not box or box["x"] < -1 or box["x"] + box["width"] > 391:
                    failures.append(f"390 {address}: {name} out of reach")
    page.close()
    # Every chapter in the contents is on screen: on phones, and in a low window after scrolling the page.
    for width, height in [(390, 740), (430, 850), (1280, 520)]:
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
        page.route("**/api/**", lambda route, request: route.fulfill(json=CARDS))
        page.goto(f"{URL}/#training/0")
        links = page.get_by_role("navigation", name="Kapitel").get_by_role("link")
        links.first.wait_for()
        boxes = [links.nth(i).bounding_box() for i in range(links.count())]
        bottom = page.evaluate("document.documentElement.scrollHeight")
        inside = sum(b["x"] >= -1 and b["x"] + b["width"] <= width + 1 and b["y"] + b["height"] <= bottom for b in boxes)
        clipped = page.evaluate("(() => { const c = document.querySelector('.contents'); "
                                "return c.scrollHeight - c.clientHeight; })()")
        if inside != 12 or clipped > 1:
            failures.append(f"{width}x{height} contents: {inside} of 12 chapters on screen, {clipped}px hidden")
        page.close()
    browser.close()

print("\n".join(failures) or "layout ok")
sys.exit(bool(failures))
