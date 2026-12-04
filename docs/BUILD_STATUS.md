# Build status · AI Librarian 0.16.8

## Revision 0.16.8

The oversight review fixed Use and Undo for exact previews, guided users back to Build when a preview became stale, prevented retired API operations from updating current work, and strengthened the empty-composer check before fallback placement. It also clarified the API settings and reminder permission text and improved keyboard focus, labels, text contrast and narrow-dialog reflow. The previous feature set and Chrome permission list are retained. [Findings, evidence and deferred items](REVISION_0.16.8.md).

**633 JavaScript tests passed**, with zero failures or skips, including Windows compilation and **88 pure native checks**. The installer regressions used a temporary loopback server and fictional downloads. **Eight Python integrity tests**, the reference consistency check and **139 JavaScript syntax checks** passed. Isolated Chrome passed **25 protected-autofill checks** and **12 accessibility check groups per model-ID variant** at 320px and 430px, using mocked APIs. [Executed validation](../reviews/v0.16.8/validation.json), [Node results](../reviews/v0.16.8/node-tests.log), [autofill results](../reviews/v0.16.8/autofill-browser.log), [accessibility results](../reviews/v0.16.8/accessibility-browser.log).

All four standalone 0.16.8 release ZIPs passed CRC, file list and source-byte verification. The group archive includes the current extension and setup helpers directly. Use npm run package, npm run package:windows or npm run package:companion to build standalone ZIPs.

Connected Chrome listed the installed wizard tab. Its URL policy prevented inspection of the extension page. The isolated browser fixtures establish layout and interaction in their tested conditions. Actual browser zoom, installed Chrome behavior, screen-reader behavior, signed-in Capture and autofill, local inference, live API authentication and OS credential operations, and Mac compilation remain unverified. No optional extras were installed. [Windows-first rehearsal](../DEMO_AND_ACCEPTANCE.md#current-recording-plan--windows-first).

Earlier release changes are summarized in [VERSION_HISTORY.txt](../VERSION_HISTORY.txt).
