# Copies each public AxNox app's UI source into apps/<app>/ (run from anywhere).
#   .\tools\sync.ps1 [-Series D:\03_ProgramFiles\10_AxnoxSeries]
param([string]$Series = (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent))

$apps = [ordered]@{
    craft  = 'Axnox_Craft\ui'
    emote  = 'Axnox_Emote\ui'
    focus  = '10_Axnox-Focus\src'
    mail   = 'Axnox_Mail\ui'
    switch = 'Axnox_Switch\ui'
    video  = 'Axnox_Video\ui'
}
$root = Split-Path $PSScriptRoot -Parent
foreach ($k in $apps.Keys) {
    $src = Join-Path $Series $apps[$k]
    if (-not (Test-Path $src)) { Write-Warning "skip ${k}: $src not found"; continue }
    $dst = Join-Path $root "apps\$k"
    if (Test-Path $dst) { Remove-Item $dst -Recurse -Force }
    New-Item -ItemType Directory -Force $dst | Out-Null
    Copy-Item (Join-Path $src '*') $dst -Recurse -Force
    "{0,-7} {1} files" -f $k, (Get-ChildItem $dst -Recurse -File).Count
}
