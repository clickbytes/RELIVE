#include <Uefi.h>
#include <Protocol/PciIo.h>
#include <Protocol/FirmwareManagement.h>
#include <Guid/SystemResourceTable.h>
#include <Guid/SmBios.h>
#include <IndustryStandard/SmBios.h>
#include <Library/UefiLib.h>
#include <Library/UefiBootServicesTableLib.h>
#include <Library/MemoryAllocationLib.h>
#include <Library/BaseLib.h>
#include <Library/BaseMemoryLib.h>

#define MAX_HANDLES 256
#define MAX_IMAGE_INFO (64 * 1024)
#define MAX_DESCRIPTORS 128
#define MAX_ESRT_ENTRIES 128
#define MAX_SMBIOS_TABLE (1024 * 1024)
#define MAX_SMBIOS_STRUCTURES 4096
#define MAX_SMBIOS_STRING 64

STATIC VOID InventoryPci(VOID) {
  EFI_STATUS Status;
  EFI_HANDLE *Handles = NULL;
  UINTN Count = 0, I;
  Status = gBS->LocateHandleBuffer(ByProtocol, &gEfiPciIoProtocolGuid, NULL, &Count, &Handles);
  if (EFI_ERROR(Status)) { Print(L"PCI status=unknown locate=%r\n", Status); return; }
  Print(L"PCI count=%u\n", (UINT32)Count);
  for (I = 0; I < Count && I < MAX_HANDLES; I++) {
    EFI_PCI_IO_PROTOCOL *Pci;
    UINT8 H[64];
    Status = gBS->HandleProtocol(Handles[I], &gEfiPciIoProtocolGuid, (VOID **)&Pci);
    if (EFI_ERROR(Status)) { Print(L"PCI index=%u status=unknown protocol=%r\n", (UINT32)I, Status); continue; }
    Status = Pci->Pci.Read(Pci, EfiPciIoWidthUint8, 0, sizeof(H), H);
    if (EFI_ERROR(Status)) { Print(L"PCI index=%u status=unknown read=%r\n", (UINT32)I, Status); continue; }
    Print(L"PCI index=%u vendor=%04x device=%04x revision=%02x subsystem_vendor=%04x subsystem=%04x board_revision=unknown update=unknown\n",
      (UINT32)I, (UINT32)(H[0] | (H[1] << 8)), (UINT32)(H[2] | (H[3] << 8)), (UINT32)H[8],
      (UINT32)(H[44] | (H[45] << 8)), (UINT32)(H[46] | (H[47] << 8)));
  }
  if (Count > MAX_HANDLES) Print(L"PCI truncated=%u\n", (UINT32)(Count - MAX_HANDLES));
  FreePool(Handles);
}

STATIC VOID InventoryFmp(VOID) {
  EFI_STATUS Status;
  EFI_HANDLE *Handles = NULL;
  UINTN Count = 0, I;
  Status = gBS->LocateHandleBuffer(ByProtocol, &gEfiFirmwareManagementProtocolGuid, NULL, &Count, &Handles);
  if (Status == EFI_NOT_FOUND) { Print(L"FMP count=0\n"); return; }
  if (EFI_ERROR(Status)) { Print(L"FMP status=unknown locate=%r\n", Status); return; }
  Print(L"FMP count=%u\n", (UINT32)Count);
  for (I = 0; I < Count && I < MAX_HANDLES; I++) {
    EFI_FIRMWARE_MANAGEMENT_PROTOCOL *Fmp;
    EFI_FIRMWARE_IMAGE_DESCRIPTOR *Info = NULL;
    UINTN Size = 0, DescriptorSize = 0, J;
    UINT32 DescriptorVersion = 0, PackageVersion = 0;
    UINT8 DescriptorCount = 0;
    CHAR16 *PackageName = NULL;
    Status = gBS->HandleProtocol(Handles[I], &gEfiFirmwareManagementProtocolGuid, (VOID **)&Fmp);
    if (EFI_ERROR(Status)) { Print(L"FMP index=%u status=unknown protocol=%r\n", (UINT32)I, Status); continue; }
    Status = Fmp->GetImageInfo(Fmp, &Size, NULL, &DescriptorVersion, &DescriptorCount, &DescriptorSize, &PackageVersion, &PackageName);
    if ((Status != EFI_BUFFER_TOO_SMALL) || Size == 0 || Size > MAX_IMAGE_INFO) {
      Print(L"FMP index=%u status=unknown size=%u query=%r\n", (UINT32)I, (UINT32)Size, Status); continue;
    }
    Info = AllocateZeroPool(Size);
    if (Info == NULL) { Print(L"FMP index=%u status=unknown allocation\n", (UINT32)I); continue; }
    Status = Fmp->GetImageInfo(Fmp, &Size, Info, &DescriptorVersion, &DescriptorCount, &DescriptorSize, &PackageVersion, &PackageName);
    if (EFI_ERROR(Status) || DescriptorCount > MAX_DESCRIPTORS || DescriptorSize < sizeof(EFI_FIRMWARE_IMAGE_DESCRIPTOR) || (UINTN)DescriptorCount > Size / DescriptorSize) {
      Print(L"FMP index=%u status=invalid query=%r count=%u stride=%u size=%u\n", (UINT32)I, Status, (UINT32)DescriptorCount, (UINT32)DescriptorSize, (UINT32)Size);
      FreePool(Info); continue;
    }
    Print(L"FMP index=%u descriptor_version=%u count=%u package_version=%u\n", (UINT32)I, DescriptorVersion, (UINT32)DescriptorCount, PackageVersion);
    for (J = 0; J < DescriptorCount; J++) {
      EFI_FIRMWARE_IMAGE_DESCRIPTOR *D = (VOID *)((UINT8 *)Info + J * DescriptorSize);
      Print(L"FMP image=%u type=%g id=%lx version=%u supported=%lx setting=%lx", (UINT32)D->ImageIndex, &D->ImageTypeId, D->ImageId, D->Version, D->AttributesSupported, D->AttributesSetting);
      // LowestSupportedImageVersion exists from descriptor version 2, the last-attempt fields and
      // HardwareInstance from version 3 (EDK II FirmwareManagement.h; UEFI 2.11 chapter 23, S-0001).
      if (DescriptorVersion >= 2) Print(L" lowest=%u", D->LowestSupportedImageVersion); else Print(L" lowest=unknown");
      if (DescriptorVersion >= 3) {
        Print(L" last_attempt_version=%u last_attempt_status=%u hardware_instance=%lx\n", D->LastAttemptVersion, D->LastAttemptStatus, D->HardwareInstance);
      } else {
        Print(L" last_attempt_version=unknown last_attempt_status=unknown hardware_instance=unknown\n");
      }
    }
    FreePool(Info);
  }
  if (Count > MAX_HANDLES) Print(L"FMP truncated=%u\n", (UINT32)(Count - MAX_HANDLES));
  FreePool(Handles);
}

STATIC VOID InventoryEsrt(VOID) {
  UINTN I, J;
  for (I = 0; I < gST->NumberOfTableEntries; I++) {
    EFI_CONFIGURATION_TABLE *T = &gST->ConfigurationTable[I];
    if (!CompareGuid(&T->VendorGuid, &gEfiSystemResourceTableGuid)) continue;
    EFI_SYSTEM_RESOURCE_TABLE *Esrt = T->VendorTable;
    if (Esrt == NULL || Esrt->FwResourceCount == 0 || Esrt->FwResourceCount > MAX_ESRT_ENTRIES || Esrt->FwResourceCountMax < Esrt->FwResourceCount || Esrt->FwResourceVersion != 1) {
      Print(L"ESRT status=invalid\n"); return;
    }
    Print(L"ESRT count=%u\n", Esrt->FwResourceCount);
    for (J = 0; J < Esrt->FwResourceCount; J++) {
      EFI_SYSTEM_RESOURCE_ENTRY *E = (VOID *)((UINT8 *)Esrt + sizeof(*Esrt) + J * sizeof(*E));
      Print(L"ESRT class=%g type=%u version=%u lowest=%u flags=%08x last_attempt_version=%u last_attempt_status=%u\n",
        &E->FwClass, E->FwType, E->FwVersion, E->LowestSupportedFwVersion, E->CapsuleFlags, E->LastAttemptVersion, E->LastAttemptStatus);
    }
    return;
  }
  Print(L"ESRT absent\n");
}

// SMBIOS (DSP0134 3.10.0, S-0015). Read-only and bounded. Only whitelisted, model-level string
// fields are printed: serial numbers, UUIDs and asset tags are never read (D-0005 item 1), nor SKU numbers.

// Returns string number Number (1-based) of the string-set [Strings, End), or NULL.
STATIC CONST UINT8 *SmbiosString(CONST UINT8 *Strings, CONST UINT8 *End, UINT8 Number) {
  CONST UINT8 *P = Strings;
  UINT8 I;
  if (Number == 0) return NULL;
  for (I = 1; P < End && *P != 0; I++) {
    if (I == Number) return P;
    while (P < End && *P != 0) P++;
    P++;
  }
  return NULL;
}

// Prints ` Name="value"` from the string field at Offset, or ` Name=none` / ` Name=absent`.
STATIC VOID PrintSmbiosField(CONST CHAR16 *Name, CONST UINT8 *S, UINT8 Length, UINT8 Offset, CONST UINT8 *Strings, CONST UINT8 *End) {
  CHAR16 Buffer[MAX_SMBIOS_STRING + 1];
  CONST UINT8 *Str;
  UINTN N = 0;
  if (Offset >= Length) { Print(L" %s=absent", Name); return; }
  Str = SmbiosString(Strings, End, S[Offset]);
  if (Str == NULL) { Print(L" %s=none", Name); return; }
  while (Str + N < End && Str[N] != 0 && N < MAX_SMBIOS_STRING) {
    UINT8 C = Str[N];
    Buffer[N] = (C >= 0x20 && C <= 0x7E && C != '"') ? (CHAR16)C : L'?';
    N++;
  }
  Buffer[N] = 0;
  Print(L" %s=\"%s\"%s", Name, Buffer, (Str + N < End && Str[N] != 0) ? L" truncated" : L"");
}

STATIC VOID PrintSmbiosStructure(CONST UINT8 *S, UINT8 Length, CONST UINT8 *Strings, CONST UINT8 *End) {
  switch (S[0]) {
    case 0:
      Print(L"SMBIOS type=0");
      PrintSmbiosField(L"vendor", S, Length, 0x04, Strings, End);
      PrintSmbiosField(L"version", S, Length, 0x05, Strings, End);
      PrintSmbiosField(L"date", S, Length, 0x08, Strings, End);
      if (Length > 0x15) Print(L" release=%u.%u\n", (UINT32)S[0x14], (UINT32)S[0x15]); else Print(L" release=absent\n");
      break;
    case 1:
      Print(L"SMBIOS type=1");
      PrintSmbiosField(L"manufacturer", S, Length, 0x04, Strings, End);
      PrintSmbiosField(L"product", S, Length, 0x05, Strings, End);
      PrintSmbiosField(L"version", S, Length, 0x06, Strings, End);
      PrintSmbiosField(L"family", S, Length, 0x1A, Strings, End);
      Print(L"\n");
      break;
    case 2:
      Print(L"SMBIOS type=2");
      PrintSmbiosField(L"manufacturer", S, Length, 0x04, Strings, End);
      PrintSmbiosField(L"product", S, Length, 0x05, Strings, End);
      PrintSmbiosField(L"version", S, Length, 0x06, Strings, End);
      Print(L"\n");
      break;
    case 3:
      Print(L"SMBIOS type=3");
      PrintSmbiosField(L"manufacturer", S, Length, 0x04, Strings, End);
      if (Length > 0x05) Print(L" chassis_type=%u", (UINT32)(S[0x05] & 0x7F)); else Print(L" chassis_type=absent");
      PrintSmbiosField(L"version", S, Length, 0x06, Strings, End);
      Print(L"\n");
      break;
    default:
      break;
  }
}

STATIC VOID InventorySmbios(VOID) {
  CONST UINT8 *Table = NULL, *P, *End;
  UINTN TableSize = 0, I, Count = 0;
  UINT32 Major = 0, Minor = 0;
  CONST CHAR16 *Entry = L"none";
  for (I = 0; I < gST->NumberOfTableEntries && Table == NULL; I++) {
    EFI_CONFIGURATION_TABLE *T = &gST->ConfigurationTable[I];
    if (CompareGuid(&T->VendorGuid, &gEfiSmbios3TableGuid) && T->VendorTable != NULL) {
      SMBIOS_TABLE_3_0_ENTRY_POINT *E = T->VendorTable;
      if (CompareMem(E->AnchorString, "_SM3_", 5) != 0) { Print(L"SMBIOS status=invalid entry=3.0 anchor\n"); return; }
      Table = (CONST UINT8 *)(UINTN)E->TableAddress; TableSize = E->TableMaximumSize;
      Major = E->MajorVersion; Minor = E->MinorVersion; Entry = L"3.0";
    }
  }
  for (I = 0; I < gST->NumberOfTableEntries && Table == NULL; I++) {
    EFI_CONFIGURATION_TABLE *T = &gST->ConfigurationTable[I];
    if (CompareGuid(&T->VendorGuid, &gEfiSmbiosTableGuid) && T->VendorTable != NULL) {
      SMBIOS_TABLE_ENTRY_POINT *E = T->VendorTable;
      if (CompareMem(E->AnchorString, "_SM_", 4) != 0) { Print(L"SMBIOS status=invalid entry=2.1 anchor\n"); return; }
      Table = (CONST UINT8 *)(UINTN)E->TableAddress; TableSize = E->TableLength;
      Major = E->MajorVersion; Minor = E->MinorVersion; Entry = L"2.1";
    }
  }
  if (Table == NULL) { Print(L"SMBIOS absent\n"); return; }
  if (TableSize < 4 || TableSize > MAX_SMBIOS_TABLE) { Print(L"SMBIOS status=invalid entry=%s table_size=%u\n", Entry, (UINT32)TableSize); return; }
  Print(L"SMBIOS entry=%s version=%u.%u table_size=%u\n", Entry, Major, Minor, (UINT32)TableSize);
  P = Table; End = Table + TableSize;
  while (P + 4 <= End && Count < MAX_SMBIOS_STRUCTURES) {
    UINT8 Type = P[0], Length = P[1];
    CONST UINT8 *Strings, *Q;
    if (Length < 4 || P + Length > End) { Print(L"SMBIOS status=invalid structure=%u length=%u\n", (UINT32)Count, (UINT32)Length); return; }
    Strings = P + Length;
    for (Q = Strings; Q + 1 < End && !(Q[0] == 0 && Q[1] == 0); Q++) {}
    if (Q + 1 >= End) { Print(L"SMBIOS status=invalid structure=%u unterminated\n", (UINT32)Count); return; }
    PrintSmbiosStructure(P, Length, Strings, Q + 2);
    Count++;
    if (Type == 127) break;
    P = Q + 2;
  }
  Print(L"SMBIOS structures=%u\n", (UINT32)Count);
}

EFI_STATUS EFIAPI UefiMain(IN EFI_HANDLE ImageHandle, IN EFI_SYSTEM_TABLE *SystemTable) {
  Print(L"RELIVE inventory 0.3.0 read-only begin\n");
  InventoryPci();
  InventorySmbios();
  InventoryFmp();
  InventoryEsrt();
  Print(L"RELIVE inventory end; returning to boot manager\n");
  return EFI_SUCCESS;
}
