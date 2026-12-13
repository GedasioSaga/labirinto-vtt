// MEDIDA, NÃO PORTÃO (B2 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6): as 500 lutas 6x6 em
// espelho (12 Marinheiros, as de `cemLutas.desempenho.test.ts`) do "Testar" pelos workers de verdade do navegador, com 1
// worker e com os K da máquina (`workersDaMaquina`), 3 vezes cada, alternadas. Impresso, sem teto: tempo, a CPU de fora
// antes de cada rodada (o tempo mente sob carga, sobra (c) da B1) e a memória privada do navegador (o processo do
// navegador e os filhos dele: os workers são threads do processo da página), pico menos o começo da rodada. Confere só
// que K workers abriram K e deram o MESMO balanço que 1 (pelo clone estruturado de verdade).
//
// A página é uma folha em branco na origem do vite (as lutas não precisam do app): o `page.route` serve o HTML, e os
// módulos vêm do vite. Rodar com o vite numa porta própria, sem HMR, e `LAB_REUSA_SERVIDOR=1` (ver o PLANO, B2).
import { test, expect, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { cpus } from 'node:os'

/** Marca o processo do navegador desta medida: os filhos dele são achados pelo processo pai. */
const MARCA_DO_NAVEGADOR = '--b2-lutas-em-paralelo'
test.use({
  trace: 'off',
  video: 'off',
  screenshot: 'off',
  // SOMA a marca ao que o playwright.config.ts escolheu: um `launchOptions` fixo aqui apagava o `executablePath` do
  // `LAB_NAVEGADOR`, e o Playwright procurava o navegador da revisão dele, que esta máquina não tem.
  launchOptions: [
    async ({ launchOptions }, use) => {
      await use({ ...launchOptions, args: [...(launchOptions.args ?? []), MARCA_DO_NAVEGADOR] })
    },
    { scope: 'worker' },
  ],
})

const FOLHA = '/b2-lutas-em-paralelo.html'
const LUTAS = 500
const RODADAS = 3
const AMOSTRA_MS = 200
const PRAZO_DA_AMOSTRA_MS = 30_000
const MB = 1024 * 1024

interface Rodada {
  ms: number
  abertos: number
  balanco: string
}

/** O "Testar" de 500 lutas 6x6 com `k` workers, na página. */
function testarNaPagina(page: Page, k: number): Promise<Rodada> {
  return page.evaluate(
    async ({ k, lutas }) => {
      const { abrirWorkerDoBalanceador, testarNoWorker } = await import('/src/lib/treino/balanceadorNoWorker.ts')
      const { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } = await import('/src/lib/treino/fichasDeTreino.testkit.ts')
      const lado = (ladoDaVaga: 'a' | 'b') => Array.from({ length: 6 }, () => ({ ficha: MARINHEIRO, lado: ladoDaVaga }))
      const lutadores = lutadoresDe([...lado('a'), ...lado('b')])
      let abertos = 0
      const abrir = () => {
        abertos += 1
        return abrirWorkerDoBalanceador()
      }
      const inicio = performance.now()
      const saida = await testarNoWorker({ tipo: 'balanco', serie: { sistema: SISTEMA_DO_TESTE, lutadores, semente: 1 }, n: lutas }, () => undefined, abrir, k).saida
      const ms = performance.now() - inicio
      if (!saida.ok) throw new Error(`o Testar falhou: ${saida.detalhe}`)
      return { ms, abertos, balanco: JSON.stringify(saida.valor) }
    },
    { k, lutas: LUTAS },
  )
}

/** B7 (o portão do mapa): as 100 lutas do portão de `cemLutas.desempenho.test.ts`. */
const LUTAS_DO_MAPA = 100

/**
 * T0 (auditor do bloco 8; B2 (c) do PLANO do balanceador): o "Testar" das 100 lutas 6x6 das personas do laboratório COM o
 * mapa, com `k` workers. As personas, e não os Marinheiros: as fichas do `SISTEMA_DO_TESTE` não têm alcance e ninguém
 * anda, então o mapa só pesa nas personas.
 */
function testarAsPersonasComOMapa(page: Page, k: number): Promise<Rodada> {
  return page.evaluate(
    async ({ k, lutas }) => {
      const { abrirWorkerDoBalanceador, testarNoWorker } = await import('/src/lib/treino/balanceadorNoWorker.ts')
      const { lutadoresDe } = await import('/src/lib/treino/fichasDeTreino.testkit.ts')
      const { OPCOES_DO_BALANCEADOR } = await import('/src/lib/treino/opcoesDoRobo.ts')
      const lab = await import('/src/lib/laboratorio/personas.testkit.ts')
      const lutadores = lutadoresDe([
        ...[lab.kael, lab.morvath, lab.yume, lab.mira, lab.presa, lab.sombra].map((persona) => ({ ficha: persona.ficha, lado: 'a' as const })),
        ...[lab.bastiao, lab.cleriga, lab.geomante, lab.brakka, lab.lyra, lab.rosa].map((persona) => ({ ficha: persona.ficha, lado: 'b' as const })),
      ])
      let abertos = 0
      const abrir = () => {
        abertos += 1
        return abrirWorkerDoBalanceador()
      }
      const inicio = performance.now()
      const pedido = { tipo: 'balanco' as const, serie: { sistema: lab.SISTEMA_DO_LABORATORIO, lutadores, semente: 1 }, n: lutas, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: true }, catalogo: lab.CONDICOES_DO_LABORATORIO }
      const saida = await testarNoWorker(pedido, () => undefined, abrir, k).saida
      const ms = performance.now() - inicio
      if (!saida.ok) throw new Error(`o Testar falhou: ${saida.detalhe}`)
      return { ms, abertos, balanco: JSON.stringify(saida.valor) }
    },
    { k, lutas: LUTAS_DO_MAPA },
  )
}

/** A CPU ocupada da máquina em 1 s (0 a 1), antes da rodada: o navegador está parado, então é a de fora. */
async function cpuDeFora(): Promise<number> {
  const tempos = () => cpus().map(({ times }) => ({ ocioso: times.idle, total: times.user + times.nice + times.sys + times.idle + times.irq }))
  const antes = tempos()
  await new Promise((pronto) => setTimeout(pronto, 1_000))
  const depois = tempos()
  const ocioso = depois.reduce((soma, cpu, indice) => soma + cpu.ocioso - antes[indice].ocioso, 0)
  const total = depois.reduce((soma, cpu, indice) => soma + cpu.total - antes[indice].total, 0)
  return total === 0 ? 0 : 1 - ocioso / total
}

/**
 * A memória privada (bytes) do navegador marcado e dos filhos dele, a cada `AMOSTRA_MS`, por um PowerShell só.
 * `parar` devolve as amostras; `pronto` resolve na primeira.
 */
function amostrarMemoria(): { pronto: Promise<void>; parar: () => number[] } {
  const script = `$todos = Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'"
$raiz = @($todos | Where-Object { $_.CommandLine -match '${MARCA_DO_NAVEGADOR}' } | ForEach-Object { $_.ProcessId })
$ids = $raiz + @($todos | Where-Object { $raiz -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId })
while ($true) { [Console]::Out.WriteLine((Get-Process -Id $ids -ErrorAction SilentlyContinue | Measure-Object -Property PrivateMemorySize64 -Sum).Sum); Start-Sleep -Milliseconds ${AMOSTRA_MS} }`
  const filho = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { stdio: ['ignore', 'pipe', 'ignore'] })
  const amostras: number[] = []
  let avisar: () => void = () => undefined
  let desistir: (erro: Error) => void = () => undefined
  const pronto = new Promise<void>((resolver, rejeitar) => {
    avisar = resolver
    desistir = rejeitar
  })
  // Sem o navegador marcado (outro nome de executável?) não sai amostra: falha em vez de esperar o teto do teste.
  const prazo = setTimeout(() => desistir(new Error(`nenhuma amostra de memória do navegador ${MARCA_DO_NAVEGADOR} em ${PRAZO_DA_AMOSTRA_MS} ms`)), PRAZO_DA_AMOSTRA_MS)
  void pronto.then(() => clearTimeout(prazo), () => undefined)
  filho.stdout.setEncoding('utf8')
  filho.stdout.on('data', (texto: string) => {
    for (const linha of texto.split(/\r?\n/)) {
      const bytes = Number(linha.trim())
      if (linha.trim() !== '' && Number.isFinite(bytes)) amostras.push(bytes)
    }
    if (amostras.length > 0) avisar()
  })
  return {
    pronto,
    parar: () => {
      filho.kill()
      return amostras
    },
  }
}

test('500 lutas 6x6: 1 worker e K workers, tempo e memória impressos (sem teto)', async ({ page }) => {
  test.setTimeout(900_000)
  await page.route(`**${FOLHA}`, (rota) => rota.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>B2</title>' }))
  await page.goto(FOLHA)
  const maquina = await page.evaluate(async () => {
    const { workersDaMaquina } = await import('/src/lib/treino/balanceadorNoWorker.ts')
    return { k: workersDaMaquina(), nucleos: navigator.hardwareConcurrency, memoria: 'deviceMemory' in navigator ? String(navigator.deviceMemory) : 'sem' }
  })
  console.info(`[B2] máquina: ${maquina.nucleos} núcleos, deviceMemory ${maquina.memoria} GB, K = ${maquina.k}`)
  expect(maquina.k).toBeGreaterThan(1)

  let deUm: string | null = null
  for (let rodada = 1; rodada <= RODADAS; rodada += 1) {
    for (const k of [1, maquina.k]) {
      const cpu = await cpuDeFora()
      const memoria = amostrarMemoria()
      await memoria.pronto
      const { ms, abertos, balanco } = await testarNaPagina(page, k)
      const amostras = memoria.parar()
      const inicio = amostras[0]
      const pico = Math.max(...amostras)
      console.info(`[B2] rodada ${rodada}, ${k} worker(s): ${Math.round(ms)} ms; CPU de fora ${Math.round(cpu * 100)}%; memória privada do navegador ${Math.round(inicio / MB)} MB no começo, pico ${Math.round(pico / MB)} MB (+${Math.round((pico - inicio) / MB)} MB, ${amostras.length} amostras)`)
      expect(abertos).toBe(k)
      if (deUm === null) deUm = balanco
      expect(balanco).toBe(deUm)
    }
  }
})

test('B7: 100 lutas 6x6 das personas com o mapa, 1 worker e K workers, tempo impresso (sem teto)', async ({ page }) => {
  test.setTimeout(900_000)
  await page.route(`**${FOLHA}`, (rota) => rota.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>B7</title>' }))
  await page.goto(FOLHA)
  const k = await page.evaluate(async () => (await import('/src/lib/treino/balanceadorNoWorker.ts')).workersDaMaquina())
  console.info(`[B7 no worker] K = ${k}, ${cpus().length} núcleos`)
  let deUm: string | null = null
  for (let rodada = 1; rodada <= RODADAS; rodada += 1) {
    for (const quantos of [1, k]) {
      const cpu = await cpuDeFora()
      const { ms, abertos, balanco } = await testarAsPersonasComOMapa(page, quantos)
      console.info(`[B7 no worker] rodada ${rodada}, ${quantos} worker(s): ${Math.round(ms)} ms; CPU de fora ${Math.round(cpu * 100)}%`)
      expect(abertos).toBe(quantos)
      if (deUm === null) deUm = balanco
      expect(balanco).toBe(deUm)
    }
  }
})
