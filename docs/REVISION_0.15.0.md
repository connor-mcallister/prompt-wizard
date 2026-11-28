# Revision 0.15.0 · Personal API assistance

November 27, 2026. The preserved First Draft and Aishwarya Edit remain unchanged. Continue editing Working Draft.

## What changed

- **Connect AI service** opens a separate guided connection and assistance window. Ordinary local review remains available without setup.
- Personal OpenAI and Hicap keys are entered in a native companion window and stored in Windows Credential Manager or macOS Keychain. The extension receives no key.
- One default connection serves interpretation, deeper feedback and wording proposals. Advanced choices can assign different model names on the same connection, or separate connections/keys, to each task. Automatic model routing and a shared testing service are not implemented.
- All three tasks receive common versioned guidance: preserve intent and boundaries, identify conflicts, ask rather than invent context, explain uncertainty and keep suggestions optional. These instructions do not remove model bias.
- The request binds the exact selected destination/model, common guidance, complete current prompt/preview, included context, goal, clarification answers, selected instructions, preferences and local rubric findings. Setup and preview do not call a model; Send is separate.
- AI feedback appears one point at a time with forms beside questions. Retained answers and selected instructions enter the next local build exactly once and support Undo. Retained instructions can be edited or unchecked in Optional tools → Answers and help.
- Wording proposals go into the editable preview only after a separate click and retain existing freshness, code, quote, numeric and help-boundary checks. Local checks are conservative and do not prove semantic equivalence.
- The companion uses fixed HTTPS destinations, no authentication redirects or automatic retries, one concurrent action and persisted attempted-request counts. The default is 20 attempts per UTC day across connections; users can change the personal allowance in the native connection window. This is not a dollar ceiling or a shared-account security boundary.
- The extension includes companion downloads with source, install/remove helpers and setup instructions. Windows builds using its built-in .NET Framework compiler. Mac includes a Swift source/build route requiring Apple Command Line Tools once.

## Verification

451 JavaScript tests, 8 Python integrity tests, 114 JavaScript syntax checks and the Windows native host's 23 internal protocol checks passed. The extension ZIP contains 54 exact files; the Windows bundle contains 58. Companion ZIPs use explicit source-file lists and executable permissions for Mac commands. Historical packages, supplied reference data, 47 local text checks, 13 task profiles and 167 criterion identities are preserved.

Tests use fictional input and simulated provider responses. No installer or native registration was run; no real credential store was accessed and no paid API request was sent. Installed Chrome interaction, the complete Windows credential/installation path and Mac compilation/runtime still need verification on the intended computers. This is a prototype implementation, not an independent security audit or evidence that model quality improved.

See [personal connection setup and demo rehearsal](API_SETUP.md) and the recorded results in [validation](../reviews/v0.15/validation.json) and [companion/package validation](../reviews/v0.15/api-validation.json).
