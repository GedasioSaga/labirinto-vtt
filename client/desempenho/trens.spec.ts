/**
 * OS TRENS DE CARGA (28/12/2026): três trens de oito carros (24) andando sozinhos num mapa de 200 x 200, com quatro jogadoras na sala e
 * uma ficha a bordo, na tela do mestre e na da jogadora. Meta com a vista andando e no zoom: p95 do quadro até 33,4 ms e nenhuma tarefa de
 * 200 ms ou mais. Só a passageira tem página de verdade; as outras três entram pelo fio, e o mestre calcula e manda a vista delas igual.
 *
 * Da pasta client, pela fila do navegador:
 *   LAB_DES_MODO=dev npx playwright test -c playwright.desempenho.config.ts trens
 * `LAB_TRENS_FOTOS`: pasta para as fotos (fora do repositório). Vazio = só os números.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from '../e2e/helpers/lanDeMentira'
import { addToken, createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Trilho } from '../src/types/map'
import type { TipoDeVagao, Trem } from '../src/types/mapa/trens'

const G = 64
const CELULAS = 200
const TELA = { width: 1600, height: 900 }
const PASTA = 'C:/appdata/maps/map_trens'
const AVENTURA = 'Pátio dos três trens'
const CENA = 'scene_trens'
const CODIGO = 'TREM24'
const ANA = { clientId: 'c-ana', nome: 'Ana', ficha: 'Ficha Ana' }
const PELO_FIO = ['Bia', 'Caio', 'Davi']
const FOTOS = process.env.LAB_TRENS_FOTOS ?? ''
const META_P95_MS = 33.4
const TAREFA_LONGA_MS = 200

const MEIO_DO_PATIO = { x: 70 * G, y: 60 * G }
/** Os raios das três voltas, em casas: a de dentro passa num túnel. */
const VOLTAS = [{ rx: 36, ry: 25 }, { rx: 29, ry: 18 }, { rx: 22, ry: 11 }]
const CARROS: readonly TipoDeVagao[] = ['diesel', 'fechado', 'minerio', 'tanque', 'fechado', 'minerio', 'tanque', 'fechado']
const PONTOS = 16

type Ponto = { x: number; y: number }

const naVolta = (qual: number, k: number): Ponto => {
  const ang = (k / PONTOS) * 2 * Math.PI
  return { x: MEIO_DO_PATIO.x + VOLTAS[qual].rx * G * Math.cos(ang), y: MEIO_DO_PATIO.y + VOLTAS[qual].ry * G * Math.sin(ang) }
}

function patio(): MapData {
  const trilhos: Trilho[] = VOLTAS.map((_, i) => ({
    id: `volta-${i}`,
    tipo: 'carga',
    bitola: 1.4,
    anel: true,
    pontos: Array.from({ length: PONTOS }, (_, k) => naVolta(i, k)),
    ...(i === 2 ? { trechos: [{ jeito: 'tunel' as const, de: 9, ate: 13 }] } : {}), // as const: o tipo do trecho é uma lista fechada
  }))
  const trens: Trem[] = VOLTAS.map((_, i) => ({
    id: `trem-${i}`,
    trilho: `volta-${i}`,
    pos: 3,
    sentido: 1,
    vagoes: CARROS.map((tipo, k) => ({ id: `v-${i}-${k}`, tipo, ...(tipo === 'minerio' ? { carga: (['carvao', 'ferro', 'areia'] as const)[i] } : {}) })), // as const: as cargas são uma lista fechada
    velocidade: 6 + i,
    sozinho: { esperaS: 4 },
  }))
  let map: MapData = {
    ...createEmptyMap(CENA, AVENTURA, CELULAS, CELULAS, G),
    background: { type: 'color', src: '#5d6b45' },
    fog: { mode: 'per-token', revealed: [] },
    visionCells: 40,
    periodoFixo: 'dia',
    trilhos,
    trens,
  }
  // A ficha da jogadora nasce em cima da locomotiva da volta de fora; as outras três ficam no pátio, longe dos trilhos.
  const frente = naVolta(0, 3)
  map = addToken(map, { id: 'tok-Ana', characterId: 'p-Ana', name: ANA.ficha, x: frente.x + 2 * G, y: frente.y - 0.9 * G, size: 1, image: null, color: '#3cff00' })
  PELO_FIO.forEach((nome, i) => {
    map = addToken(map, { id: `tok-${nome}`, characterId: `p-${nome}`, name: `Ficha ${nome}`, x: MEIO_DO_PATIO.x + (i - 1) * 3 * G, y: MEIO_DO_PATIO.y, size: 1, image: null, color: '#c0392b' })
  })
  return map
}

function disco(map: MapData): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [ANA.nome, ...PELO_FIO].map((nome) => ({ id: `p-${nome}`, name: `Ficha ${nome}`, tipo: 'jogador', atributos }))
  const aventura = { version: 1, id: 'adv_trens', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return { [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2), 'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }), [`${PASTA}/map.json`]: serializeMap(map) }
}

type Lado = 'appMestre' | 'appJogador'
interface JanelaDaMedida {
  __longas?: number[][]
  __quadros?: number[]
  __labSonda?: Partial<Record<Lado, { stage: { children: Array<{ scale: { x: number }; toGlobal: (p: Ponto) => Ponto }> } }>>
}

/**
 * O React de desenvolvimento compara as propriedades de cada componente para mostrá-las no painel do navegador: no perfil da página da
 * jogadora (28/12/2026) isso era 174 dos 224 ms de cada tarefa longa, e o React do app publicado não o tem. Ele só o faz se achar
 * `console.timeStamp`: sem ele, sobra o que é do Labirinto (e o resto do custo do modo de desenvolvimento, que segue contando).
 */
async function coletar(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(console, 'timeStamp', { value: undefined })
    const alvo = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const longas: number[][] = (alvo.__longas = [])
    const quadros: number[] = (alvo.__quadros = [])
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push([e.startTime, e.duration])
    }).observe({ entryTypes: ['longtask'] })
    const quadro = (t: number) => {
      quadros.push(t)
      requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
  })
}

async function naTela(page: Page, lado: Lado, ponto: Ponto): Promise<Ponto & { escala: number }> {
  return page.evaluate(
    ({ lado, ponto }) => {
      const mundo = (window as unknown as JanelaDaMedida).__labSonda?.[lado]?.stage.children[0] // as: a sonda pendura no window
      if (mundo === undefined) throw new Error(`sem ${lado} na sonda`)
      const g = mundo.toGlobal(ponto)
      const caixa = document.querySelector('canvas')?.getBoundingClientRect()
      return { x: g.x + (caixa?.left ?? 0), y: g.y + (caixa?.top ?? 0), escala: mundo.scale.x }
    },
    { lado, ponto },
  )
}

const MEIO = { x: TELA.width * 0.42, y: TELA.height * 0.42 }

/** A casa com `px` na tela e o `ponto` do mundo no meio da vista. */
async function enquadrar(page: Page, lado: Lado, ponto: Ponto, px: number): Promise<void> {
  for (let i = 0; i < 80; i++) {
    const { escala } = await naTela(page, lado, ponto)
    if (Math.abs(escala * G - px) < px * 0.08) break
    await page.mouse.move(MEIO.x, MEIO.y)
    await page.mouse.wheel(0, escala * G < px ? -60 : 60)
    await page.waitForTimeout(40)
  }
  for (let i = 0; i < 30; i++) {
    const c = await naTela(page, lado, ponto)
    const dx = Math.max(-500, Math.min(500, MEIO.x - c.x))
    const dy = Math.max(-300, Math.min(300, MEIO.y - c.y))
    if (Math.hypot(dx, dy) < 12) break
    await page.mouse.move(MEIO.x - dx / 2, MEIO.y - dy / 2)
    await page.mouse.down({ button: 'middle' })
    await page.mouse.move(MEIO.x + dx / 2, MEIO.y + dy / 2, { steps: 6 })
    await page.mouse.up({ button: 'middle' })
    await page.waitForTimeout(60)
  }
}

interface Numeros {
  p95: number
  pior: number
  quadros: number
  longas: number
  maiorTarefa: number
}

/** Doze segundos: a vista parada com os trens passando, a vista andando em roda e o zoom que vai e volta. */
async function volta(page: Page): Promise<Record<string, Numeros>> {
  const fases: [string, number][] = []
  const comeca = async (fase: string) => void fases.push([fase, await page.evaluate(() => performance.now())])
  await comeca('parada')
  await page.waitForTimeout(6_000)
  await comeca('vista')
  await page.mouse.move(MEIO.x, MEIO.y)
  await page.mouse.down({ button: 'middle' })
  for (let t = 0; t <= 100; t++) {
    await page.mouse.move(MEIO.x + 320 * Math.sin((t / 50) * Math.PI), MEIO.y + 160 * Math.sin((t / 25) * Math.PI))
    await page.waitForTimeout(16)
  }
  await page.mouse.up({ button: 'middle' })
  await comeca('zoom')
  for (let t = 0; t < 60; t++) {
    await page.mouse.wheel(0, t < 30 ? 30 : -30)
    await page.waitForTimeout(30)
  }
  return page.evaluate((fases) => {
    const janela = window as unknown as JanelaDaMedida // as: campos da medida pendurados no window
    const tempos = janela.__quadros ?? []
    const um = (n: number) => Math.round(n * 10) / 10
    return Object.fromEntries(
      fases.map(([fase, de], i) => {
        const ate = fases[i + 1]?.[1] ?? Infinity
        const quadros = tempos.slice(1).map((t, k) => [t, t - tempos[k]]).filter(([t]) => t >= de && t < ate).map(([, d]) => d).sort((a, b) => a - b)
        const longas = (janela.__longas ?? []).filter(([t]) => t >= de && t < ate).map(([, d]) => d)
        return [fase, { p95: um(quadros[Math.floor(quadros.length * 0.95)] ?? 0), pior: um(quadros.at(-1) ?? 0), quadros: quadros.length, longas: longas.length, maiorTarefa: um(Math.max(0, ...longas)) }]
      }),
    )
  }, fases)
}

/** Uma jogadora sem página: o pedido de entrada dela chega ao mestre pelo fio, e o mestre manda a vista dela como a de qualquer uma. */
async function entraPeloFio(mestre: Page, rede: RedeDeMentira, nome: string): Promise<void> {
  await mestre.evaluate(({ clientId, msg }) => {
    window.__apEmitirTauri?.('net:message', { clientId, msg })
    // Sem o sinal de vida dela o mestre a dá por fora, e para de mandar.
    setInterval(() => window.__apEmitirTauri?.('net:message', { clientId, msg: { type: 'ping' } }), 2_000)
  }, { clientId: `c-${nome}`, msg: { type: 'join', code: rede.codigo, name: nome } })
}

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS === '') return
  mkdirSync(FOTOS, { recursive: true })
  await page.screenshot({ path: join(FOTOS, `${nome}.png`) })
}

/** Os trens de perto, o túnel, e o console por cliques: abrir no vagão, frear, montar. */
async function fotosDoTrem(mestre: Page, ana: Page): Promise<void> {
  await mestre.bringToFront()
  await enquadrar(mestre, 'appMestre', naVolta(2, 9), 44)
  for (let i = 1; i <= 3; i++) {
    await mestre.waitForTimeout(2_500)
    await foto(mestre, `mestre-tunel-${i}`)
  }
  await enquadrar(mestre, 'appMestre', naVolta(0, 4), 26)
  const console = mestre.getByRole('group', { name: 'Trem de carga 1' })
  const alvo = await naTela(mestre, 'appMestre', naVolta(0, 4))
  await mestre.keyboard.press('v')
  // O trem passa por baixo do mouse: o clique vale quando houver um vagão ali.
  await expect(async () => {
    await mestre.mouse.click(alvo.x, alvo.y)
    await expect(console).toBeVisible({ timeout: 300 })
  }).toPass({ timeout: 60_000 })
  await console.getByRole('button', { name: 'Apitar' }).click()
  await foto(mestre, 'console-andando')
  await console.getByRole('button', { name: 'Andar sozinho' }).click()
  await console.getByRole('button', { name: 'Frear' }).click()
  await console.getByRole('button', { name: 'Frear' }).click()
  await expect(console.getByText('Parado', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(console.getByText(`A bordo: ${ANA.ficha}`)).toBeVisible()
  await ana.bringToFront()
  await expect(ana.getByRole('button', { name: 'Descer do trem' })).toBeVisible({ timeout: 10_000 })
  await foto(ana, 'jogadora-parada')
  await ana.getByRole('button', { name: 'Descer do trem' }).click()
  await expect(ana.getByRole('button', { name: 'Subir no trem' })).toBeVisible({ timeout: 10_000 })
  await ana.waitForTimeout(500)
  await foto(ana, 'jogadora-desceu')
  await ana.getByRole('button', { name: 'Subir no trem' }).click()
  await expect(ana.getByRole('button', { name: 'Descer do trem' })).toBeVisible({ timeout: 10_000 })
  await mestre.bringToFront()
  await console.getByRole('button', { name: 'Montar' }).click()
  await console.getByRole('radio', { name: 'Vagão de minério' }).first().click()
  await foto(mestre, 'montar')
  // Outro trem na mesma linha, pela ficha dela: o clique no trilho a abre, e o segundo clique põe a locomotiva.
  await console.getByRole('button', { name: 'Apagar o trem' }).click()
  const trilho = await naTela(mestre, 'appMestre', naVolta(0, 3))
  await mestre.mouse.click(trilho.x, trilho.y)
  await mestre.getByRole('button', { name: 'Pôr um trem de carga' }).click()
  await foto(mestre, 'ficha-da-linha')
  await mestre.mouse.click(trilho.x, trilho.y)
  await expect(mestre.getByRole('group', { name: 'Trem de carga 3' })).toBeVisible()
  await foto(mestre, 'trem-novo')
}

test.afterEach(fecharAsJogadoras)

test('três trens, 24 carros, quatro jogadoras e uma passageira', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ baseURL, viewport: TELA, deviceScaleFactor: 1 })
  const mestre = await ctx.newPage()
  await coletar(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(patio()), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, { clientId: ANA.clientId, nome: ANA.nome, viewport: TELA, espera: 60_000, antesDeAbrir: coletar })
  await mestreAtribui(mestre, ANA.nome, ANA.ficha)
  for (const nome of PELO_FIO) {
    await entraPeloFio(mestre, rede, nome)
    await mestreAtribui(mestre, nome, `Ficha ${nome}`)
  }
  await expect(mestre.locator('[data-vagoes="24"]')).toHaveCount(1, { timeout: 60_000 })
  await expect(ana.getByText('No trem', { exact: true })).toBeVisible({ timeout: 60_000 })
  const numeros: Record<string, Record<string, Numeros>> = {}
  for (const [page, lado] of [[mestre, 'appMestre'], [ana, 'appJogador']] as const) { // as const: só fixa os dois nomes da sonda
    await page.bringToFront()
    await enquadrar(page, lado, MEIO_DO_PATIO, 22)
    await page.waitForTimeout(3_000)
    await foto(page, `${lado}-tres-trens`)
    numeros[lado] = await volta(page)
    await foto(page, `${lado}-depois`)
  }
  console.log(`MEDIDA trens ${JSON.stringify(numeros)}`)
  await expect(ana.getByText('No trem', { exact: true }), 'ela continua a bordo').toBeVisible()
  if (FOTOS !== '') await fotosDoTrem(mestre, ana)
  await ctx.close()
  for (const [lado, fases] of Object.entries(numeros)) {
    for (const [fase, { p95, maiorTarefa }] of Object.entries(fases)) {
      expect.soft(p95, `${lado}, ${fase}: p95 do quadro`).toBeLessThanOrEqual(META_P95_MS)
      expect.soft(maiorTarefa, `${lado}, ${fase}: a maior tarefa`).toBeLessThan(TAREFA_LONGA_MS)
    }
  }
})
