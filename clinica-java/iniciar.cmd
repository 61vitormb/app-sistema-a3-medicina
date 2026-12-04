@echo off
chcp 65001 >nul
cd /d "%~dp0"

where java >nul 2>nul
if errorlevel 1 (
  echo Java nao encontrado. Instale o JDK 17 ou mais novo e abra este arquivo de novo:
  echo   winget install EclipseAdoptium.Temurin.21.JDK
  pause
  exit /b 1
)

if not exist .env (
  copy .env.example .env >nul
  echo Criei o arquivo .env. Coloque a senha do MySQL em DB_PASSWORD, salve e abra este arquivo de novo.
  notepad .env
  exit /b 1
)

echo Iniciando a Clinica A3. Na primeira vez o Maven baixa as dependencias e pode demorar alguns minutos.
echo Quando aparecer "Clinica disponivel em http://localhost:8080", abra esse endereco no navegador.
echo Para parar, feche esta janela ou aperte Ctrl+C.
echo.
call mvnw.cmd -q spring-boot:run
pause
