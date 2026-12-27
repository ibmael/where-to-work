# Cuts a short piece of sound from a film you have, levels it, and puts it in one of the page's moments.
param(
    [Parameter(Mandatory)][string]$From,
    [Parameter(Mandatory)][string]$Start,
    [ValidateRange(0.3, 7)][double]$Seconds = 3,
    [Parameter(Mandatory)][string]$To
)
$ErrorActionPreference = 'Stop'
$sounds = Join-Path (Split-Path $PSScriptRoot) 'desk\sounds'
$folder = Join-Path $sounds $To
if (-not (Test-Path -LiteralPath $From)) { throw "No file at $From" }
if (-not (Test-Path -LiteralPath $folder)) { throw "Choose one of: $((Get-ChildItem -LiteralPath $sounds -Directory).Name -join ', ')" }
$file = Join-Path $folder ("{0}-{1}.mp3" -f [IO.Path]::GetFileNameWithoutExtension($From), ($Start -replace '\D', ''))
$inv = [Globalization.CultureInfo]::InvariantCulture
$out = ($Seconds - 0.12).ToString($inv)
ffmpeg -v error -y -ss $Start -t $Seconds.ToString($inv) -i $From -vn -af "loudnorm=I=-14:TP=-1.5,afade=t=in:d=0.02,afade=t=out:st=${out}:d=0.12" -ar 44100 -b:a 160k $file
if ($LASTEXITCODE) { throw 'ffmpeg could not cut this file.' }
"Saved: $file"
