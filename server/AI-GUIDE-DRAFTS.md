# Ask Loom: source-backed guide fallback

Local guide matches still win. For an unmatched, general query with a single
approved topic, users can opt in once in Ask Loom or Tools → Settings → AI guide
fallback. Future eligible unmatched searches then try automatically. Sample
mode, Discreet Home, offline mode, private queries, and old Android bridges do
not initiate a request. Opting out or deleting local data clears this consent.

The app sends an approved topic ID and consent to the existing same-origin
(or fixed native) /api/loom-followups endpoint, not a question, search history,
profile, personal logs, journal, cookies, or access code. The free verified
OpenRouter route receives only a public reading title and source-linked editorial
cards (no visitor metadata or URL). It picks an ordered list of card IDs. Only
accepted core cards and an optional supporting card may be inserted; all copy
and references come from Loom's checked evidence. The resulting inline reading
is labelled AI-assembled, not clinically reviewed, and general education only.
No event is persisted as a journal or reviewed library entry.

The existing shared finite free-provider cap, strict provider admission,
and a per-IP rate scope apply. There is no paid fallback. If the free route is unavailable, out of quota, or returns unusable output,
Loom serves the short checked reading without an AI label. Unsupported topics
and withdrawn or expired evidence never generate a claim. Nearby local topics
remain available.

The reported “Side effects of birth control” wording uses NHS hormonal and
non-hormonal overviews and optional copper-IUD information checked 2026-12-10.
Static summaries expire at the publishers' posted next review date
(2027-01-31, or 2027-02-15 for the optional copper-IUD source). Recheck
the linked NHS pages and update or remove those cards before the cutoff.
Other topics require current, uniquely identified allowlisted public catalogue
revisions and are never answered when their core evidence is unavailable.
