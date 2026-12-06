import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const envOrigin = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const proto = req.headers.get("x-forwarded-proto") || "https";
  const cleanOrigin = envOrigin || (host ? `${proto}://${host}`.replace(/\/+$/, "") : "http://localhost:3000");

  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ws = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$programs = [Environment]::GetFolderPath('Programs')

Write-Host "[1/4] Fixing Windows 11 Default Printer lock (disable Microsoft Print to PDF hijack)..." -ForegroundColor Cyan
try {
    $winRegPath = "HKCU:\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Windows"
    if (-not (Test-Path $winRegPath)) { New-Item -Path $winRegPath -Force | Out-Null }
    Set-ItemProperty -Path $winRegPath -Name "LegacyDefaultPrinterMode" -Value 1 -Type DWord -Force
} catch {}

try {
    $sp = Get-Service -Name "Spooler"
    if ($sp -and $sp.Status -ne "Running") { Start-Service -Name "Spooler" }
} catch {}

Write-Host "[2/4] Scanning installed Windows printers for Xprinter / 80mm Thermal..." -ForegroundColor Cyan
$allPrinters = @(Get-CimInstance Win32_Printer)
$thermalReceipt = $allPrinters | Where-Object {
    (($_.Name -match '(?i)xprinter|xp-80|xp80|pos-80|pos80|xp-58|80mm|receipt|thermal|rongta|epson|star|citizen') -or
     ($_.DriverName -match '(?i)xprinter|xp-80|xp80|pos-80|pos80|80mm|receipt|thermal|rongta|epson')) -and
    ($_.Name -notmatch '(?i)370|barcode|label|pdf|xps|onenote|fax')
} | Select-Object -First 1

if (-not $thermalReceipt) {
    $thermalReceipt = $allPrinters | Where-Object {
        ($_.Name -match '(?i)xprinter|xp-|pos|thermal|receipt') -and
        ($_.Name -notmatch '(?i)pdf|xps|onenote|fax')
    } | Select-Object -First 1
}

$hasThermalDriver = $false
if ($thermalReceipt) {
    $hasThermalDriver = $true
    try {
        Invoke-CimMethod -InputObject $thermalReceipt -MethodName SetDefaultPrinter | Out-Null
    } catch {}
    try {
        Start-Process -FilePath "rundll32.exe" -ArgumentList "printui.dll,PrintUIEntry /y /n \`"$($thermalReceipt.Name)\`"" -Wait -NoNewWindow
    } catch {}
    Write-Host "  [OK] Default printer locked to: $($thermalReceipt.Name) (Port: $($thermalReceipt.PortName))" -ForegroundColor Green
} else {
    Write-Host "  [WARN] No Xprinter / 80mm thermal driver found yet on this PC!" -ForegroundColor Yellow
    Write-Host "  Available Windows printers:" -ForegroundColor Gray
    foreach ($pr in $allPrinters) {
        Write-Host "    - $($pr.Name)" -ForegroundColor Gray
    }
    $drvDir = Join-Path $desktop "Xprinter-80mm-Driver"
    if (-not (Test-Path $drvDir)) { New-Item -ItemType Directory -Force -Path $drvDir | Out-Null }
    $drvZip = Join-Path $drvDir "Xprinter_POS80_Windows_Driver.zip"
    Write-Host "  Downloading Xprinter POS-80 driver package to Desktop\\Xprinter-80mm-Driver..." -ForegroundColor Cyan
    try {
        Invoke-WebRequest -Uri "${cleanOrigin}/drivers/Xprinter_POS80_Windows_Driver.zip" -OutFile $drvZip -UseBasicParsing -TimeoutSec 25
        Expand-Archive -Path $drvZip -DestinationPath $drvDir -Force
        Write-Host "  [OK] Driver extracted to: $drvDir" -ForegroundColor Green
        Start-Process "explorer.exe" -ArgumentList $drvDir
    } catch {
        Write-Host "  [!] Could not auto-download driver zip; open Printer Diagnostics inside POS." -ForegroundColor Red
    }
}

Write-Host "[3/4] Locating Chrome / Edge browser..." -ForegroundColor Cyan
$browser = ''
$paths = @(
    "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
    "\${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe",
    "\${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe",
    "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"
)
foreach ($pth in $paths) {
    if (Test-Path $pth) { $browser = $pth; break }
}

$dirApp = Join-Path $env:LOCALAPPDATA "DaknElBashaStandalone"
if (-not (Test-Path $dirApp)) { New-Item -ItemType Directory -Force -Path $dirApp | Out-Null }
$icoApp = Join-Path $dirApp "basha.ico"
try {
    Invoke-WebRequest -Uri "${cleanOrigin}/basha.ico" -OutFile $icoApp -UseBasicParsing -TimeoutSec 5
} catch {
    try { Invoke-WebRequest -Uri "${cleanOrigin}/favicon.ico" -OutFile $icoApp -UseBasicParsing -TimeoutSec 5 } catch {}
}

$posProfileDir = Join-Path $dirApp "PosProfile"
if (-not (Test-Path $posProfileDir)) { New-Item -ItemType Directory -Force -Path $posProfileDir | Out-Null }

# Clear Chrome/Edge sticky Microsoft Print to PDF preference if cached
try {
    $prefFile = Join-Path $posProfileDir "Default\\Preferences"
    if (Test-Path $prefFile) {
        $prefJson = Get-Content -Path $prefFile -Raw | ConvertFrom-Json
        if ($prefJson.printing) {
            $prefJson.PSObject.Properties.Remove("printing")
            $prefJson | ConvertTo-Json -Depth 16 -Compress | Set-Content -Path $prefFile -Encoding UTF8
        }
    }
} catch {}

Write-Host "[4/4] Creating Desktop & Start Menu shortcuts..." -ForegroundColor Cyan
$apps = @(
    @{ name = "Dakn El Basha VIP.lnk"; url = "${cleanOrigin}/"; desc = "Dakn El Basha VIP Salon & Spa"; args = "" },
    @{ name = "Dakn El Basha POS.lnk"; url = "${cleanOrigin}/pos"; desc = "Cashier POS (Normal Print Preview)"; args = " --user-data-dir=\`"$posProfileDir\`"" },
    @{ name = "Dakn El Basha POS (Direct Print).lnk"; url = "${cleanOrigin}/pos"; desc = "Cashier POS with Silent Instant 80mm Printing"; args = " --kiosk-printing --user-data-dir=\`"$posProfileDir\`"" },
    @{ name = "Dakn El Basha Admin.lnk"; url = "${cleanOrigin}/login"; desc = "Dakn El Basha Admin"; args = " --user-data-dir=\`"$posProfileDir\`"" },
    @{ name = "Dakn El Basha Coordinator.lnk"; url = "${cleanOrigin}/coordinator"; desc = "Dakn El Basha Coordinator"; args = " --user-data-dir=\`"$posProfileDir\`"" }
)

foreach ($app in $apps) {
    foreach ($folder in @($desktop, $programs)) {
        $p = Join-Path $folder $app.name
        $sc = $ws.CreateShortcut($p)
        if ($browser) {
            $sc.TargetPath = $browser
            $sc.Arguments = "--app=" + $app.url + " --start-maximized" + $app.args
        } else {
            $sc.TargetPath = $app.url
        }
        if (Test-Path $icoApp) { $sc.IconLocation = "$icoApp,0" }
        $sc.Description = $app.desc
        $sc.Save()
    }
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Yellow
if ($hasThermalDriver) {
    Write-Host "  [OK] Xprinter Default Printer Locked + Silent Print Ready!" -ForegroundColor Green
} else {
    Write-Host "  [NEXT STEP] Install the Xprinter driver opened on your Desktop," -ForegroundColor Yellow
    Write-Host "  then re-run this tool or set Xprinter as Default in Windows!" -ForegroundColor Yellow
}
Write-Host "==========================================================" -ForegroundColor Yellow
Write-Host ""

if ($browser) {
    if ($hasThermalDriver) {
        Start-Process $browser -ArgumentList ("--app=${cleanOrigin}/pos --start-maximized --kiosk-printing --user-data-dir=\`"$posProfileDir\`"")
    } else {
        Start-Process "ms-settings:printers"
        Start-Process $browser -ArgumentList ("--app=${cleanOrigin}/pos --start-maximized --user-data-dir=\`"$posProfileDir\`"")
    }
}
`;

  const encoded = Buffer.from(psScript, "utf16le").toString("base64");

  const batContent = [
    "@echo off",
    "chcp 65001 >nul",
    "title Dakn El Basha VIP - Desktop Installer",
    "color 0E",
    "cls",
    "echo ==============================================================================",
    "echo           مجموعة صالونات وسبا الباشا VIP (دقن الباشا ^& حمام الباشا)",
    "echo             تثبيت تطبيق سطح المكتب المستقل (Windows Standalone App)",
    "echo ==============================================================================",
    "echo.",
    "echo  جاري تجهيز الأيقونة عالية الدقة وتثبيت التطبيق على سطح المكتب...",
    "echo.",
    `powershell.exe -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${encoded}`,
    "echo.",
    "echo ==============================================================================",
    "echo        مبروك! تم تثبيت تطبيق الباشا المستقل بنجاح على سطح المكتب.",
    "echo ==============================================================================",
    "echo.",
    "timeout /t 3 >nul",
    "exit /b 0",
  ].join("\r\n");

  return new NextResponse(batContent, {
    headers: {
      "Content-Type": "application/octet-stream; charset=utf-8",
      "Content-Disposition": 'attachment; filename="Install-DaknElBasha.bat"',
      "Cache-Control": "no-store, must-revalidate",
    },
  });
}
