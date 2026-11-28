# Handwritten Letter prints are made offline and uploaded

A Character's Letter can be downloaded as a sheet written by hand: a PDF on paper for the Player and the admin, and one SVG per sheet, ink only, for the admin to finish and print on real paper. `@imbustai/letters` writes it with the Character's Hand (PenGPT, Python) on a developer's machine, with `pnpm --filter @imbustai/letters prints --game <id>`, and uploads the files to a private Storage bucket recorded in `letter_prints`. The website only checks who asks and signs a short download URL.

We did not render on demand or at approve time. The website runs on Vercel, with no Python and no headless Chrome, and the first pass of a long Letter takes minutes of model inference. More to the point, a cursive Hand gets words wrong, and a person has to proof the Letter and pick retakes before a Player gets the sheet. A local step matches that review.

## Consequences

An approved Letter has no print until someone runs `prints` for its Game; the mailbox simply shows no download until then. A print is tied to the Letter's text, its Hand and the renderer by a fingerprint, so changing a retake and rerunning reprints only what changed. Which Characters write by hand is set in `packages/letters/hands.json`, by Story slug and Character slug, and works for any Engine. If prints have to appear without a person, the next step is a worker that runs the same command after approve; the table and the download route stay as they are.
