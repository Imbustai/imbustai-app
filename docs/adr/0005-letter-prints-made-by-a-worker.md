# Handwritten Letter prints are made by a worker, not by the website

A Character's Letter can be downloaded as a sheet written by hand: a PDF of ink alone (no paper behind it, so it prints without edges) for the Player and the admin, and one SVG per sheet, line by line, for the admin to finish and print on real paper. `@imbustai/letters` writes it with the Character's Hand (PenGPT, Python), reads every word back with a handwriting recogniser (TrOCR) and retakes the illegible ones, prints it with headless Chromium, and uploads the files to a private Storage bucket recorded in `letter_prints`. The website only checks who asks and signs a short download URL.

On the server this runs as its own process, `prints --all --watch 60` in `packages/letters/Dockerfile`: a second Coolify resource next to the website, which looks every minute for approved Letters with no print. The same command runs on a laptop (`prints --game <id>`), against any database.

We did not render inside the website, on demand or at approve time. A long Letter takes minutes of model inference the first time, Python, Chromium and the model weights would double the website image, and the Turn lifecycle should not wait on paper. The worker shares nothing with the website but the database: the table and the download route do not change whether prints come from the worker or from a laptop.

The retakes used to be picked by a person, on proof sheets, helped by macOS's text recogniser. That cannot run on a Linux server, and in a `released` Story no person sees a Letter before the Player. TrOCR small (MIT, 65 MB, onnxruntime on any CPU) picks retakes about as well as macOS's recogniser did, measured against retakes chosen by eye; a person can still overrule it in `hands.json`.

## Consequences

An approved Letter has no print until the worker gets to it, a few minutes; the mailbox shows no download until then, and Letters usually arrive later than that (`visible_from`). A print is tied to the Letter's text, its Hand and the code by a fingerprint. Retakes picked by reading are kept per Hand in `hand_retakes` and reused by every later Letter of that Hand; they are left out of the fingerprint, so a word fixed later does not reprint Letters already sent. About one picked word in twenty reads worse than a person's pick would: words the reader still cannot read are logged, and `proof` remains for checking a Letter by eye. Which Characters write by hand is set in `packages/letters/hands.json`, by Story slug and Character slug, and works for any Engine.
