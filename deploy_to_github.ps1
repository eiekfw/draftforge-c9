<#
.SYNOPSIS
  Initialize Git repo for DraftForge C9 and push to a public GitHub repository.
  Once pushed, .github/workflows/deploy-pages.yml automatically runs Vitest, builds dist/,
  and deploys the live web app to GitHub Pages (enable Settings -> Pages -> Source: GitHub Actions).
#>
param(
  [string]$GithubUser = "eiekfw",
  [string]$RepoName = "draftforge-c9"
)

Set-Location $PSScriptRoot

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Error "git is not installed or not on PATH. Install Git for Windows or run from a Git-enabled terminal."
  exit 1
}

if (-not (Test-Path ".git")) {
  git init -b main
}

if (-not (git config user.name)) {
  git config user.name $GithubUser
}
if (-not (git config user.email)) {
  git config user.email "$GithubUser@users.noreply.github.com"
}

git add .
git commit -m "feat: initial DraftForge C9 Hextech Fearless Draft & Macro Scouting platform"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Nothing new to commit or commit failed; checking existing commits..." -ForegroundColor Yellow
}

if (Get-Command gh -ErrorAction SilentlyContinue) {
  gh repo create "$GithubUser/$RepoName" --public --source=. --remote=origin --push
} else {
  $remoteUrl = "https://github.com/$GithubUser/$RepoName.git"
  git remote remove origin 2>$null
  git remote add origin $remoteUrl
  Write-Host "Make sure empty public repo exists at https://github.com/new ($RepoName), then pushing..."
  git push -u origin main
}

Write-Host ""
Write-Host "Next step for free GitHub Pages live URL:" -ForegroundColor Cyan
Write-Host "  1. Open https://github.com/$GithubUser/$RepoName/settings/pages"
Write-Host "  2. Under 'Build and deployment' -> Source, select 'GitHub Actions'"
Write-Host "  3. Live URL will publish at: https://$GithubUser.github.io/$RepoName/"
