#include <Uefi.h>
#include <Protocol/FirmwareManagement.h>
#include <Library/UefiBootServicesTableLib.h>
#include <Library/BaseMemoryLib.h>

// Fictional read-only resource. It is not a QEMU PCI device or an update target.
STATIC EFI_GUID mType = { 0x7d483d0e, 0x5618, 0x4e3b, {0xa8,0x0d,0x70,0xbe,0x96,0x32,0xda,0x19} };

STATIC EFI_STATUS EFIAPI Info(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINTN *Size,
  EFI_FIRMWARE_IMAGE_DESCRIPTOR *Image, UINT32 *Version, UINT8 *Count,
  UINTN *Stride, UINT32 *PackageVersion, CHAR16 **PackageName) {
  EFI_FIRMWARE_IMAGE_DESCRIPTOR D;
  if (!Size || !Version || !Count || !Stride || !PackageVersion || !PackageName) return EFI_INVALID_PARAMETER;
  *Version = 3; *Count = 1; *Stride = sizeof(D); *PackageVersion = 0xffffffff; *PackageName = NULL;
  if (Image == NULL || *Size < sizeof(D)) { *Size = sizeof(D); return EFI_BUFFER_TOO_SMALL; }
  ZeroMem(&D, sizeof(D));
  D.ImageIndex = 1; CopyMem(&D.ImageTypeId, &mType, sizeof(mType));
  D.ImageId = 1; D.Version = 1; D.Size = 1; D.AttributesSupported = 0;
  D.AttributesSetting = 0; D.HardwareInstance = 0;
  CopyMem(Image, &D, sizeof(D)); *Size = sizeof(D);
  return EFI_SUCCESS;
}

STATIC EFI_STATUS EFIAPI Get(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 Index, VOID *Image, UINTN *Size) { return EFI_UNSUPPORTED; }
STATIC EFI_STATUS EFIAPI Set(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 Index, CONST VOID *Image, UINTN Size, CONST VOID *Vendor, EFI_FIRMWARE_MANAGEMENT_UPDATE_IMAGE_PROGRESS Progress, CHAR16 **Reason) { return EFI_UNSUPPORTED; }
STATIC EFI_STATUS EFIAPI Check(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT8 Index, CONST VOID *Image, UINTN Size, UINT32 *Updatable) { if (Updatable) *Updatable = 0; return EFI_UNSUPPORTED; }
STATIC EFI_STATUS EFIAPI GetPackage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, UINT32 *Version, CHAR16 **Name, UINT32 *MaxName, UINT64 *Supported, UINT64 *Setting) { return EFI_UNSUPPORTED; }
STATIC EFI_STATUS EFIAPI SetPackage(EFI_FIRMWARE_MANAGEMENT_PROTOCOL *This, CONST VOID *Image, UINTN Size, CONST VOID *Vendor, UINT32 Version, CONST CHAR16 *Name) { return EFI_UNSUPPORTED; }

STATIC EFI_FIRMWARE_MANAGEMENT_PROTOCOL mFmp = { Info, Get, Set, Check, GetPackage, SetPackage };

EFI_STATUS EFIAPI FmpFixtureEntry(EFI_HANDLE ImageHandle, EFI_SYSTEM_TABLE *SystemTable) {
  EFI_HANDLE Handle = NULL;
  return gBS->InstallProtocolInterface(&Handle, &gEfiFirmwareManagementProtocolGuid, EFI_NATIVE_INTERFACE, &mFmp);
}
