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
Write-Host '   بوت sud-ai: فيسبوك وماسنجر وإنستجرام'
Write-Host '  ============================================'
Write-Host ''

if (-not $Token) {
  Write-Host 'خذ التوكن من التطبيق: الإعدادات ← MCP ← التوكن.'
  $Token = Read-Host 'الصق التوكن هنا'
}
$Token = ("$Token").Trim()
if (-not $Token) { throw 'التوكن مطلوب. ما نقدر نكمل.' }

# ١) ملفات البوت
New-Item -ItemType Directory -Force -Path $dest | Out-Null
$zip = Join-Path $env:TEMP 'sudai-meta-agent.zip'
Write-Host 'بننزّل ملفات البوت...'
Invoke-WebRequest -Uri "$Server/downloads/meta-agent.zip" -OutFile $zip -UseBasicParsing
Expand-Archive -Path $zip -DestinationPath $dest -Force

# ٢) Node.js
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $nodeExe = $nodeCmd.Source
  Write-Host 'Node.js موجود على الجهاز.'
} else {
  $runtimeRoot = Join-Path $dest 'runtime'
  $nodeExe = $null
  if (Test-Path $runtimeRoot) {
    $nodeExe = Get-ChildItem $runtimeRoot -Recurse -Filter node.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
  }
  if (-not $nodeExe) {
    $nodeZip = Join-Path $env:TEMP 'sudai-node-win.zip'
    Write-Host 'بننزّل Node.js (مرة واحدة)...'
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
  if (-not (Test-Path (Join-Path $dest 'node_modules'))) {
    Write-Host 'بننصّب المكتبات (ممكن ياخد دقيقتين)...'
    & $npmCmd install --silent
    if ($LASTEXITCODE -ne 0) { throw 'فشل تنصيب المكتبات. تأكد من الإنترنت وجرّب تاني.' }
  }
  $browserDir = Join-Path $env:LOCALAPPDATA 'ms-playwright'
  if (-not (Test-Path $browserDir)) {
    Write-Host 'بننزّل المتصفح اللي البوت بيستخدمه (ممكن ياخد شوية)...'
    & $npxCmd playwright install chromium
  }

  # ٤) الإعدادات
  $config = @{
    serverUrl = $Server
    token = $Token
    pollMs = 5000
    replyDelayMs = 2000
    typingDelayMs = 1200
    headed = $true
    channels = @{
      messenger = @{ enabled = $true; url = 'https://www.messenger.com/' }
      instagram = @{ enabled = $true; url = 'https://www.instagram.com/direct/inbox/' }
    }
  }
  $config | ConvertTo-Json -Depth 5 | Set-Content -Path (Join-Path $dest 'config.json') -Encoding UTF8

  Write-Host ''
  Write-Host 'خلص التنصيب. بنشغّل البوت...'
  Write-Host 'أول مرة بتفتح نوافذ: سجّل دخولك في ماسنجر وإنستجرام.'
  Write-Host ''
  Start-Process -FilePath $nodeExe -ArgumentList 'index.mjs' -WorkingDirectory $dest
} finally {
  Pop-Location
}

Write-Host "المجلد: $dest"
Write-Host 'كل مرة بعد كدا: دوس على «تشغيل البوت.bat» اللي في نفس المجلد.'
