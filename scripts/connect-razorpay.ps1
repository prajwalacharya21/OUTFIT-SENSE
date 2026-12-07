# ==============================================================================
# OUTFIT SENSE — Connect Razorpay Test/Live Keys from REF\rzp-key.csv to Supabase
# Reads credentials in-memory only (never writes secrets to code or .env files).
# ==============================================================================
$ErrorActionPreference = 'Continue'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$CsvPath = Join-Path $ProjectRoot 'REF\rzp-key.csv'
$ProjectRef = 'ufykfbcglhniuvjcrpep'

if (-not (Test-Path $CsvPath)) {
  Write-Error "Missing Razorpay CSV at $CsvPath"
  exit 1
}

$rows = Import-Csv $CsvPath
if (-not $rows -or -not $rows[0].key_id -or -not $rows[0].key_secret) {
  Write-Error "REF\rzp-key.csv must contain columns: key_id,key_secret"
  exit 1
}

$KeyId = ([string]$rows[0].key_id).Trim()
$KeySecret = ([string]$rows[0].key_secret).Trim()

$ModeLabel = if ($KeyId.StartsWith('rzp_live_')) { 'LIVE MODE' } else { 'TEST MODE' }
Write-Host "Loaded Razorpay credentials ($ModeLabel) from REF\rzp-key.csv without exposing secrets."

# Check Supabase CLI authentication (opens browser sign-in if needed)
$HasToken = (Test-Path "$env:USERPROFILE\.supabase\access-token") -or (Test-Path "$env:APPDATA\supabase\access-token")
if (-not $HasToken) {
  Write-Host "`nSigning in to Supabase CLI (complete the browser login prompt)..."
  cmd /c "npx --yes supabase login"
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Set-Location $ProjectRoot
cmd /c "npx --yes supabase link --project-ref $ProjectRef"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$WebhookSecretInput = Read-Host "`nEnter RAZORPAY_WEBHOOK_SECRET (or press Enter to auto-generate one)"
if ([string]::IsNullOrWhiteSpace($WebhookSecretInput)) {
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $WebhookSecret = 'os_whsec_' + [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
  Write-Host "`nGenerated Webhook Secret (copy this once into Razorpay Dashboard -> Webhooks):"
  Write-Host "  $WebhookSecret"
} else {
  $WebhookSecret = $WebhookSecretInput.Trim()
}

Write-Host "`nSetting Supabase Edge Function secrets..."
npx.cmd --yes supabase secrets set `
  "RAZORPAY_KEY_ID=$KeyId" `
  "RAZORPAY_KEY_SECRET=$KeySecret" `
  "RAZORPAY_WEBHOOK_SECRET=$WebhookSecret"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nDeploying razorpay-checkout Edge Function (JWT verified)..."
cmd /c "npx --yes supabase functions deploy razorpay-checkout"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nDeploying razorpay-webhook Edge Function (public webhook signature verified)..."
cmd /c "npx --yes supabase functions deploy razorpay-webhook --no-verify-jwt"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`nDONE! Next in Razorpay Dashboard -> Webhooks, set URL to:"
Write-Host "  https://$ProjectRef.supabase.co/functions/v1/razorpay-webhook"
