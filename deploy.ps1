# Local deployment script: Build -> Push to Amazon ECR -> Deploy to EC2
# Usage (from project root in PowerShell):
#   1. Copy .env.deploy.example to .env.deploy and fill in your values
#   2. Run: .\deploy.ps1
#
# Requires: Docker Desktop, AWS CLI (configured via `aws configure`), OpenSSH (scp/ssh)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$EnvFile = Join-Path $ScriptDir ".env.deploy"
if (-not (Test-Path $EnvFile)) {
    throw "Missing .env.deploy file. Copy .env.deploy.example to .env.deploy and fill in your values."
}

# Load key=value pairs from .env.deploy
$Config = @{}
foreach ($line in Get-Content $EnvFile) {
    $trimmed = $line.Trim()
    if (-not $trimmed -or $trimmed.StartsWith("#")) { continue }
    $idx = $trimmed.IndexOf("=")
    if ($idx -lt 1) { continue }
    $key = $trimmed.Substring(0, $idx).Trim()
    $val = $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
    $Config[$key] = $val
}

function Require-Config($name) {
    if (-not $Config.ContainsKey($name) -or [string]::IsNullOrWhiteSpace($Config[$name])) {
        throw "Required variable '$name' is missing or empty in .env.deploy"
    }
    return $Config[$name]
}

$AwsRegion   = Require-Config "AWS_REGION"
$Ec2Host     = Require-Config "EC2_HOST"
$Ec2User     = if ($Config["EC2_USER"]) { $Config["EC2_USER"] } else { "ubuntu" }
$Ec2KeyPath  = Require-Config "EC2_KEY_PATH"
$ClientUrl   = Require-Config "CLIENT_URL"
$AdminKey    = Require-Config "ADMIN_KEY"
$MongoUri    = if ($Config["MONGO_URI"]) { $Config["MONGO_URI"] } else { "mongodb://mongodb:27017/onlineQuizDB" }

if (-not (Test-Path $Ec2KeyPath)) {
    throw "SSH key not found at: $Ec2KeyPath"
}

$FrontendRepo = "online-quiz-frontend"
$BackendRepo  = "online-quiz-backend"
$DeployDir    = "/home/$Ec2User/online-quiz-app"

# Image tag: git short SHA if available, otherwise timestamp
$ImageTag = (Get-Date -Format "yyyyMMdd-HHmmss")
try {
    $gitSha = (& git rev-parse --short HEAD 2>$null)
    if ($LASTEXITCODE -eq 0 -and -not [string]::IsNullOrWhiteSpace($gitSha)) {
        $ImageTag = $gitSha.Trim()
    }
} catch { }

function Assert-LastExit($stepName) {
    if ($LASTEXITCODE -ne 0) {
        throw "Step failed ($stepName) with exit code $LASTEXITCODE"
    }
}

Write-Host "==> Checking AWS identity and ECR registry..." -ForegroundColor Cyan
$AccountId = (& aws sts get-caller-identity --query Account --output text).Trim()
Assert-LastExit "aws sts get-caller-identity"
$EcrRegistry = "$AccountId.dkr.ecr.$AwsRegion.amazonaws.com"
Write-Host "    Registry: $EcrRegistry  |  Tag: $ImageTag"

# Ensure ECR repositories exist
foreach ($repo in @($FrontendRepo, $BackendRepo)) {
    & aws ecr describe-repositories --repository-names $repo --region $AwsRegion 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "==> Creating ECR repository: $repo" -ForegroundColor Cyan
        & aws ecr create-repository --repository-name $repo --region $AwsRegion --image-scanning-configuration scanOnPush=true | Out-Null
        Assert-LastExit "aws ecr create-repository $repo"
    }
}

# Fetch short-lived (12h) ECR login token
Write-Host "==> Logging local Docker in to ECR..." -ForegroundColor Cyan
$EcrPassword = (& aws ecr get-login-password --region $AwsRegion).Trim()
Assert-LastExit "aws ecr get-login-password"
$EcrPassword | & docker login --username AWS --password-stdin $EcrRegistry
Assert-LastExit "docker login"

# Build and push frontend
Write-Host "==> Building and pushing frontend..." -ForegroundColor Cyan
$FrontendTag    = "$EcrRegistry/${FrontendRepo}:$ImageTag"
$FrontendLatest = "$EcrRegistry/${FrontendRepo}:latest"
& docker build -t $FrontendTag -t $FrontendLatest ./frontend
Assert-LastExit "docker build frontend"
& docker push $FrontendTag
Assert-LastExit "docker push frontend ($ImageTag)"
& docker push $FrontendLatest
Assert-LastExit "docker push frontend (latest)"

# Build and push backend
Write-Host "==> Building and pushing backend..." -ForegroundColor Cyan
$BackendTag    = "$EcrRegistry/${BackendRepo}:$ImageTag"
$BackendLatest = "$EcrRegistry/${BackendRepo}:latest"
& docker build -t $BackendTag -t $BackendLatest ./backend
Assert-LastExit "docker build backend"
& docker push $BackendTag
Assert-LastExit "docker push backend ($ImageTag)"
& docker push $BackendLatest
Assert-LastExit "docker push backend (latest)"

# Prepare remote directory and upload docker-compose.prod.yml
$SshTarget = "$Ec2User@$Ec2Host"
Write-Host "==> Copying docker-compose.prod.yml to ${SshTarget}:$DeployDir ..." -ForegroundColor Cyan
& ssh -i $Ec2KeyPath -o StrictHostKeyChecking=accept-new $SshTarget "mkdir -p '$DeployDir'"
Assert-LastExit "ssh mkdir"
& scp -i $Ec2KeyPath -o StrictHostKeyChecking=accept-new "docker-compose.prod.yml" "${SshTarget}:$DeployDir/docker-compose.prod.yml"
Assert-LastExit "scp docker-compose.prod.yml"

# Build remote deploy script (LF line endings for bash)
$RemoteScript = @"
set -euo pipefail
cd '$DeployDir'

if ! command -v docker >/dev/null 2>&1 || ! sudo docker compose version >/dev/null 2>&1; then
  echo "Installing Docker..."
  sudo apt-get update -y
  sudo apt-get install -y docker.io docker-compose-v2
  sudo systemctl enable --now docker
fi

umask 077
cat > .env <<'ENVEOF'
ECR_REGISTRY=$EcrRegistry
FRONTEND_REPOSITORY=$FrontendRepo
BACKEND_REPOSITORY=$BackendRepo
IMAGE_TAG=$ImageTag
CLIENT_URL='$ClientUrl'
MONGO_URI='$MongoUri'
ADMIN_KEY='$AdminKey'
ENVEOF

printf '%s' '$EcrPassword' | sudo docker login --username AWS --password-stdin '$EcrRegistry'

sudo docker compose -f docker-compose.prod.yml pull
sudo docker compose -f docker-compose.prod.yml up -d --remove-orphans --wait --wait-timeout 180

sudo docker logout '$EcrRegistry'
sudo docker image prune -af --filter "until=168h" || true

echo "==> Smoke testing..."
curl -fsS http://127.0.0.1:3000/api/health
echo
curl -fsS http://127.0.0.1/api/health || echo "WARNING: host Nginx on :80 is not proxying to 127.0.0.1:3000 (see DEPLOYMENT.md)"
echo
sudo docker compose -f docker-compose.prod.yml ps
"@
$RemoteScriptLF = $RemoteScript -replace "`r`n", "`n"

Write-Host "==> Deploying on EC2..." -ForegroundColor Cyan
$RemoteScriptLF | & ssh -i $Ec2KeyPath -o StrictHostKeyChecking=accept-new $SshTarget "bash -s"
Assert-LastExit "remote deploy"

Write-Host "==> Deployment complete! Tag: $ImageTag" -ForegroundColor Green
