# Revision 0.7.2 · Use an edited preview after resolving a conflict

The solution-request matcher incorrectly connected “Give hints” with the later words “my own solution.” This could keep Use and Copy disabled after the person had removed the actual corrected-code request. The complete edited preview supplied in the report now passes and is consumed exactly as written.

Request verbs are checked independently. A rationale for doing one's own work, a negated instruction or a future permission condition does not become a request for a solution now. A real later “provide the corrected code” instruction remains detectable, including when it shares a clause with a hint request.

The preview's current validation controls its actions. When an edit resolves the conflict, its old warning and quotes disappear. If a real conflict remains, the notice quotes the limiting instruction and the competing request from the current preview. Empty text, changed source inputs and missing task details retain their separate recovery messages. Other advisory findings do not block Use.

Before updating, copy any edited preview text: reloading clears the session. Reload the extension and open a fresh tab showing **PROTOTYPE 0.7.2**. If using an extracted installation, update it from `dist/ai-librarian-0.7.2.zip` first.

Regression checks cover the exact pasted revision, only fixing the word limit while a genuine help conflict remains, removing that conflict, reintroducing one, rationale/negation/future-permission cases and current-preview warning content. The [release validation](../reviews/v0.7.2/validation.json) retains execution counts and package checks. The connected Chrome still blocks extension pages; no installed-browser execution or visual pass is claimed.

Final local verification passed **189 Node tests, 8 Python tests and 47 script syntax checks**. The release ZIP contains 22 extension files and passes CRC, exact contents and version checks. Earlier release packages, the source snapshot and the numerical ranking block are preserved.
