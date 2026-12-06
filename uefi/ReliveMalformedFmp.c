#include <Uefi.h>
#include <Protocol/FirmwareManagement.h>
#include <Library/UefiBootServicesTableLib.h>
#include <Library/UefiLib.h>

#define MALFORMED_IMAGE_INFO_SIZE  (64 * 1024 + 1)

STATIC EFI_STATUS EFIAPI MalformedGetImageInfo(
  EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This,
  UINTN *ImageInfoSize,
  EFI_FIRMWARE_IMAGE_DESCRIPTOR *ImageInfo,
  UINT32 *DescriptorVersion,
  UINT8 *DescriptorCount,
  UINTN *DescriptorSize,
  UINT32 *PackageVersion,
  CHAR16 **PackageVersionName
  ) {
  if (ImageInfoSize == NULL || DescriptorVersion == NULL || DescriptorCount == NULL ||
      DescriptorSize == NULL || PackageVersion == NULL || PackageVersionName == NULL) {
    return EFI_INVALID_PARAMETER;
  }
  *ImageInfoSize = MALFORMED_IMAGE_INFO_SIZE;
  *DescriptorVersion = 3;
  *DescriptorCount = 1;
  *DescriptorSize = sizeof(EFI_FIRMWARE_IMAGE_DESCRIPTOR);
  *PackageVersion = 0xffffffff;
  *PackageVersionName = NULL;
  return EFI_BUFFER_TOO_SMALL;
}

STATIC EFI_STATUS EFIAPI MalformedGetImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, VOID *Image, UINTN *ImageSize) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI MalformedSetImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, CONST VOID *Image, UINTN ImageSize, CONST VOID *VendorCode, EFI_FIRMWARE_MANAGEMENT_UPDATE_IMAGE_PROGRESS Progress, CHAR16 **AbortReason) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI MalformedCheckImage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 ImageIndex, CONST VOID *Image, UINTN ImageSize, UINT32 *ImageUpdatable) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI MalformedGetPackageInfo(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT32 *PackageVersion, CHAR16 **PackageVersionName, UINT32 *PackageVersionNameMaxLength, UINT64 *AttributesSupported, UINT64 *AttributesSetting) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI MalformedSetPackageInfo(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, CONST VOID *Image, UINTN ImageSize, CONST VOID *VendorCode, UINT32 PackageVersion, CONST CHAR16 *PackageVersionName) {
  return EFI_UNSUPPORTED;
}

STATIC EFI_FIRMWARE_MANAGEMENT_PROTOCOL mMalformedFmp = {
  MalformedGetImageInfo,
  MalformedGetImage,
  MalformedSetImage,
  MalformedCheckImage,
  MalformedGetPackageInfo,
  MalformedSetPackageInfo
};

EFI_STATUS EFIAPI MalformedFmpEntry(EFI_HANDLE ImageHandle, EFI_SYSTEM_TABLE *SystemTable) {
  EFI_STATUS Status;
  EFI_HANDLE Handle = NULL;
  Status = gBS->InstallProtocolInterface(&Handle, &gEfiFirmwareManagementProtocolGuid, EFI_NATIVE_INTERFACE, &mMalformedFmp);
  if (EFI_ERROR(Status)) {
    Print(L"Malformed FMP fixture: install failed: %r\n", Status);
    return Status;
  }
  Print(L"Malformed FMP fixture: reports oversized image-info buffer (%u bytes); write methods unsupported\n", MALFORMED_IMAGE_INFO_SIZE);
  return EFI_SUCCESS;
}
