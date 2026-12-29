<#
.SYNOPSIS
    Safe, idempotent startup and health-check script for the LearnSphere LMS backend.
.DESCRIPTION
    - Verifies Docker infrastructure containers (MySQL, Kafka, MinIO/Silo, Mailpit).
    - Reads infra/docker/.env into memory ONLY (never prints passwords or secrets).
    - Reuses caller-supplied JWT/S2S environment variables or generates ephemeral dev keys in memory.
    - Never kills pre-existing processes occupying ports; skips already-running healthy services.
    - Uses memory-conscious SerialGC JVM flags to avoid Windows pagefile exhaustion.
.EXAMPLE
    .\infra\scripts\start-learnsphere-backend.ps1 -StatusOnly
    .\infra\scripts\start-learnsphere-backend.ps1 -Wave core -SkipBuild
    .\infra\scripts\start-learnsphere-backend.ps1 -Wave engagement -SkipBuild
#>
[CmdletBinding()]
param(
    [ValidateSet('stage1', 'core', 'engagement', 'all')]
    [string]$Wave = 'stage1',
    [switch]$SkipBuild,
    [switch]$StatusOnly,
    [int]$MaxHeapMb = 192,
    [int]$HealthTimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$BackendDir = Join-Path $RepoRoot 'backend'
$EnvFile = Join-Path $RepoRoot 'infra\docker\.env'
$LogDir = Join-Path $RepoRoot 'infra\scripts\logs'

$AllServices = @(
    @{ Name = 'eureka-server';        Port = 8761; Db = 'N/A';              Wave = 'stage1' },
    @{ Name = 'auth-service';         Port = 8081; Db = 'ls_auth';          Wave = 'stage1' },
    @{ Name = 'user-service';         Port = 8082; Db = 'ls_users';         Wave = 'stage1' },
    @{ Name = 'api-gateway';          Port = 8080; Db = 'N/A';              Wave = 'stage1' },
    @{ Name = 'course-service';       Port = 8083; Db = 'ls_courses';       Wave = 'core' },
    @{ Name = 'content-service';      Port = 8084; Db = 'ls_content';       Wave = 'core' },
    @{ Name = 'enrollment-service';   Port = 8085; Db = 'ls_enrollments';   Wave = 'core' },
    @{ Name = 'assessment-service';   Port = 8086; Db = 'ls_assessments';   Wave = 'engagement' },
    @{ Name = 'certificate-service';  Port = 8087; Db = 'ls_certificates';  Wave = 'engagement' },
    @{ Name = 'notification-service'; Port = 8088; Db = 'ls_notifications'; Wave = 'engagement' },
    @{ Name = 'feedback-service';     Port = 8089; Db = 'ls_feedback';      Wave = 'engagement' }
)

function Test-HttpHealth([string]$Url) {
    try {
        $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
        return ($resp.StatusCode -eq 200)
    } catch {
        return $false
    }
}

function Show-StatusTable {
    Write-Host "`n=== LearnSphere Backend Health Status ===" -ForegroundColor Cyan
    foreach ($svc in $AllServices) {
        $url = "http://localhost:$($svc.Port)/actuator/health"
        $up = Test-HttpHealth $url
        $state = if ($up) { 'UP' } else { 'DOWN' }
        $color = if ($up) { 'Green' } else { 'Yellow' }
        Write-Host ("{0,-22} Port {1,-5} DB {2,-17} {3}" -f $svc.Name, $svc.Port, $svc.Db, $state) -ForegroundColor $color
    }

    if (Test-HttpHealth 'http://localhost:8761/actuator/health') {
        try {
            $apps = Invoke-RestMethod -Uri 'http://localhost:8761/eureka/apps' -Headers @{ Accept = 'application/json' } -TimeoutSec 5
            $names = @($apps.applications.application | ForEach-Object { $_.name })
            Write-Host ("`nEureka Registered: {0}" -f ($names -join ', ')) -ForegroundColor Cyan
        } catch {
            Write-Host "`nEureka registry query skipped." -ForegroundColor Yellow
        }
    }
}

# 1. Verify Docker infrastructure containers
Write-Host "Checking Docker infrastructure..." -ForegroundColor Cyan
$RequiredContainers = @('learnsphere-mysql', 'learnsphere-kafka', 'learnsphere-minio', 'learnsphere-mailpit')
foreach ($c in $RequiredContainers) {
    $health = (& docker inspect --format '{{.State.Health.Status}}' $c 2>$null)
    if ($LASTEXITCODE -ne 0 -or $health -ne 'healthy') {
        Write-Warning "Container '$c' is not healthy (status: $health). Start Docker infra with: docker compose -f infra/docker/docker-compose.yml up -d"
        if (-not $StatusOnly) { exit 1 }
    } else {
        Write-Host "  [OK] $c ($health)" -ForegroundColor Green
    }
}

if ($StatusOnly) {
    Show-StatusTable
    exit 0
}

# 2. Load infra/docker/.env without printing secrets
if (-not (Test-Path $EnvFile)) {
    Write-Error "Missing $EnvFile. Copy infra/docker/.env.example to infra/docker/.env and configure credentials."
    exit 1
}
Get-Content $EnvFile | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith('#')) { return }
    $idx = $line.IndexOf('=')
    if ($idx -gt 0) {
        $key = $line.Substring(0, $idx).Trim()
        $val = $line.Substring($idx + 1).Trim()
        if (-not [Environment]::GetEnvironmentVariable($key, 'Process')) {
            [Environment]::SetEnvironmentVariable($key, $val, 'Process')
        }
    }
}

if (-not $env:MYSQL_HOST) { $env:MYSQL_HOST = 'localhost' }
if (-not $env:KAFKA_BOOTSTRAP_SERVERS) { $env:KAFKA_BOOTSTRAP_SERVERS = "localhost:$($env:KAFKA_PORT)" }
if (-not $env:EUREKA_DEFAULT_ZONE) { $env:EUREKA_DEFAULT_ZONE = 'http://localhost:8761/eureka/' }

# 3. Generate ephemeral in-memory dev RSA keypair & S2S secret if caller did not supply them
if (-not $env:JWT_PRIVATE_KEY -or -not $env:JWT_PUBLIC_KEY) {
    Write-Host "Generating ephemeral in-memory RSA-2048 keypair for dev session..." -ForegroundColor Yellow
    $rsa = [System.Security.Cryptography.RSA]::Create(2048)
    $pubBytes = $rsa.ExportSubjectPublicKeyInfo()
    $privBytes = $rsa.ExportPkcs8PrivateKey()
    $env:JWT_PUBLIC_KEY = "-----BEGIN PUBLIC KEY-----`n" + [Convert]::ToBase64String($pubBytes, 'InsertLineBreaks') + "`n-----END PUBLIC KEY-----"
    $env:JWT_PRIVATE_KEY = "-----BEGIN PRIVATE KEY-----`n" + [Convert]::ToBase64String($privBytes, 'InsertLineBreaks') + "`n-----END PRIVATE KEY-----"
    $rsa.Dispose()
}
if (-not $env:INTERNAL_CERT_SERVICE_SECRET) {
    $buf = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
    $env:INTERNAL_CERT_SERVICE_SECRET = [BitConverter]::ToString($buf).Replace('-', '').ToLowerInvariant()
}

# 4. Select services for requested wave
$Selected = switch ($Wave) {
    'stage1'     { $AllServices | Where-Object { $_.Wave -eq 'stage1' } }
    'core'       { $AllServices | Where-Object { $_.Wave -eq 'core' } }
    'engagement' { $AllServices | Where-Object { $_.Wave -eq 'engagement' } }
    'all'        { Write-Warning 'Starting all 11 JVMs simultaneously may exhaust RAM/pagefile on dev laptops. Consider running stage1 -> core -> engagement waves.'; $AllServices }
}

# 5. Optional Maven package build
if (-not $SkipBuild) {
    Write-Host "Packaging backend modules (mvn package -DskipTests)..." -ForegroundColor Cyan
    & mvn -f (Join-Path $BackendDir 'pom.xml') package -DskipTests -B -ntp
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Maven package failed (exit $LASTEXITCODE)."
        exit $LASTEXITCODE
    }
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Start-ServiceSafe($svc) {
    $healthUrl = "http://localhost:$($svc.Port)/actuator/health"
    if (Test-HttpHealth $healthUrl) {
        Write-Host "  [SKIP] $($svc.Name) already healthy on port $($svc.Port) (not touched)" -ForegroundColor Green
        return
    }
    $targetDir = Join-Path $BackendDir "$($svc.Name)\target"
    $jar = Get-ChildItem -Path $targetDir -Filter '*.jar' -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -notlike '*.original' -and $_.Name -notlike '*sources*' } |
        Select-Object -First 1
    if (-not $jar) {
        throw "No runnable JAR found for $($svc.Name) in $targetDir. Run without -SkipBuild first."
    }

    $logOut = Join-Path $LogDir "$($svc.Name).log"
    $logErr = Join-Path $LogDir "$($svc.Name).err.log"
    $jvmArgs = @(
        '-XX:+UseSerialGC',
        "-Xmx${MaxHeapMb}m",
        '-Xss256k',
        '-XX:TieredStopAtLevel=1',
        '-jar',
        $jar.FullName
    )
    Write-Host "  [START] $($svc.Name) on port $($svc.Port) (logs: infra/scripts/logs/$($svc.Name).log)" -ForegroundColor Cyan
    Start-Process -FilePath 'java' -ArgumentList $jvmArgs -RedirectStandardOutput $logOut -RedirectStandardError $logErr -WindowStyle Hidden | Out-Null

    $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-HttpHealth $healthUrl) {
            Write-Host "  [UP] $($svc.Name) ($($svc.Port))" -ForegroundColor Green
            return
        }
        Start-Sleep -Seconds 2
    }
    Write-Warning "  [TIMEOUT] $($svc.Name) did not report UP within ${HealthTimeoutSeconds}s. Check $logOut and $logErr"
}

# Start Eureka first if selected
$eurekaSvc = $Selected | Where-Object { $_.Name -eq 'eureka-server' }
$gatewaySvc = $Selected | Where-Object { $_.Name -eq 'api-gateway' }
$domainSvcs = $Selected | Where-Object { $_.Name -ne 'eureka-server' -and $_.Name -ne 'api-gateway' }

if ($eurekaSvc) { Start-ServiceSafe $eurekaSvc }
foreach ($svc in $domainSvcs) { Start-ServiceSafe $svc }
if ($gatewaySvc) { Start-ServiceSafe $gatewaySvc }

Show-StatusTable
