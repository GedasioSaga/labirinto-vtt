// O DESLIZE DO EMPURRÃO NO MAPA (01/12, as sobras (a) e (b) das "Estátuas no mapa", docs/design/puzzles/PLANO.md):
// as camadas da regra de teste de jogos que faltavam, medidas no app de verdade (LAN de mentira, Edge, vite sem HMR).
//
//   1. Gráfico do movimento + folha de contato: o relógio da página da jogadora é o do Playwright (`clock`), parado;
//      a Bia aperta "Empurrar" e o relógio anda de 16 em 16 ms. A cada passo, a posição da estátua DESENHADA (a sonda
//      `estatuasDeslizandoJogador`, `player/estatuasDeslizando.ts`) e um recorte da tela. Propriedades: sai da casa
//      velha, nunca volta, nunca passa da casa nova, e assenta nela em <= 250 ms. A folha (14 a 16 quadros, o tempo
//      embaixo) vai para docs/design/puzzles/provas/.
//   2. Travada: 10 empurrões seguidos num corredor, com o quadro (rAF) e as tarefas longas medidos nas duas telas.
//      Meta: p95 do quadro <= 33,4 ms (dois quadros de 60 Hz) e nenhuma tarefa longa >= 200 ms.
//   3. Som medido: o empurrão que para na marca (o "arrasta" e o "marca" no fim do deslize) renderizado offline com a
//      mesma saída do app; LUFS, pico verdadeiro, cortes e cliques por `scripts/som/medidas.cjs`. O .wav fica na pasta
//      das provas para OUVIR: medir não é ouvir.
//
// COMO RODAR:
//   LAB_PORTA=1472 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/estatuas-no-mapa-deslize.spec.ts --workers=1
// Com LAB_PROVAS=<pasta>, a folha e o .wav vão para lá (sem ele, para docs/design/puzzles/provas).
import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { novoDesafio } from '../src/lib/desafios'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { estatuasPadrao } from '../src/puzzles/estatuas/estatuas'
import { puzzleDoModelo } from '../src/puzzles/padroes'
import type { MinigamePuzzle } from '../src/puzzles/tipos'
import type { MapData, Prop, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ESTD01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Deslize das estatuas'
const ID_CENA = 'scene_deslize'
const CHAVE_DO_MAPA = 'map_deslize'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** A estátua começa na coluna 3 (índice), a ficha na 2 e a placa na 14: cabem 10 empurrões sem resolver. */
const COLUNA_DA_ESTATUA = 3
const LINHA = 4
const COLUNA_DA_PLACA = 14
const PROVAS = process.env.LAB_PROVAS ?? '../docs/design/puzzles/provas'
const QUADRO_MS = 16
/** O teto do deslize pedido (o código usa 240 ms). */
const TETO_DO_DESLIZE_MS = 250
const P95_MAXIMO_MS = 33.4
const TAREFA_LONGA_MAXIMA_MS = 200

/** Um PNG de tela do Playwright (o projeto não tem `@types/node`, então nada de escrever `Buffer` como tipo). */
type Png = Awaited<ReturnType<Page['screenshot']>>
/** O que o `wav16` das medidas devolve: os bytes que o `writeFileSync` grava. */
type Bytes = Parameters<typeof writeFileSync>[1]

const centro = (col: number, row: number) => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })

function objeto(id: string, col: number, row: number, mobilia: Prop['mobilia']): Prop {
  return { id, src: '', ...centro(col, row), width: GRADE, height: GRADE, linkedMapPath: null, mobilia } as Prop
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(COLUNA_DA_ESTATUA - 1, LINHA), size: 1, image: null, color: '#3cff00' }
  const molde = puzzleDoModelo('porta')
  const desafio = novoDesafio('d-galeria', 'puzzle')
  // A galeria já no mapa (o caminho do mestre pela ficha é provado em estatuas-no-mapa.spec.ts).
  const noMapa = { estatuas: [{ propId: 'estatua-cavalo', ...centro(COLUNA_DA_ESTATUA, LINHA) }], marcas: [{ propId: 'placa' }] }
  const minigame = { ...(desafio.minigame as MinigamePuzzle), puzzle: { ...molde, futuro: { ...estatuasPadrao(11), noMapa } } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    props: [objeto('estatua-cavalo', COLUNA_DA_ESTATUA, LINHA, 'estatuaDeCavalo'), objeto('placa', COLUNA_DA_PLACA, LINHA, 'placaDePressao')],
    tokens: [lara],
    desafios: [{ ...desafio, nome: 'Galeria', nomeProprio: true, minigame }],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_deslize', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A casa (coluna e linha contadas de 1) que a tela da jogadora desenha parada para a estátua. */
const casaDesenhada = (col: number) => new RegExp(`estatua-cavalo@${col + 1},${LINHA + 1}`)

interface Desenhada {
  id: string
  x: number
  y: number
  passouMs: number
  tela: { x: number; y: number; w: number; h: number }
}

async function estatuaDesenhada(page: Page): Promise<Desenhada | null> {
  return page.evaluate(() => {
    const sonda = (window as unknown as { __labSonda?: Record<string, unknown> }).__labSonda // as: a sonda é nossa, sem tipo no DOM
    const ler = sonda?.estatuasDeslizandoJogador
    if (typeof ler !== 'function') return null
    const lista = (ler as () => Desenhada[])() // as: a função que `PlayerView` pendurou
    return lista[0] ?? null
  })
}

async function abrirAMesa(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string, codigo: string): Promise<Page> {
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.getByRole('button', { name: /^Empurrar/ })).toBeVisible({ timeout: ESPERA })
  await expect(jogadora.locator('[data-casas-das-estatuas]')).toHaveAttribute('data-casas-das-estatuas', casaDesenhada(COLUNA_DA_ESTATUA), { timeout: ESPERA })
  return jogadora
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('gráfico do movimento e folha de contato: a estátua sai da casa velha, nunca passa do ponto e assenta na nova em <= 250 ms', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const jogadora = await abrirAMesa(mestre, browser, baseURL, CODIGO)

  // Os móveis do Meio-Termo prontos antes de parar o relógio: a fila do raster anda em fatias de timer, e com o
  // relógio parado a estátua ficaria no desenho de linhas provisório (a pessoa nunca vê isso: ela não empurra
  // no primeiro segundo da tela). Como em 'task-camadas-golden.spec.ts' (moveisProntos).
  await jogadora.evaluate(async () => {
    await (await import(/* @vite-ignore */ '/src/pixi/drawPropSilhouettes.ts')).carregarMoveisDoMeioTermo()
  })
  await expect.poll(() => jogadora.evaluate(async () => (await import(/* @vite-ignore */ '/src/pixi/rasterDosMoveis.ts')).rasterDosMoveis().naFila), { timeout: 20_000 }).toBe(0)

  // O relógio da jogadora parado: o deslize só anda quando o teste manda.
  await jogadora.clock.install()
  const agora = await jogadora.evaluate(() => Date.now())
  await jogadora.clock.pauseAt(agora + 1000)
  await jogadora.getByRole('button', { name: /^Empurrar/ }).click({ force: true })

  // A resposta do host chega pelo fio; o relógio anda de 1 em 1 ms até a estátua começar a deslizar na tela.
  let primeira: Desenhada | null = null
  for (let i = 0; i < 400 && primeira === null; i += 1) {
    await jogadora.clock.runFor(1)
    primeira = await estatuaDesenhada(jogadora)
  }
  if (primeira === null) throw new Error('a estátua deveria começar a deslizar na tela da jogadora depois do empurrão')

  const de = centro(COLUNA_DA_ESTATUA, LINHA)
  const para = centro(COLUNA_DA_ESTATUA + 1, LINHA)
  const caixa = primeira.tela
  const recorte = { x: Math.max(0, caixa.x - 1.6 * caixa.w), y: Math.max(0, caixa.y - 0.7 * caixa.h), width: 4.2 * caixa.w, height: 2.6 * caixa.h }
  const amostras: { ms: number; x: number }[] = []
  const quadros: { ms: number; png: Png }[] = []
  let atual: Desenhada | null = primeira
  while (atual !== null) {
    amostras.push({ ms: Math.round(atual.passouMs), x: Math.round(atual.x * 10) / 10 })
    quadros.push({ ms: Math.round(atual.passouMs), png: await jogadora.screenshot({ clip: recorte }) })
    await jogadora.clock.runFor(QUADRO_MS)
    atual = await estatuaDesenhada(jogadora)
  }
  // Assentou: a sonda não a lista mais, e a tela a desenha parada na casa nova.
  const fimMs = amostras[amostras.length - 1].ms + QUADRO_MS
  quadros.push({ ms: fimMs, png: await jogadora.screenshot({ clip: recorte }) })
  await expect(jogadora.locator('[data-casas-das-estatuas]')).toHaveAttribute('data-casas-das-estatuas', casaDesenhada(COLUNA_DA_ESTATUA + 1))

  // O gráfico: as amostras e a de cada 0,1 s (a mais perto), anexados ao relatório.
  const aCada100 = [0, 100, 200].map((alvo) => amostras.reduce((melhor, a) => (Math.abs(a.ms - alvo) < Math.abs(melhor.ms - alvo) ? a : melhor)))
  const grafico = JSON.stringify({ de: de.x, para: para.x, aCada100, amostras, fimMs }, null, 2)
  mkdirSync(PROVAS, { recursive: true })
  writeFileSync(`${PROVAS}/estatuas-no-mapa-grafico-do-movimento.json`, grafico)
  await test.info().attach('grafico-do-movimento.json', { body: grafico, contentType: 'application/json' })
  expect(amostras[0].x, 'no primeiro quadro a estátua ainda está na casa velha').toBeLessThan(de.x + 0.25 * GRADE)
  for (let i = 1; i < amostras.length; i += 1) {
    expect(amostras[i].x, `quadro ${amostras[i].ms} ms: a estátua não volta`).toBeGreaterThanOrEqual(amostras[i - 1].x)
    expect(amostras[i].x, `quadro ${amostras[i].ms} ms: a estátua não passa da casa nova`).toBeLessThanOrEqual(para.x)
  }
  expect(fimMs, 'a estátua assenta na casa nova em até 250 ms').toBeLessThanOrEqual(TETO_DO_DESLIZE_MS + QUADRO_MS)
  expect(amostras.length, 'a folha precisa de 12 a 16 quadros').toBeGreaterThanOrEqual(11)

  await gravarFolha(jogadora.context(), quadros.slice(0, 16), `${PROVAS}/estatuas-no-mapa-folha-do-empurrao.png`)
})

/** A folha de contato: os quadros do recorte com o tempo do deslize embaixo, em 4 colunas. */
async function gravarFolha(context: BrowserContext, quadros: readonly { ms: number; png: Png }[], caminho: string): Promise<void> {
  mkdirSync(PROVAS, { recursive: true })
  const celulas = quadros.map((q) => `<figure><img src="data:image/png;base64,${q.png.toString('base64')}"><figcaption>${q.ms} ms</figcaption></figure>`).join('')
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1200, height: 900 })
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{max-width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: caminho })
  await folha.close()
}

/** Mede o quadro (rAF) e as tarefas longas na página, até `parar`. */
async function comecarAMedir(page: Page): Promise<void> {
  await page.evaluate(() => {
    const alvo = window as unknown as { __medidaDoDeslize?: { quadros: number[]; longas: number[]; ligada: boolean } } // as: só deste teste
    const medida = { quadros: [] as number[], longas: [] as number[], ligada: true }
    alvo.__medidaDoDeslize = medida
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) medida.longas.push(e.duration)
    }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now()
    const quadro = (t: number) => {
      medida.quadros.push(t - antes)
      antes = t
      if (medida.ligada) requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function pararDeMedir(page: Page): Promise<{ p95: number; quadros: number; maiorTarefaLonga: number; tarefasLongas: number }> {
  return page.evaluate(() => {
    const medida = (window as unknown as { __medidaDoDeslize?: { quadros: number[]; longas: number[]; ligada: boolean } }).__medidaDoDeslize // as: só deste teste
    if (medida === undefined) throw new Error('a medida não começou')
    medida.ligada = false
    const ordenados = medida.quadros.slice(1).sort((a, b) => a - b)
    const p95 = ordenados[Math.min(ordenados.length - 1, Math.floor(ordenados.length * 0.95))] ?? 0
    return { p95: Math.round(p95 * 10) / 10, quadros: ordenados.length, maiorTarefaLonga: Math.round(Math.max(0, ...medida.longas)), tarefasLongas: medida.longas.length }
  })
}

test('travada: 10 empurrões seguidos, p95 do quadro <= 33,4 ms e nenhuma tarefa longa >= 200 ms nas duas telas', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const jogadora = await abrirAMesa(mestre, browser, baseURL, 'ESTD02')
  const empurrar = jogadora.getByRole('button', { name: /^Empurrar/ })
  const casas = jogadora.locator('[data-casas-das-estatuas]')
  await comecarAMedir(jogadora)
  await comecarAMedir(mestre)
  for (let i = 1; i <= 10; i += 1) {
    await empurrar.click()
    await expect(casas, `o ${i}º empurrão deveria assentar a estátua na coluna ${COLUNA_DA_ESTATUA + i + 1}`).toHaveAttribute('data-casas-das-estatuas', casaDesenhada(COLUNA_DA_ESTATUA + i), { timeout: ESPERA })
  }
  const naJogadora = await pararDeMedir(jogadora)
  const noMestre = await pararDeMedir(mestre)
  const travada = JSON.stringify({ naJogadora, noMestre }, null, 2)
  mkdirSync(PROVAS, { recursive: true })
  writeFileSync(`${PROVAS}/estatuas-no-mapa-travada.json`, travada)
  await test.info().attach('travada.json', { body: travada, contentType: 'application/json' })
  expect(naJogadora.p95, `jogadora: ${JSON.stringify(naJogadora)}`).toBeLessThanOrEqual(P95_MAXIMO_MS)
  expect(naJogadora.maiorTarefaLonga, `jogadora: ${JSON.stringify(naJogadora)}`).toBeLessThan(TAREFA_LONGA_MAXIMA_MS)
  expect(noMestre.p95, `mestre: ${JSON.stringify(noMestre)}`).toBeLessThanOrEqual(P95_MAXIMO_MS)
  expect(noMestre.maiorTarefaLonga, `mestre: ${JSON.stringify(noMestre)}`).toBeLessThan(TAREFA_LONGA_MAXIMA_MS)
})

test('som medido: o empurrão que para na marca, offline, sem corte, sem clique e com pico abaixo de -1 dBTP', async ({ page }) => {
  await page.goto('/player.html')
  const amostras = await page.evaluate(async () => {
    const { vozesDoEmpurraoNoMapa } = await import('/src/puzzles/estatuas/somDasEstatuas.ts')
    const { DESLIZE_DA_ESTATUA_MS } = await import('/src/puzzles/estatuas/deslizeDaEstatua.ts')
    const { tocarReceita } = await import('/src/lib/sons/sintetizador.ts')
    const { ABAFADOR_HZ } = await import('/src/lib/sons/contexto.ts')
    const { PREFERENCIA_DE_SOM_PADRAO } = await import('/src/stores/somStore.ts')
    const TAXA = 48_000
    const saida: Record<string, number[]> = {}
    for (const naMarca of [false, true]) {
      // A mesma saída do app (lib/sons/contexto.ts): ganho mestre -> passa-baixa geral -> destination.
      const ctx = new OfflineAudioContext(1, TAXA * 2, TAXA)
      const mestre = ctx.createGain()
      const abafador = ctx.createBiquadFilter()
      abafador.type = 'lowpass'
      abafador.frequency.value = ABAFADOR_HZ
      mestre.connect(abafador)
      abafador.connect(ctx.destination)
      if (!tocarReceita<AudioNode>({ ctx: ctx as unknown as AudioContext, mestre }, vozesDoEmpurraoNoMapa(naMarca, DESLIZE_DA_ESTATUA_MS / 1000), PREFERENCIA_DE_SOM_PADRAO.volume)) throw new Error('o empurrão não tocou')
      saida[naMarca ? 'naMarca' : 'semMarca'] = Array.from((await ctx.startRendering()).getChannelData(0))
    }
    return saida
  })
  const exigir = createRequire(import.meta.url)
  const medidas = exigir('../../scripts/som/medidas.cjs') as {
    medirTudo: (canais: Float32Array[], taxa: number) => { picoDbfs: number; picoVerdadeiroDbtp: number; lufsIntegrado: number; lufsCurtoPrazoMax: number; cortes: number; cliques: unknown[]; silenciosNoMeio: unknown[] }
    wav16: (canais: Float32Array[], taxa: number) => Bytes
  }
  mkdirSync(PROVAS, { recursive: true })
  const relatorio: Record<string, unknown> = {}
  for (const [nome, valores] of Object.entries(amostras)) {
    const canais = [Float32Array.from(valores)]
    const m = medidas.medirTudo(canais, 48_000)
    relatorio[nome] = m
    writeFileSync(`${PROVAS}/estatuas-no-mapa-empurrao-${nome === 'naMarca' ? 'na-marca' : 'sem-marca'}.wav`, medidas.wav16(canais, 48_000))
    expect(m.picoVerdadeiroDbtp, `${nome}: pico verdadeiro`).toBeLessThanOrEqual(-1)
    expect(m.cortes, `${nome}: amostras cortadas`).toBe(0)
    expect(m.cliques, `${nome}: cliques`).toEqual([])
  }
  writeFileSync(`${PROVAS}/estatuas-no-mapa-empurrao-medidas.json`, JSON.stringify(relatorio, null, 2))
  await test.info().attach('som.json', { body: JSON.stringify(relatorio, null, 2), contentType: 'application/json' })
})
