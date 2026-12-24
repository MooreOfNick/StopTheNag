# Stop The Nag

A Safari content blocker for iPhone, iPad and Mac that hides cookie consent notices and "open in app" / "get the app" banners.

It runs no code on the pages you visit and collects nothing: it gives Safari a list of rules, and Safari does the blocking.

Requires iOS 15 or macOS 12 or later.

## Turning it on

- **iPhone and iPad:** Settings → Apps → Safari → Extensions → Stop The Nag
- **Mac:** Safari → Settings → Extensions → Stop The Nag

## What it can't do

- It doesn't accept or decline cookies for you. It hides the notice and blocks some consent scripts.
- It can't remove Apple's own Smart App Banner, the strip Safari draws at the top of some pages.
- It doesn't block ads.
- Some sites can't be cleaned up without breaking them.

## Building from source

You need Xcode and [deno](https://deno.land):

```sh
brew install deno
```

For local signing, create `Signing.local.xcconfig` in the repository root with `DEVELOPMENT_TEAM = YOUR_TEAM_ID`. Both platforms use this optional, Git-ignored file for Debug and Release.

Open `StopTheNag.xcodeproj` and run the `StopTheNag iOS` or `StopTheNag macOS` scheme.

```sh
make test_unit      # blocklist unit tests
make test_native    # archive both platforms and test status recovery and WebKit compilation
make test_ui        # test Settings and Safari blocking with a local simulator fixture
make blocklist      # print the compiled rules
make fetch_external # update the third-party filter lists
swift scripts/make-icons.swift # redraw the icons
```

## Privacy

See the [privacy policy](PRIVACY.md).

## Credits and licenses

- Stop The Nag is based on [Hush](https://github.com/oblador/hush) by Joel Arvidsson, under the [MIT License](LICENSE).
- [EasyList Cookie List](https://easylist.to) (Fanboy), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- [AdGuard Mobile App Banners filter](https://github.com/AdguardTeam/AdguardFilters), [GPL-3.0](https://github.com/AdguardTeam/AdguardFilters/blob/master/LICENSE).

The third-party lists are filtered and converted to Safari's rule format.
