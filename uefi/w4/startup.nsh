@echo -off
# RELIVE W4 (I-0002), VM only: the read-only inventory, then the installed Windows Boot Manager, in one boot.
# Derived from uefi/l2/startup.nsh; only the loader differs. The inventory prints to the console
# (screen and serial); nothing is redirected to a file.
# No `set`, no bcfg, no setvar: this script writes no file and no UEFI variable.
for %a run (0 15)
  if exist fs%a:\relive\RELIVE-L2.TAG then
    echo RELIVE-W4: inventory begins
    fs%a:\relive\ReliveInventory.efi
    echo RELIVE-W4: inventory ended
  endif
endfor
for %b run (0 15)
  if exist fs%b:\EFI\Microsoft\Boot\bootmgfw.efi then
    echo RELIVE-W4: starting the installed Windows Boot Manager
    fs%b:\EFI\Microsoft\Boot\bootmgfw.efi
    echo RELIVE-W4: the Windows Boot Manager returned
    exit
  endif
endfor
echo RELIVE-W4: no Windows Boot Manager found, returning to firmware
exit
