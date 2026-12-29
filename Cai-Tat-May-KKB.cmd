@echo off
setlocal
title Cai tat may tu dong - KKB
set "THUMUC=%LOCALAPPDATA%\KKB"
set "TEP=%THUMUC%\tatmay.ps1"
set "KHOA=HKCU\Software\Classes\kkb-tatmay"

:MENU
cls
echo ==================================================
echo   KKB - KHOA KHAM BENH LANG GIANG
echo   Cho phep KKB tat may sau khi chay xong
echo ==================================================
echo.
echo   1. Cai dat tren may nay
echo   2. Go cai dat
echo   3. HUY lenh tat may dang dem nguoc
echo   4. Thoat
echo.
set "CHON="
set /p "CHON=Chon 1, 2, 3 hoac 4 roi bam Enter: "
if "%CHON%"=="1" goto CAI
if "%CHON%"=="2" goto GO
if "%CHON%"=="3" goto HUY
if "%CHON%"=="4" exit /b 0
goto MENU

:CAI
if not exist "%THUMUC%" mkdir "%THUMUC%"
> "%TEP%" echo param([string]$u = '')
>>"%TEP%" echo # KKB: chi nhan dung 3 lenh, lenh khac bo qua
>>"%TEP%" echo $v = $u.Trim().ToLowerInvariant()
>>"%TEP%" echo if ($v -eq 'kkb-tatmay:tat') { shutdown.exe /s /t 120 /c 'KKB da chay xong. May se tat sau 2 phut. Muon huy: bam HUY TAT MAY tren KKB.' }
>>"%TEP%" echo elseif ($v -eq 'kkb-tatmay:huy') { shutdown.exe /a }
>>"%TEP%" echo elseif ($v -eq 'kkb-tatmay:thu') { $w = New-Object -ComObject WScript.Shell; $null = $w.Popup('KKB: da cai dung. May nay tu tat duoc sau khi KKB chay xong. (Day la lenh thu, khong tat may)', 30, 'KKB', 64) }
if not exist "%TEP%" goto LOI
reg add "%KHOA%" /ve /d "URL:KKB tat may" /f >nul || goto LOI
reg add "%KHOA%" /v "URL Protocol" /d "" /f >nul || goto LOI
reg add "%KHOA%\shell\open\command" /ve /d "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"%TEP%\" \"%%1\"" /f >nul || goto LOI
echo.
echo   DA CAI XONG.
echo   Buoc tiep: mo KKB, bam nut dong ho Tu dong, bam "Thu lenh tat may".
echo   Chrome hoi thi tick "Luon cho phep" roi bam Mo.
echo.
pause
goto MENU

:GO
reg delete "%KHOA%" /f >nul 2>&1
if exist "%TEP%" del /q "%TEP%"
if exist "%THUMUC%" rmdir "%THUMUC%" 2>nul
echo.
echo   Da go. KKB khong tat duoc may nay nua.
echo.
pause
goto MENU

:HUY
echo.
shutdown /a && echo   Da huy lenh tat may. || echo   Khong co lenh tat may nao dang cho.
echo.
pause
goto MENU

:LOI
echo.
echo   KHONG CAI DUOC. May co the bi chan quyen, nho bo phan CNTT giup.
echo.
pause
goto MENU
