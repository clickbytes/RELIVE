# Optional browser demo publication

The offline HTML prototype remains the source of truth. It is safe to open locally: its devices, network state, signatures and updates are modeled.

To publish a public demo without introducing a backend, after reviewing and merging the documentation changes:

1. In the repository settings, open **Pages**. Choose **Deploy from a branch**, select the intended public branch and its root, and save. This publishes the selected branch's public content; review that scope first. Alternatively configure a dedicated deployment that publishes only the prototype directory.
2. Wait for the GitHub Pages deployment to complete and use the exact site URL shown in Settings. For a root deployment, append `/prototype/` to that site's base URL (avoiding a duplicate slash).
3. Confirm that index.html and model.js load, then exercise local discovery, offline boot, wrong revision rejection, simulated interruption and failed activation. Confirm no actual device or firmware access occurs.
4. Only after the URL works, add a prominent live demo link to README. Keep local instructions as a permanent alternative.

Do not claim a live URL until deployment has been verified. Capture a real screenshot of the prototype after local discovery for the README if useful; do not substitute a fictional UI and call it a screenshot. No Pages settings were changed by this documentation.
