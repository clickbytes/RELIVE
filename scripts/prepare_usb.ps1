<#
.SYNOPSIS
  Erase and prepare the RELIVE I-0004 USB stick (D-0004). Run elevated.

.DESCRIPTION
  Refuses to act unless exactly one disk matches every guard: USB bus, the expected
  friendly name, the exact size and disk number, and neither boot nor system disk.
  Then: clear the disk, GPT, one 4 GiB FAT32 partition labelled RELIVE (Basic Data),
  copy the staged files, and verify them against the staged SHA256SUMS.
  The rest of the disk stays unallocated. Nothing else on the PC is touched.
  With -CheckOnly it runs the guards and the stage check and changes nothing.
#>
param(
  [Parameter(Mandatory)] [string] $Stage,
  [Parameter(Mandatory)] [string] $Log,
  [int] $ExpectedNumber = 2,
  [string] $ExpectedName = 'Kingston DataTraveler Max',
  [long] $ExpectedSize = 256060514304,
  [char] $Letter = 'H',
  # Run every guard and the stage check, change nothing; needs no elevation.
  [switch] $CheckOnly
)
$ErrorActionPreference = 'Stop'
Start-Transcript -Path $Log -Force | Out-Null
try {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $isAdmin -and -not $CheckOnly) { throw 'not elevated' }
  if (-not (Test-Path (Join-Path $Stage 'EFI\BOOT\BOOTX64.EFI'))) { throw "stage incomplete: $Stage" }
  if (-not (Test-Path (Join-Path $Stage 'SHA256SUMS'))) { throw "stage has no SHA256SUMS: $Stage" }

  $found = @(Get-Disk | Where-Object {
      $_.BusType -eq 'USB' -and $_.FriendlyName -eq $ExpectedName -and $_.Size -eq $ExpectedSize })
  if ($found.Count -ne 1) { throw "expected exactly one matching USB disk, found $($found.Count)" }
  $disk = $found[0]
  if ($disk.Number -ne $ExpectedNumber) { throw "disk number is $($disk.Number), expected $ExpectedNumber" }
  if ($disk.IsBoot -or $disk.IsSystem) { throw 'refusing: boot or system disk' }
  "guard passed: disk $($disk.Number) $($disk.FriendlyName) bus=$($disk.BusType) size=$($disk.Size)"
  if ($CheckOnly) { 'RESULT: check only, nothing changed'; return }

  Clear-Disk -Number $disk.Number -RemoveData -RemoveOEM -Confirm:$false
  Initialize-Disk -Number $disk.Number -PartitionStyle GPT
  # Format before assigning a letter, so Windows never offers to format a RAW volume itself.
  $part = New-Partition -DiskNumber $disk.Number -Size 4GB
  $part | Format-Volume -FileSystem FAT32 -NewFileSystemLabel RELIVE -Confirm:$false | Out-Null
  $part | Set-Partition -NewDriveLetter $Letter
  $part = Get-Partition -DiskNumber $disk.Number -PartitionNumber $part.PartitionNumber
  "partition: $($part.PartitionNumber) letter=$($part.DriveLetter) size=$($part.Size) gpt_type=$($part.GptType)"
  if ($part.DriveLetter -ne $Letter) { throw "drive letter is '$($part.DriveLetter)', expected $Letter" }

  Copy-Item -Path (Join-Path $Stage '*') -Destination "${Letter}:\" -Recurse -Force

  $bad = 0
  foreach ($line in Get-Content (Join-Path $Stage 'SHA256SUMS')) {
    $hash, $rel = $line -split '\s+', 2
    $path = Join-Path "${Letter}:\" ($rel.TrimStart('.', '/') -replace '/', '\')
    $actual = (Get-FileHash $path -Algorithm SHA256).Hash.ToLower()
    if ($actual -ne $hash) { "MISMATCH $rel"; $bad++ } else { "ok $rel" }
  }
  if ($bad -ne 0) { throw "$bad files failed verification" }
  'RESULT: success'
}
catch {
  "RESULT: failed: $($_.Exception.Message)"
}
finally {
  Stop-Transcript | Out-Null
}
