@echo off
chcp 65001 >nul
title بوت sud-ai — فيسبوك وماسنجر وإنستجرام
cd /d "%~dp0"
echo.
echo  ============================================
echo   بوت sud-ai للقنوات
echo  ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  Node.js ما منصب على الجهاز.
  echo  بنفتح لك صفحة التنزيل. نزّل النسخة LTS، ثبّتها، وبعدها شغّل الملف دا تاني.
  start "" "https://nodejs.org/ar/download"
  echo.
  pause
  exit /b 1
)

if not exist "config.json" (
  copy "config.example.json" "config.json" >nul
  echo  ملف الإعدادات اتفتح. حط التوكن من التطبيق: الإعدادات - MCP
  echo  وبعد ما تحفظ، اقفل المفكرة عشان نكمل.
  start /wait notepad "config.json"
)

if not exist "node_modules" (
  echo  بننصب المكتبات أول مرة... ممكن ياخد دقيقتين.
  call npm install --silent
  if errorlevel 1 (
    echo  فشل تنصيب المكتبات. تأكد من الاتصال بالإنترنت.
    pause
    exit /b 1
  )
)

if not exist "%LOCALAPPDATA%\ms-playwright" (
  echo  بننزل متصفح كروم اللي البوت بيستخدمه... ممكن ياخد شوية.
  call npx playwright install chromium
)

echo.
echo  بنشغل البوت. أول مرة سجّل دخولك في النوافذ اللي بتفتح.
echo  لو قفلت النافذة دي، البوت بيقف.
echo.
call npm start
pause
