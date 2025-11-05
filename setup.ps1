# GitHub Automation & Alert - Setup Helper Script
# Run this script to check prerequisites and start the application

Write-Host "================================" -ForegroundColor Cyan
Write-Host "GitHub Automation & Alert Setup" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check Node.js
Write-Host "Checking Node.js..." -ForegroundColor Yellow
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersion = node --version
    Write-Host "✓ Node.js installed: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "✗ Node.js not found. Please install from https://nodejs.org" -ForegroundColor Red
    exit 1
}

# Check npm
Write-Host "Checking npm..." -ForegroundColor Yellow
if (Get-Command npm -ErrorAction SilentlyContinue) {
    $npmVersion = npm --version
    Write-Host "✓ npm installed: $npmVersion" -ForegroundColor Green
} else {
    Write-Host "✗ npm not found. Please install Node.js" -ForegroundColor Red
    exit 1
}

# Check MongoDB
Write-Host "Checking MongoDB..." -ForegroundColor Yellow
$mongoService = Get-Service -Name MongoDB -ErrorAction SilentlyContinue
if ($mongoService) {
    if ($mongoService.Status -eq "Running") {
        Write-Host "✓ MongoDB is running" -ForegroundColor Green
    } else {
        Write-Host "! MongoDB is installed but not running" -ForegroundColor Yellow
        Write-Host "  Attempting to start MongoDB..." -ForegroundColor Yellow
        try {
            Start-Service -Name MongoDB
            Write-Host "✓ MongoDB started successfully" -ForegroundColor Green
        } catch {
            Write-Host "✗ Failed to start MongoDB. Start it manually with: net start MongoDB" -ForegroundColor Red
        }
    }
} else {
    Write-Host "! MongoDB service not found" -ForegroundColor Yellow
    Write-Host "  Checking if mongod is running..." -ForegroundColor Yellow
    $mongodProcess = Get-Process mongod -ErrorAction SilentlyContinue
    if ($mongodProcess) {
        Write-Host "✓ MongoDB (mongod) is running" -ForegroundColor Green
    } else {
        Write-Host "✗ MongoDB not running. Please start it manually" -ForegroundColor Red
        Write-Host "  Install from: https://www.mongodb.com/try/download/community" -ForegroundColor Yellow
    }
}

Write-Host ""

# Check .env file
Write-Host "Checking configuration..." -ForegroundColor Yellow
if (Test-Path ".env") {
    $envContent = Get-Content ".env" -Raw
    
    $warnings = @()
    
    if ($envContent -match "your_client_id_here" -or $envContent -match "your_github_client_id_here") {
        $warnings += "GitHub Client ID not configured"
    }
    
    if ($envContent -match "your_client_secret_here" -or $envContent -match "your_github_client_secret_here") {
        $warnings += "GitHub Client Secret not configured"
    }
    
    if ($envContent -match "your_discord_webhook_url_here") {
        $warnings += "Discord Webhook URL not configured"
    }
    
    if ($envContent -match "change_this" -or $envContent -match "your_random_session_secret_here") {
        $warnings += "Session Secret not changed"
    }
    
    if ($warnings.Count -gt 0) {
        Write-Host "⚠ Configuration incomplete:" -ForegroundColor Yellow
        foreach ($warning in $warnings) {
            Write-Host "  • $warning" -ForegroundColor Yellow
        }
        Write-Host ""
        Write-Host "Please edit .env file before starting the app" -ForegroundColor Yellow
        Write-Host "See SETUP.md for instructions" -ForegroundColor Cyan
        Write-Host ""
        
        $continue = Read-Host "Do you want to continue anyway? (y/N)"
        if ($continue -ne "y" -and $continue -ne "Y") {
            Write-Host "Setup cancelled. Configure .env and run this script again." -ForegroundColor Yellow
            exit 0
        }
    } else {
        Write-Host "✓ .env file configured" -ForegroundColor Green
    }
} else {
    Write-Host "✗ .env file not found" -ForegroundColor Red
    Write-Host "  Creating .env from template..." -ForegroundColor Yellow
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "✓ .env file created. Please edit it with your credentials." -ForegroundColor Yellow
        exit 0
    } else {
        Write-Host "✗ .env.example not found" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""

# Check if node_modules exists
Write-Host "Checking dependencies..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
    Write-Host "✓ Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "! Dependencies not installed" -ForegroundColor Yellow
    Write-Host "  Installing dependencies..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Dependencies installed successfully" -ForegroundColor Green
    } else {
        Write-Host "✗ Failed to install dependencies" -ForegroundColor Red
        exit 1
    }
}

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "All checks complete!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Ask to start the server
$start = Read-Host "Start the application now? (Y/n)"
if ($start -eq "" -or $start -eq "y" -or $start -eq "Y") {
    Write-Host ""
    Write-Host "Starting server..." -ForegroundColor Cyan
    Write-Host ""
    Write-Host "================================" -ForegroundColor Green
    Write-Host "Application will be available at:" -ForegroundColor Green
    Write-Host "http://localhost:5000" -ForegroundColor Yellow
    Write-Host "================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
    Write-Host ""
    
    npm start
} else {
    Write-Host ""
    Write-Host "To start the application manually, run:" -ForegroundColor Cyan
    Write-Host "  npm start" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Then visit: http://localhost:5000" -ForegroundColor Cyan
}
