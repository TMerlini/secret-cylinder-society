# Start both frontend and backend servers
Write-Host "Starting Zylla NFT Wrapper Development Servers..." -ForegroundColor Cyan
Write-Host ""

# Load environment variables from backend/.env if it exists
$envFile = Join-Path $PSScriptRoot "backend\.env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
            $key = $matches[1].Trim()
            $value = $matches[2].Trim()
            [Environment]::SetEnvironmentVariable($key, $value, "Process")
        }
    }
}

# Start backend in background
Write-Host "Starting backend server on port 3001..." -ForegroundColor Yellow
$backendScript = @"
cd '$PSScriptRoot\backend'
`$env:PATH = 'C:\Program Files\nodejs;' + `$env:PATH
node server.js
"@
Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendScript

# Wait a bit for backend to start
Start-Sleep -Seconds 3

# Start frontend in background  
Write-Host "Starting frontend server on port 3000..." -ForegroundColor Yellow
$frontendScript = @"
cd '$PSScriptRoot\frontend'
`$env:PATH = 'C:\Program Files\nodejs;' + `$env:PATH
npm run dev
"@
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendScript

Write-Host ""
Write-Host "Both servers are starting in separate windows." -ForegroundColor Green
Write-Host "Frontend: http://localhost:3000" -ForegroundColor Cyan
Write-Host "Backend: http://localhost:3001" -ForegroundColor Cyan
Write-Host ""
Write-Host "Servers will run in separate windows. Close those windows to stop servers." -ForegroundColor Yellow
Write-Host ""
Write-Host "Press any key to exit this script (servers will keep running)..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

