@echo off
rem Jobs Inline Ask: forward to the local installer. No arguments = interactive, pause on exit.
setlocal EnableExtensions DisableDelayedExpansion
set "jobs_ps=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if exist "%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe" set "jobs_ps=%SystemRoot%\Sysnative\WindowsPowerShell\v1.0\powershell.exe"
set "jobs_script=%~dp0WindowsOS\Install.ps1"
set "jobs_exit=1"
set "jobs_pause="
if not exist "%jobs_ps%" goto host_error
if not exist "%jobs_script%" goto file_error
if exist "%jobs_script%\" goto file_error
for %%D in ("%~dp0WindowsOS") do set "jobs_attr=%%~aD"
if not "%jobs_attr:l=%"=="%jobs_attr%" goto file_error
for %%F in ("%jobs_script%") do set "jobs_attr=%%~aF"
if not "%jobs_attr:l=%"=="%jobs_attr%" goto file_error
rem RemoteSigned is scoped to this process only when Windows has its unconfigured default.
set "jobs_policy="
"%jobs_ps%" -NoLogo -NoProfile -NonInteractive -Command "$n=0; if ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected) { $n=1 }; if ((Get-ExecutionPolicy) -eq 'Restricted' -and -not (Get-ExecutionPolicy -List | Where-Object { $_.ExecutionPolicy -ne 'Undefined' })) { $n+=10 }; exit $n"
set "jobs_probe=%errorlevel%"
if "%jobs_probe%"=="10" set "jobs_policy=-ExecutionPolicy RemoteSigned"
if "%jobs_probe%"=="11" set "jobs_policy=-ExecutionPolicy RemoteSigned"
if "%jobs_probe%"=="0" set "jobs_pause=1"
if "%jobs_probe%"=="10" set "jobs_pause=1"
"%jobs_ps%" -NoLogo -NoProfile %jobs_policy% -File "%jobs_script%" %*
set "jobs_exit=%errorlevel%"
if "%jobs_exit%"=="1" echo If a policy blocked Install.ps1, use an approved signed copy or contact your administrator.
goto finish
:host_error
set "jobs_pause=1"
>&2 echo Windows PowerShell 5.1 is required.
goto finish
:file_error
set "jobs_pause=1"
>&2 echo Missing or unsafe installer: "%jobs_script%"
:finish
if defined jobs_pause if "%~1"=="" pause
endlocal & exit /b %jobs_exit%
