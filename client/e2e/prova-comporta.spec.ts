import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Abismo, Agua, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PROVA DA COMPORTA QUE CORTA A ÁGUA (pedido de 14/12/2026, `lib/agua/comporta.ts`). Não é jornada nem portão; só
 * roda com PROVA_COMPORTA=1. O mapa: três rios em pé, cada um com uma comporta deitada no meio (aberta), e a Lara
 * entre os dois primeiros. O mestre abre e fecha pela troca de versão (`trocarVersaoDoMovel`): estas comportas já
 * cortam a água, então é o mesmo que o `trocarComporta` do menu e da ficha faz (o gesto está na jornada).
 * Saída: `docs/design/comporta/app/` (as fotos do mestre e da jogadora, a folha de contato e o relato com o p95).
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 } })

const PASTA_DA_PROVA = '../docs/design/comporta/app'
const AVENTURA = 'TESTE-CLAUDE Comporta'
const ID_CENA = 'scene_comporta'
const CHAVE_DO_MAPA = 'map_comporta'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const CODIGO = 'COMPO1'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const XS = [300, 550, 800]
const MEIO = 300
const COMPORTAS = XS.map((_, i) => `comporta-${i + 1}`)
/** A troca leva 3 s (o padrão da comporta); a foto espera ela acabar e a mensagem chegar. */
const DEPOIS_DA_TROCA_MS = 4_000
const BEIRA_DO_ABISMO = 470
const FIM_DO_TERCEIRO = 500

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: 425, y: 225, size: 1, image: null, color: '#3cff00' }
  // O terceiro rio cai num abismo (a cachoeira some com o rio seco e volta ao abrir).
  const aguas: Agua[] = XS.map((x, i) => ({ id: `rio-${i + 1}`, tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, pontos: [{ x, y: 20 }, { x, y: i === 2 ? FIM_DO_TERCEIRO : ALTURA - 20 }] }))
  const abismo: Abismo = { id: 'abismo', pontos: [{ x: XS[2] - 100, y: BEIRA_DO_ABISMO }, { x: XS[2] + 100, y: BEIRA_DO_ABISMO }, { x: XS[2] + 100, y: ALTURA - 10 }, { x: XS[2] - 100, y: ALTURA - 10 }] }
  const props: Prop[] = XS.map((x, i) => ({ id: COMPORTAS[i], src: '', x, y: MEIO, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta', cortaAgua: { segundos: 3 } }))
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    aguas,
    abismos: [abismo],
    props,
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_comporta', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

type Quadro = { url: string; ms: number }

/** Grava recortes (retângulo de MUNDO) do canvas do mestre nos instantes `tempos` (ms) depois de trocar a comporta. */
async function gravar(page: Page, mundo: [number, number, number, number], tempos: number[], id: string, versao: 'aberta' | 'fechada'): Promise<Quadro[]> {
  return page.evaluate(async ({ mundo, tempos, id, versao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const k = cv.width / caixa.width
    const { x: cx, y: cy, scale } = mapas.useMapStore.getState().camera
    const [x, y, w, h] = [(mundo[0] * scale + cx) * k, (mundo[1] * scale + cy) * k, mundo[2] * scale * k, mundo[3] * scale * k]
    const quadros: { url: string; ms: number }[] = []
    const t0 = performance.now()
    mapas.useMapStore.getState().trocarVersaoDoMovel(id, versao)
    for (const alvo of tempos) {
      while (performance.now() < t0 + alvo) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      const c = document.createElement('canvas')
      c.width = 96
      c.height = Math.round((96 * h) / w)
      c.getContext('2d')?.drawImage(cv, x, y, w, h, 0, 0, c.width, c.height)
      quadros.push({ url: c.toDataURL('image/png'), ms: Math.round(performance.now() - t0) })
    }
    return quadros
  }, { mundo, tempos, id, versao })
}

/** Os quadros (rAF) e as tarefas longas durante `ms`, depois de trocar as comportas. */
async function medir(page: Page, ms: number, ids: readonly string[], versao: 'aberta' | 'fechada'): Promise<{ p95: number; maior: number; longas: number[] }> {
  return page.evaluate(async ({ ms, ids, versao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)) })
    obs.observe({ type: 'longtask' })
    for (const id of ids) mapas.useMapStore.getState().trocarVersaoDoMovel(id, versao)
    const deltas: number[] = []
    let antes = performance.now()
    const fim = antes + ms
    while (performance.now() < fim) {
      await new Promise((r) => requestAnimationFrame(r))
      const agora = performance.now()
      deltas.push(agora - antes)
      antes = agora
    }
    await new Promise((r) => setTimeout(r, 50))
    obs.disconnect()
    deltas.sort((a, b) => a - b)
    return { p95: Math.round(deltas[Math.floor(0.95 * (deltas.length - 1))] * 10) / 10, maior: Math.round(deltas[deltas.length - 1]), longas }
  }, { ms, ids, versao })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('prova da comporta: o rio seca e enche no mestre e na jogadora, folha de contato e p95', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_COMPORTA !== '1', 'só a prova da comporta (PROVA_COMPORTA=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DA_PROVA, { recursive: true })
  const relato: string[] = []
  // Só para a folha de contato: o quadro fica no canvas até o próximo (sem isso o drawImage pega o buffer já limpo).
  await mestre.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Reflect.set(HTMLCanvasElement.prototype, 'getContext', function (this: HTMLCanvasElement, tipo: string, opcoes?: Record<string, unknown>) {
      return Reflect.apply(original, this, [tipo, tipo === 'webgl2' || tipo === 'webgl' ? { ...(opcoes ?? {}), preserveDrawingBuffer: true } : opcoes])
    })
  })
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: 10_000 })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 10_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_500)
  relato.push('Chromium do Playwright, 1280 x 800, preserveDrawingBuffer ligado no mestre (para a folha; deixa o quadro um nada mais caro)')

  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/1-mestre-aberta.png`, clip: tela })
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/2-jogadora-aberta.png` })

  // A ficha da comporta (a seção Comporta), pelo clique no objeto.
  const naTela = await mestre.evaluate(async ({ x, y }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const caixa = (document.querySelector('canvas') as HTMLCanvasElement).getBoundingClientRect()
    const cam = mapas.useMapStore.getState().camera
    return { x: caixa.left + x * cam.scale + cam.x, y: caixa.top + y * cam.scale + cam.y }
  }, { x: XS[0], y: MEIO })
  await mestre.mouse.click(naTela.x, naTela.y)
  await mestre.waitForTimeout(600)
  // Exato: o resumo da seção ("Aberta, corta a água") também casa por trecho e fica escondido com a seção aberta.
  await mestre.getByText('Corta a água', { exact: true }).scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/10-ficha-da-comporta.png`, clip: { x: 0, y: 0, width: 340, height: 800 } })
  await mestre.keyboard.press('Escape')
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(400)

  // A folha: o rio do meio fechando e abrindo até a foz, e a cachoeira do terceiro sumindo e voltando; 12 quadros, um a cada 0,3 s.
  const trecho: [number, number, number, number] = [XS[1] - 100, MEIO - 40, 200, ALTURA - MEIO + 40]
  const queda: [number, number, number, number] = [XS[2] - 110, MEIO - 40, 220, ALTURA - MEIO + 40]
  const passos = Array.from({ length: 12 }, (_, i) => i * 300)
  const fecha = await gravar(mestre, trecho, passos, COMPORTAS[1], 'fechada')
  await mestre.waitForTimeout(1_500)
  const abre = await gravar(mestre, trecho, passos, COMPORTAS[1], 'aberta')
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)
  const someACachoeira = await gravar(mestre, queda, passos, COMPORTAS[2], 'fechada')
  await mestre.waitForTimeout(1_500)
  const voltaACachoeira = await gravar(mestre, queda, passos, COMPORTAS[2], 'aberta')
  await mestre.waitForTimeout(DEPOIS_DA_TROCA_MS)

  // O p95 com as três comportas juntas.
  const fechando = await medir(mestre, 4_000, COMPORTAS, 'fechada')
  relato.push(`3 comportas fechando juntas (4 s): quadro p95 ${fechando.p95} ms, maior ${fechando.maior} ms, tarefas longas ${JSON.stringify(fechando.longas)}`)
  await mestre.waitForTimeout(1_000)
  await mestre.screenshot({ path: `${PASTA_DA_PROVA}/3-mestre-fechada.png`, clip: tela })
  await jogadora.waitForTimeout(1_000)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/4-jogadora-fechada.png` })
  const abrindo = await medir(mestre, 4_000, COMPORTAS, 'aberta')
  relato.push(`3 comportas abrindo juntas (4 s): quadro p95 ${abrindo.p95} ms, maior ${abrindo.maior} ms, tarefas longas ${JSON.stringify(abrindo.longas)}`)
  const parado = await medir(mestre, 2_000, [], 'aberta')
  relato.push(`sem troca, os 3 rios correndo (2 s): quadro p95 ${parado.p95} ms, maior ${parado.maior} ms, tarefas longas ${JSON.stringify(parado.longas)}`)

  const linhas: [string, Quadro[]][] = [
    ['Fechou: a água sai da comporta até a foz (3 s)', fecha],
    ['Abriu: a água volta da comporta até a foz (3 s)', abre],
    ['Fechou: a cachoeira para quando a água passa por ela', someACachoeira],
    ['Abriu: a cachoeira volta com a água', voltaACachoeira],
  ]
  await mestre.evaluate(async (linhas) => {
    const G = 10
    const TOPO = 26
    const ROD = 22
    const cv = document.createElement('canvas')
    const imgs = await Promise.all(linhas.map(async ([, q]) => Promise.all(q.map(async (f) => { const i = new Image(); i.src = f.url; await i.decode(); return i }))))
    const L = imgs[0][0].width
    const altDe = (r: number): number => imgs[r][0].height
    cv.width = G + 12 * (L + G)
    cv.height = linhas.reduce((s, _, r) => s + TOPO + altDe(r) + ROD, G)
    const ctx = cv.getContext('2d') as CanvasRenderingContext2D
    ctx.fillStyle = '#121214'
    ctx.fillRect(0, 0, cv.width, cv.height)
    let y = G
    linhas.forEach(([titulo, quadros], r) => {
      ctx.fillStyle = '#eceae4'
      ctx.font = '600 14px Segoe UI, sans-serif'
      ctx.fillText(titulo, G, y + 16)
      quadros.forEach((q, i) => {
        const x = G + i * (L + G)
        ctx.drawImage(imgs[r][i], x, y + TOPO)
        ctx.fillStyle = '#a2a09a'
        ctx.font = '12px Segoe UI, sans-serif'
        ctx.fillText(`${(q.ms / 1000).toFixed(1).replace('.', ',')} s`, x, y + TOPO + altDe(r) + 15)
      })
      y += TOPO + altDe(r) + ROD
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, linhas)
  await mestre.locator('#folha').screenshot({ path: `${PASTA_DA_PROVA}/5-folha-de-contato.png` })
  await mestre.evaluate(() => document.getElementById('folha')?.remove())
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, relato.join('\n') + '\n')
})
