# 7 Gigs PRIME iOS 2.9.40

Native Swift/WKWebView port restored from ios/prime-2.9.18 onto main. Uses published OTA byte comparison, engine equality, SHA-256 verification, original VF cards and HQ campaign. iOS 16+ iPhone/iPad. XCTest exercises unified ATHENA, cancellation, full composition cycle, checkpoint, original deck isolation, storage, worker, card art and HQ. IPA is unsigned and not directly installable. Xcode automatic signing with your Apple team required for physical installation, or separately signed distribution. No secrets committed. Android unchanged. The native update menu opens releases. Simulator validation is not physical device certification.

Local build: download published 2.9.40 ZIP and original 2.5.4 APK, run python3 ios/prepare_web.py --apk PATH --published PATH, cd ios && xcodegen generate, open PrimeIOS.xcodeproj and select your Apple team.

## Safari PWA
Same verified game, local assets, installable web manifest and offline core cache. GitHub Pages must use GitHub Actions under Settings > Pages. Intended URL: https://yuri85300-design.github.io/lifequest/ (verify deployment before sharing). Native and web saves are separate; HQ campaign installation needs an initial connection. WebKit browser smoke is not physical iPhone certification. Use the iOS web workflow to rebuild from the currently published Android OTA. No signing needed for PWA.
