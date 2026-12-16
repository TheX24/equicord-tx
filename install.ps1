# Swaps the stock Equicord for TX's build. Install Equicord with its official installer first.
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue" # the progress bar makes downloads crawl in PowerShell 5.1

$asar = "$env:APPDATA\Equicord\equicord.asar"
if (-not (Test-Path $asar)) {
    throw "Equicord isn't installed yet. Run the official installer from https://equicord.org first, then run this again."
}

Invoke-WebRequest "https://github.com/TheX24/equicord-tx/releases/latest/download/desktop.asar" -OutFile "$asar.new" -UseBasicParsing

Get-Process Discord, DiscordPTB, DiscordCanary -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2
Move-Item -Force "$asar.new" $asar

Write-Host "Done. Open Discord. It updates itself from now on."
