# Twin of the owner's PC (D-0005). Every value is copied from a record:
# I-0004 "H3 values after owner consent" (Windows view, 2026-12-06).
# Fields that have not been observed yet are left out on purpose; the emulator's
# defaults then show through and I-0005 counts them as not reproduced.
# Not observed in H3: SMBIOS types 1 and 3, BIOS release, ESRT capsule flags.
relive-machine-profile=1
name=twin-z690-gaming-x-ddr4
kind=twin
source=I-0004 H3 (Windows WMI and ESRT registry, 2026-12-06)

smbios.0.vendor=American Megatrends International, LLC.
smbios.0.version=F31b
smbios.0.date=05/16/2025
smbios.2.manufacturer=Gigabyte Technology Co., Ltd.
smbios.2.product=Z690 GAMING X DDR4
smbios.2.version=x.x

# ESRT entry 1: system firmware (all-zero class GUID as observed).
esrt.1.class=00000000-0000-0000-0000-000000000000
esrt.1.type=1
esrt.1.version=3102
esrt.1.lowest=3102
esrt.1.last_attempt_version=3102
esrt.1.last_attempt_status=0
# ESRT entries 2 to 4: device firmware D1 to D3.
esrt.2.class=2fe2cbfc-b9aa-4a93-ab5b-40173b581c42
esrt.2.type=2
esrt.2.version=1
esrt.2.lowest=0
esrt.2.last_attempt_version=0
esrt.2.last_attempt_status=0
esrt.3.class=7aa69739-8f78-41cb-bf44-854e2cb516bd
esrt.3.type=2
esrt.3.version=19073533
esrt.3.lowest=0
esrt.3.last_attempt_version=0
esrt.3.last_attempt_status=0
esrt.4.class=86a885ee-d71e-2ed6-0fc1-9d6ccc9677eb
esrt.4.type=2
esrt.4.version=1
esrt.4.lowest=0
esrt.4.last_attempt_version=0
esrt.4.last_attempt_status=0
