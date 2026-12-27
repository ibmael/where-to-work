# Opens your own desk: the map, sending your CV, and following up. Everything runs on this computer. Ctrl+C stops it.
# Name your job search folder once in scripts/desk.local.json: { "jobSearch": "C:\\path\\to\\folder" }
param([string]$JobSearch = (Get-Content "$PSScriptRoot\desk.local.json" -ErrorAction Ignore | ConvertFrom-Json).jobSearch)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
if (-not (Test-Path "$JobSearch\tracker\tracker.csv")) { throw "No tracker found in $JobSearch" }
$env:Cors__Origins__1 = 'http://localhost:4330'
$env:JobSearch__Folder = $JobSearch
$page = Start-Process python -ArgumentList '-I', "`"$root\desk\serve.py`"" -WindowStyle Hidden -PassThru
$api = $null
try {
    dotnet build "$root\api\src\WhereToWork.API" -v q -nologo
    if ($LASTEXITCODE) { throw 'The API did not build.' }
    $api = Start-Process dotnet -ArgumentList 'run', '--no-build', '--project', "`"$root\api\src\WhereToWork.API`"", '--launch-profile', 'http' -NoNewWindow -PassThru
    # The page asks the API what you already sent, so it opens only when the API answers.
    foreach ($try in 1..60) {
        if ($api.HasExited) { throw 'The API stopped. Is another copy already running?' }
        try { $null = Invoke-WebRequest 'http://localhost:5080/health' -TimeoutSec 2; break } catch { Start-Sleep 1 }
    }
    Start-Process 'http://localhost:4330/'
    Wait-Process -Id $api.Id
}
finally {
    foreach ($started in $page, $api) { if ($started -and -not $started.HasExited) { $started.Kill($true) } }
}
