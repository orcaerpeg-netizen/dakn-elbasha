@echo off
title Install Xprinter XP-370B Official TSPL2 Driver
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Administrator permissions to install Xprinter XP-370B driver...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo ========================================================
echo   Installing Xprinter XP-370B (TSPL2 WHQL Driver)
echo ========================================================

set "DRV_DIR=%TEMP%\xprinter_xp370b_drv"
set "ZIP_FILE=%TEMP%\Xprinter_XP370B_TSPL_Driver.zip"
if exist "%DRV_DIR%" rmdir /s /q "%DRV_DIR%"
mkdir "%DRV_DIR%"

if exist "%~dp0..\drivers\Xprinter_XP370B_TSPL_Driver.zip" (
    copy /Y "%~dp0..\drivers\Xprinter_XP370B_TSPL_Driver.zip" "%ZIP_FILE%" >nul
) else (
    echo Downloading official driver package from active server...
    set "DRV_URL=%~1"
    if "%DRV_URL%"=="" set "DRV_URL=https://hammamelbasha.com/drivers/Xprinter_XP370B_TSPL_Driver.zip"
    powershell -NoProfile -Command "Invoke-WebRequest -Uri '%DRV_URL%' -OutFile '%ZIP_FILE%'"
)

powershell -NoProfile -Command "Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%DRV_DIR%' -Force"
pnputil /add-driver "%DRV_DIR%\x2prtv6.inf" /install

powershell -NoProfile -Command "$oemInf = Get-ChildItem 'C:\Windows\INF\oem*.inf' | Where-Object { (Get-Content $_.FullName -Raw -ErrorAction SilentlyContinue) -match 'x2prtdrv6' } | Select-Object -First 1 -ExpandProperty FullName; if ($oemInf) { Add-PrinterDriver -Name 'Xprinter XP-D8' -InfPath $oemInf -ErrorAction SilentlyContinue }; $port = (Get-PrinterPort | Where-Object { $_.Description -match '370' -or $_.Name -eq 'USB005' } | Select-Object -First 1 -ExpandProperty Name); if (-not $port) { $port = 'USB005' }; Remove-Printer -Name 'Xprinter XP-370BM' -ErrorAction SilentlyContinue; Remove-Printer -Name 'Xprinter XP-370B' -ErrorAction SilentlyContinue; Add-Printer -Name 'Xprinter XP-370B' -DriverName 'Xprinter XP-D8' -PortName $port; Get-Printer -Name 'Xprinter XP-370B' | Format-Table Name, DriverName, PortName, PrinterStatus"

echo Printing Test Label/Receipt via Xprinter XP-370B...
powershell -NoProfile -Command "Add-Type -AssemblyName System.Drawing; $d = New-Object System.Drawing.Printing.PrintDocument; $d.PrinterSettings.PrinterName = 'Xprinter XP-370B'; $d.add_PrintPage({ param($s,$e) $f = New-Object System.Drawing.Font('Arial',12,[System.Drawing.FontStyle]::Bold); $e.Graphics.DrawString('DAKN EL BASHA - XP-370B OK', $f, [System.Drawing.Brushes]::Black, 10, 10) }); $d.Print()"

echo.
echo DONE! Xprinter XP-370B is now installed and ready on Windows!
pause