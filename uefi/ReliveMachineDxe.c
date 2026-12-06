/** @file
  RELIVE emulated machine driver (D-0005, PROCESS E3).

  Built into an OVMF image. Reads the machine profile that QEMU passes as the
  fw_cfg file "opt/org.relive/machine" (normalized text from
  scripts/machine_profile.py). For each `esrt.N.*` entry it installs one
  read-only Firmware Management Protocol instance and publishes the ESRT.
  `smbios.*` keys are ignored here: QEMU provides SMBIOS from the same profile.

  Fail closed: without the fw_cfg file, or with any malformed line, nothing is
  installed and the firmware behaves like stock OVMF. Every FMP write path
  (SetImage, SetPackageInfo) returns EFI_UNSUPPORTED.
**/

#include <Uefi.h>
#include <Guid/SystemResourceTable.h>
#include <Protocol/FirmwareManagement.h>
#include <Library/BaseLib.h>
#include <Library/BaseMemoryLib.h>
#include <Library/DebugLib.h>
#include <Library/MemoryAllocationLib.h>
#include <Library/QemuFwCfgLib.h>
#include <Library/UefiBootServicesTableLib.h>

#define RELIVE_PROFILE_FILE    "opt/org.relive/machine"
#define RELIVE_PROFILE_FORMAT  "relive-machine-profile=1"
#define RELIVE_PROFILE_MAX     8192
#define RELIVE_MAX_ENTRIES     16
#define RELIVE_FMP_SIGNATURE   SIGNATURE_32 ('R', 'L', 'M', 'F')

#define F_CLASS    BIT0
#define F_TYPE     BIT1
#define F_VERSION  BIT2
#define F_LOWEST   BIT3
#define F_LAV      BIT4
#define F_LAS      BIT5
#define F_FLAGS    BIT6
#define F_REQUIRED (F_CLASS | F_TYPE | F_VERSION | F_LOWEST | F_LAV | F_LAS)

typedef struct {
  UINT32                              Signature;
  EFI_FIRMWARE_MANAGEMENT_PROTOCOL    Fmp;
  EFI_SYSTEM_RESOURCE_ENTRY           Entry;
} RELIVE_MACHINE_FMP;

#define RELIVE_FMP_FROM_THIS(a)  CR (a, RELIVE_MACHINE_FMP, Fmp, RELIVE_FMP_SIGNATURE)

STATIC EFI_STATUS EFIAPI
MachineGetImageInfo (
  IN     EFI_FIRMWARE_MANAGEMENT_PROTOCOL  *This,
  IN OUT UINTN                             *ImageInfoSize,
  IN OUT EFI_FIRMWARE_IMAGE_DESCRIPTOR     *ImageInfo,
  OUT    UINT32                            *DescriptorVersion,
  OUT    UINT8                             *DescriptorCount,
  OUT    UINTN                             *DescriptorSize,
  OUT    UINT32                            *PackageVersion,
  OUT    CHAR16                            **PackageVersionName
  )
{
  RELIVE_MACHINE_FMP  *Machine;

  if ((This == NULL) || (ImageInfoSize == NULL) || (DescriptorVersion == NULL) ||
      (DescriptorCount == NULL) || (DescriptorSize == NULL) || (PackageVersion == NULL) ||
      (PackageVersionName == NULL))
  {
    return EFI_INVALID_PARAMETER;
  }

  Machine             = RELIVE_FMP_FROM_THIS (This);
  *DescriptorVersion  = EFI_FIRMWARE_IMAGE_DESCRIPTOR_VERSION;
  *DescriptorCount    = 1;
  *DescriptorSize     = sizeof (EFI_FIRMWARE_IMAGE_DESCRIPTOR);
  *PackageVersion     = 0xFFFFFFFF;
  *PackageVersionName = NULL;
  if ((ImageInfo == NULL) || (*ImageInfoSize < sizeof (EFI_FIRMWARE_IMAGE_DESCRIPTOR))) {
    *ImageInfoSize = sizeof (EFI_FIRMWARE_IMAGE_DESCRIPTOR);
    return EFI_BUFFER_TOO_SMALL;
  }

  ZeroMem (ImageInfo, sizeof (EFI_FIRMWARE_IMAGE_DESCRIPTOR));
  ImageInfo->ImageIndex = 1;
  CopyGuid (&ImageInfo->ImageTypeId, &Machine->Entry.FwClass);
  ImageInfo->ImageId                     = 1;
  ImageInfo->Version                     = Machine->Entry.FwVersion;
  ImageInfo->LowestSupportedImageVersion = Machine->Entry.LowestSupportedFwVersion;
  ImageInfo->LastAttemptVersion          = Machine->Entry.LastAttemptVersion;
  ImageInfo->LastAttemptStatus           = Machine->Entry.LastAttemptStatus;
  *ImageInfoSize                         = sizeof (EFI_FIRMWARE_IMAGE_DESCRIPTOR);
  return EFI_SUCCESS;
}

STATIC EFI_STATUS EFIAPI
MachineGetImage (
  IN     EFI_FIRMWARE_MANAGEMENT_PROTOCOL  *This,
  IN     UINT8                             ImageIndex,
  OUT    VOID                              *Image,
  IN OUT UINTN                             *ImageSize
  )
{
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI
MachineSetImage (
  IN  EFI_FIRMWARE_MANAGEMENT_PROTOCOL               *This,
  IN  UINT8                                          ImageIndex,
  IN  CONST VOID                                     *Image,
  IN  UINTN                                          ImageSize,
  IN  CONST VOID                                     *VendorCode,
  IN  EFI_FIRMWARE_MANAGEMENT_UPDATE_IMAGE_PROGRESS  Progress,
  OUT CHAR16                                         **AbortReason
  )
{
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI
MachineCheckImage (
  IN  EFI_FIRMWARE_MANAGEMENT_PROTOCOL  *This,
  IN  UINT8                             ImageIndex,
  IN  CONST VOID                        *Image,
  IN  UINTN                             ImageSize,
  OUT UINT32                            *ImageUpdatable
  )
{
  if (ImageUpdatable != NULL) {
    *ImageUpdatable = IMAGE_UPDATABLE_INVALID;
  }

  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI
MachineGetPackageInfo (
  IN  EFI_FIRMWARE_MANAGEMENT_PROTOCOL  *This,
  OUT UINT32                            *PackageVersion,
  OUT CHAR16                            **PackageVersionName,
  OUT UINT32                            *PackageVersionNameMaxLen,
  OUT UINT64                            *AttributesSupported,
  OUT UINT64                            *AttributesSetting
  )
{
  return EFI_UNSUPPORTED;
}

STATIC EFI_STATUS EFIAPI
MachineSetPackageInfo (
  IN EFI_FIRMWARE_MANAGEMENT_PROTOCOL  *This,
  IN CONST VOID                        *Image,
  IN UINTN                             ImageSize,
  IN CONST VOID                        *VendorCode,
  IN UINT32                            PackageVersion,
  IN CONST CHAR16                      *PackageVersionName
  )
{
  return EFI_UNSUPPORTED;
}

/** Parse an unsigned 32-bit decimal; the whole string must be digits. **/
STATIC BOOLEAN
ParseUint32 (
  IN  CONST CHAR8  *Text,
  OUT UINT32       *Value
  )
{
  UINT64  Result;

  if ((*Text == '\0') || (AsciiStrLen (Text) > 10)) {
    return FALSE;
  }

  for (Result = 0; *Text != '\0'; Text++) {
    if ((*Text < '0') || (*Text > '9')) {
      return FALSE;
    }

    Result = Result * 10 + (UINT64)(*Text - '0');
  }

  if (Result > MAX_UINT32) {
    return FALSE;
  }

  *Value = (UINT32)Result;
  return TRUE;
}

/** Handle one `esrt.N.field=value` line. Returns FALSE on any error. **/
STATIC BOOLEAN
ParseEsrtLine (
  IN     CHAR8                      *Key,
  IN     CHAR8                      *Value,
  IN OUT EFI_SYSTEM_RESOURCE_ENTRY  *Entries,
  IN OUT UINT8                      *Seen
  )
{
  UINT32  Index;
  CHAR8   *Field;
  UINT32  Number;

  // Key is "esrt.<1..16>.<field>"
  Key += 5;
  for (Index = 0; *Key >= '0' && *Key <= '9'; Key++) {
    Index = Index * 10 + (UINT32)(*Key - '0');
    if (Index > RELIVE_MAX_ENTRIES) {
      return FALSE;
    }
  }

  if ((*Key != '.') || (Index < 1) || (Index > RELIVE_MAX_ENTRIES)) {
    return FALSE;
  }

  Field = Key + 1;
  Index--;
  if (AsciiStrCmp (Field, "class") == 0) {
    if ((Seen[Index] & F_CLASS) || (AsciiStrLen (Value) != 36) ||
        RETURN_ERROR (AsciiStrToGuid (Value, &Entries[Index].FwClass)))
    {
      return FALSE;
    }

    Seen[Index] |= F_CLASS;
    return TRUE;
  }

  if (!ParseUint32 (Value, &Number)) {
    return FALSE;
  }

  if ((AsciiStrCmp (Field, "type") == 0) && !(Seen[Index] & F_TYPE) && (Number <= 3)) {
    Entries[Index].FwType = Number;
    Seen[Index]          |= F_TYPE;
  } else if ((AsciiStrCmp (Field, "version") == 0) && !(Seen[Index] & F_VERSION)) {
    Entries[Index].FwVersion = Number;
    Seen[Index]             |= F_VERSION;
  } else if ((AsciiStrCmp (Field, "lowest") == 0) && !(Seen[Index] & F_LOWEST)) {
    Entries[Index].LowestSupportedFwVersion = Number;
    Seen[Index]                            |= F_LOWEST;
  } else if ((AsciiStrCmp (Field, "last_attempt_version") == 0) && !(Seen[Index] & F_LAV)) {
    Entries[Index].LastAttemptVersion = Number;
    Seen[Index]                      |= F_LAV;
  } else if ((AsciiStrCmp (Field, "last_attempt_status") == 0) && !(Seen[Index] & F_LAS)) {
    Entries[Index].LastAttemptStatus = Number;
    Seen[Index]                     |= F_LAS;
  } else if ((AsciiStrCmp (Field, "flags") == 0) && !(Seen[Index] & F_FLAGS)) {
    Entries[Index].CapsuleFlags = Number;
    Seen[Index]                |= F_FLAGS;
  } else {
    return FALSE;
  }

  return TRUE;
}

/**
  Parse the profile text in place. Returns the number of ESRT entries (0 to 16),
  or -1 if anything is malformed.
**/
STATIC INTN
ParseProfile (
  IN OUT CHAR8                      *Text,
  OUT    EFI_SYSTEM_RESOURCE_ENTRY  *Entries
  )
{
  CHAR8    *Line;
  CHAR8    *Next;
  CHAR8    *Equals;
  BOOLEAN  FormatSeen;
  UINT8    Seen[RELIVE_MAX_ENTRIES];
  UINTN    Count;
  UINTN    Index;
  UINTN    Other;

  ZeroMem (Seen, sizeof (Seen));
  FormatSeen = FALSE;
  for (Line = Text; *Line != '\0'; Line = Next) {
    for (Next = Line; *Next != '\0' && *Next != '\n'; Next++) {
      if ((*Next != '\r') && ((*Next < 0x20) || (*Next > 0x7E))) {
        return -1;
      }
    }

    if (*Next == '\n') {
      *Next++ = '\0';
    }

    if ((AsciiStrLen (Line) > 0) && (Line[AsciiStrLen (Line) - 1] == '\r')) {
      Line[AsciiStrLen (Line) - 1] = '\0';
    }

    if ((*Line == '\0') || (*Line == '#')) {
      continue;
    }

    if (!FormatSeen) {
      if (AsciiStrCmp (Line, RELIVE_PROFILE_FORMAT) != 0) {
        return -1;
      }

      FormatSeen = TRUE;
      continue;
    }

    Equals = AsciiStrStr (Line, "=");
    if (Equals == NULL) {
      return -1;
    }

    *Equals = '\0';
    if (AsciiStrnCmp (Line, "esrt.", 5) == 0) {
      if (!ParseEsrtLine (Line, Equals + 1, Entries, Seen)) {
        return -1;
      }
    }
    // Other keys (name, kind, source, note, smbios.*) were validated by the
    // host tool and are not needed by the firmware.
  }

  if (!FormatSeen) {
    return -1;
  }

  // Entries must be numbered 1..Count without gaps, complete and consistent.
  for (Count = 0; Count < RELIVE_MAX_ENTRIES && Seen[Count] != 0; Count++) {
    if ((Seen[Count] & F_REQUIRED) != F_REQUIRED) {
      return -1;
    }

    if (Entries[Count].LowestSupportedFwVersion > Entries[Count].FwVersion) {
      return -1;
    }

    for (Other = 0; Other < Count; Other++) {
      if (CompareGuid (&Entries[Other].FwClass, &Entries[Count].FwClass)) {
        return -1;
      }
    }
  }

  for (Index = Count; Index < RELIVE_MAX_ENTRIES; Index++) {
    if (Seen[Index] != 0) {
      return -1;
    }
  }

  return (INTN)Count;
}

EFI_STATUS
EFIAPI
ReliveMachineDxeEntry (
  IN EFI_HANDLE        ImageHandle,
  IN EFI_SYSTEM_TABLE  *SystemTable
  )
{
  FIRMWARE_CONFIG_ITEM       Item;
  UINTN                      Size;
  CHAR8                      *Text;
  EFI_SYSTEM_RESOURCE_ENTRY  Entries[RELIVE_MAX_ENTRIES];
  INTN                       Count;
  UINTN                      Index;
  EFI_SYSTEM_RESOURCE_TABLE  *Esrt;
  RELIVE_MACHINE_FMP         *Machines;
  EFI_HANDLE                 Handle;
  EFI_STATUS                 Status;

  if (!QemuFwCfgIsAvailable () ||
      RETURN_ERROR (QemuFwCfgFindFile (RELIVE_PROFILE_FILE, &Item, &Size)))
  {
    DEBUG ((DEBUG_INFO, "RELIVE machine: no profile in fw_cfg; nothing installed\n"));
    return EFI_SUCCESS;
  }

  if ((Size == 0) || (Size > RELIVE_PROFILE_MAX)) {
    DEBUG ((DEBUG_ERROR, "RELIVE machine: profile size %u rejected; nothing installed\n", (UINT32)Size));
    return EFI_SUCCESS;
  }

  Text = AllocateZeroPool (Size + 1);
  if (Text == NULL) {
    return EFI_OUT_OF_RESOURCES;
  }

  QemuFwCfgSelectItem (Item);
  QemuFwCfgReadBytes (Size, Text);
  ZeroMem (Entries, sizeof (Entries));
  Count = ParseProfile (Text, Entries);
  FreePool (Text);
  if (Count < 0) {
    DEBUG ((DEBUG_ERROR, "RELIVE machine: malformed profile; nothing installed\n"));
    return EFI_SUCCESS;
  }

  if (Count == 0) {
    DEBUG ((DEBUG_INFO, "RELIVE machine: profile has no ESRT entries; nothing installed\n"));
    return EFI_SUCCESS;
  }

  Machines = AllocateZeroPool ((UINTN)Count * sizeof (RELIVE_MACHINE_FMP));
  Esrt     = AllocateZeroPool (sizeof (EFI_SYSTEM_RESOURCE_TABLE) + (UINTN)Count * sizeof (EFI_SYSTEM_RESOURCE_ENTRY));
  if ((Machines == NULL) || (Esrt == NULL)) {
    return EFI_OUT_OF_RESOURCES;
  }

  for (Index = 0; Index < (UINTN)Count; Index++) {
    Machines[Index].Signature          = RELIVE_FMP_SIGNATURE;
    Machines[Index].Fmp.GetImageInfo   = MachineGetImageInfo;
    Machines[Index].Fmp.GetImage       = MachineGetImage;
    Machines[Index].Fmp.SetImage       = MachineSetImage;
    Machines[Index].Fmp.CheckImage     = MachineCheckImage;
    Machines[Index].Fmp.GetPackageInfo = MachineGetPackageInfo;
    Machines[Index].Fmp.SetPackageInfo = MachineSetPackageInfo;
    CopyMem (&Machines[Index].Entry, &Entries[Index], sizeof (EFI_SYSTEM_RESOURCE_ENTRY));
    Handle = NULL;
    Status = gBS->InstallProtocolInterface (&Handle, &gEfiFirmwareManagementProtocolGuid, EFI_NATIVE_INTERFACE, &Machines[Index].Fmp);
    if (EFI_ERROR (Status)) {
      DEBUG ((DEBUG_ERROR, "RELIVE machine: FMP %u install failed: %r\n", (UINT32)Index + 1, Status));
      return Status;
    }
  }

  Esrt->FwResourceCount    = (UINT32)Count;
  Esrt->FwResourceCountMax = (UINT32)Count;
  Esrt->FwResourceVersion  = EFI_SYSTEM_RESOURCE_TABLE_FIRMWARE_RESOURCE_VERSION;
  CopyMem (Esrt + 1, Entries, (UINTN)Count * sizeof (EFI_SYSTEM_RESOURCE_ENTRY));
  Status = gBS->InstallConfigurationTable (&gEfiSystemResourceTableGuid, Esrt);
  if (EFI_ERROR (Status)) {
    DEBUG ((DEBUG_ERROR, "RELIVE machine: ESRT install failed: %r\n", Status));
    return Status;
  }

  DEBUG ((DEBUG_INFO, "RELIVE machine: %u read-only FMP instances and ESRT installed\n", (UINT32)Count));
  return EFI_SUCCESS;
}
