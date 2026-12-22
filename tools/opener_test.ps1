# Test of the Study Buddy Helper (tools/word_files/opener.cmd) on a real Windows computer.
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\opener_test.ps1
# Uses its own test link (studybuddy-open-test:) and test folders, opens no program, and removes everything it made.
$ErrorActionPreference = 'Stop'
$bad = 0; function Check($ok, $what) { if ($ok) { Write-Host "  ok  $what" } else { $script:bad++; Write-Host "  NO  $what" } }
Add-Type -AssemblyName System.IO.Compression
$box = Join-Path ([IO.Path]::GetTempPath()) ('sbh test ' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$dir = Join-Path $env:LOCALAPPDATA 'Study Buddy Helper test'; $key = 'HKCU:\Software\Classes\studybuddy-open-test'
function New-Docx($path, $id) {
  [void][IO.Directory]::CreateDirectory((Split-Path $path -Parent)); $fs = [IO.File]::Create($path); $zip = New-Object IO.Compression.ZipArchive($fs, [IO.Compression.ZipArchiveMode]::Create)
  $w = New-Object IO.StreamWriter($zip.CreateEntry('docProps/custom.xml').Open())
  $w.Write('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="StudyBuddyEssay"><vt:lpwstr>' + $id + '</vt:lpwstr></property></Properties>')
  $w.Dispose(); $zip.Dispose(); $fs.Dispose()
}
# Sends a link the way the browser does (through Windows) and answers what the helper would open ('' = nothing)
function Send($link, $wait = 12) {
  foreach ($n in 'opened.txt', 'said.txt', 'refused.txt') { Remove-Item -LiteralPath (Join-Path $dir $n) -ErrorAction SilentlyContinue }
  Start-Process $link
  for ($i = 0; $i -lt $wait * 4; $i++) { Start-Sleep -Milliseconds 250; foreach ($n in 'opened.txt', 'said.txt', 'refused.txt') { $f = Join-Path $dir $n; if (Test-Path -LiteralPath $f) { Start-Sleep -Milliseconds 200; return @($n) + @(Get-Content -LiteralPath $f -Encoding UTF8) } } }
  return @('nothing', '')
}
function Link($id, $d, $f, $p = 'word') { 'studybuddy-open-test:v1/open?id=' + $id + '&p=' + $p + '&d=' + [Uri]::EscapeDataString($d) + '&f=' + [Uri]::EscapeDataString($f) }
try {
  $env:SBH_TEST = $box; $home1 = Join-Path $box 'Documents\Study Buddy'; $rel = "English (Spring 2027)/Writing/Tom's 50% & more.docx"
  New-Docx (Join-Path $home1 $rel.Replace('/', '\')) 'essay_1'
  # downloaded names can have spaces, brackets and apostrophes
  $cmd = Join-Path $box "Greg's Study Buddy Helper (1).cmd"; $src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'word_files\opener.cmd')) -replace "`r?`n", "`r`n"
  [IO.File]::WriteAllText($cmd, $src, [Text.Encoding]::ASCII)
  $p = Start-Process -FilePath $cmd -Wait -PassThru -WindowStyle Hidden
  Check ($p.ExitCode -eq 0 -and (Test-Path -LiteralPath $key) -and (Test-Path -LiteralPath (Join-Path $dir 'open.ps1'))) 'the setup file runs and registers the link for this person only'
  $run = (Get-ItemProperty -LiteralPath "$key\shell\open\command").'(default)'; Check ($run -match 'open\.ps1" "%1"$' -and -not (Test-Path -LiteralPath (Join-Path $dir 'quiet.txt'))) "the link starts it: $run"
  Check ((Send 'studybuddy-open-test:v1/test')[0] -eq 'said.txt') 'Try it: it says it works'
  $r = Send (Link 'essay_1' 'Study Buddy' $rel); Check ($r[0] -eq 'opened.txt' -and $r[1].EndsWith("Tom's 50% & more.docx")) "finds the essay in the folder: $($r[1])"; Write-Host "      program: $($r[2])"
  $r = Send (Link 'essay_1' 'Study Buddy' $rel 'libre'); Check ($r[0] -eq 'opened.txt') "LibreOffice picked: $($r[2])"
  # the essay is held by another program (Word or OneDrive saving it)
  $full = Join-Path $home1 $rel.Replace('/', '\')
  $hold = [IO.File]::Open($full, 'Open', 'Read', 'None'); $at = Get-Date
  try { $r = Send (Link 'essay_1' 'Study Buddy' $rel) 20 } finally { $hold.Dispose() }
  $sec = ((Get-Date) - $at).TotalSeconds; Check ($r[0] -eq 'said.txt' -and $r[1] -match 'still being saved' -and $sec -lt 12) ('held all the time: says it is still being saved, after {0:n1} s' -f $sec)
  $job = Start-Job { param($f, $m) $h = [IO.File]::Open($f, 'Open', 'Read', 'None'); Set-Content -LiteralPath $m 'held'; Start-Sleep -Seconds 3; $h.Dispose() } -ArgumentList $full, (Join-Path $box 'held.txt')
  for ($i = 0; $i -lt 60 -and -not (Test-Path -LiteralPath (Join-Path $box 'held.txt')); $i++) { Start-Sleep -Milliseconds 250 }
  $r = Send (Link 'essay_1' 'Study Buddy' $rel); Check ($r[0] -eq 'opened.txt') 'held for 3 seconds: opens by itself after that'; Remove-Job $job -Force
  Rename-Item -LiteralPath (Join-Path $home1 $rel.Replace('/', '\')) 'My final essay.docx'
  $r = Send (Link 'essay_1' 'Study Buddy' $rel); Check ($r[0] -eq 'opened.txt' -and $r[1].EndsWith('My final essay.docx')) 'a renamed essay is still found'
  $far = Join-Path $box 'Other place\Study Buddy'; [void][IO.Directory]::CreateDirectory((Split-Path $far)); Move-Item -LiteralPath $home1 $far
  $r = Send (Link 'essay_1' 'Study Buddy' $rel); Check ($r[0] -eq 'opened.txt') 'a moved folder is found again'
  # a link from somewhere else can't open anything but the asked essay
  Set-Content -LiteralPath (Join-Path $far 'evil.cmd') 'exit'; New-Docx (Join-Path $box 'secret.docx') 'x'; New-Docx (Join-Path $far 'Writing\plain.docx') 'someone_else'
  Check ((Send (Link 'essay_1' 'Study Buddy' 'evil.cmd') 12)[0] -eq 'refused.txt') 'refused: never a program file'
  Check ((Send (Link 'x' 'Study Buddy' '../../secret.docx') 12)[0] -eq 'refused.txt') 'refused: never outside the folder'
  Check ((Send (Link 'x' '..' 'secret.docx') 12)[0] -eq 'refused.txt') 'refused: never a made-up folder'
  Check ((Send (Link 'essay_1' 'Study Buddy' 'Writing/plain.docx') 15)[0] -eq 'said.txt') 'refused: never a file without the asked mark'
  Check ((Send ('studybuddy-open-test:v1/open?id=essay_1" -Command calc "&p=word&d=a&f=b.docx') 6)[0] -ne 'opened.txt') 'extra commands in a link do nothing'
} finally {
  $env:SBH_TEST = $null
  Remove-Item -LiteralPath $key -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $box -Recurse -Force -ErrorAction SilentlyContinue
}
if ($bad) { Write-Host "$bad problem(s)"; exit 1 } else { Write-Host 'Helper test passed.'; exit 0 }
