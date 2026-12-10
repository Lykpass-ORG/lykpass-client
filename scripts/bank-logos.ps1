# Refreshes the Nigerian bank logos that Lykpass hosts itself, in public/banks/ng/<slug>.png (72x72),
# and the index app/utils/bank-logos.json that maps each bank to its logo (by Central Bank code, the
# code Paystack uses, and by name for banks listed under another code). Run it when banks change:
#   powershell -ExecutionPolicy Bypass -File scripts/bank-logos.ps1
# The source is the public list at nigerianbanks.xyz; nothing is fetched from it at run time.
# Windows only (it uses the built-in System.Drawing to shrink the images).
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'public/banks/ng'
$tmp = Join-Path ([IO.Path]::GetTempPath()) "lykpass-bank-logos"
New-Item -ItemType Directory -Force $out, $tmp | Out-Null
$size = 72  # drawn at 28-36 px: enough for sharp 2x screens

$list = Invoke-RestMethod -Uri 'https://nigerianbanks.xyz' -Headers @{ Accept = 'application/json' } -TimeoutSec 30
$index = [ordered]@{ codes = [ordered]@{}; names = [ordered]@{} }
$done = @{}
foreach ($bank in $list) {
  $logo = [string]$bank.logo
  if (-not $logo.StartsWith('https://nigerianbanks.xyz/logo/')) { continue }
  $slug = ([IO.Path]::GetFileNameWithoutExtension($logo)).ToLower() -replace '[^a-z0-9-]', ''
  if (-not $slug) { continue }
  if (-not $done.ContainsKey($slug)) {
    $raw = Join-Path $tmp "$slug.src"
    try { Invoke-WebRequest -Uri $logo -OutFile $raw -TimeoutSec 30 -UseBasicParsing } catch { Write-Warning "skipped $slug ($_)"; continue }
    try { $src = [Drawing.Image]::FromFile($raw) } catch { Write-Warning "not an image: $slug"; continue }
    try {
      # Fit inside the square, centred, on transparency: the app draws the tile behind it.
      $scale = [Math]::Min($size / $src.Width, $size / $src.Height)
      $w = [int][Math]::Max(1, [Math]::Round($src.Width * $scale)); $h = [int][Math]::Max(1, [Math]::Round($src.Height * $scale))
      $dst = New-Object Drawing.Bitmap $size, $size, ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
      $g = [Drawing.Graphics]::FromImage($dst)
      $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
      $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::HighQuality
      $g.Clear([Drawing.Color]::Transparent)
      $g.DrawImage($src, [int](($size - $w) / 2), [int](($size - $h) / 2), $w, $h)
      $dst.Save((Join-Path $out "$slug.png"), [Drawing.Imaging.ImageFormat]::Png)
      $g.Dispose(); $dst.Dispose()
    } finally { $src.Dispose() }
    $done[$slug] = $true
  }
  $code = [string]$bank.code
  if ($code -and -not $index.codes.Contains($code)) { $index.codes[$code] = $slug }
  $name = (([string]$bank.name).ToLower() -replace '[^a-z0-9]', '')
  if ($name -and -not $index.names.Contains($name)) { $index.names[$name] = $slug }
}
$json = $index | ConvertTo-Json -Depth 3 -Compress
[IO.File]::WriteAllText((Join-Path $root 'app/utils/bank-logos.json'), $json + "`n", (New-Object Text.UTF8Encoding $false))
Remove-Item -Recurse -Force $tmp
Write-Host "$($done.Count) logos, $($index.codes.Count) codes, $($index.names.Count) names"
