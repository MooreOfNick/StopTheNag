# Stop The Nag 1.0 release test plan

**Recommendation on 16 December 2026 — hold public submission.** The two Release builds package the same working rule list. The first change should fix a confirmed false match that can block unrelated requests. The next priority is giving a first-time user a reliable way to enable the extension and tell whether Safari loaded its rules.

## Baseline

Reviewed the tree at `05648b4` and included iPhone, iPad and native Mac because the README advertises all three. The SwiftUI app asks SafariServices to reload the extension and report its enabled state. The extension hands Safari a JSON file generated from vendored and local filter lists at build time. The extension has no need to inspect browsing history to do this.

| Check performed | Result |
| --- | --- |
| `make test_unit` and `make check_format` with Deno 2.9.8 | 23 tests passed. Formatting passed. |
| Unsigned Release archive of each shared scheme with Xcode 27.3 | Both succeeded. The iOS app and extension are build 6 with minimum iOS 15. The Mac pair are build 8 with minimum macOS 12. |
| Inspect the embedded extension in each archive | Both contain byte-identical rule files with 29,073 rules and 4,486,368 bytes. The local Mac WebKit compiler accepted those bytes. |
| Run the generated URL expression against positive and negative cases | Confirmed the hostname false match in item 1 below. |

CoreSimulator was unavailable in the review environment. The Settings UI test, physical-device Safari behavior, oldest supported OS versions, distribution signing and App Store Connect validation remain unverified.

## Changes in release order

### 1. Fix domain matching and prove the blocker works in Safari

`scripts/src/convert.js` strips the leading `||` from network rules. The shipped third-party rule on line 11 of `data/vendor/adguard-mobile-app.txt` targets `br.app.link`. Its generated expression also matches `https://cdn.example.test/images/br.app.link/promo` and `https://otherbr.app.link/promo`. A third-party request to either URL can be blocked. Several unit tests currently expect the unanchored expression.

Preserve hostname boundaries for blocking and exception rules. Add tests for the exact host, a true subdomain, an unrelated suffix match, a hostname in a path or query, an explicit port, and first- versus third-party loads. Preserve ordinary path-filter behavior. Exercise overlapping exceptions across lists so an exception for one resource or selector cannot silently disable another.

**Pass when** CI compiles the exact archived JSON with WebKit and a controlled fixture demonstrates the result with blocking off and on. Include a cookie overlay, an app banner, a blocked script, an allowed resource and an ordinary control. Verify scrolling, a link and a form still work. Use the same fixture for a real Safari smoke test and for App Review.

### 2. Make extension status and recovery trustworthy

`Shared/StopTheNagApp.swift` logs reload failures independently of the enabled-state query. Safari can report the switch on while the latest reload failed. A state query error leads to `.undetermined`, which draws the enabled artwork and no explanatory text in `Shared/Views/ContentView.swift`. The extension also force-unwraps its item provider in `Shared/ContentBlockerRequestHandler.swift`.

Track the switch state separately from the last reload result. Show checking, off, on and actionable failure states. Explain when the newest rules could not be loaded and offer Retry. Guard both the bundle URL and item provider and cancel a failed extension request with a descriptive error. Test the state transitions with controlled SafariServices responses, including out-of-order callbacks.

**Pass when** a missing resource, failed reload or unavailable state gives the user a recovery path, a successful retry clears the error, and one return from Settings updates the status. The existing UI test repeatedly backgrounds the app until the label changes. Add an assertion for the single return a user actually makes.

### 3. Test first-time setup and accessibility on the advertised devices

The iOS button in `Shared/Views/InstructionsView.swift` uses the app's Settings URL. On iOS and iPadOS 26.2 or later, test the public API for opening Safari Extensions settings with the embedded extension ID. Retain version-appropriate manual directions for older releases and API errors. Align Mac “Settings” or “Preferences” wording and the README with the OS being tested. Add scrolling or adaptive layout where large text or a short window hides instructions. [Apple Safari Extensions settings API](https://developer.apple.com/documentation/safariservices/sfsafarisettings/openextensionssettings%28foridentifiers%3Acompletionhandler%3A%29)

| Environment | Acceptance test |
| --- | --- |
| Physical iPhone and iPad on current releases | Clean install, follow the displayed steps, enable, return once, load the fixture, disable and reload. Repeat after upgrading over an enabled beta. Confirm the host starts offline. |
| Oldest advertised iOS/iPadOS and macOS, plus current Mac Safari | Confirm install, extension discovery, full-list load, correct instructions and visible fixture behavior on each. Record OS and Safari versions. If a minimum cannot be supported, revise the deployment target and listing together. |
| Small iPhone, iPad split view and landscape, smallest Mac window | Check largest accessibility text sizes where supported, VoiceOver reading order, keyboard navigation on Mac and both appearances. Every instruction, recovery action and support link must remain reachable. |

### 4. Make clean builds and filter refreshes repeatable

The workflow uses Deno 1.x, while the successful local run used 2.9.8. The converter imports an unversioned remote punycode module. CI assumes an iPhone 17 simulator and has no Mac archive or full-list WebKit test. The vendor refresh script drops unsupported lines silently and writes each vendor file separately.

Pin the tested Deno version and converter dependencies, vendor or lock the dependency bytes, and select a runner with an explicit Xcode/runtime combination. Build both Release archives in CI and verify the embedded extension ID, version and rule file. For vendor refreshes, stage all downloads, record source revisions or hashes and skipped-rule counts, and validate the complete candidate before replacing the previous snapshot.

**Pass when** a clean runner reproduces the reviewed rule-file hash from the same inputs, both archives pass the fixture checks, and a failed refresh leaves the last known-good inputs intact. Keep that snapshot available for a corrective release if a site breaks.

### 5. Prepare public support, privacy and redistribution notices

The enabled view links to GitHub reporting and credits. The app lacks a direct privacy-policy link, and the checked-in landing page lacks a direct support contact. Add Privacy and Help to every host state. Publish stable policy and support URLs, include a monitored contact, and open the links signed out. Check that the App Privacy answers match the signed app and extension, including any required-reason APIs used by the final build. [Apple App Review Guidelines §§1.5 and 5.1.1](https://developer.apple.com/app-store/review/guidelines/) · [Support URL requirements](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) · [Apple privacy manifests](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files)

The README identifies Hush under MIT, the vendored cookie list as CC BY 3.0, and the AdGuard filter as GPL-3.0. Preserve the applicable notices and modification history with the distribution. Verify the terms for the exact snapshots and resolve how the converted AdGuard data can be distributed through the Store, including any source obligations. Replace any input whose rights cannot be established and rerun the rule tests. [Project credits](README.md#credits-and-licenses) · [AdGuard filter license](https://github.com/AdguardTeam/AdguardFilters/blob/master/LICENSE) · [EasyList licensing and source-specific exceptions](https://easylist.to/pages/licence.html)

### 6. Sign and submit the tested candidate

Verify the developer team owns both identifiers, inspect the signed app and embedded extension, and validate a distribution archive for each shipping platform. The Mac Release configurations explicitly set the signing identity to `-`. Verify the exported Mac signatures and entitlements under the intended team. Confirm that the submission toolchain meets Apple's current SDK requirement. Install the processed TestFlight builds and repeat the fixture and first-install checks. [Apple SDK submission requirements](https://developer.apple.com/support/upcoming-requirements/)

Complete the product record, platform screenshots, privacy and support URLs, age rating, content-rights and export-compliance answers, availability and review contact. Describe the Safari extension and demonstrate its website app-banner feature. Explain that hiding a cookie notice does not record a consent choice and that Apple's native Smart App Banner remains visible. Give Review the exact activation steps, fixture URL and expected before/after behavior. [Apple guidelines for extensions and accurate metadata](https://developer.apple.com/app-store/review/guidelines/) · [App Store Connect submission](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/)

**Submit each platform** after its signed TestFlight build passes the matrix, the hostname regression is covered, the support and privacy links work signed out, and distribution rights are resolved. Record the build number, rule hash and device results together so a reported site regression can be traced to the release that introduced it.
