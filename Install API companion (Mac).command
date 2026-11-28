#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! /usr/bin/xcode-select -p >/dev/null 2>&1; then
  /usr/bin/osascript -e 'display alert "Developer build tools are needed once" message "This prototype builds its API companion from readable Swift source. Ask a teammate with Apple command line tools to build it, or install those tools first. Offline review still works. No API key is requested by this installer."'
  exit 1
fi
extension_id=$(/usr/bin/osascript -e 'text returned of (display dialog "Paste the 32-letter extension ID shown in Prompt Wizard API setup (or chrome://extensions). No API key is requested here." default answer "" with title "Install Prompt Wizard API companion" buttons {"Cancel", "Install"} default button "Install")')
if [[ ! "$extension_id" =~ ^[a-p]{32}$ ]]; then
  /usr/bin/osascript -e 'display alert "Check the extension ID" message "Copy the 32 lowercase letters from Prompt Wizard API setup and try again."'
  exit 1
fi
companion_bin="$HOME/Library/Application Support/PromptWizardCompanion/bin"
/bin/mkdir -p -- "$companion_bin"
staged_binary="$companion_bin/PromptWizardCompanion.build.$$"
trap '/bin/rm -f -- "$staged_binary"' EXIT
/usr/bin/xcrun swiftc -swift-version 5 -O -framework AppKit -framework Security companion/mac/PromptWizardCompanion.swift -o "$staged_binary"
"$staged_binary" --self-test
/bin/mv -f -- "$staged_binary" "$companion_bin/PromptWizardCompanion"
"$companion_bin/PromptWizardCompanion" --register "$extension_id"
/usr/bin/osascript -e 'display dialog "Installed for this macOS account. Return to Prompt Wizard, choose Check connection setup, then Add a connection. No terminal or server needs to remain open." with title "API companion installed" buttons {"Done"} default button "Done"'
