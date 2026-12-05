param([string]$Saida, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Resto)
# A medida intercalada com prioridade alta (ver build.mjs). Uso: .\alta.ps1 <arquivo-de-saida.txt> <lutas> <mapa> <commit>...
# Põe o node em prioridade alta e amostra a CPU da máquina a cada 5 s (a carga de fora pesa no número solto, não na razão).
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$erros = "$Saida.err"
$p = Start-Process -FilePath node -ArgumentList (@("$aqui\run.mjs") + $Resto) -RedirectStandardOutput $Saida -RedirectStandardError $erros -PassThru -NoNewWindow
$p.PriorityClass = 'High'
$amostras = @()
while (-not $p.HasExited) {
  $amostras += (Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
  Start-Sleep -Seconds 5
}
Get-Content $Saida
Get-Content $erros -ErrorAction SilentlyContinue | Select-Object -First 10
if ($amostras.Count) { 'CPU da maquina durante a medida: {0:N0}%' -f (($amostras | Measure-Object -Average).Average) }
