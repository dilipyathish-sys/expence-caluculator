@echo off
title Monthly Expenditure Tracker
echo Starting Monthly Expenditure Tracker...
where java >nul 2>&1
if errorlevel 1 (
  echo Java 17 or newer was not found. Please install JDK 17 from https://adoptium.net/
  pause
  exit /b 1
)
where mvn >nul 2>&1
if errorlevel 1 (
  echo Maven was not found. Open this folder in IntelliJ IDEA or Eclipse and click Run on MonthlyExpenditureTrackerApplication.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 8 /nobreak >nul && start http://localhost:8080"
mvn spring-boot:run
pause
