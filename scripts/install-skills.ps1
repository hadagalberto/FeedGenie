# Instala as skills do FeedGenie no Claude Code (~/.claude/skills/feedgenie/)

$ErrorActionPreference = "Stop"

$SkillsSource = Join-Path (Split-Path $PSScriptRoot -Parent) "skills"
$SkillsTarget = Join-Path $HOME ".claude\skills\feedgenie"

Write-Host "FeedGenie -- instalacao de skills"
Write-Host "================================="

if (-not (Test-Path $SkillsSource)) {
    Write-Host "Erro: pasta 'skills/' nao encontrada em $SkillsSource"
    Write-Host "Execute este script a partir da raiz do repositorio FeedGenie."
    exit 1
}

New-Item -ItemType Directory -Force -Path $SkillsTarget | Out-Null

$Installed = 0
Get-ChildItem -Path $SkillsSource -Filter "*.md" | ForEach-Object {
    Copy-Item $_.FullName -Destination (Join-Path $SkillsTarget $_.Name) -Force
    Write-Host "  OK $($_.Name)"
    $Installed++
}

Write-Host ""
Write-Host "$Installed skill(s) instalada(s) em: $SkillsTarget"
Write-Host ""
Write-Host "Proximo passo: abra o Claude Code e diga:"
Write-Host "  `"crie um post sobre [seu tema]`""
