#include <Uefi.h>
#include <Guid/SystemResourceTable.h>
#include <Protocol/FirmwareManagement.h>
#include <Protocol/PciIo.h>
#include <Library/BaseMemoryLib.h>
#include <Library/MemoryAllocationLib.h>
#include <Library/UefiBootServicesTableLib.h>
#include <Library/UefiLib.h>

#define EDU_VENDOR_ID  0x1234
#define EDU_DEVICE_ID  0x11E8

typedef struct {
  EFI_SYSTEM_RESOURCE_TABLE Header;
  EFI_SYSTEM_RESOURCE_ENTRY Entry;
} RELIVE_ESRT_FIXTURE;

STATIC EFI_GUID mFmpType = { 0x7286f142, 0x2d9d, 0x4ca3, { 0x91, 0x26, 0xa2, 0x51, 0x5b, 0x98, 0x76, 0x04 } };

STATIC EFI_STATUS EFIAPI GetImageInfo(
  EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This,
  UINTN *ImageInfoSize,
  EFI_FIRMWARE_IMAGE_DESCRIPTOR *ImageInfo,
  UINT32 *DescriptorVersion,
  UINT8 *DescriptorCount,
  UINTN *DescriptorSize,
  UINT32 *PackageVersion,
  CHAR16 **PackageVersionName
  ) {
  EFI_FIRMWARE_IMAGE_DESCRIPTOR Descriptor;
  if (ImageInfoSize == NULL || DescriptorVersion == NULL || DescriptorCount == NULL ||
      DescriptorSize == NULL || PackageVersion == NULL || PackageVersionName == NULL) {
    return EFI_INVALID_PARAMETER;
  }
  *DescriptorVersion = 3;
  *DescriptorCount = 1;
  *DescriptorSize = sizeof(Descriptor);
  *PackageVersion = 0xffffffff;
  *PackageVersionName = NULL;
  if (ImageInfo == NULL || *ImageInfoSize < sizeof(Descriptor)) {
    *ImageInfoSize = sizeof(Descriptor);
    return EFI_BUFFER_TOO_SMALL;
  }
  ZeroMem(&Descriptor, sizeof(Descriptor));
  Descriptor.ImageIndex = 1;
  CopyGuid(&Descriptor.ImageTypeId, &mFmpType);
  Descriptor.ImageId = 1;
  Descriptor.Version = 1;
  Descriptor.Size = 1;
  Descriptor.AttributesSupported = IMAGE_ATTRIBUTE_IN_USE;
  Descriptor.AttributesSetting = IMAGE_ATTRIBUTE_IN_USE;
  Descriptor.HardwareInstance = 1;
  CopyMem(ImageInfo, &Descriptor, sizeof(Descriptor));
  *ImageInfoSize = sizeof(Descriptor);
  return EFI_SUCCESS;
}

STATIC EFI_STATUS EFIAPI GetImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, VOID *Image, UINTN *ImageSize) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI SetImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, CONST VOID *Image, UINTN ImageSize, CONST VOID *VendorCode, EFI_FIRMWARE_MANAGEMENT_UPDATE_IMAGE_PROGRESS Progress, CHAR16 **AbortReason) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI CheckImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, CONST VOID *Image, UINTN ImageSize, UINT32 *ImageUpdatable) {
  if (ImageUpdatable != NULL) {
    *ImageUpdatable = IMAGE_UPDATABLE_INVALID;
  }
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI GetPackageInfo(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT32 *PackageVersion, CHAR16 **PackageVersionName, UINT32 *PackageVersionNameMaxLength, UINT64 *AttributesSupported, UINT64 *AttributesSetting) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI SetPackageInfo(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, CONST VOID *Image, UINTN ImageSize, CONST VOID *VendorCode, UINT32 PackageVersion, CONST CHAR16 *PackageVersionName) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_FIRMWARE_MANAGEMENT_PROTOCOL mFmp = {
  GetImageInfo,
  GetImage,
  SetImage,
  CheckImage,
  GetPackageInfo,
  SetPackageInfo
};

EFI_STATUS EFIAPI PciFmpEsrtFixtureEntry(EFI_HANDLE ImageHandle, EFI_SYSTEM_TABLE *SystemTable) {
  EFI_STATUS Status;
  EFI_HANDLE *Handles = NULL;
  RELIVE_ESRT_FIXTURE *Esrt;
  UINTN Count = 0;
  UINTN Index;
  BOOLEAN Found = FALSE;

  Status = gBS->LocateHandleBuffer(ByProtocol, &gEfiPciIoProtocolGuid, NULL, &Count, &Handles);
  if (EFI_ERROR(Status)) {
    Print(L"PCI-FMP fixture: PCI enumeration failed: %r\n", Status);
    return Status;
  }

  for (Index = 0; Index < Count; Index++) {
    EFI_PCI_IO_PROTOCOL *Pci;
    UINT8 Header[64];
    UINT16 VendorId;
    UINT16 DeviceId;

    Status = gBS->HandleProtocol(Handles[Index], &gEfiPciIoProtocolGuid, (VOID **)&Pci);
    if (EFI_ERROR(Status)) {
      continue;
    }
    Status = Pci->Pci.Read(Pci, EfiPciIoWidthUint8, 0, sizeof(Header), Header);
    if (EFI_ERROR(Status)) {
      continue;
    }
    VendorId = (UINT16)(Header[0] | (Header[1] << 8));
    DeviceId = (UINT16)(Header[2] | (Header[3] << 8));
    if (VendorId != EDU_VENDOR_ID || DeviceId != EDU_DEVICE_ID) {
      continue;
    }

    Status = gBS->InstallProtocolInterface(&Handles[Index], &gEfiFirmwareManagementProtocolGuid, EFI_NATIVE_INTERFACE, &mFmp);
    if (EFI_ERROR(Status)) {
      Print(L"PCI-FMP fixture: FMP install failed on EDU PCI handle: %r\n", Status);
      FreePool(Handles);
      return Status;
    }
    Print(L"PCI-FMP fixture: read-only FMP installed on PCI %04x:%04x handle\n", VendorId, DeviceId);
    Found = TRUE;
    break;
  }
  FreePool(Handles);

  if (!Found) {
    Print(L"PCI-FMP fixture: QEMU EDU %04x:%04x not present; ESRT not published\n", EDU_VENDOR_ID, EDU_DEVICE_ID);
    return EFI_NOT_FOUND;
  }

  Esrt = AllocateZeroPool(sizeof(*Esrt));
  if (Esrt == NULL) {
    Print(L"PCI-FMP fixture: ESRT allocation failed\n");
    return EFI_OUT_OF_RESOURCES;
  }
  Esrt->Header.FwResourceCount = 1;
  Esrt->Header.FwResourceCountMax = 1;
  Esrt->Header.FwResourceVersion = EFI_SYSTEM_RESOURCE_TABLE_FIRMWARE_RESOURCE_VERSION;
  CopyGuid(&Esrt->Entry.FwClass, &mFmpType);
  Esrt->Entry.FwType = ESRT_FW_TYPE_DEVICEFIRMWARE;
  Esrt->Entry.FwVersion = 1;
  Esrt->Entry.LowestSupportedFwVersion = 1;
  Esrt->Entry.LastAttemptStatus = LAST_ATTEMPT_STATUS_SUCCESS;
  Status = gBS->InstallConfigurationTable(&gEfiSystemResourceTableGuid, Esrt);
  if (EFI_ERROR(Status)) {
    Print(L"PCI-FMP fixture: ESRT publication failed: %r\n", Status);
    FreePool(Esrt);
    return Status;
  }
  Print(L"PCI-FMP fixture: mapped ESRT resource published from EfiBootServicesData (one entry)\n");
  return EFI_SUCCESS;
}
