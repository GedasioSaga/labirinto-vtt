import { test, expect, type Browser, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { comPincelada } from '../src/regras/gas'
import type { MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

/**
 * PROVA DO PUXÃO DO RALO (R5 do ralo que suga, 21/12/2026; `pixi/puxaoDoGas.ts`). Não é jornada nem portão; só roda
 * com PROVA_RALO=1. Um gás de 10 x 7 casas e o ralo de masmorra no meio dele (alcance 3).
 *   1. O p95 do quadro e as tarefas longas durante a rampa, com o relógio de verdade: o intervalo do rAF e o trabalho
 *      do quadro (a sonda `lab-quadro`, `pixi/sondaDoQuadro.ts`), do clique em "Sugar agora" até 3 s depois; o
 *      mesmo no "Parar" (a volta).
 *   2. As folhas de contato: o relógio da página parado (`clock`), o quadro de antes do clique, o clique em "Sugar
 *      agora" e 12 quadros do puxão, do primeiro ao fim dos 2,5 s, com o tempo embaixo de cada um; o mesmo no
 *      "Parar"; o "Parar" 1 s depois do "Sugar" (a volta continua de onde a nuvem está); e 4 quadros com o
 *      movimento reduzido (só o alfa, 0,2 s).
 * Tudo por clique (o ralo no mapa, os botões da ficha). Saída: `docs/design/mecanicas/ralo/`.
 *
 * COMO RODAR: cd client; PROVA_RALO=1 npx playwright test e2e/prova-ralo-puxao.spec.ts
 * (com outro servidor de pé: LAB_PORTA=<porta> PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
 */
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PASTA_DA_PROVA = '../docs/design/mecanicas/ralo'
const AVENTURA = 'TESTE-CLAUDE Puxao do ralo'
const ID_CENA = 'scene_puxao_do_ralo'
const CHAVE_DO_MAPA = 'map_puxao_do_ralo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
/** O gás: colunas 4 a 13, linhas 2 a 8 (70 casas); o ralo na casa (8, 5), alcance 3. */
const GAS = { coluna: 4, linha: 2, colunas: 10, linhas: 7 }
const RALO = { x: 8 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2 }
const DURACAO_MS = 2_500
const QUADROS = 12
const MEDIR_MS = 3_000

type Ponto = { x: number; y: number }
type Png = Awaited<ReturnType<Page['screenshot']>>

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const largura = COLUNAS * GRADE
  const altura = LINHAS * GRADE
  const casas = Array.from({ length: GAS.colunas * GAS.linhas }, (_, i) => [GAS.coluna + (i % GAS.colunas), GAS.linha + Math.floor(i / GAS.colunas)] as const)
  const gas = comPincelada(undefined, { casas, modo: 'pincel', cor: '#6fa452', piso: 0 }, { casa: GRADE, largura, altura }, () => 'gas-da-prova')
  if (gas === null || gas === undefined) throw new Error('a pincelada da prova não pintou')
  const ralo: Prop = { id: 'ralo', src: '', ...RALO, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'raloDeMasmorra', ralo: { ligado: true, alcance: 3, gas: 'todos', paraNaParede: true } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, largura, 0), parede('w-l', largura, 0, largura, altura), parede('w-s', largura, altura, 0, altura), parede('w-o', 0, altura, 0, 0)],
    gas,
    props: [ralo],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_puxao_do_ralo', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Onde um ponto do mundo cai na tela do mestre. */
async function naTela(page: Page, p: Ponto): Promise<Ponto> {
  return page.evaluate(async (p) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('.lb-editor__canvas canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x: Math.round(caixa.left + p.x * scale + x), y: Math.round(caixa.top + p.y * scale + y) }
  }, p)
}

interface Medida {
  p95: number
  maior: number
  quadros: number
  trabalhoP95: number
  trabalhoMaior: number
  longas: number[]
}

/** O intervalo do rAF, o trabalho de cada quadro (a sonda) e as tarefas longas durante `ms`. */
async function medir(page: Page, ms: number): Promise<Medida> {
  return page.evaluate(async (ms) => {
    const longas: number[] = []
    const trabalho: number[] = []
    const obs = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.entryType === 'longtask') longas.push(Math.round(e.duration))
        else if (e.name === 'lab-quadro') trabalho.push(e.duration)
      }
    })
    obs.observe({ entryTypes: ['longtask', 'measure'] })
    const quadro = (): Promise<number> => new Promise((r) => requestAnimationFrame(r))
    const deltas: number[] = []
    let antes = await quadro()
    const fim = antes + ms
    while (antes < fim) {
      const agora = await quadro()
      deltas.push(agora - antes)
      antes = agora
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    const p95 = (v: number[]): number => {
      const s = [...v].sort((a, b) => a - b)
      return s.length === 0 ? 0 : Math.round((s[Math.floor(0.95 * (s.length - 1))] ?? 0) * 10) / 10
    }
    return { p95: p95(deltas), maior: Math.round(Math.max(...deltas)), quadros: deltas.length, trabalhoP95: p95(trabalho), trabalhoMaior: Math.round(Math.max(0, ...trabalho) * 10) / 10, longas }
  }, ms)
}

/** Mede enquanto clica: a medida começa, o botão é clicado logo depois, e ela cobre a rampa inteira. */
async function medirAoClicar(page: Page, botao: string): Promise<Medida> {
  const medida = medir(page, MEDIR_MS)
  await page.waitForTimeout(50)
  await page.getByRole('button', { name: botao }).click()
  return medida
}

interface Quadro {
  /** Milissegundos desde o clique; `null` = o quadro de antes do clique. */
  ms: number | null
  png: Png
  /** As casas que valem no quadro (`data-gas`). */
  gas?: string | null
}

/**
 * Com o relógio parado: o quadro de antes do clique (para ver se o clique dá um salto) e `quantos` quadros até
 * `duracaoMs`, com o tempo desde o clique.
 */
async function quadrosDoPuxao(page: Page, botao: string, duracaoMs: number, quantos: number, recorte: { x: number; y: number; width: number; height: number }): Promise<Quadro[]> {
  const quadros: Quadro[] = [{ ms: null, png: await page.screenshot({ clip: recorte }) }]
  const inicio = await page.evaluate(() => Date.now())
  await page.getByRole('button', { name: botao }).click()
  for (let i = 0; i < quantos; i += 1) {
    // O 1º quadro precisa de um rAF (16 ms) para o desenho sair; os outros, igualmente espaçados até o fim.
    const alvo = Math.max(16, Math.round((i * duracaoMs) / (quantos - 1)))
    const agora = (await page.evaluate(() => Date.now())) - inicio
    if (alvo > agora) await page.clock.runFor(alvo - agora)
    const ms = (await page.evaluate(() => Date.now())) - inicio
    const gas = await page.locator('[data-gas]').getAttribute('data-gas')
    quadros.push({ ms, png: await page.screenshot({ clip: recorte }), gas })
  }
  // Uma folga depois do fim: o puxão se solta e a tela fica no estado novo.
  await page.clock.runFor(200)
  return quadros
}

const rotuloDo = (q: Quadro): string => (q.ms === null ? 'antes do clique' : `${(q.ms / 1000).toFixed(2).replace('.', ',')} s`)
const tempos = (quadros: readonly Quadro[]): string => quadros.map((q) => (q.ms === null ? 'antes' : `${q.ms} (${q.gas ?? '?'} casas)`)).join(', ')

/** A folha de contato: os quadros com o tempo embaixo, em 4 colunas (o 1º é o de antes do clique). */
async function gravarFolha(browser: Browser, titulo: string, quadros: readonly Quadro[], caminho: string): Promise<void> {
  const celulas = quadros
    .map((q) => `<figure><img src="data:image/png;base64,${q.png.toString('base64')}"><figcaption>${rotuloDo(q)}</figcaption></figure>`)
    .join('')
  const folha = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await folha.setContent(
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:15px system-ui}h1{font-size:16px;font-weight:600;margin:14px 14px 0}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{max-width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><div id="f"><h1>${titulo}</h1><main>${celulas}</main></div>`,
  )
  await folha.locator('#f').screenshot({ path: caminho })
  await folha.close()
}

/** O mestre com o mapa da prova aberto e a ficha do ralo aberta por clique no mapa. */
async function abrirComORalo(page: Page): Promise<ReturnType<Page['locator']>> {
  page.setDefaultTimeout(90_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'RALO05')
  page.setDefaultTimeout(15_000)
  await esconderColunaDireita(page)
  await page.waitForTimeout(1_500)
  const desenhado = page.locator('[data-gas]')
  await expect(desenhado).toHaveAttribute('data-gas', '70')
  const ralo = await naTela(page, RALO)
  await page.mouse.click(ralo.x, ralo.y)
  await expect(page.getByRole('button', { name: 'Sugar agora' })).toBeVisible()
  return desenhado
}

/** As medidas do 1º teste, para o relato que o 2º grava (os dois rodam em série, no mesmo processo). */
let medidas: { ida: Medida; volta: Medida; parado: Medida; casasComORalo: string | null } | null = null

test.describe.configure({ mode: 'serial' })

test('prova do puxão do ralo: p95 e tarefas longas na rampa, com o relógio de verdade', async ({ page }) => {
  test.skip(process.env.PROVA_RALO !== '1', 'só a prova do puxão (PROVA_RALO=1)')
  test.setTimeout(300_000)
  const desenhado = await abrirComORalo(page)
  const ida = await medirAoClicar(page, 'Sugar agora')
  await expect(desenhado).not.toHaveAttribute('data-gas', '70')
  const casasComORalo = await desenhado.getAttribute('data-gas')
  const volta = await medirAoClicar(page, 'Parar')
  await expect(desenhado).toHaveAttribute('data-gas', '70')
  const parado = await medir(page, MEDIR_MS)
  medidas = { ida, volta, parado, casasComORalo }
  // Nenhuma tarefa longa de 200 ms ou mais, na ida, na volta e parado.
  expect([ida, volta, parado].flatMap((m) => m.longas).every((ms) => ms < 200)).toBe(true)
})

test('prova do puxão do ralo: as folhas de contato da ida, da volta, do Parar no meio e do movimento reduzido', async ({ page, browser }) => {
  test.skip(process.env.PROVA_RALO !== '1', 'só a prova do puxão (PROVA_RALO=1)')
  test.setTimeout(300_000)
  // O relógio entra ANTES de a página abrir: o desenho guarda o `Date.now` quando monta, e o relógio instalado
  // depois ficaria fora dele (o puxão andava no tempo de verdade enquanto as fotos eram tiradas).
  await page.clock.install()
  await abrirComORalo(page)
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  // O recorte: o gás e uma casa de folga em volta.
  const canto = await naTela(page, { x: (GAS.coluna - 1) * GRADE, y: (GAS.linha - 1) * GRADE })
  const outro = await naTela(page, { x: (GAS.coluna + GAS.colunas + 1) * GRADE, y: (GAS.linha + GAS.linhas + 1) * GRADE })
  const recorte = { x: canto.x, y: canto.y, width: outro.x - canto.x, height: outro.y - canto.y }
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000)
  await page.clock.runFor(100)
  const daIda = await quadrosDoPuxao(page, 'Sugar agora', DURACAO_MS, QUADROS, recorte)
  const daVolta = await quadrosDoPuxao(page, 'Parar', DURACAO_MS, QUADROS, recorte)
  // O "Parar" no meio da ida: a nuvem volta de onde está (a 1 s, a presença é 0,46), no tempo que falta (1,34 s).
  await page.getByRole('button', { name: 'Sugar agora' }).click()
  await page.clock.runFor(1_000)
  const invertida = await quadrosDoPuxao(page, 'Parar', 1_600, 8, recorte)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.runFor(100)
  const reduzido = await quadrosDoPuxao(page, 'Sugar agora', 200, 4, recorte)
  await page.emulateMedia({ reducedMotion: 'no-preference' })

  await gravarFolha(browser, 'Ralo: Sugar agora (o gás afunila para o ralo e some em 2,5 s)', daIda, `${PASTA_DA_PROVA}/folha-do-puxao-ida.png`)
  await gravarFolha(browser, 'Ralo: Parar (o gás cresce do ralo e aparece em 2,5 s)', daVolta, `${PASTA_DA_PROVA}/folha-do-puxao-volta.png`)
  await gravarFolha(browser, 'Parar com 1 s de ida: a nuvem volta de onde está, sem sumir e recomeçar', invertida, `${PASTA_DA_PROVA}/folha-do-puxao-invertido.png`)
  await gravarFolha(browser, 'Movimento reduzido: só o alfa, 0,2 s', reduzido, `${PASTA_DA_PROVA}/folha-do-puxao-reduzido.png`)

  const texto = (m: Medida): string => `intervalo do rAF p95 ${m.p95} ms (maior ${m.maior} ms, ${m.quadros} quadros); trabalho do quadro p95 ${m.trabalhoP95} ms (maior ${m.trabalhoMaior} ms); tarefas longas [${m.longas.join(', ')}]`
  const relato = [
    'Chromium do Playwright, 1280 x 800, app do mestre (Tauri de mentira), vite de desenvolvimento',
    ...(medidas === null
      ? ['(as medidas do 1º teste não rodaram nesta vez)']
      : [
          `gás de 70 casas; com o ralo sugando (alcance 3): ${medidas.casasComORalo ?? '?'} casas`,
          `ida (3 s desde o clique em "Sugar agora"): ${texto(medidas.ida)}`,
          `volta (3 s desde o clique em "Parar"): ${texto(medidas.volta)}`,
          `parado, depois (3 s, chão da máquina): ${texto(medidas.parado)}`,
        ]),
    'folhas com o relógio da página parado (instalado antes de abrir) e andado à mão entre as fotos:',
    `quadros da folha da ida: ${tempos(daIda)} ms`,
    `quadros da folha da volta: ${tempos(daVolta)} ms`,
    `quadros da folha do Parar no meio da ida (1 s depois do Sugar): ${tempos(invertida)} ms`,
    `quadros da folha do movimento reduzido: ${tempos(reduzido)} ms`,
  ]
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, `${relato.join('\n')}\n`)
  await test.info().attach('relato.txt', { body: relato.join('\n'), contentType: 'text/plain' })
})
