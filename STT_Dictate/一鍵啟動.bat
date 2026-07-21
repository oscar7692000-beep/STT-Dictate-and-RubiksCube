@echo off
chcp 65001 >nul
title STT Dictate
echo ========================================
echo   選擇模式:
echo   1. 語音打字機 (背景模式，推薦)
echo   2. 視窗疊加層 (原版模式)
echo ========================================
set /p choice="請選擇 (1 或 2): "
if "%choice%"=="1" goto typedict
if "%choice%"=="2" goto dictate
echo 無效選擇，預設使用語音打字機
goto typedict

:typedict
cd /d "%~dp0_internal"
python -m stt.cli typedict --model small
goto end

:dictate
start "" "%~dp0STT_Dictate.exe" dictate --model small
goto end

:end
