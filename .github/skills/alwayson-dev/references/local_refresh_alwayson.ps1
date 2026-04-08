#!/usr/bin/env pwsh
# local_refresh_alwayson.ps1
# Script to refresh local @labs/alwayson package in a consumer workspace.
#
# Usage:
#   .\local_refresh_alwayson.ps1 -TargetDir "sources/dev/NitroUMDP"
#   .\local_refresh_alwayson.ps1 -TargetDir "sources/dev/NitroUMDPProductUsage"
#
# When run from within a target directory (legacy), -TargetDir defaults to $PWD.

param(
    [string]$TargetDir = "",
    [switch]$SkipBump = $false
)

$ErrorActionPreference = "Stop"

# Colors for output
function Write-Step {
    param([string]$Message)
    Write-Host "`n==> $Message" -ForegroundColor Cyan
}

function Write-Success {
    param([string]$Message)
    Write-Host "✓ $Message" -ForegroundColor Green
}

function Write-Error {
    param([string]$Message)
    Write-Host "✗ $Message" -ForegroundColor Red
}

# Resolve target directory
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

if ($TargetDir -ne "") {
    # Explicit target directory provided — resolve to absolute path
    if ([System.IO.Path]::IsPathRooted($TargetDir)) {
        $consumerPath = $TargetDir
    } else {
        $consumerPath = Resolve-Path $TargetDir
    }
} elseif ($scriptDir -like "*sources*") {
    # Legacy: script is inside a consumer workspace (e.g., sources/dev/NitroUMDP)
    $consumerPath = $scriptDir
} else {
    Write-Host "✗ -TargetDir is required when running from outside a consumer workspace." -ForegroundColor Red
    Write-Host "  Example: .\local_refresh_alwayson.ps1 -TargetDir sources/dev/NitroUMDP" -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path (Join-Path $consumerPath "package.json"))) {
    Write-Host "✗ Target directory does not contain a package.json: $consumerPath" -ForegroundColor Red
    exit 1
}

# Derive workspace root (sources/dev) and infra path from target
$workspaceRoot = Split-Path -Parent $consumerPath
$infraPath = Join-Path $workspaceRoot "AlwaysOn\infra"

Write-Host "========================================" -ForegroundColor Magenta
Write-Host "Local @labs/alwayson Refresh Script" -ForegroundColor Magenta
Write-Host "Target: $consumerPath" -ForegroundColor Magenta
Write-Host "========================================" -ForegroundColor Magenta

# Step 1: Refresh npm credentials
Write-Step "Step 1: Refreshing npm credentials"

try {
    $token = az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($token)) {
        throw "Failed to get access token"
    }
    npm config set "@labs:registry" "https://o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/"
    npm config set "//o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/:_authToken" $token
    Write-Success "npm credentials refreshed"
} catch {
    Write-Host "✗ Failed to get npm credentials. Please run 'az login' first." -ForegroundColor Red
    exit 1
}

# Step 2: Navigate to infra folder and bump version
Write-Step "Step 2: Bumping @labs/alwayson package version"

if (-not (Test-Path $infraPath)) {
    Write-Error "Infra path not found: $infraPath"
    exit 1
}

Push-Location $infraPath

# Install dependencies first to ensure packages are up to date
Write-Host "Running: yarn install" -ForegroundColor Yellow
yarn install

if ($LASTEXITCODE -ne 0) {
    Write-Error "yarn install failed in AlwaysOn/infra"
    Pop-Location
    exit 1
}

Write-Success "Dependencies installed in AlwaysOn/infra"

try {
    # Read current package.json
    $packageJsonPath = Join-Path $infraPath "package.json"
    $packageJson = Get-Content $packageJsonPath -Raw | ConvertFrom-Json
    $currentVersion = $packageJson.version
    
    Write-Host "Current version: $currentVersion" -ForegroundColor Yellow
    
    if (-not $SkipBump) {
        # Local bump rule (SemVer-valid):
        #   bump to x.y.yyyyMMddHHmm-beta.N (UTC)
        #   if current version already matches the same yyyyMMddHHmm, increment beta
        #   otherwise reset to beta.1 for the new UTC minute
        if ($currentVersion -notmatch '^(?<major>\d+)\.(?<minor>\d+)\.') {
            Write-Error "Unable to parse major/minor from version: $currentVersion"
            Pop-Location
            exit 1
        }

        $major = $Matches['major']
        $minor = $Matches['minor']

        $utcPatch = [DateTime]::UtcNow.ToString('yyyyMMddHHmm')
        $baseVersion = "$major.$minor.$utcPatch"

        $betaNumber = 1
        if ($currentVersion -match '^(?<cMajor>\d+)\.(?<cMinor>\d+)\.(?<patch>\d+)-beta\.(?<beta>\d+)$') {
            if (($Matches['cMajor'] -eq $major) -and ($Matches['cMinor'] -eq $minor) -and ($Matches['patch'] -eq $utcPatch)) {
                $betaNumber = ([int]$Matches['beta']) + 1
            }
        }

        $newVersion = "$baseVersion-beta.$betaNumber"
        
        # Update package.json
        $packageJson.version = $newVersion
        $packageJson | ConvertTo-Json -Depth 100 | Set-Content $packageJsonPath
        
        Write-Success "Version bumped: $currentVersion -> $newVersion"
    }
    else {
        $newVersion = $currentVersion
        Write-Host "Skipping version bump (using current version: $currentVersion)" -ForegroundColor Yellow
    }
    
    # Step 3: Build and package
    Write-Step "Step 3: Building and packaging @labs/alwayson"
    
    Write-Host "Running: yarn package" -ForegroundColor Yellow
    yarn package
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error "yarn package failed"
        Pop-Location
        exit 1
    }
    
    # Find the generated .tgz file
    $tgzFile = Get-ChildItem -Path $infraPath -Filter "labs-alwayson-*.tgz" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    
    if (-not $tgzFile) {
        Write-Error "Could not find generated .tgz file"
        Pop-Location
        exit 1
    }
    
    Write-Success "Package created: $($tgzFile.Name)"
    
}
finally {
    Pop-Location
}

# Step 4: Update consumer workspace package.json to use local version
$consumerName = Split-Path -Leaf $consumerPath
Write-Step "Step 4: Updating $consumerName package.json to use local package"

Push-Location $consumerPath

try {
    $consumerPackageJsonPath = Join-Path $consumerPath "package.json"
    $consumerPackageJson = Get-Content $consumerPackageJsonPath -Raw | ConvertFrom-Json
    
    # Update @labs/alwayson to use local file path
    $relativePath = Join-Path ".." "AlwaysOn\infra\$($tgzFile.Name)"
    $consumerPackageJson.dependencies.'@labs/alwayson' = "file:$relativePath"
    
    # Save updated package.json
    $consumerPackageJson | ConvertTo-Json -Depth 100 | Set-Content $consumerPackageJsonPath
    
    Write-Success "Updated @labs/alwayson dependency to: file:$relativePath"
    
    # Step 5: Install dependencies
    Write-Step "Step 5: Installing dependencies in $consumerName"
    
    Write-Host "Running: yarn install" -ForegroundColor Yellow
    yarn install
    
    if ($LASTEXITCODE -ne 0) {
        Write-Error "yarn install failed"
        Pop-Location
        exit 1
    }
    
    Write-Success "Dependencies installed successfully"
    
}
finally {
    Pop-Location
}

Write-Host "`n========================================" -ForegroundColor Magenta
Write-Host "✓ Local @labs/alwayson refresh complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Magenta
Write-Host "`nTarget workspace: $consumerName" -ForegroundColor Cyan
Write-Host "Package version: $newVersion" -ForegroundColor Cyan
Write-Host "Package file: $($tgzFile.Name)" -ForegroundColor Cyan
