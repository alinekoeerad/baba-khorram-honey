@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================================
echo  در حال اجرای وب‌سایت عسل باباخُرم...
echo  آدرس سایت: http://localhost:3000
echo  برای خروج کلیدهای Ctrl + C را فشار دهید.
echo ========================================================
echo.
start "" cmd /c "timeout /t 4 /nobreak >nul & start http://localhost:3000"
call pnpm run dev
pause
