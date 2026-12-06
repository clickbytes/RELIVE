# Fictional machine (D-0005): no real vendor, product or GUID.
# Base profile for I3 and the 0.3 update target. Class GUIDs were generated at random.
relive-machine-profile=1
name=fictional-board-a
kind=fictional
note=fictional; board revision 1.0

smbios.0.vendor=RELIVE Fictional Firmware
smbios.0.version=A100
smbios.0.date=01/15/2026
smbios.0.release=1.0
smbios.1.manufacturer=RELIVE Fictional Systems
smbios.1.product=Fictional Desktop A
smbios.1.version=1.0
smbios.1.family=Fictional
smbios.2.manufacturer=RELIVE Fictional Boards
smbios.2.product=FB-A
smbios.2.version=1.0
smbios.3.manufacturer=RELIVE Fictional Systems
smbios.3.version=1.0

# System firmware with an ordinary non-zero class GUID and a rollback floor.
esrt.1.class=bdf987b6-5cc1-4422-bd4c-12ad62083a9a
esrt.1.type=1
esrt.1.version=100
esrt.1.lowest=90
esrt.1.last_attempt_version=100
esrt.1.last_attempt_status=0
# One device firmware entry.
esrt.2.class=01eaaf65-6f7b-4155-84ce-df2983df3b61
esrt.2.type=2
esrt.2.version=7
esrt.2.lowest=0
esrt.2.last_attempt_version=0
esrt.2.last_attempt_status=0
