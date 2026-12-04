#!/bin/bash
set -euo pipefail
companion_bin="$HOME/Library/Application Support/PromptWizardCompanion/bin"
if [[ -x "$companion_bin/PromptWizardCompanion" ]]; then
  "$companion_bin/PromptWizardCompanion" --forget-all
  /bin/rm -f -- "$companion_bin/PromptWizardCompanion"
fi
/usr/bin/osascript -e 'display dialog "The API companion and its saved connections were removed. Offline review remains available. Provider accounts are unchanged." with title "API companion removed" buttons {"Done"} default button "Done"'
