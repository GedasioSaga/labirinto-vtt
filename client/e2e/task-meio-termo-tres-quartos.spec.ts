// VISTA 3/4 DOS MÓVEIS (Meio-Termo, MT11), no Chromium (Vite dev), só PC:
// 1. Tempo a 3x de CADA tipo do catálogo em 3/4, com a semente do app
//    (`chaveDoMovel`): a fria (a primeira imagem de uma página nova, motor
//    frio; teto registrado de 100 ms, convenção da seção 7 do plano) e a
//    mediana morna de 5 (teto de 50 ms), sem tarefa longa >= 200 ms. Cada
//    tipo abre uma página em branco, que carrega do Vite só a chave e a
//    pintura do móvel (metade dos módulos de antes), em partes de 80 tipos: o
//    catálogo passou de 470 e não cabia mais num teste só de 300 s.
// 2. O jogador com uma sala mobiliada em 3/4 e a obra ligada (`?obra=meio-termo`),
//    o mapa passado pelo recorte de verdade (`filterMapForPlayer`): do Entrar
//    à tela parada, nenhuma tarefa longa >= 200 ms e o p95 do intervalo entre
//    quadros <= 20 ms (controle: a mesma sala "de cima").
// 3. PROVA (só com GERAR_PROVAS_MT11=1): o jogador a 1440 com a sala em 3/4.
import { writeFileSync } from 'node:fs'
import { test, expect, type Browser, type Page, type WebSocketRoute } from '@playwright/test'
import { addProp, addToken, createEmptyMap, setShowGrid } from '../src/lib/mapFactory'
import { criarMovel } from '../src/lib/mobilia'
import { TIPOS_MOBILIA } from '../src/lib/mobilia/tipos'
import { ehMovelDeImagem } from '../src/lib/mobilia/moveisDeImagem'
import { createExploration, encodeExploration } from '../src/lib/exploration'
import { filterMapForPlayer, planOfWholeMap } from '../src/lib/fogFilter'
import { deserializeMap, serializeMap } from '../src/lib/mapFile'
import { MATERIAIS } from '../src/texturas/meioTermo/materiais'
import type { MapData, Prop, Region, RegionPoint, TipoMobilia, Wall } from '../src/types/map'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'

const GRADE = 64
const COLUNAS = 22
const LINHAS = 14
const CASA = 50
const TETO_MORNA_MS = 50
const TETO_FRIA_MS = 100
const TETO_DA_TAREFA_LONGA_MS = 200
const TETO_DO_P95_DO_QUADRO_MS = 20
const MORNAS = 5
const TIPOS_POR_PARTE = 80
const JANELA_DOS_QUADROS_MS = 3000
const GERAR_PROVAS = process.env.GERAR_PROVAS_MT11 === '1'
const DESTINO_DO_JOGADOR = '../docs/design/objetos/provas/mt11-jogador-1440.png'

test.use({ trace: 'off', video: 'off', viewport: { width: 1440, height: 900 }, contextOptions: { reducedMotion: 'reduce' } })

/** Uma página sem app, na origem do Vite: só o que a medida importa é carregado. */
const PAGINA_EM_BRANCO = '/so-a-medida.html'

async function abrirPaginaEmBranco(page: Page): Promise<void> {
  await page.route((url) => url.pathname === PAGINA_EM_BRANCO, (rota) => rota.fulfill({ contentType: 'text/html', body: '<!doctype html><title>medida</title>' }))
  await page.goto(PAGINA_EM_BRANCO)
}

async function observarTarefasLongas(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const longas: number[] = []
    Object.defineProperty(window, '__tarefasLongasMt11', { value: longas })
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push(e.startTime, e.duration)
    }).observe({ type: 'longtask', buffered: true })
  })
}

async function tarefasLongas(page: Page, desde = 0): Promise<number[]> {
  const pares = await page.evaluate(() => {
    const v: unknown = Reflect.get(window, '__tarefasLongasMt11')
    return Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number') : []
  })
  const duracoes: number[] = []
  for (let i = 0; i + 1 < pares.length; i += 2) if (pares[i] >= desde) duracoes.push(pares[i + 1])
  return duracoes
}

interface TempoDoTipo {
  readonly tipo: TipoMobilia
  readonly fria: number
  readonly morna: number
  readonly maiorTarefa: number
}

/** Cada tipo numa página nova (motor frio), um por vez. */
async function medirTipos(browser: Browser, tipos: readonly TipoMobilia[]): Promise<TempoDoTipo[]> {
  const tempos: TempoDoTipo[] = []
  for (const tipo of tipos) {
    const page = await browser.newPage()
    await observarTarefasLongas(page)
    await abrirPaginaEmBranco(page)
    const prop: Prop = { ...criarMovel(tipo, { x: 0, y: 0 }, CASA, `e2e-${tipo}`), mobiliaCor: MATERIAIS.carvalho.hex }
    const [lido] = deserializeMap(serializeMap({ ...createEmptyMap('map_tres_quartos', 'Tres quartos', 4, 4, CASA), props: [prop] })).props
    if (lido === undefined) throw new Error('o mapa da peça veio sem a peça')
    const medida = await page.evaluate(
      async ({ peca, mornasPedidas }) => {
        const moveis = (await import(/* @vite-ignore */ '/src/texturas/meioTermo/moveis/index.ts')) as typeof import('../src/texturas/meioTermo/moveis') // cast seguro: o módulo servido pelo Vite
        const chaves = (await import(/* @vite-ignore */ '/src/pixi/moveis/chaveDoMovel.ts')) as typeof import('../src/pixi/moveis/chaveDoMovel') // idem
        const chave = chaves.chaveDoMovel(JSON.parse(peca) as Prop, 3, 1, 'tres-quartos') // cast seguro: o JSON do Prop que o leitor do app acabou de devolver
        if (chave === null) throw new Error('sem desenho com textura')
        const medir = (): number => {
          const t0 = performance.now()
          moveis.pintarMovel(chave.desenho, moveis.escalaDoNivel(3))
          return performance.now() - t0
        }
        // Uma pintura por tarefa (o app pinta em fatias de 8 ms): sem a folga, as 6 medidas juntas viravam UMA tarefa longa da medida.
        const folga = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))
        const fria = medir()
        const mornas: number[] = []
        for (let i = 0; i < mornasPedidas; i += 1) {
          await folga()
          mornas.push(medir())
        }
        mornas.sort((a, b) => a - b)
        return { fria, morna: mornas[Math.floor(mornasPedidas / 2)] }
      },
      // A peça vai como texto: o `Prop` passado de fora virava `Unboxed<Prop>` no Playwright, fundo demais para o tsc
      // (TS2589), como em task-guias-desenho.spec.ts.
      { peca: JSON.stringify(lido), mornasPedidas: MORNAS },
    )
    tempos.push({ tipo, ...medida, maiorTarefa: Math.max(0, ...(await tarefasLongas(page))) })
    await page.close()
  }
  return tempos
}

/**
 * Os tipos com desenho por código. O móvel de imagem (20/12/2026, `lib/mobilia/moveisDeImagem.ts`) é um PNG pronto do
 * estúdio e não tem desenho 3/4 (`chaveDoMovel` devolve null por decisão); qualquer outro tipo sem chave segue sendo
 * erro ("sem desenho com textura").
 */
const TIPOS_DESENHADOS = TIPOS_MOBILIA.filter((tipo) => !ehMovelDeImagem(tipo))
const PARTES = Math.ceil(TIPOS_DESENHADOS.length / TIPOS_POR_PARTE)
for (let parte = 1; parte <= PARTES; parte += 1) {
  test(`tempo a 3x de cada tipo do catálogo em 3/4 (parte ${parte} de ${PARTES}), semente do app: fria <= 100 ms (registrada), mediana morna <= 50 ms, sem tarefa longa >= 200 ms`, async ({ browser }) => {
    // Cada tipo abre uma página nova e carrega o motor inteiro (3,5 a 5,3 s medidos em 23/12/2026, com 575 tipos): 80 por
    // parte passavam dos 5 min, e o teste caía sem dizer que peça é lenta. Os tetos por peça são os mesmos.
    test.setTimeout(900_000)
    const tempos = await medirTipos(browser, TIPOS_DESENHADOS.slice((parte - 1) * TIPOS_POR_PARTE, parte * TIPOS_POR_PARTE))
    console.log(`[medida] 3/4 a 3x no Chromium, fria / mediana morna de ${MORNAS} (maior tarefa longa da página): ${tempos.map((t) => `${t.tipo} ${t.fria.toFixed(1)} / ${t.morna.toFixed(1)} (${t.maiorTarefa.toFixed(0)})`).join('; ')}`)
    const acimaDoTeto = tempos.filter((t) => t.fria > TETO_FRIA_MS || t.morna > TETO_MORNA_MS || t.maiorTarefa >= TETO_DA_TAREFA_LONGA_MS)
    expect(acimaDoTeto).toEqual([])
  })
}

// ---------- o jogador com a sala mobiliada ----------

function anel(x0: number, y0: number, x1: number, y1: number): RegionPoint[] {
  return [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
}

const SALA = { x0: 2 * GRADE, y0: 2 * GRADE, x1: 18 * GRADE, y1: 12 * GRADE }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function salaMobiliada(vista: MapData['vistaDosMoveis']): MapData {
  let map = setShowGrid(createEmptyMap('mt11-jogador', 'Taverna', COLUNAS, LINHAS, GRADE), false)
  const sala: Region = { id: 'taverna', points: anel(SALA.x0, SALA.y0, SALA.x1, SALA.y1), tag: '', fillColor: '#6b5a48', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Taverna' } }
  map = {
    ...map,
    regions: [sala],
    walls: [parede('n', SALA.x0, SALA.y0, SALA.x1, SALA.y0), parede('s', SALA.x0, SALA.y1, SALA.x1, SALA.y1), parede('o', SALA.x0, SALA.y0, SALA.x0, SALA.y1), parede('l', SALA.x1, SALA.y0, SALA.x1, SALA.y1)],
    ...(vista === undefined ? {} : { vistaDosMoveis: vista }),
  }
  const g = (casas: number): number => casas * GRADE
  const poe = (tipo: TipoMobilia, x: number, y: number, extra: Partial<Prop> = {}): void => {
    map = addProp(map, { ...criarMovel(tipo, { x: g(x), y: g(y) }, GRADE, `${tipo}-${x}-${y}`), ...extra })
  }
  poe('tapete', 9, 7.5, { width: g(4), height: g(3) })
  poe('mesa', 9, 7, { width: g(2), height: g(1), mobiliaCor: MATERIAIS.carvalho.hex })
  poe('cadeira', 8.5, 6.2)
  poe('cadeira', 9.5, 7.9, { rotation: 180 })
  poe('mesaRedonda', 13.5, 9, { mobiliaCor: MATERIAIS.nogueira.hex })
  poe('catre', 3.2, 4)
  poe('catre', 4.6, 4, { mobiliaCor: MATERIAIS.nogueira.hex })
  poe('bau', 3.5, 6, { mobiliaCor: MATERIAIS.velha.hex })
  poe('armario', 7, 2.7)
  poe('aparador', 12, 2.6)
  poe('barril', 16.8, 3.2)
  poe('barril', 16.2, 3.9, { mobiliaCor: MATERIAIS.nogueira.hex })
  poe('caixa', 17, 5)
  poe('fogueira', 15.5, 10.4)
  poe('lampiao', 5.5, 9.5)
  poe('vaso', 2.7, 11.2)
  poe('mesaQuadrada', 6, 10.5, { mobiliaCor: MATERIAIS.velha.hex })
  return addToken(map, { id: 'ficha-ana', characterId: null, name: 'Ana', x: g(11), y: g(5), size: 1, image: null })
}

function hostCom(mapa: MapData): (ws: WebSocketRoute) => void {
  const doArquivo = deserializeMap(serializeMap(mapa))
  const recorte = filterMapForPlayer(doArquivo, 'p-ana', { 'p-ana': ['ficha-ana'] }, COLUNAS * GRADE, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, planOfWholeMap(doArquivo)).map
  if (recorte.vistaDosMoveis !== mapa.vistaDosMoveis) throw new Error('o recorte não levou a vista dos móveis')
  const explored = encodeExploration(createExploration(doArquivo))
  const snapshot = JSON.stringify({ type: 'snapshot', rev: 1, map: recorte, vision: [anel(0, 0, COLUNAS * GRADE, LINHAS * GRADE)], explored, ownTokens: ['ficha-ana'], concealed: [], sceneName: doArquivo.name })
  return (ws) => {
    ws.onMessage((bruto) => {
      const msg: unknown = JSON.parse(typeof bruto === 'string' ? bruto : bruto.toString('utf8'))
      if (typeof msg !== 'object' || msg === null || !('type' in msg)) return
      // O mestre de verdade responde ao `ping`; sem resposta a tela fica em "Reconectando..." de tempos em tempos e nunca para.
      if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }))
      if (msg.type !== 'join') return
      ws.send(JSON.stringify({ type: 'welcome', playerId: 'p-ana', resumeToken: 'tok-ana', name: 'Ana' }))
      ws.send(snapshot)
    })
  }
}

interface Abertura {
  readonly longas: number[]
  readonly p95: number
  readonly quadros: number
}

/** Abre o jogador, mede os quadros por 3 s a partir do Entrar e espera a tela parar. */
async function abrirJogador(page: Page, mapa: MapData): Promise<Abertura> {
  await observarTarefasLongas(page)
  await page.routeWebSocket((url) => url.pathname === '/ws', hostCom(mapa))
  await page.goto('/player.html?obra=meio-termo')
  await page.getByLabel('Código da mesa online').fill('MT11JG')
  await page.getByLabel('Seu nome').fill('Ana')
  const noClique = await page.evaluate(() => performance.now())
  const quadros = page.evaluate(
    (janela) =>
      new Promise<number[]>((resolve) => {
        const deltas: number[] = []
        let antes = performance.now()
        const fim = antes + janela
        const passo = (agora: number): void => {
          deltas.push(agora - antes)
          antes = agora
          if (agora < fim) requestAnimationFrame(passo)
          else resolve(deltas)
        }
        requestAnimationFrame(passo)
      }),
    JANELA_DOS_QUADROS_MS,
  )
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('group', { name: 'Zoom do mapa' })).toBeVisible()
  const deltas = (await quadros).slice(1).sort((a, b) => a - b)
  let anterior = ''
  await expect
    .poll(
      async () => {
        const atual = (await page.locator('canvas').first().screenshot({ animations: 'disabled' })).toString('base64')
        const parada = atual === anterior
        anterior = atual
        return parada
      },
      { timeout: 30_000, intervals: [250, 500, 1000] },
    )
    .toBe(true)
  return { longas: await tarefasLongas(page, noClique), p95: deltas[Math.floor(deltas.length * 0.95)] ?? Infinity, quadros: deltas.length }
}

function resumo(a: Abertura): string {
  return `${a.longas.length} tarefas longas (a maior ${Math.max(0, ...a.longas).toFixed(0)} ms), p95 do quadro ${a.p95.toFixed(1)} ms em ${a.quadros} quadros`
}

test('jogador com a sala mobiliada em 3/4 e a obra ligada: tarefa longa < 200 ms e p95 do quadro <= 20 ms (controle: a sala de cima)', async ({ browser }) => {
  test.setTimeout(120_000)
  const controle = await browser.newPage()
  const deCima = await abrirJogador(controle, salaMobiliada(undefined))
  await controle.close()
  const page = await browser.newPage()
  const tres = await abrirJogador(page, salaMobiliada('tres-quartos'))
  await page.close()
  console.log(`[medida] jogador 1440, obra ligada, 17 móveis. De cima: ${resumo(deCima)}. Em 3/4: ${resumo(tres)}`)
  expect(Math.max(0, ...tres.longas)).toBeLessThan(TETO_DA_TAREFA_LONGA_MS)
  expect(tres.p95).toBeLessThanOrEqual(TETO_DO_P95_DO_QUADRO_MS)
})

// ---------- o editor de verdade: "Vista 3/4" (o móvel) e "Todos os móveis em 3/4" (o mapa) ----------

const PASTA_DO_MESTRE = 'C:/appdata/maps/map_mt11'
/** Diferença de canal (0-255) a partir da qual o pixel "mudou". */
const MUDOU = 8
type Png = Awaited<ReturnType<Page['screenshot']>>

function discoDoMestre(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_mt11', name: 'Taverna', startSceneId: 'scene_mt11', scenes: [{ id: 'scene_mt11', name: 'Taverna', file: 'map.json' }] }
  return { [`${PASTA_DO_MESTRE}/map.json`]: serializeMap(salaMobiliada(undefined)), [`${PASTA_DO_MESTRE}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/**
 * O mapa à vista entre os dois livros, abaixo do nome da cena e acima da dica da ferramenta. O canvas ocupa a janela
 * inteira, por baixo dos livros: a foto dele pegava também o botão sob o mouse e o Desfazer/Refazer do topo.
 */
const MAPA_A_VISTA = { x: 340, y: 70, width: 760, height: 640 }

async function fotoDoMapa(page: Page): Promise<Png> {
  return page.screenshot({ clip: MAPA_A_VISTA, animations: 'disabled' })
}

/** As imagens dos móveis são geradas em fatias; até lá o mapa mostra o desenho de linhas provisório, que também "para". */
async function imagensProntas(page: Page): Promise<void> {
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const raster = (await import('/src/pixi/rasterDosMoveis.ts')).rasterDosMoveis()
          return raster.prontas > 0 && raster.naFila === 0
        }),
      { timeout: 30_000 },
    )
    .toBe(true)
}

async function fotoParada(page: Page): Promise<Png> {
  // Fora do mapa: o mouse parado sobre a sala acende o contorno dela.
  await page.mouse.move(10, 10)
  await imagensProntas(page)
  let anterior = await fotoDoMapa(page)
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(150)
    const atual = await fotoDoMapa(page)
    if (atual.equals(anterior)) return atual
    anterior = atual
  }
  return anterior
}

async function fracaoQueMuda(page: Page, a: Png, b: Png): Promise<number> {
  return page.evaluate(
    async ([pngA, pngB, mudou]) => {
      const ler = async (png: string): Promise<ImageData> => {
        const imagem = new Image()
        imagem.src = `data:image/png;base64,${png}`
        await imagem.decode()
        const tela = document.createElement('canvas')
        tela.width = imagem.width
        tela.height = imagem.height
        const g = tela.getContext('2d')
        if (g === null) throw new Error('sem 2D')
        g.drawImage(imagem, 0, 0)
        return g.getImageData(0, 0, imagem.width, imagem.height)
      }
      const [x, y] = await Promise.all([ler(pngA), ler(pngB)])
      if (x.width !== y.width || x.height !== y.height) return 1
      let n = 0
      for (let i = 0; i < x.data.length; i += 4) {
        if (Math.max(Math.abs(x.data[i] - y.data[i]), Math.abs(x.data[i + 1] - y.data[i + 1]), Math.abs(x.data[i + 2] - y.data[i + 2])) >= mudou) n += 1
      }
      return n / (x.width * x.height)
    },
    [a.toString('base64'), b.toString('base64'), MUDOU] as const,
  )
}

async function vistaNaStore(page: Page): Promise<string | null> {
  return page.evaluate(async () => (await import('/src/stores/mapStore.ts')).useMapStore.getState().map.vistaDosMoveis ?? null)
}

/** Os móveis com a vista 3/4 escolhida neles mesmos (`Prop.mobiliaTresQuartos`). */
async function moveisEmTresQuartos(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await import('/src/stores/mapStore.ts')).useMapStore.getState().map.props.filter((p) => p.mobiliaTresQuartos === true).map((p) => p.id))
}

// Desde 15/11/2026 (3650bad84, pedido do mestre: ligar num objeto mudava todos) o interruptor da ficha vale só para o
// móvel; o mapa inteiro muda em Configurações do mapa, "Todos os móveis em 3/4".
test('editor com a obra: "Vista 3/4" muda só o móvel da ficha, "Todos os móveis em 3/4" muda a tela e grava no mapa, e os dois voltam com Ctrl+Z; nenhuma tarefa de 200 ms', async ({ page }) => {
  test.setTimeout(180_000)
  await observarTarefasLongas(page)
  await abrirAventuraDeMentira(page, discoDoMestre(), 'Taverna', 'MT11A', '/?obra=meio-termo')
  await page.evaluate(async () => {
    const store = (await import('/src/stores/mapStore.ts')).useMapStore.getState()
    store.setActiveTool('select')
    store.setSelection([{ kind: 'prop', id: 'mesa-9-7' }])
  })
  const interruptor = page.getByRole('checkbox', { name: 'Vista 3/4' })
  await expect(interruptor).toBeVisible()
  await expect(interruptor).not.toBeChecked()
  const antes = await fotoParada(page)
  const noClique = await page.evaluate(() => performance.now())

  // Na ficha: só a mesa escolhida.
  await interruptor.check()
  await expect.poll(() => moveisEmTresQuartos(page)).toEqual(['mesa-9-7'])
  expect(await vistaNaStore(page), 'a vista do mapa não muda pelo interruptor da ficha').toBeNull()
  const soAMesa = await fracaoQueMuda(page, antes, await fotoParada(page))
  await page.keyboard.press('Control+z')
  await expect.poll(() => moveisEmTresQuartos(page)).toEqual([])
  await expect(interruptor).not.toBeChecked()
  const sobrouDaMesa = await fracaoQueMuda(page, antes, await fotoParada(page))

  // No mapa inteiro: Configurações do mapa.
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  const configuracoes = page.getByRole('dialog', { name: 'Configurações do mapa' })
  await configuracoes.getByRole('checkbox', { name: 'Todos os móveis em 3/4' }).check()
  await expect.poll(() => vistaNaStore(page)).toBe('tres-quartos')
  await page.keyboard.press('Escape')
  await expect(configuracoes).toHaveCount(0)
  await expect(interruptor).toBeChecked()
  const mudou = await fracaoQueMuda(page, antes, await fotoParada(page))
  await page.keyboard.press('Control+z')
  await expect.poll(() => vistaNaStore(page)).toBeNull()
  await expect(interruptor).not.toBeChecked()
  const sobrou = await fracaoQueMuda(page, antes, await fotoParada(page))
  const longas = await tarefasLongas(page, noClique)
  console.log(
    `[medida] editor: a 3/4 muda ${(100 * soAMesa).toFixed(3)}% do mapa à vista só na mesa (sobra ${(100 * sobrouDaMesa).toFixed(3)}% depois do Ctrl+Z) e ${(100 * mudou).toFixed(1)}% no mapa inteiro (sobra ${(100 * sobrou).toFixed(2)}%); maior tarefa longa nos cliques ${Math.max(0, ...longas).toFixed(0)} ms`,
  )
  expect(soAMesa, 'a mesa muda na tela').toBeGreaterThan(0)
  expect(soAMesa, 'uma mesa só muda bem menos que o mapa inteiro').toBeLessThan(mudou / 4)
  expect(mudou).toBeGreaterThan(0.01)
  expect(sobrou).toBeLessThan(0.002)
  expect(Math.max(0, ...longas)).toBeLessThan(TETO_DA_TAREFA_LONGA_MS)
})

test('prova: o jogador a 1440 com a sala mobiliada em 3/4', async ({ browser }) => {
  test.skip(!GERAR_PROVAS, 'só com GERAR_PROVAS_MT11=1')
  test.setTimeout(120_000)
  const page = await browser.newPage()
  await abrirJogador(page, salaMobiliada('tres-quartos'))
  // O painel recolhido deixa a sala inteira à vista (aberto, a cama e o baú ficam por baixo dele).
  await page.getByRole('button', { name: 'Painel' }).first().click()
  await page.waitForTimeout(600)
  writeFileSync(DESTINO_DO_JOGADOR, await page.screenshot({ animations: 'disabled' }))
  await page.close()
})
