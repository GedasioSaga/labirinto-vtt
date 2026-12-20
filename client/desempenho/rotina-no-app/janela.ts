// A JANELA DO APP DE PROVA (R0.4): maximizar, minimizar, pôr por cima e cobrir com outra janela, pelo user32.
// Só mexe na janela do processo que o `medir.ts` abriu (o pid dele). Um .ps1 pequeno, gravado na pasta temporária.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SCRIPT = `param([string]$Acao, [int]$Alvo, [int]$Segundos = 0)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public struct RetDaJanela { public int L; public int T; public int R; public int B; }
public static class JanelaDaProva {
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RetDaJanela r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  public delegate bool CadaJanela(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(CadaJanela f, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  // A janela do app: a de título maior do processo. O MainWindowHandle do Tauri é uma janela oculta de 16x16.
  public static IntPtr Principal(int alvo) {
    IntPtr melhor = IntPtr.Zero;
    long area = -1;
    EnumWindows(delegate (IntPtr h, IntPtr l) {
      uint p;
      GetWindowThreadProcessId(h, out p);
      if (p != (uint)alvo || GetWindowTextLength(h) == 0) return true;
      RetDaJanela r;
      GetWindowRect(h, out r);
      long a = (long)(r.R - r.L) * (long)(r.B - r.T);
      if (a > area) { area = a; melhor = h; }
      return true;
    }, IntPtr.Zero);
    return melhor;
  }
}
"@
$h = [JanelaDaProva]::Principal($Alvo)
if ($h -eq [IntPtr]::Zero) { Write-Output 'sem janela'; exit 2 }
switch ($Acao) {
  'max' { [JanelaDaProva]::ShowWindow($h, 3) | Out-Null }
  'normal' { [JanelaDaProva]::ShowWindow($h, 9) | Out-Null }
  'min' { [JanelaDaProva]::ShowWindow($h, 6) | Out-Null }
  'topo' { [JanelaDaProva]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, 0x0043) | Out-Null }
  'solto' { [JanelaDaProva]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, 0x0043) | Out-Null }
  'frente' { [JanelaDaProva]::SetForegroundWindow($h) | Out-Null }
  'mover' { [JanelaDaProva]::ShowWindow($h, 9) | Out-Null; [JanelaDaProva]::SetWindowPos($h, [IntPtr]::Zero, $Segundos, 80, 1280, 760, 0x0044) | Out-Null; [JanelaDaProva]::ShowWindow($h, 3) | Out-Null }
  'estado' { $r = New-Object RetDaJanela; [JanelaDaProva]::GetWindowRect($h, [ref]$r) | Out-Null; Write-Output ('{0} {1} {2} {3} {4}' -f $r.L, $r.T, ($r.R - $r.L), ($r.B - $r.T), [JanelaDaProva]::IsIconic($h)) }
  'cobrir' {
    $r = New-Object RetDaJanela
    [JanelaDaProva]::GetWindowRect($h, [ref]$r) | Out-Null
    $f = New-Object System.Windows.Forms.Form
    $f.FormBorderStyle = 'None'
    $f.StartPosition = 'Manual'
    $f.ShowInTaskbar = $false
    $f.TopMost = $true
    $f.BackColor = [System.Drawing.Color]::FromArgb(24, 24, 28)
    $f.Bounds = New-Object System.Drawing.Rectangle($r.L, $r.T, ($r.R - $r.L), ($r.B - $r.T))
    $relogio = New-Object System.Windows.Forms.Timer
    $relogio.Interval = [Math]::Max(1000, $Segundos * 1000)
    $relogio.Add_Tick({ $f.Close() })
    $relogio.Start()
    [System.Windows.Forms.Application]::Run($f)
  }
}
`

const caminho = join(tmpdir(), 'labirinto-r04-janela.ps1')
let gravado = false
function script(): string {
  if (!gravado) {
    writeFileSync(caminho, SCRIPT, 'utf8')
    gravado = true
  }
  return caminho
}

const argumentos = (acao: string, pid: number, segundos = 0): string[] => ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script(), '-Acao', acao, '-Alvo', String(pid), '-Segundos', String(segundos)]

/** Uma ação na janela principal do processo `pid` (espera terminar). */
export function naJanela(acao: 'max' | 'normal' | 'min' | 'topo' | 'solto' | 'frente' | 'estado', pid: number): string {
  return execFileSync('powershell.exe', argumentos(acao, pid), { encoding: 'utf8', timeout: 30_000 }).trim()
}

/** Leva a janela ao monitor que contém o ponto x (coordenadas do Windows, sem a escala) e maximiza lá. */
export function levarAoMonitor(pid: number, x: number): string {
  return execFileSync('powershell.exe', argumentos('mover', pid, x), { encoding: 'utf8', timeout: 30_000 }).trim()
}

/** Outra janela (preta, por cima de tudo) cobrindo exatamente a do app por `segundos`. Devolve o processo dela. */
export function cobrirAJanela(pid: number, segundos: number): ChildProcess {
  return spawn('powershell.exe', argumentos('cobrir', pid, segundos), { stdio: 'ignore' })
}
