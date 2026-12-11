# Calorie tracker

Tools → Calorie tracker is off by default. Turning it on adds **Nutrition today** and **Nutrition insights** shortcuts to the main Today and Insights screens. Discreet Home, sample journals, and partner mode do not show the log. Turning off the tracker hides those surfaces but keeps the entries on the device; Loom's local-data erase also erases the tracker.

- Log breakfast, lunch, dinner, or snacks. Adjust the day, amount, and nutrient numbers before saving. Edit or remove each entry and reuse favourites or recent foods.
- The log distinguishes per-100 g, per-100 mL, and per-serving values. It scales them to the entered amount without treating unreported values as zero.
- Seven-day insights show what was recorded. The average excludes unlogged days. Loom does not assign energy targets or interpret the values as medical advice.
- Product name searches and barcode lookups use [Open Food Facts](https://world.openfoodfacts.org/data). Only the submitted name or barcode is sent. Review the database result against the package; results can be missing or incomplete.
- Barcode reading and English nutrition-label OCR run locally. On Android, Loom uses the system photo or camera picker. On supported browsers, it can also read from a live camera. Only clear values are suggested; never save OCR or database guesses without review.
- Photos are not stored in the journal or sent to the catalog or an AI provider. Food entries live in a separate IndexedDB record and are not part of journal backups or partner sharing.

Run `npm test` for calculation, parser, and product API tests. Run `node tests/loom-nutrition-browser.mjs` for the app flow. The optional `LOOM_LABEL_PHOTO` environment variable can point to a local, authorized label image for OCR review. Keep private test photos out of Git.

