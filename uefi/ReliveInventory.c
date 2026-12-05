#include <Uefi.h>
#include <Protocol/PciIo.h>
#include <Protocol/FirmwareManagement.h>
#include <Guid/SystemResourceTable.h>
#include <Library/UefiLib.h>
#include <Library/UefiBootServicesTableLib.h>
#include <Library/MemoryAllocationLib.h>
#include <Library/BaseLib.h>
#include <Library/BaseMemoryLib.h>

#define MAX_HANDLES 256
#define MAX_IMAGE_INFO (64 * 1024)
#define MAX_DESCRIPTORS 128
#define MAX_ESRT_ENTRIES 128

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
      Print(L"FMP image=%u type=%g id=%lx version=%u supported=%lx setting=%lx hardware_instance=", (UINT32)D->ImageIndex, &D->ImageTypeId, D->ImageId, D->Version, D->AttributesSupported, D->AttributesSetting);
      if (DescriptorVersion >= 3) Print(L"%lx\n", D->HardwareInstance); else Print(L"unknown\n");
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

EFI_STATUS EFIAPI UefiMain(IN EFI_HANDLE ImageHandle, IN EFI_SYSTEM_TABLE *SystemTable) {
  Print(L"RELIVE inventory 0.2.0 read-only begin\n");
  InventoryPci();
  InventoryFmp();
  InventoryEsrt();
  Print(L"RELIVE inventory end; returning to boot manager\n");
  return EFI_SUCCESS;
}
