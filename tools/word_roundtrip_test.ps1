# Real Microsoft Word: opens an essay file the app made (tools/word_files/test-essay.docx), writes in it, saves, and checks
# that the app's mark and the words are still there. Word stays hidden; only the copy in a temporary folder is touched.
$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem
$box = Join-Path ([IO.Path]::GetTempPath()) ('sbw ' + [guid]::NewGuid().ToString('N').Substring(0, 8)); [void][IO.Directory]::CreateDirectory($box)
$file = Join-Path $box 'Essay.docx'; $as = [IO.Path]::Combine($box, 'Essay saved as.docx'); Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'word_files\test-essay.docx') $file
function Part($path, $name) { $z = [IO.Compression.ZipFile]::OpenRead($path); try { $e = $z.GetEntry($name); if (-not $e) { return '' }; $r = New-Object IO.StreamReader($e.Open()); $t = $r.ReadToEnd(); $r.Dispose(); return $t } finally { $z.Dispose() } }
# never hangs: after 90 seconds only the hidden Word started here is ended
$before = @(Get-Process WINWORD -ErrorAction SilentlyContinue | ForEach-Object Id); if ($before.Count) { Write-Host 'Close Word first.'; exit 2 }
$guard = Start-Job { Start-Sleep 90; Get-Process WINWORD -ErrorAction SilentlyContinue | Where-Object { -not $_.MainWindowTitle } | Stop-Process -Force }
$id = [regex]::Match((Part $file 'docProps/custom.xml'), 'lpwstr>([^<]+)<').Groups[1].Value; $word = $null; $ok = $true
try {
  $word = New-Object -ComObject Word.Application; $word.Visible = $false; $word.DisplayAlerts = 0
  $doc = $word.Documents.Open($file, $false, $false, $false); $doc.Content.InsertAfter("`rWritten in real Word."); $doc.Save(); $kind = 16; $doc.SaveAs2([ref]$as.PSObject.BaseObject, [ref]$kind); $doc.Close([ref]0)
  foreach ($f in $file, $as) { $mark = (Part $f 'docProps/custom.xml').Contains(">$id<"); $text = (Part $f 'word/document.xml').Contains('Written in real Word.'); if (-not ($mark -and $text -and $id)) { $ok = $false }; Write-Host "$(Split-Path $f -Leaf): mark kept $mark, words saved $text" }
  Write-Host "Word $($word.Version)"
} finally { Stop-Job $guard; Remove-Job $guard -Force; if ($word) { $word.Quit([ref]0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word) }; Start-Sleep 1; Remove-Item -LiteralPath $box -Recurse -Force -ErrorAction SilentlyContinue }
if ($ok) { Write-Host 'Word test passed.'; exit 0 } else { exit 1 }
