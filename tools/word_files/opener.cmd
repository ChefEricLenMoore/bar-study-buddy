@echo off
rem Study Buddy Helper (Windows). Eric Moore, ELM Creative Productions. All rights reserved.
rem It lets Study Buddy open your essay in the program you picked, move the sliders of the Windows volume mixer, and
rem give your radio stations their phrases in Windows Voice Access ("Play" and the name).
rem It does nothing else. You can read all of it below.
rem It is kept for you only (no administrator needed). Remove it any time: Settings, Apps, "Study Buddy Helper".
title Study Buddy Helper
echo.
echo   Setting up the Study Buddy Helper...
setlocal
set "SBH_SELF=%~f0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$t = [IO.File]::ReadAllText($env:SBH_SELF); & ([scriptblock]::Create($t.Substring($t.IndexOf('#SETUP' + '#'))))"
exit /b %errorlevel%
#SETUP#
$ErrorActionPreference = 'Stop'
$Scheme = 'studybuddy-open'
$Dir = Join-Path $env:LOCALAPPDATA 'Study Buddy Helper'
$Quiet = $false
$Start = 'Study Buddy Sound'; $StartKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
if ($env:SBH_TEST) { $Scheme += '-test'; $Dir += ' test'; $Quiet = $true }
$Open = @'
# Study Buddy Helper: opens one essay in the person's writing program. Started by Study Buddy through a studybuddy-open: link.
# Any web page could send such a link, so nothing in it is trusted: it only ever opens a Word file (.docx) that carries the
# hidden mark of the essay asked for, inside a folder of the name asked for. Nothing is changed, sent, or run from the link.
param([string]$Link)
$ErrorActionPreference = 'Stop'
$Here = Split-Path $MyInvocation.MyCommand.Path -Parent
$Kept = Join-Path $Here 'folder.txt'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression

# An unseen owner in front, on the screen the person is using (where the mouse is), so its question isn't missed on another screen
function New-Top {
  $area = [System.Windows.Forms.Screen]::FromPoint([System.Windows.Forms.Cursor]::Position).WorkingArea
  $f = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false; FormBorderStyle = 'None'; Opacity = 0; StartPosition = 'Manual' }
  $f.Location = New-Object System.Drawing.Point ([int]($area.X + $area.Width / 2)), ([int]($area.Y + $area.Height / 2))
  $f.Show(); $f.Activate(); return $f
}

function Say([string]$Text) {
  if ($env:SBH_TEST) { Set-Content -LiteralPath (Join-Path $Here 'said.txt') -Value $Text -Encoding UTF8; return }
  $top = New-Top
  [void][System.Windows.Forms.MessageBox]::Show($top, $Text, 'Study Buddy Helper')
  $top.Dispose()
}

# A link that isn't a proper essay link: nothing happens
function Stop-Here { if ($env:SBH_TEST) { Set-Content -LiteralPath (Join-Path $Here 'refused.txt') -Value 'refused' }; exit 2 }

# The essay's mark inside a Word file ('' when there is none, or the file can't be read)
$Patience = (Get-Date).AddSeconds(6)   # one limit for all waiting on held files, so the person never waits long with nothing on the screen
$script:Held = $false; $script:Busy = $false
function Get-Mark([string]$Path) {
  $file = $null; $zip = $null; $in = $null; $script:Held = $false
  try {
    # Word or OneDrive can hold the file for a moment while it is being saved: try again until the limit
    while (-not $file) {
      try { $file = New-Object IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete)) }
      catch { $script:Held = ($_.Exception.GetBaseException().HResult -band 0xFFFF) -in 32, 33; if (-not $script:Held -or (Get-Date) -gt $Patience) { throw }; $script:Held = $false; Start-Sleep -Milliseconds 250 }
    }
    $zip = New-Object IO.Compression.ZipArchive($file, [IO.Compression.ZipArchiveMode]::Read)
    $part = $zip.GetEntry('docProps/custom.xml')
    if (-not $part -or $part.Length -gt 1MB) { return '' }
    $rules = New-Object Xml.XmlReaderSettings
    $rules.DtdProcessing = [Xml.DtdProcessing]::Prohibit; $rules.XmlResolver = $null
    $in = $part.Open()
    $doc = New-Object Xml.XmlDocument; $doc.XmlResolver = $null
    $doc.Load([Xml.XmlReader]::Create($in, $rules))
    foreach ($p in $doc.DocumentElement.ChildNodes) { if ($p.LocalName -eq 'property' -and $p.GetAttribute('name') -eq 'StudyBuddyEssay') { return [string]$p.InnerText } }
    return ''
  } catch { return '' }
  finally { if ($in) { $in.Dispose() }; if ($zip) { $zip.Dispose() }; if ($file) { $file.Dispose() } }
}

# The essay in this folder: at its usual place, else a renamed copy beside it (the one saved last)
function Find-In([string]$Root, [string[]]$Parts, [string]$Id) {
  $path = $Root; foreach ($p in $Parts) { $path = [IO.Path]::Combine($path, $p) }
  if ([IO.File]::Exists($path)) { if ((Get-Mark $path) -ceq $Id) { return $path }; if ($script:Held) { $script:Busy = $true; return $null } }
  $folder = [IO.Path]::GetDirectoryName($path)
  if (-not [IO.Directory]::Exists($folder)) { return $null }
  $near = @(Get-ChildItem -LiteralPath $folder -Filter '*.docx' -File -ErrorAction SilentlyContinue | Where-Object { -not $_.Name.StartsWith('~$') } | Sort-Object LastWriteTime -Descending | Select-Object -First 200)
  foreach ($f in $near) { if ((Get-Mark $f.FullName) -ceq $Id) { return $f.FullName } }
  return $null
}

# Looks for a folder with the name the person picked in Study Buddy, in the usual places, and in it for the essay
function Find-Essay([string]$Name, [string[]]$Parts, [string]$Id) {
  if ([IO.File]::Exists($Kept)) {
    $was = ([IO.File]::ReadAllText($Kept)).Trim()
    if ($was -and [IO.Directory]::Exists($was)) { $hit = Find-In $was $Parts $Id; if ($hit -or $script:Busy) { return $hit } }
  }
  $me = [Environment]::GetFolderPath('UserProfile'); $starts = New-Object Collections.ArrayList
  if ($env:SBH_TEST) { [void]$starts.Add(@($env:SBH_TEST, 3)) }
  else {
    foreach ($d in @([Environment]::GetFolderPath('MyDocuments'), [Environment]::GetFolderPath('Desktop'), $env:OneDrive, $env:OneDriveCommercial, (Join-Path $me 'Documents'), (Join-Path $me 'Desktop'), (Join-Path $me 'Downloads'))) { if ($d) { [void]$starts.Add(@($d, 3)) } }
    [void]$starts.Add(@($me, 1))
    foreach ($d in [IO.DriveInfo]::GetDrives()) { if ($d.IsReady -and ($d.DriveType -eq 'Fixed' -or $d.DriveType -eq 'Removable')) { [void]$starts.Add(@($d.RootDirectory.FullName, 1)) } }
  }
  $done = @{}; $until = (Get-Date).AddSeconds(12)
  foreach ($s in $starts) {
    $first = $s[0].TrimEnd('\').ToLowerInvariant(); if ($done[$first]) { continue }; $done[$first] = $true
    $level = @($s[0])
    for ($n = 0; $n -le $s[1] -and $level.Count; $n++) {
      $next = New-Object Collections.ArrayList
      foreach ($d in $level) {
        if ((Get-Date) -gt $until) { return $null }
        if (-not [IO.Directory]::Exists($d)) { continue }
        if ([IO.Path]::GetFileName($d.TrimEnd('\')) -eq $Name) { $hit = Find-In $d $Parts $Id; if ($hit) { [IO.File]::WriteAllText($Kept, $d); return $hit } }
        if ($n -lt $s[1]) { try { foreach ($c in [IO.Directory]::GetDirectories($d)) { if ([IO.Path]::GetFileName($c) -notmatch '^(\.|\$|AppData$|node_modules$|Windows$|Program Files|ProgramData$)') { [void]$next.Add($c) } } } catch { } }
      }
      $level = @($next)
    }
  }
  return $null
}

function Get-Program([string]$Exe) {
  foreach ($hive in 'HKCU:', 'HKLM:') {
    $key = Get-Item -LiteralPath "$hive\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\$Exe" -ErrorAction SilentlyContinue
    if ($key) { $path = ([string]$key.GetValue('')).Trim('"'); if ($path -and [IO.File]::Exists($path)) { return $path } }
  }
  if ($Exe -eq 'soffice.exe') { foreach ($b in $env:ProgramFiles, ${env:ProgramFiles(x86)}) { if ($b) { $path = Join-Path $b 'LibreOffice\program\soffice.exe'; if ([IO.File]::Exists($path)) { return $path } } } }
  return $null
}

try {
  if ($Link -match '^studybuddy-open(-test)?:/{0,2}v1/test/?$') { Say "It works! Go back to Study Buddy and press Yes, it works."; exit 0 }
  # The volume mixer part, when it isn't running: only starts it (a second one ends by itself)
  if ($Link -match '^studybuddy-open(-test)?:/{0,2}v1/sound/?$') {
    $exe = Join-Path $Here 'Study Buddy Sound.exe'
    if (-not [IO.File]::Exists($exe)) { Say 'The volume mixer part is not on this computer. Go back to Study Buddy and set it up again.'; exit 3 }
    if ($env:SBH_TEST) { Start-Process -FilePath $exe -ArgumentList 'test' } else { Start-Process -FilePath $exe }
    exit 0
  }
  if ($Link.Length -gt 1500 -or $Link -notmatch '^studybuddy-open(?:-test)?:/{0,2}v1/open/?\?([^#]+)$') { Stop-Here }
  $q = @{}; foreach ($pair in $Matches[1].Split('&')) { $kv = $pair.Split([char[]]'=', 2); if ($kv.Count -eq 2) { $q[$kv[0]] = [Uri]::UnescapeDataString($kv[1]) } }
  $id = [string]$q['id']; $name = [string]$q['d']; $parts = @(([string]$q['f']).Split('/'))
  $bad = '[\\/:*?"<>|\x00-\x1f]'
  if ($id -notmatch '^[A-Za-z0-9_-]{1,80}$' -or -not $name -or $name -match $bad -or $name -match '^\.+$' -or $parts.Count -gt 6 -or $parts[-1] -notmatch '\.docx$') { Stop-Here }
  foreach ($p in $parts) { if (-not $p.Trim() -or $p -match $bad -or $p -match '^\s*\.+\s*$') { Stop-Here } }

  $found = Find-Essay $name $parts $id
  if (-not $found -and $script:Busy) { Say "Your essay is still being saved. Wait a few seconds, then go back to Study Buddy and press Open again."; exit 3 }
  if (-not $found -and -not $env:SBH_TEST) {
    $top = New-Top
    $ask = New-Object System.Windows.Forms.FolderBrowserDialog
    $ask.Description = "Show me the folder you picked in Study Buddy. Its name is: $name"; $ask.ShowNewFolderButton = $false
    if ($ask.ShowDialog($top) -ne [System.Windows.Forms.DialogResult]::OK) { exit 3 }
    $found = Find-In $ask.SelectedPath $parts $id
    if ($found) { [IO.File]::WriteAllText($Kept, $ask.SelectedPath) }
  }
  if (-not $found) { Say "I couldn't find that essay in the folder. Your words are safe in Study Buddy. Go back there and press Open again."; exit 3 }

  $exe = $null
  if ($q['p'] -eq 'word') { $exe = Get-Program 'winword.exe' } elseif ($q['p'] -eq 'libre') { $exe = Get-Program 'soffice.exe' }
  if ($env:SBH_TEST) { Set-Content -LiteralPath (Join-Path $Here 'opened.txt') -Value @($found, [string]$exe) -Encoding UTF8; exit 0 }
  if ($exe) { Start-Process -FilePath $exe -ArgumentList ('"' + $found + '"') } else { Start-Process -FilePath $found }
} catch {
  Say ("Your essay could not be opened. You can open it yourself from your folder.`r`n`r`n" + $_.Exception.Message)
  exit 1
}
'@
$Gone = @'
$Dir = Split-Path $MyInvocation.MyCommand.Path -Parent
$Exe = Join-Path $Dir 'Study Buddy Sound.exe'
Remove-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'Study Buddy Sound' -Force -ErrorAction SilentlyContinue
Get-Process -Name 'Study Buddy Sound' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $Exe } | ForEach-Object { $_.Kill(); [void]$_.WaitForExit(5000) }
# the phrases of the radio stations leave Voice Access too
if ([IO.File]::Exists($Exe)) { try { $c = Start-Process -FilePath $Exe -ArgumentList 'clear' -PassThru; [void]$c.WaitForExit(15000) } catch { } }
Remove-Item -LiteralPath (Join-Path $Dir 'Phrases') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $Exe -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath 'HKCU:\Software\Classes\studybuddy-open' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Study Buddy Helper' -Recurse -Force -ErrorAction SilentlyContinue
foreach ($n in 'open.ps1', 'folder.txt', 'remove.ps1') { Remove-Item -LiteralPath (Join-Path $Dir $n) -Force -ErrorAction SilentlyContinue }
Remove-Item -LiteralPath $Dir -Force -ErrorAction SilentlyContinue
'@
$Sound = @'
/*__SOUND__*/
'@
# The volume mixer part: a small program, made here from the text above with the compiler of Windows. It starts with Windows.
function Set-Sound {
  $exe = Join-Path $Dir "$Start.exe"; $new = Join-Path $Dir 'sound new.exe'
  Remove-Item -LiteralPath $new -Force -ErrorAction SilentlyContinue
  Add-Type -TypeDefinition $Sound -OutputAssembly $new -OutputType WindowsApplication -ReferencedAssemblies 'System', 'System.Core', 'System.Xml', 'System.Web.Extensions'
  if (-not [IO.File]::Exists($new)) { throw 'Windows did not make it.' }
  # the one from an earlier setup makes room first
  Get-Process -Name $Start -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } | ForEach-Object { $_.Kill(); [void]$_.WaitForExit(5000) }
  for ($i = 0; ; $i++) { try { Copy-Item -LiteralPath $new -Destination $exe -Force; break } catch { if ($i -ge 10) { throw }; Start-Sleep -Milliseconds 300 } }
  Remove-Item -LiteralPath $new -Force -ErrorAction SilentlyContinue
  if ($Quiet) { Start-Process -FilePath $exe -ArgumentList 'test'; return }
  if (-not (Test-Path -LiteralPath $StartKey)) { [void](New-Item -Path $StartKey -Force) }
  Set-ItemProperty -LiteralPath $StartKey -Name $Start -Value ('"' + $exe + '"')
  Start-Process -FilePath $exe
}
try {
  [void][IO.Directory]::CreateDirectory($Dir)
  $bom = New-Object Text.UTF8Encoding($true)
  [IO.File]::WriteAllText((Join-Path $Dir 'open.ps1'), $Open, $bom)
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $key = "HKCU:\Software\Classes\$Scheme"
  [void](New-Item -Path "$key\shell\open\command" -Force)
  Set-ItemProperty -LiteralPath $key -Name '(default)' -Value 'URL:Study Buddy Helper'
  Set-ItemProperty -LiteralPath $key -Name 'URL Protocol' -Value ''
  Set-ItemProperty -LiteralPath "$key\shell\open" -Name 'FriendlyAppName' -Value 'Study Buddy Helper'   # the name the browser shows
  # Without conhost a PowerShell window shows for 3 seconds each time. Windows that can't do this (tried here first) use the plain way.
  $run = '"{0}" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{1}" "%1"' -f $ps, (Join-Path $Dir 'open.ps1')
  $con = Join-Path $env:SystemRoot 'System32\conhost.exe'; $try = Join-Path $Dir 'quiet.txt'
  if ([IO.File]::Exists($con)) {
    try {
      $env:SBH_QUIET = $try
      $p = Start-Process -FilePath $con -ArgumentList ('--headless "{0}" -NoProfile -Command "Set-Content -LiteralPath $env:SBH_QUIET -Value ok"' -f $ps) -PassThru -WindowStyle Hidden
      for ($i = 0; $i -lt 60 -and -not (Test-Path -LiteralPath $try); $i++) { Start-Sleep -Milliseconds 250 }
      if (Test-Path -LiteralPath $try) { $run = '"{0}" --headless {1}' -f $con, $run } elseif (-not $p.HasExited) { $p.Kill() }
    } catch { }
    $env:SBH_QUIET = $null; Start-Sleep -Milliseconds 300; Remove-Item -LiteralPath $try -Force -ErrorAction SilentlyContinue
  }
  Set-ItemProperty -LiteralPath "$key\shell\open\command" -Name '(default)' -Value $run
  $soundBad = ''; try { Set-Sound } catch { $soundBad = $_.Exception.Message }   # essays still open when this part can't be made
  if ($Quiet -and $soundBad) { throw $soundBad }
  if (-not $Quiet) {
    [IO.File]::WriteAllText((Join-Path $Dir 'remove.ps1'), $Gone, $bom)
    $un = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Study Buddy Helper'
    [void](New-Item -Path $un -Force)
    foreach ($v in @(@('DisplayName', 'Study Buddy Helper'), @('Publisher', 'ELM Creative Productions'), @('DisplayVersion', '3.0'), @('UninstallString', ('"{0}" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{1}"' -f $ps, (Join-Path $Dir 'remove.ps1'))))) { Set-ItemProperty -LiteralPath $un -Name $v[0] -Value $v[1] }
    foreach ($v in 'NoModify', 'NoRepair') { Set-ItemProperty -LiteralPath $un -Name $v -Value 1 -Type DWord }
    if ($soundBad) { Write-Host ''; Write-Host ('  Your essays will open. The volume mixer could not be set up: ' + $soundBad) -ForegroundColor Yellow; [void](Read-Host '  Press Enter to close'); exit 0 }
    Write-Host ''; Write-Host '  Done. Go back to Study Buddy.' -ForegroundColor Green
    Write-Host '  This window closes by itself.'; Start-Sleep -Seconds 6
  }
  exit 0
} catch {
  Write-Host ''; Write-Host ('  It could not be set up: ' + $_.Exception.Message) -ForegroundColor Yellow
  if (-not $Quiet) { [void](Read-Host '  Press Enter to close') }
  exit 1
}
