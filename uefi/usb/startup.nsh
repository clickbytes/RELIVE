@echo -off
# RELIVE I-0004 USB stick, D-0004 read-only scope.
# Finds the stick by its tag file and runs \relive\run.nsh from it.
# No `set` (no shell variables), no bcfg, no setvar: this script writes no UEFI variable.
for %a run (0 15)
  if exist fs%a:\relive\RELIVE.TAG then
    fs%a:
    \relive\run.nsh
    exit
  endif
endfor
echo RELIVE: stick not found, returning to firmware
exit
