@echo off
chcp 65001 >nul
title 語音打字機 (VoiceDictate)
cd /d "%~dp0_internal"

echo =======================================================
echo   語音打字機 (VoiceDictate)
echo   全域熱鍵: Ctrl+Shift+S
echo =======================================================
echo.

python -m stt.cli typedict --model small

echo.
echo 程式已結束。
pause
