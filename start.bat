@echo off
title GitHub Automation Setup
color 0A

echo ================================
echo GitHub Automation ^& Alert Setup
echo ================================
echo.

REM Check if .env exists
if not exist .env (
    echo [!] .env file not found
    echo [i] Creating from template...
    if exist .env.example (
        copy .env.example .env >nul
        echo [√] .env created! Please edit it with your credentials.
        echo.
        echo Press any key to open .env in notepad...
        pause >nul
        notepad .env
        echo.
        echo After saving .env, run this script again.
        pause
        exit
    ) else (
        echo [X] .env.example not found!
        pause
        exit
    )
)

REM Check if node_modules exists
if not exist node_modules (
    echo [!] Dependencies not installed
    echo [i] Installing dependencies...
    call npm install
    echo.
)

echo ================================
echo Starting Application
echo ================================
echo.
echo [√] Application will start at:
echo    http://localhost:5000
echo.
echo [i] Press Ctrl+C to stop the server
echo.

call npm start

pause
