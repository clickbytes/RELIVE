@echo -off
# RELIVE I-0004 USB stick, D-0004 read-only scope.
# H4: run the read-only inventory and write its output to the stick. The first log is
#     never overwritten; a later boot writes h4-inventory-repeat.txt instead.
# H5: if \relive\MODE-DEBIAN exists, start the Debian netinst kernel. Its early command
#     collects read-only data, writes it to the stick, deletes MODE-DEBIAN and reboots.
# Otherwise return to the firmware, which continues with its normal boot order.
if exist \relive\logs\h4-inventory.txt then
  echo RELIVE-H4 repeat >a \relive\logs\h4-inventory-repeat.txt
  ver >>a \relive\logs\h4-inventory-repeat.txt
  date >>a \relive\logs\h4-inventory-repeat.txt
  time >>a \relive\logs\h4-inventory-repeat.txt
  \relive\ReliveInventory.efi >>a \relive\logs\h4-inventory-repeat.txt
else
  echo RELIVE-H4 >a \relive\logs\h4-inventory.txt
  ver >>a \relive\logs\h4-inventory.txt
  date >>a \relive\logs\h4-inventory.txt
  time >>a \relive\logs\h4-inventory.txt
  \relive\ReliveInventory.efi >>a \relive\logs\h4-inventory.txt
endif
echo RELIVE: H4 inventory written
if exist \relive\MODE-DEBIAN then
  echo RELIVE: starting the Debian netinst kernel for the H5 read-only collection
  \debian\vmlinuz.efi initrd=\debian\initrd.gz initrd=\debian\relive.cpio.gz
  echo RELIVE: the Debian kernel returned
endif
echo RELIVE: returning to firmware
exit
