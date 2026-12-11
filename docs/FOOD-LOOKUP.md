# Packaged-food lookup

Loom's optional food tool uses a same-origin, read-only Cloudflare endpoint. `GET /api/food-products?barcode=...` checks a product code and `GET /api/food-products?q=...` runs a **submitted** product-name search. The API never receives portions, diary entries, account identifiers, or photos. A product name or barcode is sent to Loom and forwarded to Open Food Facts; only use the box for product terms. No submission happens on typing, and failure leaves manual logging available.

- Lookup uses the v3 product endpoint, and name search uses the documented legacy full-text endpoint because v2 search only supports structured filters.
- Only bounded display fields and normalized as-sold nutrients are selected. Product and serving units distinguish 100 g and 100 mL. Unknown or conflicting units leave the facts blank. Missing facts are not zero; a user always confirms amounts against the package before saving.
- The Android client intercepts only this exact local GET path and relays it to one compiled-in HTTPS endpoint. It forwards no cookies, identity headers or images and follows no redirects.
- The dedicated Cloudflare limiter admits up to eight requests per 60 seconds per operation and location. API responses are not cached. No bulk import or search-as-you-type. Staging and fixture tests use only public/sample food data.
- Product records are from [Open Food Facts](https://world.openfoodfacts.org/data), under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Show that attribution beside lookup results; no product images are proxied. User diary entries remain a separate private collection, not a combined public food catalog.
- See the [official API documentation and limits](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) and [nutrient schema](https://openfoodfacts.github.io/documentation/docs/Product-Opener/schemas/schemas/product_nutrition/).

Tests: `node --test server/food-products.test.mjs tests/loom-food-lookup.test.mjs`. These tests never call Open Food Facts. Local browser UI fixtures can mock the Worker route; the static-only dev server does not proxy catalog requests. Before a public release, verify operational rate behavior and identify the app to Open Food Facts if required by their published terms.
