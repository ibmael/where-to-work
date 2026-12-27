# Saves your own mailbox for the "send CV" button. It goes to .NET user secrets on this computer, not to the repository.
# Gmail needs an app password: https://myaccount.google.com/apppasswords (turn on 2-Step Verification first).
param([Parameter(Mandatory)][string]$CvPath, [string]$Address, [string]$Name)
$ErrorActionPreference = 'Stop'

# Signs in to Gmail without sending anything, and returns its answer (235 means accepted).
function Test-GmailLogin([string]$User, [string]$Secret) {
    $client = [Net.Sockets.TcpClient]::new('smtp.gmail.com', 465)
    try {
        $client.ReceiveTimeout = 15000
        $tls = [Net.Security.SslStream]::new($client.GetStream())
        $tls.AuthenticateAsClient('smtp.gmail.com')
        $reader = [IO.StreamReader]::new($tls)
        $writer = [IO.StreamWriter]::new($tls)
        $writer.NewLine = "`r`n"
        $writer.AutoFlush = $true
        $null = $reader.ReadLine()
        $writer.WriteLine('EHLO localhost')
        do { $line = $reader.ReadLine() } while ($line -like '250-*')
        $writer.WriteLine('AUTH PLAIN ' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("`0$User`0$Secret")))
        $reader.ReadLine()
    }
    finally { $client.Dispose() }
}

$cv = (Resolve-Path -LiteralPath $CvPath).Path
if (-not $Address) { $Address = Read-Host 'Gmail address to send from' }
if (-not $Name) { $Name = Read-Host 'Your name, as companies will see it' }
$password = (Read-Host "App password for $Address (16 letters)" -MaskInput) -replace '\s'
if ($password.Length -ne 16) { throw 'A Gmail app password has 16 letters. Nothing was saved.' }
Write-Host 'Checking with Gmail...'
$answer = Test-GmailLogin $Address $password
if ($answer -notlike '235*') { throw "Gmail did not accept it, so nothing was saved. Check that the app password belongs to $Address. Gmail said: $answer" }
@{ 'Mail:Address' = $Address; 'Mail:SenderName' = $Name; 'Mail:AppPassword' = $password; 'Mail:CvPath' = $cv } | ConvertTo-Json |
    dotnet user-secrets set --project "$PSScriptRoot/../api/src/WhereToWork.API"
if ($LASTEXITCODE) { throw 'Could not save.' }
Write-Host 'Saved. Reload the page to use it.'
