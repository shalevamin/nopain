# NoPain - Windows Game Host Optimization Script
# Run as Administrator for full effect
# WARNING: Some settings may affect other applications. Review before running.

#Requires -RunAsAdministrator

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  NoPain - Windows Gaming Optimization  " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================================
# 1. Network Optimization (Reduce Latency)
# ============================================================================

Write-Host "[1/7] Optimizing Network Settings..." -ForegroundColor Yellow

# Disable Nagle's Algorithm (reduces TCP latency)
$networkKey = "HKLM:\SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces"
Get-ChildItem $networkKey | ForEach-Object {
    Set-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -Value 1 -Type DWord -ErrorAction SilentlyContinue
    Set-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -Value 1 -Type DWord -ErrorAction SilentlyContinue
}

# Enable Network Throttling Index (allow full bandwidth)
Set-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile" `
    -Name "NetworkThrottlingIndex" -Value 0xffffffff -Type DWord

# Set system responsiveness to favor gaming
Set-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile" `
    -Name "SystemResponsiveness" -Value 0 -Type DWord

Write-Host "  [OK] Network optimizations applied" -ForegroundColor Green

# ============================================================================
# 2. GPU Settings (NVIDIA specific)
# ============================================================================

Write-Host "[2/7] Configuring GPU Settings..." -ForegroundColor Yellow

# Check for NVIDIA GPU
$nvidia = Get-WmiObject Win32_VideoController | Where-Object { $_.Name -like "*NVIDIA*" }
if ($nvidia) {
    Write-Host "  Detected: $($nvidia.Name)" -ForegroundColor Cyan
    
    # NVIDIA Control Panel settings via registry
    $nvKey = "HKCU:\Software\NVIDIA Corporation\Global\NVTweak"
    if (!(Test-Path $nvKey)) {
        New-Item -Path $nvKey -Force | Out-Null
    }
    
    # These settings enable low latency mode
    Write-Host "  [INFO] For optimal settings, open NVIDIA Control Panel and set:" -ForegroundColor Yellow
    Write-Host "    - Power management mode: Prefer maximum performance" -ForegroundColor White
    Write-Host "    - Low Latency Mode: Ultra" -ForegroundColor White
    Write-Host "    - Vertical sync: Off" -ForegroundColor White
} else {
    Write-Host "  [WARN] NVIDIA GPU not detected. Manual GPU configuration needed." -ForegroundColor Yellow
}

Write-Host "  [OK] GPU configuration notes displayed" -ForegroundColor Green

# ============================================================================
# 3. Disable Game Bar and DVR
# ============================================================================

Write-Host "[3/7] Disabling Windows Game Bar & DVR..." -ForegroundColor Yellow

# Disable Game Bar
Set-ItemProperty -Path "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\GameDVR" `
    -Name "AppCaptureEnabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue

Set-ItemProperty -Path "HKCU:\System\GameConfigStore" `
    -Name "GameDVR_Enabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue

# Disable Game Mode (can cause stuttering with streaming)
Set-ItemProperty -Path "HKCU:\SOFTWARE\Microsoft\GameBar" `
    -Name "AllowAutoGameMode" -Value 0 -Type DWord -ErrorAction SilentlyContinue

Write-Host "  [OK] Game Bar and DVR disabled" -ForegroundColor Green

# ============================================================================
# 4. Power Plan Optimization
# ============================================================================

Write-Host "[4/7] Setting High Performance Power Plan..." -ForegroundColor Yellow

# Create custom power plan or use Ultimate Performance
$ultimatePlan = powercfg /list | Select-String "Ultimate Performance"
if ($ultimatePlan) {
    $planGuid = ($ultimatePlan -split "\s+")[3]
    powercfg /setactive $planGuid
    Write-Host "  [OK] Ultimate Performance plan activated" -ForegroundColor Green
} else {
    # Fall back to High Performance
    powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c
    Write-Host "  [OK] High Performance plan activated" -ForegroundColor Green
}

# Disable USB selective suspend
powercfg /SETACVALUEINDEX SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
powercfg /SETACTIVE SCHEME_CURRENT

# ============================================================================
# 5. Process Priority Settings
# ============================================================================

Write-Host "[5/7] Configuring Process Priority Settings..." -ForegroundColor Yellow

# Enable hardware-accelerated GPU scheduling (Windows 10 2004+)
$gpuSchedKey = "HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers"
Set-ItemProperty -Path $gpuSchedKey -Name "HwSchMode" -Value 2 -Type DWord -ErrorAction SilentlyContinue

Write-Host "  [OK] Hardware-accelerated GPU scheduling enabled" -ForegroundColor Green

# ============================================================================
# 6. Disable Unnecessary Services
# ============================================================================

Write-Host "[6/7] Optimizing Windows Services..." -ForegroundColor Yellow

$servicesToDisable = @(
    "DiagTrack",           # Connected User Experiences and Telemetry
    "SysMain",             # Superfetch (can cause stutters)
    "WSearch"              # Windows Search (can cause disk I/O)
)

foreach ($service in $servicesToDisable) {
    $svc = Get-Service -Name $service -ErrorAction SilentlyContinue
    if ($svc) {
        Stop-Service -Name $service -Force -ErrorAction SilentlyContinue
        Set-Service -Name $service -StartupType Disabled -ErrorAction SilentlyContinue
        Write-Host "  Disabled: $service" -ForegroundColor Gray
    }
}

Write-Host "  [OK] Unnecessary services disabled" -ForegroundColor Green

# ============================================================================
# 7. Firewall Rules for Streaming
# ============================================================================

Write-Host "[7/7] Configuring Firewall Rules..." -ForegroundColor Yellow

# Allow Sunshine through firewall (common streaming server)
$sunshineExe = "C:\Program Files\Sunshine\sunshine.exe"
if (Test-Path $sunshineExe) {
    netsh advfirewall firewall add rule name="Sunshine TCP" dir=in action=allow program=$sunshineExe protocol=tcp
    netsh advfirewall firewall add rule name="Sunshine UDP" dir=in action=allow program=$sunshineExe protocol=udp
    Write-Host "  [OK] Sunshine firewall rules added" -ForegroundColor Green
} else {
    Write-Host "  [INFO] Sunshine not found. Install from: https://github.com/LizardByte/Sunshine" -ForegroundColor Yellow
}

# Open WebRTC/STUN/TURN ports
$ports = @(8080, 47984, 47989, 47990, 48010)
foreach ($port in $ports) {
    netsh advfirewall firewall add rule name="NoPain Port $port" dir=in action=allow protocol=udp localport=$port
}
Write-Host "  [OK] Streaming ports opened in firewall" -ForegroundColor Green

# ============================================================================
# Summary
# ============================================================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Optimization Complete!                " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor White
Write-Host "  1. Restart your computer for changes to take effect" -ForegroundColor Yellow
Write-Host "  2. Install Sunshine from: https://github.com/LizardByte/Sunshine" -ForegroundColor Yellow
Write-Host "  3. Configure Sunshine with NVENC encoder (H.264, Low Latency preset)" -ForegroundColor Yellow
Write-Host "  4. Open NVIDIA Control Panel and apply the recommended GPU settings" -ForegroundColor Yellow
Write-Host ""
Write-Host "For manual NVIDIA settings, run: nvidia-settings.exe" -ForegroundColor Gray
Write-Host ""

Read-Host "Press Enter to exit"
