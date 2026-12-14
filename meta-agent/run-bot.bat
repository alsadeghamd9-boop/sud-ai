@echo off
chcp 65001 >nul
title sud-ai bot: Facebook / Messenger / Instagram
cd /d "%~dp0"
echo.
echo  Starting the sud-ai bot. Keep this window open.
echo.
call npm start
pause
