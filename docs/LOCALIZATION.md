# Nexora localization plan

## Product requirement

Nexora is intended for a worldwide audience and the product decision is to support all languages, not only a Pakistan-first language set.

## Current implementation

- Fully authored UI catalogs: English (`en`), Urdu (`ur`) and Roman Urdu (`roman`).
- Urdu uses right-to-left layout; Roman Urdu and English use left-to-right layout.
- The locale provider supports a dictionary fallback to English when a key is not translated.
- The current language selectors expose the three authored catalogs only.

## What is not yet complete

The product must not be advertised as fully translated into every language yet. Translation coverage for all authenticated screens is incomplete, and language catalogs for the wider set of world languages have not been authored or reviewed. Browser locale detection currently selects Urdu for Urdu browser settings and English otherwise.

## Production localization requirements

1. Adopt BCP-47 locale identifiers for every locale (for example `fr`, `fr-CA`, `ar`, `hi`, `bn`, `es-419`).
2. Add reviewed locale catalogs for every advertised language; never machine-translate legal, safety, consent, or account-deletion copy without human review.
3. Detect `navigator.languages` and the user's saved account preference; preserve region/script subtags where they affect vocabulary or formatting.
4. Use locale-aware date, number, currency and plural formatting via `Intl` APIs.
5. Determine text direction from the script, not just the language name; test mixed RTL/LTR content and bidirectional controls.
6. Keep user-generated content in its original language and never silently translate messages or quiz answers.
7. Add translation completeness checks to CI and fail builds when required keys are missing for a locale marked production-ready.
8. Provide a clear fallback locale and let users report translation errors.

No external translation provider or paid translation API has been configured. Full worldwide language coverage therefore remains a launch workstream, not a claimed completed feature.
