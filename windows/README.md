# Windows test VM: unattended install

These files serve PROCESS W1 and W2 under [D-0003](../decisions/D-0003.md). The VM is disposable and runs Windows 11 from the hash-verified ISO of A-29 and A-30. It is never activated, has no network and has one fictional local account.

| File | Purpose |
|---|---|
| [`Autounattend.template.xml`](Autounattend.template.xml) | Answer file template. Every setting comes from the Microsoft pages recorded in [S-0014](../sources/S-0014.md). It wipes and partitions Disk 0 (the VM's only fixed disk), installs image index 6 (Windows 11 Pro on that ISO) with no product key and the product-key page set to stay hidden (`ProductKey`/`WillShowUI` = `Never`, added after A-33), accepts the licence, hides the OOBE sign-in, network and express-settings pages, and creates the local account `relive`. |
| [`../scripts/make_answer_media.sh`](../scripts/make_answer_media.sh) | Renders the template with a password generated at run time into `OUTDIR/password.txt` (mode 600, never in Git, never printed). Writes `Autounattend.xml` to the root of a small read-only ISO, `answer.iso`, labelled `RELIVE_ANSWER`. |

Windows Setup finds the file through its implicit search of removable read-only media. No key press or command line is needed beyond the optical-boot prompt.

What the template deliberately leaves out:
- a product key. Choosing one, or other media such as an evaluation image, is a licensing question that the agent does not assess ([D-0003](../decisions/D-0003.md) item 2). If the hidden page is not enough (A-36), that choice goes to the owner;
- a computer name and time zone (Setup's defaults);
- a recovery partition;
- domain, Microsoft account, network, telemetry choices beyond `ProtectYourPC` = 3, and any identifier of a real person or device.

Whether build 26300 completes without interaction with this file is the open question of the W2 run; see [I-0002](../iterations/I-0002.md).

History:
- A-33, with the first template, stopped at Setup's product-key page about 2 minutes after the start, before anything was written to the disk.
- A-36 tests the revised template.
