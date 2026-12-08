import { test, expect, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Abismo, Agua, MapData, Prop } from '../src/types/map'
import { fecharAsJogadoras, mestreAbreAMesa } from './helpers/lanDeMentira'

/**
 * PROVA DO DESENHO DA ÁGUA NO APP DE VERDADE (08/12/2026, `docs/design/agua-niveis/PLANO.md`): não é jornada nem
 * portão; só roda com PROVA_AGUA=1. O mapa: um canal de esgoto com Margem Pedra e uma ponte Laje por cima, um rio
 * natural, os dois caindo num abismo, um lago parado, duas cisternas (com água e seca) e, embaixo, 20 rios caindo em
 * 20 abismos (o pior caso da cachoeira). A troca de nível chama a mesma `mudarAgua` do botão "Subir a água" da cabeça
 * da seleção (o clique em si é da jornada do W1). Saída: `docs/design/agua-niveis/app/`.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1440, height: 900 } })

const PASTA_DA_PROVA = '../docs/design/agua-niveis/app'
const AVENTURA = 'TESTE-CLAUDE Agua niveis'
const CHAVE_DO_MAPA = 'map_agua_niveis'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const COLUNAS = 24
const LINHAS = 22
const ESTRESSE = 20

function rio(id: string, x: number, de: number, ate: number, extra: Partial<Agua> = {}): Agua {
  return { id, tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, pontos: [{ x, y: de }, { x, y: ate }], ...extra }
}

function retangulo(id: string, x0: number, y0: number, x1: number, y1: number): Abismo {
  return { id, pontos: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const W = COLUNAS * GRADE
  const H = LINHAS * GRADE
  const lago: Agua = {
    id: 'lago-parado', tipo: 'lago', cor: '#4b87a8', parada: true,
    pontos: Array.from({ length: 10 }, (_, i) => ({ x: 160 + Math.cos((i / 10) * 2 * Math.PI) * 120, y: 230 + Math.sin((i / 10) * 2 * Math.PI) * 95 })),
  }
  const aguas: Agua[] = [
    rio('canal', 450, 20, 470, { cor: '#3b4c3c', corPronta: 'esgoto', beira: 'pedra' }),
    rio('rio', 800, 20, 470),
    lago,
    ...Array.from({ length: ESTRESSE }, (_, i) => rio(`r${i}`, 60 + i * 55, 760, 900, { largura: 0.8 })),
  ]
  const abismos: Abismo[] = [retangulo('abismo', 330, 430, 900, 650), ...Array.from({ length: ESTRESSE }, (_, i) => retangulo(`a${i}`, 38 + i * 55, 880, 82 + i * 55, 1000))]
  const props = [
    { id: 'ponte-1', src: '', x: 450, y: 250, width: 200, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'ponte', mobiliaForma: 'laje' },
    { id: 'cisterna-1', src: '', x: 1060, y: 140, width: 150, height: 150, rotation: 0, linkedMapPath: null, mobilia: 'cisterna' },
    { id: 'cisterna-2', src: '', x: 1060, y: 330, width: 150, height: 150, rotation: 0, linkedMapPath: null, mobilia: 'cisterna', mobiliaVersao: 'seca' },
  ] as unknown as Prop[]
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    aguas,
    abismos,
    props,
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_agua', name: AVENTURA, startSceneId: 'scene_agua', scenes: [{ id: 'scene_agua', name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

type Quadro = { url: string; ms: number }

/** Grava `quantos` recortes (retângulo de MUNDO) do canvas do mestre, nos instantes `tempos` (ms) desde a ação. */
async function gravar(page: Page, mundo: [number, number, number, number], tempos: number[], acao: null | { id: string; mudanca: Partial<Agua> }): Promise<Quadro[]> {
  return page.evaluate(async ({ mundo, tempos, acao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const cv = document.querySelector('canvas') as HTMLCanvasElement
    const caixa = cv.getBoundingClientRect()
    const k = cv.width / caixa.width
    const { x: cx, y: cy, scale } = mapas.useMapStore.getState().camera
    const [x, y, w, h] = [(mundo[0] * scale + cx) * k, (mundo[1] * scale + cy) * k, mundo[2] * scale * k, mundo[3] * scale * k]
    const quadros: { url: string; ms: number }[] = []
    const t0 = performance.now()
    if (acao !== null) for (const id of acao.id.split(',')) mapas.useMapStore.getState().mudarAgua(id, acao.mudanca)
    for (const alvo of tempos) {
      while (performance.now() < t0 + alvo) await new Promise((r) => requestAnimationFrame(r))
      await new Promise((r) => requestAnimationFrame(r))
      const c = document.createElement('canvas')
      c.width = 180
      c.height = Math.round((180 * h) / w)
      c.getContext('2d')?.drawImage(cv, x, y, w, h, 0, 0, c.width, c.height)
      quadros.push({ url: c.toDataURL('image/png'), ms: Math.round(performance.now() - t0) })
    }
    return quadros
  }, { mundo, tempos, acao })
}

/** Os quadros (rAF) e as tarefas longas durante `ms`, depois da ação. */
async function medir(page: Page, ms: number, acao: null | { id: string; mudanca: Partial<Agua> }): Promise<{ p95: number; maior: number; longas: number[] }> {
  return page.evaluate(async ({ ms, acao }) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const longas: number[] = []
    const obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) longas.push(Math.round(e.duration)) })
    obs.observe({ type: 'longtask' })
    if (acao !== null) for (const id of acao.id.split(',')) mapas.useMapStore.getState().mudarAgua(id, acao.mudanca)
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
  }, { ms, acao })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('prova do desenho da água: subida, descida, cachoeira e o pior caso', async ({ page }) => {
  test.skip(process.env.PROVA_AGUA !== '1', 'só a prova do desenho da água (PROVA_AGUA=1)')
  test.setTimeout(300_000)
  page.setDefaultNavigationTimeout(180_000)
  const relato: string[] = []
  // Só para a folha de contato: o quadro fica no canvas até o próximo (sem isso o drawImage pega o buffer já limpo).
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Reflect.set(HTMLCanvasElement.prototype, 'getContext', function (this: HTMLCanvasElement, tipo: string, opcoes?: Record<string, unknown>) {
      return original.call(this, tipo as '2d', tipo === 'webgl2' || tipo === 'webgl' ? { ...(opcoes ?? {}), preserveDrawingBuffer: true } : opcoes)
    })
  })
  await page.addInitScript(() => {
    const todas: number[] = []
    Reflect.set(window, '__longasDaCarga', todas)
    new PerformanceObserver((l) => { for (const e of l.getEntries()) todas.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true })
  })
  await mestreAbreAMesa(page, { arquivos: disco(), aventura: AVENTURA, codigo: 'AGUA1', guardaAsGravacoes: false })
  await expect.poll(() => page.evaluate(() => Number(document.querySelector('[data-cachoeiras]')?.getAttribute('data-cachoeiras') ?? 0)), { timeout: 30_000 }).toBeGreaterThan(20)
  await page.waitForTimeout(2500)
  const cortinas = await page.evaluate(() => document.querySelector('[data-cachoeiras]')?.getAttribute('data-cachoeiras'))
  const carga = await page.evaluate(() => Reflect.get(window, '__longasDaCarga') as number[])
  relato.push('Chromium 1243 com ANGLE D3D11, 1440 x 900, preserveDrawingBuffer ligado (para a folha; deixa o quadro um nada mais caro)')
  relato.push(`cortinas no mapa (2 rios + 20 do pior caso): ${cortinas}`)
  relato.push(`tarefas longas da carga inteira (o app + 22 águas + 21 abismos): ${carga.length} (maior ${Math.max(0, ...carga)} ms; >= 200 ms: ${carga.filter((v) => v >= 200).length})`)

  const tela = await page.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  await page.screenshot({ path: `${PASTA_DA_PROVA}/1-baixa-mapa-inteiro.png`, clip: tela })

  const ponte: [number, number, number, number] = [320, 160, 260, 180]
  const boca: [number, number, number, number] = [360, 330, 540, 300]
  const passos = Array.from({ length: 13 }, (_, i) => i * 110)
  const subida = await gravar(page, ponte, passos, { id: 'canal,rio', mudanca: { nivel: 'alta' } })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${PASTA_DA_PROVA}/2-alta-mapa-inteiro.png`, clip: tela })
  const descida = await gravar(page, ponte, [...passos, 3000, 6000, 9500], { id: 'canal,rio', mudanca: { nivel: undefined } })
  const queda = await gravar(page, boca, Array.from({ length: 12 }, (_, i) => i * 100), null)

  const troca = await medir(page, 1500, { id: 'canal,rio', mudanca: { nivel: 'alta' } })
  relato.push(`na subida (1,5 s): quadro p95 ${troca.p95} ms, maior ${troca.maior} ms, tarefas longas ${JSON.stringify(troca.longas)}`)
  const volta = await medir(page, 1500, { id: 'canal,rio', mudanca: { nivel: undefined } })
  relato.push(`na descida (1,5 s): quadro p95 ${volta.p95} ms, maior ${volta.maior} ms, tarefas longas ${JSON.stringify(volta.longas)}`)
  const comQueda = await medir(page, 2500, null)
  relato.push(`com as 22 cachoeiras na tela (2,5 s): quadro p95 ${comQueda.p95} ms, maior ${comQueda.maior} ms, tarefas longas ${JSON.stringify(comQueda.longas)}`)
  // A mesma troca da store num campo que não desenha nada (o nome): o custo do app em volta, sem a água mudar.
  const soNome = await medir(page, 1500, { id: 'canal,rio', mudanca: { nome: 'Canal' } })
  relato.push(`a mesma mudarAgua só no nome (nada a desenhar): quadro p95 ${soNome.p95} ms, maior ${soNome.maior} ms, tarefas longas ${JSON.stringify(soNome.longas)}`)
  const maiorDaQueda = await page.evaluate(() => document.querySelector('[data-cachoeira-maior-tarefa]')?.getAttribute('data-cachoeira-maior-tarefa'))
  relato.push(`a maior tarefa da conta das cachoeiras (um abismo por tarefa, a malha à parte): ${maiorDaQueda} ms`)
  const animando = await page.evaluate(() => document.querySelector('[data-cachoeira-animando]')?.getAttribute('data-cachoeira-animando'))
  relato.push(`a cachoeira pede quadro: ${animando}`)
  // Menos movimento: a cachoeira sai do relógio no quadro seguinte (fica a imagem parada) e não pede mais quadro.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(400)
  const comMenosMovimento = await page.evaluate(() => document.querySelector('[data-cachoeira-animando]')?.getAttribute('data-cachoeira-animando'))
  relato.push(`com menos movimento (reduced motion): a cachoeira pede quadro: ${comMenosMovimento}`)
  const parada = await medir(page, 1500, null)
  relato.push(`com menos movimento, 1,5 s: quadro p95 ${parada.p95} ms, tarefas longas ${JSON.stringify(parada.longas)}`)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForTimeout(400)
  const deVolta = await page.evaluate(() => document.querySelector('[data-cachoeira-animando]')?.getAttribute('data-cachoeira-animando'))
  relato.push(`menos movimento desligado de novo: a cachoeira pede quadro: ${deVolta}`)

  const linhas: [string, Quadro[]][] = [
    ['Subida (Baixa > Alta) no canal de esgoto com a ponte Laje: 1,2 s', subida],
    ['Descida (Alta > Baixa): a laje sai molhada e seca em 8 s', descida],
    ['Cachoeira (esgoto à esquerda, rio à direita), a cada 0,1 s', queda],
  ]
  await page.evaluate(async (linhas) => {
    const L = 180
    const G = 10
    const TOPO = 26
    const ROD = 22
    const cv = document.createElement('canvas')
    const imgs = await Promise.all(linhas.map(async ([, q]) => Promise.all(q.map(async (f) => { const i = new Image(); i.src = f.url; await i.decode(); return i }))))
    const altDe = (r: number): number => imgs[r][0].height
    cv.width = G + 16 * (L + G)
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
        ctx.fillText(`${(q.ms / 1000).toFixed(2).replace('.', ',')} s`, x, y + TOPO + altDe(r) + 15)
      })
      y += TOPO + altDe(r) + ROD
    })
    const caixa = document.createElement('div')
    caixa.id = 'folha'
    caixa.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#121214'
    caixa.append(cv)
    document.body.append(caixa)
  }, linhas)
  await page.locator('#folha').screenshot({ path: `${PASTA_DA_PROVA}/3-folha-de-contato.png` })
  await page.evaluate(() => document.getElementById('folha')?.remove())
  writeFileSync(`${PASTA_DA_PROVA}/relato.txt`, relato.join('\n') + '\n', 'utf8')
})
