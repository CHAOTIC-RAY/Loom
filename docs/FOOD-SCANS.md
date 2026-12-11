# Food scanner implementation

Both scanners run on-device. Loom only returns the decoded product digits or OCR text to the food log screen. It does not transmit images, OCR text or nutrition records. If the user chooses a catalogue lookup, only that separate operation sends the product search or barcode. Do not log a result without showing the source, units and serving size for review.

- Web: a file or camera input provides a Blob. Live web barcode views may pass a video element from an explicitly started camera; stop all tracks when the scanner closes. Browser Barcode Detection is optional and the local decoder is the fallback. The first web use needs an internet connection to download software from Loom's own origin; successfully downloaded scanner assets can reopen offline.
- Android: use Loom's system picker or system camera bridge. The APK bundles the scanner assets, so recognition itself works offline. No custom camera permission is requested; the system camera handles capture. The WebView still blocks external network requests and direct file/content URL access. One-time camera URI grants are revoked and the cache photo is deleted after processing, cancellation or the closing of a pending screen. Older and unsupported cameras can use the system photo picker.
- OCR uses an English model and can miss decimals, columns or serving bases. Crop to the nutrition panel where possible. Always provide manual entry, and do not guess an ambiguous column.
- Vendor versions and upstream license copies are in the adjacent app asset folder. No runtime CDN dependencies. The build leaves the vendored bytes unchanged and does not make scan dependencies part of the web startup cache.

### Verification

Run node tests/loom-food-scans-browser.mjs with Chrome installed (set CHROME if it's in a non-default location). It builds a synthetic EAN-13 image and an English nutrition panel in a real browser, forces the bundled barcode fallback, runs the bundled OCR, and checks that the scanner does not request the libraries from a third-party origin. This test does not exercise a physical phone camera.

Sources: [Web Barcode Detector](https://wicg.github.io/shape-detection-api/#barcode-detection); [ZXing](https://github.com/zxing-js/library); [Tesseract local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md); [Android capture intent](https://developer.android.com/guide/components/intents-common#CaptureImage).
