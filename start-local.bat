@echo off
setlocal
if not exist "%~dp0quiz-buzzer.html" (
  echo Missing quiz-buzzer.html. Extract the whole archive or run build-standalone.bat.
  pause
  exit /b 1
)
start "" "%~dp0quiz-buzzer.html"
