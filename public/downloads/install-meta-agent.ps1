# بوت sud-ai للقنوات (فيسبوك/ماسنجر/إنستجرام) — مثبّت بنقرة واحدة.
# التشغيل (من Command Prompt أو PowerShell):
#   powershell -ExecutionPolicy Bypass -Command "iwr https://sud-ai.onrender.com/downloads/install-meta-agent.ps1 -OutFile $env:TEMP\sudai-install.ps1; & $env:TEMP\sudai-install.ps1"
$ErrorActionPreference = 'Stop'

# عشان العربي يظهر صح في نافذة الأوامر.
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { chcp 65001 > $null } catch {}

# ما بنستخدم param هنا: الملف بيتشغّل بـ iex، وبلوك param بيكسر التشغيل بالطريقة دي.
$Server = 'https://sud-ai.onrender.com'
$Token = "$env:SUDAI_TOKEN"
$nodeVersion = 'v20.18.1'
$dest = Join-Path $env:LOCALAPPDATA 'SudAIMetaAgent'

Write-Host ''
Write-Host '  ============================================'
Write-Host '   sud-ai bot: Facebook / Messenger / Instagram'
Write-Host '  ============================================'
Write-Host ''

if (-not $Token) {
  Write-Host 'Get the token from the app: Settings -> MCP -> Token.'
  $Token = Read-Host 'Paste the token here'
}
$Token = ("$Token").Trim()
if (-not $Token) { throw 'Token is required. Cannot continue.' }

# ١) ملفات البوت
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$zip = Join-Path $env:TEMP 'sudai-meta-agent.zip'
Write-Host 'Downloading bot files...'
Invoke-WebRequest -Uri "$Server/downloads/meta-agent.zip" -OutFile $zip -UseBasicParsing
Expand-Archive -Path $zip -DestinationPath $dest -Force

# ٢) Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $nodeExe = $nodeCmd.Source
  Write-Host 'Node.js found on this PC.'
} else {
  $runtimeRoot = Join-Path $dest 'runtime'
  $nodeExe = $null
  if (Test-Path $runtimeRoot) {
    $nodeExe = Get-ChildItem $runtimeRoot -Recurse -Filter node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
  }
  if (-not $nodeExe) {
    $nodeZip = Join-Path $env:TEMP 'sudai-node-win.zip'
    Write-Host 'Downloading Node.js (one time)...'
    Invoke-WebRequest -Uri "https://nodejs.org/dist/$nodeVersion/node-$nodeVersion-win-x64.zip" -OutFile $nodeZip -UseBasicParsing
    Expand-Archive -Path $nodeZip -DestinationPath $runtimeRoot -Force
    $nodeExe = Get-ChildItem $runtimeRoot -Recurse -Filter node.exe | Select-Object -First 1 -ExpandProperty FullName
  }
}
$nodeDir = Split-Path $nodeExe
$env:Path = "$nodeDir;$env:Path"
$npmCmd = Join-Path $nodeDir 'npm.cmd'
$npxCmd = Join-Path $nodeDir 'npx.cmd'

# ٣) المكتبات والمتصفح
Push-Location $dest
try {
  $playwrightDir = Join-Path $dest 'node_modules\playwright'
  if (-not (Test-Path $playwrightDir)) {
    Write-Host 'Installing packages (about two minutes)...'
    $npmLog = Join-Path $dest 'npm-install.log'
    & $npmCmd install --no-audit --no-fund 2>&1 | Tee-Object -FilePath $npmLog
    if ($LASTEXITCODE -ne 0) {
      Write-Host ''
      Write-Host 'First try failed. Trying the official npm registry...'
      & $npmCmd install --no-audit --no-fund --registry https://registry.npmjs.org/ 2>&1 | Tee-Object -FilePath $npmLog -Append
    }
    if ($LASTEXITCODE -ne 0) {
      Write-Host ''
      Write-Host 'npm install failed. Last lines of the log:'
      Get-Content $npmLog -Tail 25 | ForEach-Object { Write-Host "  $_" }
      Write-Host ""
      Write-Host "Full log: $npmLog"
      throw 'Package install failed. Check internet, then run the command again.'
    }
  }
  # بنستخدم Edge أو Chrome المثبّت على الجهاز، عشان ما ننزل 300 ميجا.
  $browserChannel = ''
  $edge = @(
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  $chrome = @(
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe')
  ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

  if ($edge) {
    $browserChannel = 'msedge'
    Write-Host "Using installed Microsoft Edge: $edge"
  } elseif ($chrome) {
    $browserChannel = 'chrome'
    Write-Host "Using installed Google Chrome: $chrome"
  } else {
    $browserDir = Join-Path $env:LOCALAPPDATA 'ms-playwright'
    if (-not (Test-Path $browserDir)) {
      Write-Host 'No Edge or Chrome found. Downloading the browser (may take a while)...'
      & $npxCmd playwright install chromium
    }
  }

  # ٤) الإعدادات
  $config = @{
    serverUrl = $Server
    token = $Token
    pollMs = 5000
    replyDelayMs = 2000
    typingDelayMs = 1200
    headed = $true
    browserChannel = $browserChannel
    channels = @{
      messenger = @{ enabled = $true; url = 'https://www.messenger.com/' }
      instagram = @{ enabled = $true; url = 'https://www.instagram.com/direct/inbox/' }
    }
  }
  $configJson = $config | ConvertTo-Json -Depth 5
  [System.IO.File]::WriteAllText((Join-Path $dest 'config.json'), $configJson, (New-Object System.Text.UTF8Encoding($false)))

  Write-Host ''
  Write-Host 'Install finished. Starting the bot...'
  Write-Host 'Windows will open: sign in to Messenger and Instagram.'
  Write-Host ''
  Start-Process -FilePath $nodeExe -ArgumentList 'index.mjs' -WorkingDirectory $dest
} finally {
  Pop-Location
}

Write-Host "Folder: $dest"
Write-Host 'Next time: run "run-bot.bat" in the same folder.'
