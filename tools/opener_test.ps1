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
# Runs the setup file like a double-click. Not with -Wait: that also waits for the volume mixer part, which stays running.
function Setup { $p = Start-Process -FilePath $cmd -PassThru -WindowStyle Hidden; [void]$p.Handle; if (-not $p.WaitForExit(90000)) { $p.Kill(); throw 'the setup did not end in 90 seconds' }; return $p }
function Link($id, $d, $f, $p = 'word') { 'studybuddy-open-test:v1/open?id=' + $id + '&p=' + $p + '&d=' + [Uri]::EscapeDataString($d) + '&f=' + [Uri]::EscapeDataString($f) }
try {
  $env:SBH_TEST = $box; $home1 = Join-Path $box 'Documents\Study Buddy'; $rel = "English (Spring 2027)/Writing/Tom's 50% & more.docx"
  New-Docx (Join-Path $home1 $rel.Replace('/', '\')) 'essay_1'
  # downloaded names can have spaces, brackets and apostrophes
  $cmd = Join-Path $box "Greg's Study Buddy Helper (1).cmd"; $src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'word_files\opener.cmd')).Replace('/*__SOUND__*/', [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'volume\sound.cs')).TrimEnd()) -replace "`r?`n", "`r`n"
  [IO.File]::WriteAllText($cmd, $src, [Text.Encoding]::ASCII)
  $p = Setup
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
  # the volume mixer part: answers a Study Buddy only, tells the same sliders as Windows, moves one and puts it back
  $exe = Join-Path $dir 'Study Buddy Sound.exe'; Check (Test-Path -LiteralPath $exe) 'the volume mixer part is made'
  function Ask($path, $method = 'GET', $origin = 'https://gregs-study-buddy.web.app', $at = '127.0.0.1:47711') {
    $c = New-Object Net.Sockets.TcpClient; try {
      $c.Connect('127.0.0.1', 47711); $c.ReceiveTimeout = 12000; $s = $c.GetStream()
      $b = [Text.Encoding]::ASCII.GetBytes("$method /v1/$path HTTP/1.1`r`nHost: $at`r`n" + $(if ($origin) { "Origin: $origin`r`n" }) + "Content-Length: 0`r`n`r`n"); $s.Write($b, 0, $b.Length)
      $t = (New-Object IO.StreamReader($s, [Text.Encoding]::UTF8)).ReadToEnd(); $i = $t.IndexOf("`r`n`r`n"); return @($t.Split(' ')[1], $t.Substring($i + 4), $t.Substring(0, $i))
    } catch { return @('none', '', '') } finally { $c.Close() } }
  for ($i = 0; $i -lt 40 -and (Ask 'look')[0] -eq 'none'; $i++) { Start-Sleep -Milliseconds 250 }
  $r = Ask 'look'; Check ($r[0] -eq '200') "it answers the Study Buddy: $($r[0])"; $apps = @((ConvertFrom-Json $r[1]).apps); Write-Host "      $($apps.Count) sliders: $(($apps | ForEach-Object { $_.name + ' ' + $_.volume + $(if ($_.mute) { ' (mute)' }) }) -join ', ')"
  Check ((Ask 'look' 'GET' 'https://example.com')[0] -eq '403' -and (Ask 'look' 'GET' '')[0] -eq '403' -and (Ask 'look' 'GET' 'null')[0] -eq '403') 'refused: any other page, and no page at all'
  Check ((Ask 'look' 'GET' 'https://gregs-study-buddy.web.app' 'evil.example:47711')[0] -eq '403') 'refused: another name for this address'
  Check ((Ask 'move?id=master&volume=5' 'GET')[0] -eq '404' -and (Ask 'move?id=x;calc&volume=5' 'POST')[0] -eq '404') 'refused: anything but the two things it does'
  Check (-not (Get-NetTCPConnection -State Listen -LocalPort 47711 -ErrorAction SilentlyContinue | Where-Object { $_.LocalAddress -ne '127.0.0.1' })) 'it listens on this computer only, not on the network'
  $me = $apps | Where-Object { -not $_.whole -and $_.name -eq 'System sounds' } | Select-Object -First 1
  if ($me) { $to = if ($me.volume -gt 0) { $me.volume - 1 } else { 1 }
    try { [void](Ask "move?id=$($me.id)&volume=$to&mute=$([int](-not $me.mute))" 'POST'); $now = @((ConvertFrom-Json (Ask 'look')[1]).apps); $x = $now | Where-Object { $_.id -eq $me.id } }
    finally { [void](Ask "move?id=$($me.id)&volume=$($me.volume)&mute=$([int]$me.mute)" 'POST') }
    Check ($x.volume -eq $to -and $x.mute -ne $me.mute) "System sounds moved $($me.volume) to $($x.volume), mute $($me.mute) to $($x.mute)"
    $now = @((ConvertFrom-Json (Ask 'look')[1]).apps); $same = -not (Compare-Object ($apps | ForEach-Object { "$($_.id) $($_.volume) $($_.mute)" }) ($now | ForEach-Object { "$($_.id) $($_.volume) $($_.mute)" })); Check $same 'put back, and no other slider changed' }
  # a station's phrases for Windows Voice Access: in a made-up list here, never in the real one
  $list = Join-Path $dir 'CustomCommands.json'; $mine = '{"Id":"20260101120000","CustomIntent":"Task.Customcommand.prompt","IsEnabled":true,"CustomEntities":[],"Details":{"Utterance":"Prompt","CustomCommandGroup":"General (default)","ApplicationName":"All applications","Actions":[{"intent":"Task.OpenFilePath","entities":[{"entity":"C:\\Prompt.vbs","type":"Path.File"}]}]}}'
  $utf = New-Object Text.UTF8Encoding($true); [IO.File]::WriteAllText($list, '{"CommandList":[' + $mine + ']}', $utf); $was = [IO.File]::ReadAllText($list)
  $r = Ask 'phrases?set=KTST,The%20Test%20Wave&drop=' 'POST'; $said = @((ConvertFrom-Json ([IO.File]::ReadAllText($list))).CommandList); $lnk = Join-Path $dir 'Phrases\Play KTST.lnk'
  Check ($r[1] -match '"state":"ok"' -and $said.Count -eq 9 -and [IO.File]::ReadAllText($list).EndsWith($mine + ']}')) "two stations get eight phrases, the person's own stays as it was: $($r[1])"
  $sc = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk); Check ($sc.TargetPath -eq $exe -and $sc.Arguments -eq 'play "KTST" https://gregs-study-buddy.web.app') "the phrase opens: $($sc.Arguments)"
  $page = Join-Path $dir 'page.txt'; Start-Process -FilePath $lnk; for ($i = 0; $i -lt 60 -and -not (Test-Path -LiteralPath $page); $i++) { Start-Sleep -Milliseconds 250 }
  Check ((Test-Path -LiteralPath $page) -and [IO.File]::ReadAllText($page) -eq 'https://gregs-study-buddy.web.app/?play=KTST') 'said while no page is open: it would open that Study Buddy'; Remove-Item -LiteralPath $page -ErrorAction SilentlyContinue
  $job = Start-Job { param($f) Start-Sleep -Seconds 2; Start-Process -FilePath $f } -ArgumentList $lnk; $r = Ask 'wait?seen=0'; Check ($r[1] -match '"do":"play"' -and $r[1] -match '"say":"KTST"') "said while a page is open: the page hears it: $($r[1])"; Wait-Job $job -Timeout 20 | Out-Null; Remove-Job $job -Force
  Start-Sleep -Seconds 6; Check (-not (Test-Path -LiteralPath $page)) 'and nothing opens a second time'
  Check ((Ask 'phrases?set=KTST%22%20calc&drop=' 'POST')[1] -notmatch '"added":[1-9]' -and (Ask 'phrases?set=KTST&drop=' 'GET')[0] -eq '404' -and (Ask 'phrases?set=EVIL&drop=' 'POST' 'https://example.com')[0] -eq '403') 'refused: a name with anything but letters and numbers, and any other page'
  $r = Ask 'phrases?set=&drop=KTST,The%20Test%20Wave' 'POST'; Check ([IO.File]::ReadAllText($list) -eq $was -and -not (Test-Path -LiteralPath $lnk)) 'taken out again: the list is letter for letter as before'
  $sw = [Diagnostics.Stopwatch]::StartNew(); $bad20 = 0; for ($i = 0; $i -lt 20; $i++) { if ((Ask 'look')[0] -ne '200') { $bad20++ } }; Check (-not $bad20) ('20 looks in a row, {0:n0} ms each' -f ($sw.ElapsedMilliseconds / 20))
  $p = Get-Process -Name 'Study Buddy Sound' | Where-Object { $_.Path -eq $exe }; Check (@($p).Count -eq 1) ('one running, {0:n0} MB' -f ($p.WorkingSet64 / 1MB))
  # left open for a long time: memory and handles must not keep growing
  $use = @(foreach ($round in 1..3) { for ($i = 0; $i -lt 100; $i++) { [void](Ask 'look') }; $p.Refresh(); ,@([math]::Round($p.WorkingSet64 / 1MB), $p.HandleCount) })
  Check ($use[2][0] -lt $use[0][0] + 15 -and $use[2][1] -lt $use[0][1] + 150) "300 more looks: $(($use | ForEach-Object { "$($_[0]) MB, $($_[1]) handles" }) -join ' > ')"
  $p.Kill(); [void]$p.WaitForExit(5000); Start-Process 'studybuddy-open-test:v1/sound'; for ($i = 0; $i -lt 60 -and (Ask 'look')[0] -eq 'none'; $i++) { Start-Sleep -Milliseconds 250 }; Check ((Ask 'look')[0] -eq '200') 'stopped: the link starts it again'
  $p = Setup; for ($i = 0; $i -lt 40 -and (Ask 'look')[0] -eq 'none'; $i++) { Start-Sleep -Milliseconds 250 }; Check ($p.ExitCode -eq 0 -and (Ask 'look')[0] -eq '200') 'set up a second time, while it runs'
} finally {
  $env:SBH_TEST = $null
  Get-Process -Name 'Study Buddy Sound' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq (Join-Path $dir 'Study Buddy Sound.exe') } | ForEach-Object { $_.Kill(); [void]$_.WaitForExit(5000) }
  Remove-Item -LiteralPath $key -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $box -Recurse -Force -ErrorAction SilentlyContinue
}
if ($bad) { Write-Host "$bad problem(s)"; exit 1 } else { Write-Host 'Helper test passed.'; exit 0 }
