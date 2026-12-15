import { test, expect, type Page } from '@playwright/test'
import { buildSync } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Pin, Region, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * JORNADA DA CABINE (item 3c de docs/planos/mecanicas-novas/PLANO.md): só gestos, pela LAN de mentira, sem setState.
 *   1. O MESTRE abre o pino da parada do Saguão (ferramenta Pino, clique no pino), abre "Mais da viagem" e escolhe
 *      "Cabine subindo" na seção "Transição ao atravessar".
 *   2. A JOGADORA toca o pino, toca "Passar", VÊ a transição tocar (o diálogo "Transição" com o palco 3D) e chega ao
 *      Corredor de cima. Durante a transição: cada quadro e cada tarefa longa da página dela (p95 <= 17 ms, nenhuma
 *      tarefa >= 200 ms); a janela do print do meio fica fora da conta e o relato diz quanto ela durou.
 *
 * As duas cenas chegam como chegariam do pacote assinado (`scripts/pacote-animacoes.cjs`), sem rodá-lo: o esbuild
 * empacota `cabine-subindo.ts`/`cabine-descendo.ts` aqui; o mestre (que no e2e é "Tauri") lê o índice e os módulos
 * pelo `invoke` (`animacoes_ler_indice`/`animacoes_ler_arquivo`), e a jogadora pela rota `/animacoes/` do servidor da
 * sala (`page.route`). Sem isso, o Vite de dev responde HTML e o app fica sem pacote.
 *
 * O mestre não publica a câmera do mapa: o pino é achado pela imagem. Duas fichas de cor viva (Lara e Marco) em
 * pontos conhecidos dão a escala e o deslocamento; a cabeça do pino é a mancha sólida fora da cor do chão, logo acima
 * do ponto do pino. Saída: docs/design/mecanicas/cabine/jornada-*.png e jornada-relato.txt.
 */
test.use({ trace: 'off', video: 'off', viewport: { width: 1280, height: 800 }, launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] } })

const PASTA_DAS_FOTOS = '../docs/design/mecanicas/cabine'
const AVENTURA = 'TESTE-CLAUDE Cabine'
const ID_SAGUAO = 'scene_saguao'
const ID_CIMA = 'scene_andar_de_cima'
const PASTA = 'C:/appdata/maps/map_cabine'
const CODIGO = 'CABIN3'
const BIA = 'Bia'
const FICHA = 'Lara'
const SALA_DE_BAIXO = 'Saguão'
const SALA_DE_CIMA = 'Corredor de cima'
const TRANSICAO = 'Cabine subindo'
const GRADE = 50
const COLUNAS = 16
const LINHAS = 10
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const ESPERA = 10_000
const CHAO = '#6b6f73'
const VERDE = '#3cff00'
const MAGENTA = '#ff2fd0'
const PINO = { x: 550, y: 260 }
const POS_LARA = { x: 550, y: 300 }
const POS_MARCO = { x: 250, y: 150 }
const QUADRO_MAX_MS = 17
const TAREFA_LONGA_MS = 200

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function sala(id: string, nome: string): Region {
  return {
    id,
    points: [
      { x: 10, y: 10 },
      { x: LARGURA - 10, y: 10 },
      { x: LARGURA - 10, y: ALTURA - 10 },
      { x: 10, y: ALTURA - 10 },
    ],
    tag: '',
    fillColor: CHAO,
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
  }
}

function cena(id: string, nome: string, extra: Partial<MapData>): MapData {
  const base = createEmptyMap(id, nome, COLUNAS, LINHAS, GRADE)
  return {
    ...base,
    floor: [{ id: `${id}-chao`, shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    floorStyle: { ...base.floorStyle, fillColor: CHAO },
    walls: [parede(`${id}-n`, 0, 0, LARGURA, 0), parede(`${id}-l`, LARGURA, 0, LARGURA, ALTURA), parede(`${id}-s`, LARGURA, ALTURA, 0, ALTURA), parede(`${id}-o`, 0, ALTURA, 0, 0)],
    ...extra,
  }
}

function disco(): Record<string, string> {
  const pinoDeBaixo: Pin = { id: 'pino-cabine-terreo', x: PINO.x, y: PINO.y, kind: 'viagem', description: '', image: null, passagem: 'livre', destino: { sceneId: ID_CIMA, pinId: 'pino-cabine-cima' } }
  const pinoDeCima: Pin = { id: 'pino-cabine-cima', x: 400, y: 250, kind: 'viagem', description: '', image: null, destino: { sceneId: ID_SAGUAO, pinId: pinoDeBaixo.id } }
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: POS_LARA.x, y: POS_LARA.y, size: 1, image: null, color: VERDE }
  const marco: Token = { id: 'tok-marco', characterId: null, name: 'Marco', x: POS_MARCO.x, y: POS_MARCO.y, size: 1, image: null, color: MAGENTA }
  const saguao = cena('map_cabine', AVENTURA, { tokens: [lara, marco], pins: [pinoDeBaixo], regions: [sala('r-saguao', SALA_DE_BAIXO)] })
  const cima = cena('map_andar_de_cima', 'Andar de cima', { pins: [pinoDeCima], regions: [sala('r-cima', SALA_DE_CIMA)] })
  const aventura = {
    version: 1,
    id: 'adv_cabine',
    name: AVENTURA,
    startSceneId: ID_SAGUAO,
    scenes: [
      { id: ID_SAGUAO, name: AVENTURA, file: 'map.json' },
      { id: ID_CIMA, name: 'Andar de cima', file: `scenes/${ID_CIMA}/map.json` },
    ],
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(saguao),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    [`${PASTA}/scenes/${ID_CIMA}/map.json`]: serializeMap(cima),
  }
}

// --- O pacote de animações, como o servidor da sala e o Rust o entregariam -----------------------------------

interface Pacote {
  indice: string
  modulos: Record<string, string>
}

function pacoteDaCabine(): Pacote {
  const modulos: Record<string, string> = {}
  const animacoes = []
  for (const [id, nome] of [['cabine-subindo', 'Cabine subindo'], ['cabine-descendo', 'Cabine descendo']] as const) {
    const saida = buildSync({ entryPoints: [path.resolve('src/animacoes/transicao', `${id}.ts`)], bundle: true, format: 'esm', target: 'es2022', write: false, logLevel: 'silent' })
    modulos[`${id}.js`] = saida.outputFiles[0].text
    animacoes.push({ tipo: 'transicao', id, nome, arquivo: `${id}.js`, duracaoNaturalS: 5, quadroDaMiniaturaS: 2.6 })
  }
  const indice = { formato: 1, versao: 1, arquivos: Object.keys(modulos).map((nome) => ({ nome })), animacoes }
  return { indice: JSON.stringify(indice), modulos }
}

/** Mestre "Tauri": embrulha o `invoke` falso do helper assim que ele é posto na janela e responde as duas leituras do pacote. */
async function pacoteNoMestre(mestre: Page, pacote: Pacote): Promise<void> {
  await mestre.addInitScript(({ indice, modulos }) => {
    let internos: unknown
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => internos,
      set: (valor: unknown) => {
        if (typeof valor === 'object' && valor !== null) {
          const original: unknown = Reflect.get(valor, 'invoke')
          Reflect.set(valor, 'invoke', async (cmd: string, args?: unknown, opcoes?: unknown) => {
            if (cmd === 'animacoes_ler_indice') return indice
            if (cmd === 'animacoes_ler_arquivo') {
              const nome = typeof args === 'object' && args !== null ? String(Reflect.get(args, 'nome')) : ''
              const texto = modulos[nome]
              if (texto === undefined) throw new Error(`arquivo fora do pacote: ${nome}`)
              return new TextEncoder().encode(texto)
            }
            return typeof original === 'function' ? original(cmd, args, opcoes) : null
          })
        }
        internos = valor
      },
    })
  }, pacote)
}

/** Jogadora no navegador: a rota `/animacoes/` do servidor da sala (`net/server.rs`). */
async function pacoteNaJogadora(page: Page, pacote: Pacote): Promise<void> {
  // Uma rota só: um glob como "*.js*" também pega "indice.json", e a rota registrada por último ganha.
  await page.route('**/animacoes/*', (rota) => {
    const nome = decodeURIComponent(new URL(rota.request().url()).pathname.split('/').pop() ?? '')
    if (nome === 'indice.json') return rota.fulfill({ status: 200, contentType: 'application/json', body: pacote.indice })
    const texto = pacote.modulos[nome]
    return texto === undefined ? rota.fulfill({ status: 404, body: '' }) : rota.fulfill({ status: 200, contentType: 'text/javascript', body: texto })
  })
}

// --- Achar o pino pela imagem ---------------------------------------------------------------------------------

type Ponto = { x: number; y: number }

/** Centro das manchas de duas cores e a cabeça do pino (mancha sólida fora do chão) numa caixa da tela. */
async function lerTela(page: Page, alvo: { verde: string; magenta: string; chao: string; caixaDoPino: { x0: number; y0: number; x1: number; y1: number } | null }) {
  const png = await page.screenshot()
  return page.evaluate(
    async ({ b64, verde, magenta, chao, caixaDoPino }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const tela = document.createElement('canvas')
      tela.width = img.width
      tela.height = img.height
      const g = tela.getContext('2d')
      if (g === null) throw new Error('sem canvas 2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, img.width, img.height).data
      const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      const perto = (i: number, c: number[], limite: number) => Math.abs((d[i] ?? 0) - c[0]) + Math.abs((d[i + 1] ?? 0) - c[1]) + Math.abs((d[i + 2] ?? 0) - c[2]) < limite
      const centro = (c: number[]) => {
        let sx = 0
        let sy = 0
        let n = 0
        for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (perto((y * img.width + x) * 4, c, 60)) {
          sx += x
          sy += y
          n++
        }
        return n < 30 ? null : { x: sx / n, y: sy / n, n }
      }
      let cabeca: { x: number; y: number; n: number } | null = null
      if (caixaDoPino !== null) {
        const fundo = rgb(chao)
        const forte = (x: number, y: number) => x >= 0 && y >= 0 && x < img.width && y < img.height && !perto((y * img.width + x) * 4, fundo, 70)
        let sx = 0
        let sy = 0
        let n = 0
        for (let y = Math.max(0, caixaDoPino.y0); y < Math.min(img.height, caixaDoPino.y1); y++) {
          for (let x = Math.max(0, caixaDoPino.x0); x < Math.min(img.width, caixaDoPino.x1); x++) {
            // Sólido: o ponto e os quatro vizinhos a 3 px fora do chão (linha de grade, de 1 a 2 px, não conta).
            if (forte(x, y) && forte(x - 3, y) && forte(x + 3, y) && forte(x, y - 3) && forte(x, y + 3)) {
              sx += x
              sy += y
              n++
            }
          }
        }
        cabeca = n < 20 ? null : { x: sx / n, y: sy / n, n }
      }
      return { verde: centro(rgb(verde)), magenta: centro(rgb(magenta)), cabeca }
    },
    { b64: png.toString('base64'), ...alvo },
  )
}

/** O ponto do pino na tela do mestre: escala e deslocamento pelas duas fichas, a cabeça pela imagem. */
async function pinoNaTelaDoMestre(mestre: Page): Promise<{ toque: Ponto; escala: number }> {
  const fichas = await lerTela(mestre, { verde: VERDE, magenta: MAGENTA, chao: CHAO, caixaDoPino: null })
  if (fichas.verde === null || fichas.magenta === null) throw new Error(`fichas não achadas na tela do mestre: ${JSON.stringify(fichas)}`)
  const escala = (fichas.verde.x - fichas.magenta.x) / (POS_LARA.x - POS_MARCO.x)
  const naTela = (p: Ponto) => ({ x: fichas.magenta!.x + (p.x - POS_MARCO.x) * escala, y: fichas.magenta!.y + (p.y - POS_MARCO.y) * escala })
  const base = naTela(PINO)
  const caixa = { x0: Math.round(base.x - 30), y0: Math.round(base.y - 70), x1: Math.round(base.x + 30), y1: Math.round(base.y + 4) }
  const { cabeca } = await lerTela(mestre, { verde: VERDE, magenta: MAGENTA, chao: CHAO, caixaDoPino: caixa })
  if (cabeca === null) throw new Error(`o pino não aparece perto de ${JSON.stringify(base)} na tela do mestre`)
  return { toque: { x: cabeca.x, y: cabeca.y }, escala }
}

async function tocar(page: Page, p: Ponto): Promise<void> {
  const quem = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName ?? 'nada', p)
  expect(quem, `o ponto (${Math.round(p.x)}, ${Math.round(p.y)}) tem de cair no mapa`).toBe('CANVAS')
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(120)
  await page.mouse.up()
}

/** A câmera da jogadora (`data-camera`: x, y, escala), depois de parar de andar. */
async function cameraDaJogadora(page: Page): Promise<(p: Ponto) => Ponto> {
  const canvas = page.locator('canvas[data-camera]').first()
  let camera = ''
  await expect
    .poll(
      async () => {
        const agora = (await canvas.getAttribute('data-camera')) ?? ''
        const parada = agora !== '' && agora === camera
        camera = agora
        return parada
      },
      { intervals: [300], timeout: ESPERA, message: 'a câmera da jogadora não parou' },
    )
    .toBe(true)
  const [x, y, escala] = camera.split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null) throw new Error('o canvas da jogadora não tem caixa')
  return (p) => ({ x: caixa.x + x + p.x * escala, y: caixa.y + y + p.y * escala })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('cabine: o mestre escolhe "Cabine subindo" no pino e a jogadora vê a cabine subir ao atravessar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PASTA_DAS_FOTOS, { recursive: true })
  const pacote = pacoteDaCabine()
  await pacoteNoMestre(mestre, pacote)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: ESPERA, antesDeAbrir: (page) => pacoteNaJogadora(page, pacote) })
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  const relato: string[] = []

  // 1. O mestre: ferramenta Pino, clique no pino da parada, "Mais da viagem", "Cabine subindo".
  await mestre.getByRole('button', { name: 'Pino', exact: true }).click()
  await mestre.waitForTimeout(600)
  const { toque, escala } = await pinoNaTelaDoMestre(mestre)
  relato.push(`mestre: escala ${escala.toFixed(3)}, pino tocado em (${Math.round(toque.x)}, ${Math.round(toque.y)})`)
  await tocar(mestre, toque)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await expect(livro.getByRole('button', { name: 'Apagar pino de viagem' }), 'o clique no pino abre a ficha dele').toBeVisible({ timeout: ESPERA })
  const mais = livro.getByRole('button', { name: /^Mais da viagem/ })
  if ((await mais.getAttribute('aria-expanded')) !== 'true') await mais.click()
  const secao = livro.getByRole('region', { name: 'Transição ao atravessar' })
  const opcao = secao.getByRole('button', { name: new RegExp(`^${TRANSICAO}`) })
  await expect(opcao, 'a cabine do pacote aparece na galeria do mestre').toBeVisible({ timeout: ESPERA })
  await opcao.click()
  await expect(opcao).toHaveAttribute('aria-pressed', 'true')
  await opcao.scrollIntoViewIfNeeded()
  await mestre.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-1-mestre-escolheu.png` })
  relato.push(`mestre: "${TRANSICAO}" marcada na seção "Transição ao atravessar"`)

  // 2. A jogadora: toca o pino, "Passar", vê a transição e chega ao Corredor de cima.
  const ondeEstou = (sala: string) => jogadora.getByRole('button', { name: new RegExp(`^Onde estou:.*${sala}`) })
  await expect(ondeEstou(SALA_DE_BAIXO)).toBeVisible({ timeout: ESPERA })
  const painel = jogadora.locator('.pp-bar > .pp-toggle')
  if ((await painel.getAttribute('aria-expanded')) === 'true') await painel.click()
  const paraTela = await cameraDaJogadora(jogadora)
  const base = paraTela(PINO)
  const { cabeca } = await lerTela(jogadora, { verde: VERDE, magenta: MAGENTA, chao: CHAO, caixaDoPino: { x0: Math.round(base.x - 30), y0: Math.round(base.y - 70), x1: Math.round(base.x + 30), y1: Math.round(base.y + 4) } })
  if (cabeca === null) throw new Error('o pino não aparece na tela da jogadora')
  await tocar(jogadora, cabeca)
  const cartao = jogadora.getByRole('dialog').filter({ has: jogadora.getByRole('button', { name: 'Passar', exact: true }) })
  await expect(cartao, 'o toque no pino abre o cartão com "Passar"').toBeVisible({ timeout: ESPERA })

  // Quadros e tarefas longas da página dela, com o instante de cada um (para tirar a janela do print do meio).
  await jogadora.evaluate(() => {
    const coleta = { quadros: [] as Array<[number, number]>, longas: [] as Array<[number, number]>, ativo: true }
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) coleta.longas.push([e.startTime, e.duration])
    }).observe({ type: 'longtask' })
    let antes = performance.now()
    const quadro = (agora: number) => {
      coleta.quadros.push([agora, agora - antes])
      antes = agora
      if (coleta.ativo) requestAnimationFrame(quadro)
    }
    requestAnimationFrame(quadro)
    Reflect.set(window, '__quadrosDaCabine', coleta)
  })
  await cartao.getByRole('button', { name: 'Passar', exact: true }).click()
  const transicao = jogadora.getByRole('dialog', { name: 'Transição' })
  await expect(transicao, 'a jogadora vê a transição tocar').toBeVisible({ timeout: ESPERA })
  const inicio = await jogadora.evaluate(() => performance.now())
  await expect(transicao.locator('canvas.lb-transicao-tela__cena'), 'o palco 3D da cabine').toBeVisible()
  await jogadora.waitForTimeout(2_400)
  const antesDoPrint = await jogadora.evaluate(() => performance.now())
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-2-jogadora-na-cabine.png` })
  const depoisDoPrint = await jogadora.evaluate(() => performance.now())
  await expect(transicao, 'a transição termina sozinha').toBeHidden({ timeout: 20_000 })
  const fim = await jogadora.evaluate(() => performance.now())
  await expect(ondeEstou(SALA_DE_CIMA), 'depois da cabine, ela está no Corredor de cima').toBeVisible({ timeout: ESPERA })
  await jogadora.waitForTimeout(800)
  await jogadora.screenshot({ path: `${PASTA_DAS_FOTOS}/jornada-3-jogadora-chegou.png` })

  const coleta = await jogadora.evaluate(() => {
    const c = Reflect.get(window, '__quadrosDaCabine') as { quadros: Array<[number, number]>; longas: Array<[number, number]>; ativo: boolean }
    c.ativo = false
    return { quadros: c.quadros, longas: c.longas }
  })
  const fora = (t: number, dur = 0) => t + dur < antesDoPrint || t - dur > depoisDoPrint + 50
  const naTransicao = coleta.quadros.filter(([t]) => t >= inicio && t <= fim)
  const semPrint = naTransicao.filter(([t, dt]) => fora(t, dt)).map(([, dt]) => dt).sort((a, b) => a - b)
  const p95 = semPrint[Math.min(semPrint.length - 1, Math.floor(semPrint.length * 0.95))] ?? Number.POSITIVE_INFINITY
  const longas = coleta.longas.filter(([t]) => t >= inicio - 100 && t <= fim)
  const longasSemPrint = longas.filter(([t, dur]) => fora(t, dur))
  const maiorTarefa = Math.max(0, ...longasSemPrint.map(([, dur]) => dur))
  const gl = await jogadora.evaluate(() => {
    const c = document.createElement('canvas').getContext('webgl')
    const ext = c?.getExtension('WEBGL_debug_renderer_info')
    return c && ext ? String(c.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconhecido'
  })
  const medida = {
    transicaoMs: Math.round(fim - inicio),
    quadros: semPrint.length,
    p50Ms: Number((semPrint[Math.floor(semPrint.length / 2)] ?? 0).toFixed(1)),
    p95Ms: Number(p95.toFixed(1)),
    maiorQuadroMs: Number((semPrint[semPrint.length - 1] ?? 0).toFixed(1)),
    tarefasLongas: longasSemPrint.map(([, d]) => Math.round(d)),
    maiorTarefaMs: Math.round(maiorTarefa),
    janelaDoPrintMs: Math.round(depoisDoPrint - antesDoPrint),
    tarefasNaJanelaDoPrint: longas.filter(([t, d]) => !fora(t, d)).map(([, d]) => Math.round(d)),
    gl,
  }
  relato.push(`jogadora: Passar, transição "${TRANSICAO}" tocou e terminou, chegou ao ${SALA_DE_CIMA}`)
  relato.push(`MEDIDA ${JSON.stringify(medida)}`)
  writeFileSync(`${PASTA_DAS_FOTOS}/jornada-relato.txt`, `${relato.join('\n')}\n`)
  console.log(relato.join('\n'))
  expect(medida.p95Ms, 'p95 do quadro na transição').toBeLessThanOrEqual(QUADRO_MAX_MS)
  expect(medida.maiorTarefaMs, 'nenhuma tarefa longa de 200 ms ou mais').toBeLessThan(TAREFA_LONGA_MS)
})
