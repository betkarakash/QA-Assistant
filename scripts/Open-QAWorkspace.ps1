# Run on Windows from outside the target folder. Never overwrite an existing checkout.
[CmdletBinding()]
param(
    [string] $Destination = 'D:\Codex\QA Assistant'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = 'https://github.com/betkarakash/QA-Assistant.git'
$branch = 'codex/qa-assistant-foundation'
$extension = 'openai.chatgpt'

function Invoke-QAGit {
    & git.exe @args
    if ($LASTEXITCODE -ne 0) { throw 'Git stopped. Check the folder and GitHub access.' }
}

if ($env:OS -ne 'Windows_NT') { throw 'Open this script on Windows.' }
$null = Get-Command git.exe -ErrorAction Stop
$editor = Get-Command code.cmd -ErrorAction Stop
$Destination = [System.IO.Path]::GetFullPath($Destination)
$parent = [System.IO.Path]::GetDirectoryName($Destination)
if (-not (Test-Path -LiteralPath $parent -PathType Container)) {
    throw "The parent folder is missing. Check $parent."
}

if (Test-Path -LiteralPath $Destination) {
    $folder = Get-Item -Force -LiteralPath $Destination
    if (-not $folder.PSIsContainer -or ($folder.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw 'Choose a real folder for the checkout.'
    }
}

if (Test-Path -LiteralPath (Join-Path $Destination '.git') -PathType Container) {
    $origin = Invoke-QAGit -C $Destination remote get-url origin
    if ($origin -notin @($repo, $repo.Substring(0, $repo.Length - 4), 'git@github.com:betkarakash/QA-Assistant.git')) {
        throw 'This checkout has a different origin. No files changed.'
    }
    $current = Invoke-QAGit -C $Destination branch --show-current
    if ($current -cne $branch) { throw "Existing checkout is on $current. Review it before switching." }
    if (Invoke-QAGit -C $Destination status --porcelain) {
        throw 'Existing checkout contains local changes. They have been preserved.'
    }
    Invoke-QAGit -C $Destination fetch origin
    Invoke-QAGit -C $Destination merge --ff-only "origin/$branch"
} else {
    if ((Test-Path -LiteralPath $Destination) -and (Get-ChildItem -LiteralPath $Destination -Force | Select-Object -First 1)) {
        throw 'The destination already contains files. Review them before cloning. Nothing was moved or deleted.'
    }
    Invoke-QAGit clone --branch $branch -- $repo $Destination
}

$head = Invoke-QAGit -C $Destination rev-parse HEAD
$remote = Invoke-QAGit -C $Destination rev-parse "origin/$branch"
if ($head -ne $remote) { throw 'Local work differs from GitHub. No reset was attempted.' }
Invoke-QAGit -C $Destination status --short --branch

$extensions = & $editor.Source --list-extensions
if ($LASTEXITCODE -ne 0) { throw 'Could not check installed VS Code extensions.' }
if ($extensions -notcontains $extension) {
    & $editor.Source --install-extension $extension
    if ($LASTEXITCODE -ne 0) { throw 'VS Code could not install Codex.' }
}
& $editor.Source --new-window $Destination
if ($LASTEXITCODE -ne 0) { throw 'VS Code could not open the checkout.' }
Write-Host 'Open Codex in VS Code and finish sign-in if prompted. Check the folder and active branch before editing.'
