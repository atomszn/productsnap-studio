"""Pulse shelves: the ONE list of topics. pulse.js, main.js (home teaser), add_book.py and
check_library.py all read it (the browser gets it through data/shelf.json). Order = shelf order (Frontier Tech, AI, Fintech, Macro, Money Talk). Money Talk added Nov 27 2026, G1.
Adding a shelf: add it here, add its colours + cloth weave in css/pulse.css (.t-<slug>), update DESIGN.md."""
import re
TOPICS = [
    {"name": "Frontier Tech", "short": "Frontier", "sub": "Machines & energy", "desc": "Machines & energy — rockets, satellites, robots, brain chips and new power."},
    {"name": "AI", "short": "AI", "sub": "Models & everyday use", "desc": "Models & everyday use — how AI works, how to use it well, and where it goes wrong."},
    {"name": "Fintech", "short": "Fintech", "sub": "How payments work", "desc": "How payments work — cards, bank rails, digital dollars and tokenized funds."},
    {"name": "Macro", "short": "Macro", "sub": "Prices, rates & the economy", "desc": "Prices, rates & the economy — groceries, mortgages, debt and currencies."},
    {"name": "Money Talk", "short": "Money", "sub": "How companies make money", "desc": "How companies make money — revenue, margins, cash flow and what a price tag means."},
]
NAMES = tuple(t["name"] for t in TOPICS)


def slug(name):
    """Class-safe slug: "Frontier Tech" -> "frontier-tech"."""
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def canon(name):
    """Accept any case ("frontier tech", "FINTECH"); return the canonical name or None (never a silent fallback)."""
    m = {t.lower(): t for t in NAMES}
    m.update({slug(t): t for t in NAMES})
    return m.get((name or "").strip().lower())
