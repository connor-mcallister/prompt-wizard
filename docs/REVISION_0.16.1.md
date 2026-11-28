# Revision 0.16.1 · Correct Chrome storage permission

November 28, 2026.

Chrome reported that `unlimitedStorage` could not be listed in `optional_permissions` and omitted it. The previous manifest and its regression expectations were incorrect. This patch moves that permission into the ordinary `permissions` list, where Chrome can grant the local model-storage allowance during extension installation/reload.

The Download action now requests only the existing Hugging Face download origins. It no longer tries to request `unlimitedStorage` at runtime. Download hosts and native companion access remain optional; no additional websites, capture capabilities or credential access are introduced. Models are still downloaded only after the person's explicit Download action. Existing model caches, ordinary review, the tour and writing-setup recovery are preserved.

The manifest and actual permission-request tests now check the corrected boundary. All current setup instructions distinguish install-time storage capacity from optional download-site access. Historical release records are retained unchanged.

References: [Chromium's non-optional permission flag](https://github.com/chromium/chromium/blob/main/extensions/common/permissions/extensions_api_permissions.cc), [Chrome extension storage](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies).

After copying any draft text you want to keep, reload the extension at `chrome://extensions`, open a fresh wizard tab and check **PROTOTYPE 0.16.1**. Clear the earlier error entry in Chrome; that recorded entry can remain after a source fix. Use the updated Working Draft extension or the new 0.16.1 package rather than an older extracted download. Installed Chrome inspection remains blocked in this chat; the screenshot establishes the old warning, while automated checks verify the corrected declaration and request shape.

See [validation](../reviews/v0.16.1/validation.json). No actual model download, native installation, credential-store access or paid API request was performed for this patch.
