param(
    [switch]$LaunchWithExtension
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/gauravrajpurohit110-star/focuseye"
$ZipUrl = "$RepoUrl/releases/latest/download/FOCUSEYE-v2.0.0.zip"
$InstallDir = Join-Path $env:LOCALAPPDATA "FOCUSEYE"
$ZipFile = Join-Path $env:TEMP "FOCUSEYE-v2.0.0.zip"

Write-Host "=== FOCUSEYE Installer (Windows) ===" -ForegroundColor Cyan

if (Test-Path $InstallDir) {
    Remove-Item -Recurse -Force $InstallDir
}
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

Write-Host "Downloading FOCUSEYE from GitHub Releases..."
Invoke-WebRequest -Uri $ZipUrl -OutFile $ZipFile -UseBasicParsing

Write-Host "Extracting to $InstallDir..."
Expand-Archive -Path $ZipFile -DestinationPath $InstallDir -Force
Remove-Item $ZipFile -Force -ErrorAction SilentlyContinue

Set-Clipboard -Value $InstallDir
Write-Host "Installed to: $InstallDir (path copied to clipboard!)" -ForegroundColor Green

$browsers = @(
    @{ Name = "Brave";  Exe = "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe"; Url = "brave://extensions" },
    @{ Name = "Brave (x86)"; Exe = "${env:ProgramFiles(x86)}\BraveSoftware\Brave-Browser\Application\brave.exe"; Url = "brave://extensions" },
    @{ Name = "Chrome"; Exe = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"; Url = "chrome://extensions" },
    @{ Name = "Chrome (x86)"; Exe = "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"; Url = "chrome://extensions" },
    @{ Name = "Edge";   Exe = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"; Url = "edge://extensions" }
)

$found = $browsers | Where-Object { Test-Path $_.Exe } | Select-Object -First 1

if ($found) {
    Write-Host "Detected $($found.Name)." -ForegroundColor Yellow
    if ($LaunchWithExtension) {
        Start-Process $found.Exe -ArgumentList "--load-extension=`"$InstallDir`""
        Write-Host "Launched $($found.Name) with FOCUSEYE loaded." -ForegroundColor Green
    } else {
        Start-Process $found.Exe $found.Url
        Write-Host ""
        Write-Host "Next 3 steps in $($found.Name):" -ForegroundColor Cyan
        Write-Host "  1. Turn ON 'Developer mode' (top-right)."
        Write-Host "  2. Click 'Load unpacked'."
        Write-Host "  3. Press Ctrl+V in the folder box and click 'Select Folder'."
    }
} else {
    Write-Host "Open chrome://extensions (or brave://extensions / edge://extensions), enable Developer mode, click 'Load unpacked', and select:" -ForegroundColor Yellow
    Write-Host "  $InstallDir"
}
