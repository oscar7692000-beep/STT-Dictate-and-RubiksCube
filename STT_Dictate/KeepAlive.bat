@echo off
title STT Dictate Menu
echo ========================================
echo   Select Mode:
echo   1. Background Voice Typer (Direct Paste)
echo   2. Floating GUI Overlay (Visual Window)
echo ========================================
set /p choice="Enter Choice (1 or 2): "
if "%choice%"=="1" goto typedict
if "%choice%"=="2" goto dictate
echo Invalid choice, defaulting to Floating GUI...
goto dictate

:typedict
start "" "%~dp0STT_Dictate.exe" typedict --model base
goto end

:dictate
start "" "%~dp0STT_Dictate.exe" dictate --model medium
goto end

:end
