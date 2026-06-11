$ErrorActionPreference = 'Continue'
Write-Host "Starting backend npm install..."
Set-Location "e:\dev\workSpace\soloCoder\c83"
& E:\dev\nodejs\npm.cmd install --no-audit --no-fund 2>&1 | Tee-Object -FilePath "install_backend.log"
Write-Host "Backend install done. Exit code: $LASTEXITCODE"

Write-Host "Starting frontend npm install..."
Set-Location "e:\dev\workSpace\soloCoder\c83\client"
& E:\dev\nodejs\npm.cmd install --no-audit --no-fund 2>&1 | Tee-Object -FilePath "install_frontend.log"
Write-Host "Frontend install done. Exit code: $LASTEXITCODE"
