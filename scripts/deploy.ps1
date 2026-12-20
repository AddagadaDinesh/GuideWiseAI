# WinterWise AI - Safe AWS Production Deployment Script
# Run ONLY after reviewing cost estimates and completing `aws configure`.
param(
  [string]$Region = "ap-south-1",
  [string]$BackendStack = "winterwise-backend",
  [string]$FrontendStack = "winterwise-frontend",
  [string]$BedrockModelId = "",
  [string]$BedrockModelArn = "",
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

foreach ($tool in @("aws", "sam", "node", "npm", "python")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "Required tool '$tool' is not installed or not in PATH."
  }
}

Write-Host "1/6 Verifying AWS caller identity..." -ForegroundColor Cyan
aws sts get-caller-identity --region $Region | Out-Host

Write-Host "2/6 Deploying optional S3 + CloudFront frontend hosting stack..." -ForegroundColor Cyan
aws cloudformation deploy `
  --template-file "$RepoRoot\backend\frontend-hosting.yaml" `
  --stack-name $FrontendStack `
  --region $Region `
  --capabilities CAPABILITY_IAM

$HostingOutputs = aws cloudformation describe-stacks `
  --stack-name $FrontendStack --region $Region `
  --query "Stacks[0].Outputs" --output json | ConvertFrom-Json
$BucketName = ($HostingOutputs | Where-Object OutputKey -eq "BucketName").OutputValue
$DistributionId = ($HostingOutputs | Where-Object OutputKey -eq "DistributionId").OutputValue
$WebsiteUrl = ($HostingOutputs | Where-Object OutputKey -eq "WebsiteUrl").OutputValue

if (-not $WebsiteUrl -or $WebsiteUrl -eq "*") {
  throw "Invalid CloudFront WebsiteUrl returned. Refusing to deploy wildcard CORS."
}

Write-Host "3/6 Building and deploying backend SAM stack (CORS locked to $WebsiteUrl)..." -ForegroundColor Cyan
Push-Location "$RepoRoot\backend"
sam validate --lint
sam build
$Params = "AllowedOrigin=$WebsiteUrl"
if ($BedrockModelId) { $Params += " BedrockModelId=$BedrockModelId" }
if ($BedrockModelArn) { $Params += " BedrockModelArn=$BedrockModelArn" }
sam deploy `
  --stack-name $BackendStack `
  --region $Region `
  --capabilities CAPABILITY_IAM `
  --resolve-s3 `
  --no-confirm-changeset `
  --parameter-overrides $Params
Pop-Location

$BackendOutputs = aws cloudformation describe-stacks `
  --stack-name $BackendStack --region $Region `
  --query "Stacks[0].Outputs" --output json | ConvertFrom-Json
$ApiUrl = ($BackendOutputs | Where-Object OutputKey -eq "ApiUrl").OutputValue
$PoolId = ($BackendOutputs | Where-Object OutputKey -eq "CognitoUserPoolId").OutputValue
$ClientId = ($BackendOutputs | Where-Object OutputKey -eq "CognitoClientId").OutputValue

if (-not $SkipSeed) {
  Write-Host "4/6 Seeding verified guides into DynamoDB..." -ForegroundColor Cyan
  python "$RepoRoot\backend\scripts\seed_guidance.py" --table WinterWiseGuidance --region $Region
}

Write-Host "5/6 Writing frontend/.env (gitignored) and building production bundle..." -ForegroundColor Cyan
@"
VITE_API_BASE_URL=$ApiUrl
VITE_COGNITO_USER_POOL_ID=$PoolId
VITE_COGNITO_CLIENT_ID=$ClientId
VITE_AWS_REGION=$Region
VITE_DEMO_MODE=false
"@ | Set-Content -Encoding UTF8 "$RepoRoot\frontend\.env"

Push-Location "$RepoRoot\frontend"
npm ci
npm run build
Pop-Location

Write-Host "6/6 Publishing frontend/dist to S3 and invalidating CloudFront..." -ForegroundColor Cyan
aws s3 sync "$RepoRoot\frontend\dist" "s3://$BucketName" --delete --region $Region
aws cloudfront create-invalidation --distribution-id $DistributionId --paths "/*" | Out-Host

Write-Host "`nDeployment complete!" -ForegroundColor Green
Write-Host "Website URL : $WebsiteUrl"
Write-Host "API URL     : $ApiUrl"
Write-Host "User Pool   : $PoolId"
Write-Host "App Client  : $ClientId"
Write-Host "Remember to create/add an admin user to the Cognito 'admin' group if needed."
