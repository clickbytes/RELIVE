@echo -off
# RELIVE L2 (I-0002), VM only: the read-only inventory, then the installed Debian loader, in one boot.
# The inventory prints to the console (screen and serial); nothing is redirected to a file.
# No `set`, no bcfg, no setvar: this script writes no file and no UEFI variable.
# The loader is started from the shell because, in EDK II's BDS, a Boot#### that returns
# EFI_SUCCESS ends BootOrder processing in the boot manager menu (BdsEntry.c).
for %a run (0 15)
  if exist fs%a:\relive\RELIVE-L2.TAG then
    echo RELIVE-L2: inventory begins
    fs%a:\relive\ReliveInventory.efi
    echo RELIVE-L2: inventory ended
  endif
endfor
for %b run (0 15)
  if exist fs%b:\EFI\debian\grubx64.efi then
    echo RELIVE-L2: starting the installed Debian loader
    fs%b:\EFI\debian\grubx64.efi
    echo RELIVE-L2: the Debian loader returned
    exit
  endif
endfor
echo RELIVE-L2: no Debian loader found, returning to firmware
exit
