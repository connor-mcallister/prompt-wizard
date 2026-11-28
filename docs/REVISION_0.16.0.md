# Revision 0.16.0 · A quick tour

November 28, 2026. Continue editing Working Draft. The preserved First Draft, Aishwarya Edit and earlier saved milestones remain separate.

## What changed

- A first-use invitation, **A quick look around?**, offers **Start tour** and **Not now**. The person chooses whether to begin.
- **Quick tour** in the header replays the walkthrough whenever needed, including after skipping or finishing it.
- Six short pop-ups introduce the draft, local review, one-point refinements, revised-prompt preview, optional tools and optional AI features. **Back**, **Next**, **Skip tour** and the final **Finish tour** keep navigation explicit.
- The walkthrough points to visible controls. When Refine or Preview is not available yet, it explains the upcoming stage using a visible stage marker. A collapsed draft uses a visible fallback too.
- Completing, skipping or dismissing with Escape remembers the choice. Starting over clears the prompt workspace without restarting the invitation. Tutorial preferences contain status only, not the draft or review history.
- The tour does not change prompts, load examples, run reviews, capture site content, download models or send API requests. It does not silently open an unavailable review or preview to demonstrate a feature.
- The local-model setup entry is now **Set up local AI helpers**, described as **Runs on this computer**. **Optional tools** remains the separate menu for extra prompt controls and explanations.
- A missing local writing helper has a setup button beside its **Suggest better wording** message. It opens the writing-model card; a separate **Download** action is still required. Installation does not rewrite the preview or start generation automatically.

The tour introduces what each feature does. People still decide when to use it and which suggestions to keep. It does not replace the existing one-point-at-a-time refinement flow or the separate confirmation for API sends.

## Accessibility and recovery

The pop-up has a named heading, a step counter and explicit navigation. Escape exits. The design positions the pop-up beside the highlighted feature when space allows, keeps it within a small viewport and respects reduced-motion preferences. It avoids opening over another active dialog and restores focus when the tour closes.

These behaviors need observation in installed Chrome with keyboard navigation, screen reading, zoom and narrow windows. Source and simulated-interface tests do not establish actual layout or assistive-technology behavior.

## Verification

476 JavaScript tests, 8 Python integrity tests and 118 script syntax checks passed. This includes 21 walkthrough checks and four new writing-setup recovery/focus checks. The extension ZIP contains 56 exact files; the Windows bundle contains 60. See [build status](BUILD_STATUS.md), [test and package results](../reviews/v0.16/validation.json) and [walkthrough verification](../reviews/v0.16/tutorial-validation.json).

The prior personal-key connection remains optional. This revision does not establish a successful real API connection, operating-system credential-store behavior or a working Mac companion build. Those pending checks retain the scope described in the [personal connection setup guide](API_SETUP.md).

For a class demonstration, begin with **Quick tour**, show one or two pop-ups, then **Skip tour** and use the existing example walkthrough in the [README](../README.md#try-the-demo). Skipping the tour does not run or replace the example.
