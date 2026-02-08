# NoPain - Sunshine Setup Helper
# Configures Sunshine streaming server for optimal cloud gaming

#Requires -RunAsAdministrator

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  NoPain - Sunshine Setup Helper        " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ============================================================================
# Check if Sunshine is installed
# ============================================================================

$sunshineExe = "C:\Program Files\Sunshine\sunshine.exe"
$sunshineConfig = "$env:USERPROFILE\.config\sunshine\sunshine.conf"

if (!(Test-Path $sunshineExe)) {
    Write-Host "[ERROR] Sunshine is not installed!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Please download and install Sunshine from:" -ForegroundColor Yellow
    Write-Host "  https://github.com/LizardByte/Sunshine/releases" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "After installation, run this script again." -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "[OK] Sunshine found at: $sunshineExe" -ForegroundColor Green
Write-Host ""

# ============================================================================
# Create optimized configuration
# ============================================================================

Write-Host "Creating optimized Sunshine configuration..." -ForegroundColor Yellow

$configDir = Split-Path $sunshineConfig
if (!(Test-Path $configDir)) {
    New-Item -Path $configDir -ItemType Directory -Force | Out-Null
}

$optimizedConfig = @"
# NoPain Optimized Sunshine Configuration
# Generated: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")

# ============================================================================
# Encoder Settings (NVENC - Low Latency)
# ============================================================================
encoder = nvenc
nvenc_preset = p1
nvenc_tune = ull  # Ultra Low Latency
nvenc_rc = cbr   # Constant Bitrate for consistent quality

# ============================================================================
# Video Settings
# ============================================================================
min_fps_factor = 1
fps = 60
resolutions = [
    1920x1080,
    1280x720,
    2560x1440
]

# Bitrate (kbps) - adjust based on network
min_bitrate = 5000
max_bitrate = 50000

# Frame pacing
frame_queue_max = 1

# ============================================================================
# Audio Settings
# ============================================================================
audio_sink = 
audio_mode = 1

# ============================================================================
# Input Settings
# ============================================================================
gamepad_type = auto
keyboard_enabled = true
mouse_enabled = true

# Virtual gamepad (for clients without physical controllers)
virtual_gamepad_enabled = true

# ============================================================================
# Network Settings
# ============================================================================
port = 47989
pkey = 

# Origin hostname (leave empty for auto)
origin_hostname =

# STUN server for NAT traversal
stun_server = stun.l.google.com:19302

# ============================================================================
# Security
# ============================================================================
# Generate a unique key on first run
# PIN code will be required for first-time pairing

"@

# Backup existing config if it exists
if (Test-Path $sunshineConfig) {
    $backupPath = "$sunshineConfig.backup.$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item $sunshineConfig $backupPath
    Write-Host "  Backed up existing config to: $backupPath" -ForegroundColor Gray
}

$optimizedConfig | Out-File -FilePath $sunshineConfig -Encoding UTF8 -Force
Write-Host "[OK] Configuration saved to: $sunshineConfig" -ForegroundColor Green

# ============================================================================
# Add Sunshine to Windows startup
# ============================================================================

Write-Host ""
Write-Host "Configuring Sunshine to start with Windows..." -ForegroundColor Yellow

$startupPath = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\Sunshine.lnk"
$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut($startupPath)
$Shortcut.TargetPath = $sunshineExe
$Shortcut.WorkingDirectory = Split-Path $sunshineExe
$Shortcut.Save()

Write-Host "[OK] Sunshine added to startup" -ForegroundColor Green

# ============================================================================
# Summary
# ============================================================================

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Setup Complete!                       " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Configuration Applied:" -ForegroundColor White
Write-Host "  - NVENC encoder with Ultra Low Latency preset" -ForegroundColor Gray
Write-Host "  - 60 FPS target with adaptive bitrate" -ForegroundColor Gray
Write-Host "  - Virtual gamepad enabled" -ForegroundColor Gray
Write-Host "  - Auto-start with Windows" -ForegroundColor Gray
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "  1. Start Sunshine: Start-Service sunshine OR run the exe" -ForegroundColor White
Write-Host "  2. Open web interface: https://localhost:47990" -ForegroundColor White
Write-Host "  3. Set a username/password on first access" -ForegroundColor White
Write-Host "  4. Add your games via the web interface" -ForegroundColor White
Write-Host ""
Write-Host "Connection Info:" -ForegroundColor Yellow
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike "*Loopback*" -and $_.IPAddress -notlike "169.*" } | Select-Object -First 1).IPAddress
Write-Host "  Local IP: $ip" -ForegroundColor Cyan
Write-Host "  Port: 47989 (streaming), 47990 (web UI)" -ForegroundColor Cyan
Write-Host ""

# Start Sunshine
$startChoice = Read-Host "Start Sunshine now? (Y/n)"
if ($startChoice -ne 'n' -and $startChoice -ne 'N') {
    Start-Process $sunshineExe
    Write-Host ""
    Write-Host "[OK] Sunshine started! Open https://localhost:47990 to configure." -ForegroundColor Green
}

Write-Host ""
Read-Host "Press Enter to exit"
