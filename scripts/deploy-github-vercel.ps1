# ==============================================================================
# OUTFIT SENSE — Interactive GitHub Commit/Push & Vercel Production Deploy Script
# Never stages or commits .env.local or REF\rzp-key.csv secrets.
# ==============================================================================
$ErrorActionPreference = 'Continue'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "=== 1. Git Identity & Clean Commit ==="
$curName = git config user.name
$curEmail = git config user.email
Write-Host "Current Git author: $curName <$curEmail>"
$newName = Read-Host "Enter your GitHub Name (press Enter to keep '$curName')"
if (-not [string]::IsNullOrWhiteSpace($newName)) {
  git config user.name $newName.Trim()
}
$newEmail = Read-Host "Enter your GitHub Email (press Enter to keep '$curEmail')"
if (-not [string]::IsNullOrWhiteSpace($newEmail)) {
  git config user.email $newEmail.Trim()
}

# Verify secrets are strictly ignored before staging
$ignoredCheck = git status --short --ignored
if ($ignoredCheck -match 'rzp-key\.csv' -and -not ($ignoredCheck -match '!!\s+REF/rzp-key\.csv')) {
  Write-Error "ABORTED: REF/rzp-key.csv is not ignored by Git!"
  exit 1
}
if ($ignoredCheck -match '\.env\.local' -and -not ($ignoredCheck -match '!!\s+\.env\.local')) {
  Write-Error "ABORTED: .env.local is not ignored by Git!"
  exit 1
}

git add -A
$pending = git status --short
if (-not [string]::IsNullOrWhiteSpace($pending)) {
  git commit -m "feat: OUTFIT SENSE storefront, admin panel, checkout & Razorpay integration"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host "Working tree already committed."
}

Write-Host "`n=== 2. GitHub Remote & Push (triggers GitHub sign-in if needed) ==="
$existingOrigin = git remote get-url origin 2>$null
if ([string]::IsNullOrWhiteSpace($existingOrigin)) {
  Write-Host "Create an empty repo on https://github.com/new (no README/gitignore)."
  $repoUrl = Read-Host "Paste your GitHub repository HTTPS URL (e.g. https://github.com/<user>/outfit-sense.git)"
  if ([string]::IsNullOrWhiteSpace($repoUrl)) {
    Write-Error "GitHub repository URL is required to push."
    exit 1
  }
  git remote add origin $repoUrl.Trim()
} else {
  Write-Host "Using existing origin remote: $existingOrigin"
}

git branch -M main
git push -u origin main
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== 3. Vercel Sign-In & Production Deploy ==="
cmd /c "npx --yes vercel whoami >nul 2>&1"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Opening Vercel CLI sign-in..."
  cmd /c "npx --yes vercel login"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

cmd /c "npx --yes vercel link --yes"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Upload public VITE_* Supabase keys from .env.local cleanly (never uploads RAZORPAY_KEY_SECRET)
$envMap = @{}
if (Test-Path (Join-Path $ProjectRoot '.env.local')) {
  Get-Content (Join-Path $ProjectRoot '.env.local') | ForEach-Object {
    if ($_ -match '^([^#=]+)=(.*)$') {
      $envMap[$matches[1].Trim()] = $matches[2].Trim().Trim('"').Trim("'")
    }
  }
}

foreach ($varName in @('VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY')) {
  $val = $envMap[$varName]
  if (-not [string]::IsNullOrWhiteSpace($val)) {
    Write-Host "Syncing $varName to Vercel production environment..."
    $val | cmd /c "npx --yes vercel env add $varName production --force"
  }
}

Write-Host "`nDeploying to Vercel Production..."
cmd /c "npx --yes vercel --prod --yes"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nDONE! Remember to add your new Vercel URL under:"
Write-Host "  Supabase Dashboard -> Authentication -> URL Configuration -> Site URL & Redirect URLs"
