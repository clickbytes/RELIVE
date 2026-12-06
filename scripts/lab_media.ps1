<#
.SYNOPSIS
  Add the lab partition(s) of lab/lab.json (D-0006) to the lab USB disk. Run elevated.

.DESCRIPTION
  Reads the "media" section of the lab profile. Refuses to act unless exactly one disk matches
  every guard: bus, model (FriendlyName) and exact size from the profile, GPT, neither boot nor
  system disk, and every "keep" partition present with its number (and label and file system,
  where given). The files of each "keep" partition that has "verify" are checked against its
  SHA256SUMS before and after.

  Then, for each "add" entry whose label does not exist on the disk yet, it creates one Basic
  Data partition of the given size in free space and formats only that new partition.
  It never clears the disk and never deletes, moves, resizes or formats an existing partition.
  Afterwards it checks that every "keep" partition still has its offset and size.

  With -CheckOnly it runs the guards and the verification and prints the plan. It changes
  nothing and needs no elevation. Compatible with Windows PowerShell 5.1.
#>
param(
  # Default: lab\lab.json next to this script's folder (resolved below; PowerShell 5.1
  # leaves $PSScriptRoot empty in parameter defaults).
  [string] $LabProfile = '',
  [Parameter(Mandatory)] [string] $Log,
  [switch] $CheckOnly
)
$ErrorActionPreference = 'Stop'
if (-not $LabProfile) { $LabProfile = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..\lab\lab.json' }
$BasicData = '{ebd0a0a2-b9e5-4433-87c0-68b6b72699c7}'
Start-Transcript -Path $Log -Force | Out-Null

function Get-Sha256([string] $Path) {
  # .NET directly: Get-FileHash is not always loadable when PowerShell 7 started this process.
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($Path)
  try { return ([System.BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
  finally { $stream.Dispose(); $sha.Dispose() }
}

function Test-SumsFile([string] $Root) {
  # Verify every "hash  ./path" line of SHA256SUMS under $Root. Messages go to the host (and
  # the transcript); the only pipeline output is the number of failures.
  $sums = Join-Path $Root 'SHA256SUMS'
  if (-not (Test-Path $sums)) { throw "no SHA256SUMS in $Root" }
  $bad = 0; $n = 0
  foreach ($line in Get-Content $sums) {
    if ($line -notmatch '^([0-9a-f]{64})\s+\*?(.+)$') { continue }
    $expected = $Matches[1]; $rel = $Matches[2] -replace '^\./', ''
    $n++
    $path = Join-Path $Root ($rel -replace '/', '\')
    if (-not (Test-Path -LiteralPath $path)) { Write-Host "  MISSING $rel"; $bad++; continue }
    if ((Get-Sha256 $path) -ne $expected) { Write-Host "  MISMATCH $rel"; $bad++ }
  }
  Write-Host "  SHA256SUMS in ${Root}: $n files, $bad failures"
  return $bad
}

try {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $isAdmin -and -not $CheckOnly) { throw 'not elevated' }
  $lab = Get-Content -Raw -LiteralPath $LabProfile | ConvertFrom-Json
  if ($lab.format -ne 'relive-lab/1') { throw "unexpected profile format: $($lab.format)" }
  $m = $lab.media
  "profile $LabProfile; media: bus=$($m.bus) model=$($m.model) size=$($m.size_bytes) style=$($m.partition_style)"

  $found = @(Get-Disk | Where-Object {
      $_.BusType -eq $m.bus -and $_.FriendlyName -eq $m.model -and $_.Size -eq [long]$m.size_bytes })
  if ($found.Count -ne 1) { throw "expected exactly one matching disk, found $($found.Count)" }
  $disk = $found[0]
  if ($disk.IsBoot -or $disk.IsSystem) { throw 'refusing: boot or system disk' }
  if ("$($disk.PartitionStyle)" -ne $m.partition_style) { throw "partition style is $($disk.PartitionStyle)" }
  "guard passed: disk $($disk.Number) $($disk.FriendlyName) bus=$($disk.BusType) size=$($disk.Size) largest free=$($disk.LargestFreeExtent)"

  $parts = @(Get-Partition -DiskNumber $disk.Number)
  $before = @{}
  $verifyRoots = @()
  foreach ($k in $m.keep) {
    $p = $parts | Where-Object PartitionNumber -eq $k.number
    if (-not $p) { throw "keep partition $($k.number) is missing" }
    $before[[int]$k.number] = "$($p.Offset)/$($p.Size)"
    if ($k.label -or $k.filesystem) {
      $v = $p | Get-Volume
      if ($k.label -and $v.FileSystemLabel -ne $k.label) { throw "partition $($k.number) label is '$($v.FileSystemLabel)'" }
      if ($k.filesystem -and $v.FileSystem -ne $k.filesystem) { throw "partition $($k.number) file system is $($v.FileSystem)" }
      if ($k.verify) {
        if (-not $v.DriveLetter) { throw "partition $($k.number) has no drive letter to verify" }
        $verifyRoots += "$($v.DriveLetter):\"
      }
    }
    "keep partition $($k.number): offset/size $($before[[int]$k.number]) $($k.role)"
  }
  foreach ($r in $verifyRoots) { if ((Test-SumsFile $r) -ne 0) { throw "verification failed before any change: $r" } }

  $labels = @($parts | ForEach-Object { ($_ | Get-Volume -ErrorAction SilentlyContinue).FileSystemLabel })
  $todo = @($m.add | Where-Object { $labels -notcontains $_.label })
  foreach ($a in $m.add) {
    if ($labels -contains $a.label) { "add $($a.label): already present, nothing to do" }
  }
  $need = 0; foreach ($a in $todo) { $need += [long]([double]$a.size_gib * 1GB) }
  if ($need -gt $disk.LargestFreeExtent) { throw "not enough free space: need $need, largest free $($disk.LargestFreeExtent)" }
  foreach ($a in $todo) { "plan: new partition $($a.label) $($a.filesystem) $($a.size_gib) GiB ($($a.role))" }
  if ($CheckOnly) { 'RESULT: check only, nothing changed'; return }

  foreach ($a in $todo) {
    $new = New-Partition -DiskNumber $disk.Number -Size ([long]([double]$a.size_gib * 1GB)) -GptType $BasicData -AssignDriveLetter
    $vol = Format-Volume -Partition $new -FileSystem $a.filesystem -NewFileSystemLabel $a.label -Confirm:$false
    "created partition $($new.PartitionNumber): offset=$($new.Offset) size=$($new.Size) letter=$($vol.DriveLetter) fs=$($vol.FileSystem) label=$($vol.FileSystemLabel)"
  }

  $fail = 0
  $after = @(Get-Partition -DiskNumber $disk.Number)
  foreach ($k in $m.keep) {
    $p = $after | Where-Object PartitionNumber -eq $k.number
    $now = if ($p) { "$($p.Offset)/$($p.Size)" } else { 'missing' }
    if ($now -ne $before[[int]$k.number]) { "keep partition $($k.number) CHANGED: $now"; $fail++ }
    else { "keep partition $($k.number) unchanged: $now" }
  }
  foreach ($r in $verifyRoots) { $fail += (Test-SumsFile $r) }
  Get-Partition -DiskNumber $disk.Number | Format-Table PartitionNumber, DriveLetter, Offset, Size, GptType -AutoSize | Out-String
  if ($fail -ne 0) { "RESULT: FAILED, $fail problems after the change" } else { 'RESULT: OK' }
}
catch {
  "ERROR: $($_.Exception.Message)"
}
finally {
  Stop-Transcript | Out-Null
}
