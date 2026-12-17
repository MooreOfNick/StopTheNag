format:
	deno fmt scripts

check_format:
	deno fmt --check scripts

test:
	make test_unit
	make test_native
	make test_ui

test_unit:
	deno test

test_native:
	@set -eu; \
	tmp=$$(mktemp -d); \
	trap 'rm -rf "$$tmp"' EXIT; \
	for platform in iOS macOS; do \
		xcodebuild archive -quiet -project StopTheNag.xcodeproj -scheme "StopTheNag $$platform" \
			-configuration Release -destination "generic/platform=$$platform" \
			-archivePath "$$tmp/$$platform.xcarchive" CODE_SIGNING_ALLOWED=NO; \
	done; \
	app='Products/Applications/Stop The Nag.app'; \
	ios="$$tmp/iOS.xcarchive/$$app/PlugIns/ContentBlocker iOS.appex/blockerList.json"; \
	mac="$$tmp/macOS.xcarchive/$$app/Contents/PlugIns/ContentBlocker macOS.appex/Contents/Resources/blockerList.json"; \
	cmp "$$ios" "$$mac"; \
	ARCHIVED_RULES_PATH="$$mac" swift test

test_ui:
	python3 Tests/Safari/run.py xcodebuild test -project StopTheNag.xcodeproj -scheme 'StopTheNag iOS' -destination 'platform=iOS Simulator,name=iPhone 17'

fetch_external:
	deno run --allow-write=./data --allow-net scripts/fetch-external.js

blocklist:
	deno run --allow-read=./data --allow-env=MINIFY scripts/build-blocklist.js

xcode:
ifeq ("$(CONFIGURATION_BUILD_DIR)","")
	$(error CONFIGURATION_BUILD_DIR env is not set, make this command is run from Xcode)
endif
ifeq ("$(UNLOCALIZED_RESOURCES_FOLDER_PATH)","")
	$(error UNLOCALIZED_RESOURCES_FOLDER_PATH env is not set, make this command is run from Xcode)
endif
	mkdir -p "$(CONFIGURATION_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)"
	MINIFY=1 make blocklist --silent > "$(CONFIGURATION_BUILD_DIR)/$(UNLOCALIZED_RESOURCES_FOLDER_PATH)/blockerList.json"
