# Theoretical prototype

Open index.html locally; model.js is a classic script, so no web server is required. Try offline discovery and normal boot, then reset and stage an approved local update; simulate failed activation or interruption. Select wrong revision/untrusted/legacy GPU to see rejection. The state machine intentionally excludes real flash layout, cryptographic trust, network traffic, actual self-tests, persistent power loss, dependencies and hardware I/O. Reset demo returns to factory fixtures, not a representation of persistence across ordinary reboot.

Run `node --test prototype/model.test.js`. The assertions exercise the pure model, not UEFI, browser UI or real hardware.
