param(
    [Parameter(Mandatory)]
    [uri] $WorkerUrl
)

$ErrorActionPreference = 'Stop'
if ($WorkerUrl.Scheme -ne 'https') {
    throw 'WorkerUrl must use HTTPS.'
}
$botToken = Read-Host 'TELEGRAM_TOKEN' -MaskInput
$webhookSecret = Read-Host 'WEBHOOK_SECRET' -MaskInput
$body = @{
    url = $WorkerUrl.AbsoluteUri.TrimEnd('/') + '/telegram'
    secret_token = $webhookSecret
    allowed_updates = @('message')
    max_connections = 1
} | ConvertTo-Json -Compress

try {
    $result = Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$botToken/setWebhook" -ContentType 'application/json' -Body $body
} catch {
    throw 'Telegram rejected setWebhook or could not be reached.'
}
if (-not $result.ok) {
    throw 'Telegram did not confirm the webhook.'
}
Write-Output 'Telegram webhook registered.'
