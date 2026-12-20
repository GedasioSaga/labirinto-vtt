/**
 * Aceite a, f e g da T1: abre o esgoto grande no mestre e na jogadora (disco e rede de mentira),
 * conta pela store, mede o peso (sonda lab-quadro) e tira até 3 prints. Só com LAB_PROVAR_ESGOTO=1.
 *
 *   cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; npx playwright test e2e/esgoto/abrir-esgoto.spec.ts
 */
import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from '../helpers/lanDeMentira'
import { esconderColunaDireita } from '../helpers/colunaDireita'
import { arrastar, medir, naTela, type Medida } from './medir'

const AQUI = dirname(fileURLToPath(import.meta.url))
const PASTA = resolve(AQUI, '../../../docs/design/esgoto-grande/grande')
const ID = 'map_esgoto_grande'
const CASA = 64
const BIA = 'Bia'
const FICHA = 'Lara'
const MEDIR_MS = 4_000

/** O disco de mentira: os arquivos gravados, com uma ficha de jogadora a mais no hub (só no disco do teste). */
function disco(): Record<string, string> {
  const mapa = JSON.parse(readFileSync(resolve(PASTA, 'map.json'), 'utf8')) as { pins: { id: string; x: number; y: number }[]; tokens: unknown[] }
  const escada = mapa.pins.find((p) => p.id === 'pino-castelo-19')
  if (!escada) throw new Error('sem a escada do Castelo')
  mapa.tokens.push({ id: 'lara', characterId: null, name: FICHA, x: escada.x + CASA, y: escada.y + CASA, size: 1, image: null, color: '#4a90d9' })
  return { [`C:/appdata/maps/${ID}/map.json`]: JSON.stringify(mapa), [`C:/appdata/maps/${ID}/adventure.json`]: readFileSync(resolve(PASTA, 'adventure.json'), 'utf8') }
}

const texto = (m: Medida): string => `quadro p95 ${m.p95} ms, ${m.fps} fps, maior tarefa longa ${m.maiorTarefa} ms (${m.quadros} quadros medidos)`

async function contarNaStore(page: Page): Promise<string> {
  return page.evaluate(() => {
    const s = (window as unknown as { __labSonda: { mapStore: { getState: () => { map: { width: number; height: number; regions: unknown[]; walls: { door: unknown }[]; aguas?: unknown[]; pins: unknown[]; tokens: unknown[]; props: unknown[]; lights: unknown[] } } } } }).__labSonda
    const m = s.mapStore.getState().map
    return `${m.width}x${m.height}, salas ${m.regions.length}, portas ${m.walls.filter((w) => w.door).length}, águas ${m.aguas?.length ?? 0}, pinos ${m.pins.length}, fichas ${m.tokens.length}, objetos ${m.props.length}, luzes ${m.lights.length}`
  })
}

/** Leva o ponto do mundo ao centro da tela (botão do meio) e ajusta o zoom pela roda até a casa ter ~`alvo` px. */
async function olharPara(page: Page, mundo: { x: number; y: number }, alvo: number): Promise<void> {
  const tela = await page.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  const centro = { x: tela.x + tela.width / 2, y: tela.y + tela.height / 2 }
  for (let i = 0; i < 80; i += 1) {
    const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
    const casa = CASA * p.escala
    if (Math.abs(casa - alvo) / alvo < 0.12) break
    await page.mouse.move(p.x, p.y)
    await page.mouse.wheel(0, casa > alvo ? 100 : -100)
    await page.waitForTimeout(60)
  }
  for (let i = 0; i < 6; i += 1) {
    const p = await naTela(page, 'appMestre', mundo.x, mundo.y)
    if (Math.hypot(p.x - centro.x, p.y - centro.y) < 20) break
    const dentro = (q: { x: number; y: number }): { x: number; y: number } => ({ x: Math.min(Math.max(q.x, tela.x + 10), tela.x + tela.width - 10), y: Math.min(Math.max(q.y, tela.y + 10), tela.y + tela.height - 10) })
    const de = dentro(p)
    await arrastar(page, de, dentro({ x: de.x + (centro.x - p.x), y: de.y + (centro.y - p.y) }), 300, 'middle')
    await page.waitForTimeout(200)
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('abre no mestre e na jogadora, conta, mede e tira 3 prints (a, f, g)', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  await mestre.setViewportSize({ width: 1920, height: 1080 })
  const erros: string[] = []
  mestre.on('pageerror', (e) => erros.push(`mestre: ${e.message}`))
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: 'Esgoto: o grande', codigo: 'ESGOTO', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: 10_000 })
  jogadora.on('pageerror', (e) => erros.push(`jogadora: ${e.message}`))
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: 15_000 }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(2_500)
  console.log(`[a] mestre, pela store: ${await contarNaStore(mestre)}`)
  const gpu = await mestre.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '?'
  })
  console.log(`[f] GPU: ${gpu}; servidor de desenvolvimento (npm run dev), sonda lab-quadro ligada`)

  // (g) 1: o mapa inteiro
  const meio = { x: 70 * CASA, y: 48 * CASA }
  await olharPara(mestre, meio, 9)
  await mestre.waitForTimeout(1_200)
  const tela = await mestre.locator('canvas').first().boundingBox()
  if (tela === null) throw new Error('sem canvas')
  await mestre.screenshot({ path: resolve(PASTA, 't1-visao-geral.png'), clip: tela })

  // (f) parado no mapa inteiro, no mestre e na jogadora
  const mestreParado = await medir(mestre, MEDIR_MS)
  const jogadoraParada = await medir(jogadora, MEDIR_MS)
  console.log(`[f] mestre parado (mapa inteiro): ${texto(mestreParado)}`)
  console.log(`[f] jogadora parada: ${texto(jogadoraParada)}`)

  // (g) 2: o Mercado; (f) o mestre arrasta a ficha da jogadora perto
  await olharPara(mestre, { x: 30 * CASA, y: 11 * CASA }, 26)
  await mestre.waitForTimeout(1_200)
  await mestre.screenshot({ path: resolve(PASTA, 't1-mercado.png'), clip: tela })
  // (g) 3: a Montante, com a galeria da descarga
  await olharPara(mestre, { x: 88 * CASA, y: 10 * CASA }, 26)
  await mestre.waitForTimeout(1_200)
  await mestre.screenshot({ path: resolve(PASTA, 't1-montante.png'), clip: tela })
  // (g) 4 a 7: os recortes de perto dos lugares que o dono achou errados (19/12): o canal do capataz, os poços da
  // chuva com a banqueta, a cisterna (coletor B e comporta-mestra) e o canal do acampamento.
  for (const [nome, x, y, zoom] of [['zoom-canal-do-capataz', 40, 8.5, 55], ['zoom-pocos-da-chuva', 82, 15, 45], ['zoom-cisterna', 74, 52, 45], ['zoom-acampamento', 56.5, 42.5, 80]] as const) {
    await olharPara(mestre, { x: x * CASA, y: y * CASA }, zoom)
    await mestre.waitForTimeout(1_200)
    await mestre.screenshot({ path: resolve(PASTA, `${nome}.png`), clip: tela })
  }

  // (f) a ficha andando: o mestre arrasta a Lara 6 casas no hub, 3 vezes; a jogadora arrasta a dela
  await olharPara(mestre, { x: 74 * CASA, y: 36 * CASA }, 50)
  const lara = async (page: Page, chave: 'appMestre' | 'appJogador'): Promise<{ x: number; y: number; escala: number }> => {
    const pos = await page.evaluate(() => {
      const s = (window as unknown as { __labSonda?: { mapStore?: { getState: () => { map: { tokens: { id: string; x: number; y: number }[] } } } } }).__labSonda
      const t = s?.mapStore?.getState().map.tokens.find((k) => k.id === 'lara')
      return t ? { x: t.x, y: t.y } : null
    })
    if (pos === null) return naTela(page, chave, 72.5 * CASA, 35.5 * CASA)
    return naTela(page, chave, pos.x, pos.y)
  }
  const mestreAndando = await medir(mestre, MEDIR_MS, async () => {
    for (let i = 0; i < 3; i += 1) {
      const p = await lara(mestre, 'appMestre')
      await arrastar(mestre, p, { x: p.x + (i % 2 === 0 ? 1 : -1) * 6 * CASA * p.escala, y: p.y }, 1_000)
      await mestre.waitForTimeout(150)
    }
  })
  console.log(`[f] mestre arrastando a ficha (3 passadas de 6 casas, perto): ${texto(mestreAndando)}`)
  const jogadoraAndando = await medir(jogadora, MEDIR_MS, async () => {
    for (let i = 0; i < 2; i += 1) {
      const p = await lara(jogadora, 'appJogador')
      await arrastar(jogadora, p, { x: p.x + (i % 2 === 0 ? 1 : -1) * 3 * CASA * p.escala, y: p.y }, 1_000)
      await jogadora.waitForTimeout(300)
    }
  })
  console.log(`[f] jogadora arrastando a dela (2 passadas de 3 casas): ${texto(jogadoraAndando)}`)
  // (f) pan e zoom no mestre (o limite de tarefa longa de 100 ms é deste gesto)
  const centro = { x: tela.x + tela.width / 2, y: tela.y + tela.height / 2 }
  const panEZoom = await medir(mestre, MEDIR_MS, async () => {
    await arrastar(mestre, centro, { x: centro.x - 400, y: centro.y - 200 }, 800, 'middle')
    await arrastar(mestre, { x: centro.x - 400, y: centro.y - 200 }, centro, 800, 'middle')
    for (let i = 0; i < 12; i += 1) {
      await mestre.mouse.wheel(0, i < 6 ? 100 : -100)
      await mestre.waitForTimeout(80)
    }
  })
  console.log(`[f] mestre pan e zoom: ${texto(panEZoom)}`)
  console.log(`[a] erros de página: ${erros.length === 0 ? 0 : erros.join(' | ')}`)
  expect(erros).toEqual([])
})
