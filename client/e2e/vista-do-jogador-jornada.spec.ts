// A VISTA DO JOGADOR (item 10; protótipo docs/design/imersao/vista/): só com cliques. O mestre abre Livro › Esta cena ›
// "A vista do jogador", marca o andar (N08 da Torre do Farol), escolhe o retrato Farol e "Sem número", liga o lado de
// fora e abre a Sacada para o andar de baixo (N06), primeiro em "Imagem parada", depois em "Ao vivo". A Bia abre o
// "Retrato do prédio" (o andar dela aceso e a fumaça, nunca o N07 secreto), vê a paisagem além da beira do mapa e o
// andar de baixo pela Sacada, com a ficha do Vigia só no "Ao vivo".
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. O que a Bia vê é lido pelo desenho (a cor no ponto, por foto) e pelo `data-*` da camada da vista.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/vista-do-jogador-jornada.spec.ts --workers=1
// Prints e folha para o conselho: LAB_PRINTS=<pasta> (docs/design/imersao/vista-no-programa/).
// A medida (p95 do quadro da Bia com "Ao vivo" e a rotina ligada, 24 figurantes e o guarda no Pátio): LAB_MEDIR=1.
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { createExploration, encodeExploration } from '../src/lib/exploration'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { corNoChao, naTela, type Cor } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** O endereço file:// de um caminho do disco. Sem `node:url`: o tipo de mentira do e2e (`recreate/node-shim.d.ts`) não o tem. */
const urlDoArquivo = (caminho: string) => ({ href: encodeURI(`file:///${caminho.split(String.fromCharCode(92)).join('/')}`) })

const CODIGO = 'VIS001'
const BIA = 'Bia'
const FICHA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Vista do jogador'
const PREDIO = 'Torre do Farol'
const CHAVE_DO_MAPA = 'map_vista'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const CENA_N08 = { id: 'scene_n08', nome: 'Mirante', rotulo: 'N08' }
const CENA_N07 = { id: 'scene_n07', nome: 'Adega', rotulo: 'N07' }
const CENA_N06 = { id: 'scene_n06', nome: 'Cozinha', rotulo: 'N06' }
const GRADE = 50
const COLUNAS = 16
const LINHAS = 10
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** A medida: espera a rotina assentar e mede uma janela de quadros da Bia. */
const ASSENTAR_MS = 2_000
const JANELA_MS = 6_000
const P95_MAXIMO_MS = 17
const TAREFA_LONGA_MS = 200

interface Ponto {
  x: number
  y: number
}

const casa = (cx: number, cy: number): Ponto => ({ x: cx * GRADE, y: cy * GRADE })
/** A Sacada do Mirante (a abertura): 4 × 3 casas. */
const SACADA = { x0: 6 * GRADE, y0: 2 * GRADE, x1: 10 * GRADE, y1: 5 * GRADE }
/** A Lara, encostada na beira da Sacada ("Só na beira": a até 1 casa da caixa dela). */
const LARA = casa(5.5, 3.5)
/**
 * Onde o Vigia aparece na tela de cima, pela conta do protótipo (regras/olharParaBaixo.ts): o foco puxa metade do
 * caminho do meio da Sacada para o olho da Lara (x = 400 − 125 × 0,5 = 337,5; y = 175, a altura dela), e o andar de
 * baixo encolhe a 0,6 ("Média"): x = 337,5 + (400 − 337,5) × 0,6 = 375. Na parte de baixo da Sacada: os nomes das
 * salas (Sacada e Salão) ficam por cima da abertura, no meio dela.
 */
const VIGIA_NA_SACADA: Ponto = { x: 375, y: 228 }
/** O Vigia, lá embaixo (N06): debaixo da Sacada, onde a conta acima o põe (y = 175 + (228 − 175) / 0,6). */
const VIGIA = { x: 8 * GRADE, y: 175 + (VIGIA_NA_SACADA.y - 175) / 0.6 }
/** Acima disto a cor mudou de verdade; abaixo, é ruído do desenho. */
const MUDOU = 30

function sala(id: string, nome: string, x0: number, y0: number, x1: number, y1: number, fillColor: string): Region {
  return { id, tag: 'sala', fillColor, fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] }
}

function muro(id: string, x1: number, y1: number, x2: number, y2: number, barraALuz = true): Wall {
  return { id, x1, y1, x2, y2, blocksLight: barraALuz, blocksMove: true, door: null }
}

const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const contorno = (): Wall[] => [muro('w-n', 0, 0, LARGURA, 0), muro('w-l', LARGURA, 0, LARGURA, ALTURA), muro('w-s', LARGURA, ALTURA, 0, ALTURA), muro('w-o', 0, ALTURA, 0, 0)]
/**
 * O Mirante não enche o retângulo do mapa: uma casa de vazio em cima e dos lados e, no canto de cima à esquerda, um
 * vão de 3 × 2 casas sem sala (a Galeria começa depois dele), onde o céu tem de chegar até a beira das salas. Sem
 * parapeito: a parede dele era o fio claro na beira (a cor de parede do programa) que o conselho viu na volta 2.
 */
const PREDIO_DO_MIRANTE = { x0: GRADE, y0: GRADE, x1: LARGURA - GRADE, y1: ALTURA }
const GALERIA = { x0: 4 * GRADE, y0: GRADE, x1: LARGURA - GRADE, y1: 3 * GRADE }
/** Um ponto do vazio dentro do retângulo do mapa (fora de toda sala), um no canto vazio e um do chão do Salão. */
const VAZIO_DENTRO: Ponto = casa(0.5, 2)
const CANTO_VAZIO: Ponto = casa(2.5, 2)
const CHAO_DO_SALAO: Ponto = casa(3, 5.5)
/** O meio da Sacada no mapa do mestre: o contorno pinta ali (a miniatura do andar de baixo). */
const MEIO_DA_SACADA: Ponto = { x: (SACADA.x0 + SACADA.x1) / 2, y: (SACADA.y0 + SACADA.y1) / 2 }

/** O Mirante (N08), onde a Bia está: sem andar marcado (o mestre marca por cliques). Com a medida, a rotina no Pátio. */
function mirante(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, CENA_N08.nome, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda', ...casa(12.5, 8.5), size: 1, image: null, color: '#aa3333', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  // A ROTINA DE NPC da medida (o molde de e2e/task-jornada-plataformas.spec.ts): 24 figurantes e um guarda no Pátio.
  const gente: NonNullable<MapData['gente']> = [{ id: 'gente-r-patio-1', sala: 'r-patio', quantidade: 24, fazer: 'fila', porHora: { ligada: true, dia: 100, tarde: 100, noite: 100 }, susto: { ligado: true, volta: 90 }, roupaDoLugar: { ligada: false, lugar: 'porto' }, balanco: { ligado: false, forca: 1.2 } }]
  return {
    ...base,
    regions: [
      sala('r-galeria', 'Galeria', GALERIA.x0, GALERIA.y0, GALERIA.x1, GALERIA.y1, '#5b5348'),
      sala('r-salao', 'Salão', PREDIO_DO_MIRANTE.x0, GALERIA.y1, PREDIO_DO_MIRANTE.x1, 7 * GRADE, '#5b5348'),
      sala('r-sacada', 'Sacada', SACADA.x0, SACADA.y0, SACADA.x1, SACADA.y1, '#8a7a5c'),
      sala('r-patio', 'Pátio', PREDIO_DO_MIRANTE.x0, 7 * GRADE, PREDIO_DO_MIRANTE.x1, ALTURA, '#444444'),
    ],
    walls: [],
    tokens: MEDIR ? [lara, guarda] : [lara],
    ...(MEDIR ? { gente } : {}),
  }
}

/** Um andar do prédio; `chao` é a sala grande dele (de fábrica, o retângulo inteiro do mapa). */
function andarDe(chave: string, cena: { nome: string; rotulo: string }, secreto: boolean, cor: string, tokens: Token[], mobilia: { regions: Region[]; walls: Wall[] } = { regions: [], walls: [] }, chao = { x0: 0, y0: 0, x1: LARGURA, y1: ALTURA }): MapData {
  const base = createEmptyMap(chave, cena.nome, COLUNAS, LINHAS, GRADE)
  return {
    ...base,
    andar: secreto ? { predio: PREDIO, rotulo: cena.rotulo, secreto: true } : { predio: PREDIO, rotulo: cena.rotulo },
    regions: [sala(`r-${chave}`, cena.nome, chao.x0, chao.y0, chao.x1, chao.y1, cor), ...mobilia.regions],
    walls: [...contorno(), muro(`w-meio-${chave}`, 8 * GRADE, GRADE, 8 * GRADE, 2 * GRADE), ...mobilia.walls],
    tokens,
  }
}

/** Onde acaba a Adega (N07): a parede do fundo dela, no meio do que a Sacada mostra. */
const FIM_DA_ADEGA = 9 * GRADE

/** A Cozinha (N06) com o que se vê de cima pela Sacada: a despensa murada, o balcão e o fogão. */
function cozinha(): { regions: Region[]; walls: Wall[] } {
  return {
    regions: [
      sala('r-despensa', 'Despensa', 8.6 * GRADE, 0.8 * GRADE, 11 * GRADE, 2.6 * GRADE, '#4f5d3c'),
      sala('r-balcao', 'Balcão', 4 * GRADE, 4.6 * GRADE, 7 * GRADE, 5.4 * GRADE, '#3a2a1c'),
      sala('r-fogao', 'Fogão', 9.4 * GRADE, 4.4 * GRADE, 10.4 * GRADE, 5.4 * GRADE, '#2a2a30'),
    ],
    walls: [
      muro('w-despensa-o', 8.6 * GRADE, 0.8 * GRADE, 8.6 * GRADE, 2.6 * GRADE),
      muro('w-despensa-s', 8.6 * GRADE, 2.6 * GRADE, 10 * GRADE, 2.6 * GRADE),
      muro('w-cozinha-meio', 4 * GRADE, 3.4 * GRADE, 6 * GRADE, 3.4 * GRADE),
    ],
  }
}

function disco(): Record<string, string> {
  const vigia: Token = { id: 'tok-vigia', characterId: null, name: 'Vigia', ...VIGIA, size: 1, image: null, color: '#e8b020' }
  const aventura = {
    version: 1,
    id: 'adv_vista',
    name: AVENTURA,
    startSceneId: CENA_N08.id,
    scenes: [
      { id: CENA_N08.id, name: CENA_N08.nome, file: 'map.json' },
      { id: CENA_N07.id, name: CENA_N07.nome, file: `scenes/${CENA_N07.id}/map.json` },
      { id: CENA_N06.id, name: CENA_N06.nome, file: `scenes/${CENA_N06.id}/map.json` },
    ],
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(mirante()),
    // A Adega acaba numa parede a 9 casas: a área que dá para ver é cortada ali, e na Cozinha não (formas diferentes).
    [`${PASTA}/scenes/${CENA_N07.id}/map.json`]: serializeMap(andarDe('map_n07', CENA_N07, true, '#3a2c3c', [], { regions: [], walls: [muro('w-adega-fundo', FIM_DA_ADEGA, 0, FIM_DA_ADEGA, ALTURA)] }, { x0: 0, y0: 0, x1: FIM_DA_ADEGA, y1: ALTURA })),
    [`${PASTA}/scenes/${CENA_N06.id}/map.json`]: serializeMap(andarDe('map_n06', CENA_N06, false, '#7a6040', [vigia], cozinha())),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

/** O ponto do mapa na tela da Bia, conferido: cai no canvas do mapa dela, não num painel por cima. */
async function noMapaDela(jogadora: Page, p: Ponto): Promise<Ponto> {
  const tela = await naTela(jogadora, p.x, p.y)
  const noCanvas = await jogadora.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return el instanceof HTMLCanvasElement && el.dataset.camera !== undefined
  }, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do mapa da Bia (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Um ponto além da beira do mapa que cai no canvas dela (à esquerda ou à direita do Salão), ou `null`. */
async function alemDaBeira(jogadora: Page): Promise<Ponto | null> {
  for (const p of [{ x: -GRADE, y: 2 * GRADE }, { x: LARGURA + GRADE, y: 2 * GRADE }, { x: 3 * GRADE, y: -GRADE }]) {
    const tela = await naTela(jogadora, p.x, p.y)
    const dentro = await jogadora.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y)
      return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight && el instanceof HTMLCanvasElement && el.dataset.camera !== undefined
    }, tela)
    if (dentro) return p
  }
  return null
}

/** A distância entre duas cores (soma das diferenças). */
const distancia = (a: Cor, b: Cor) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])

/** O que a camada da vista diz que desenhou na tela da Bia (`VistaDoPredioNaTela.tsx`). */
async function camadaDela(jogadora: Page): Promise<{ aberturas: string; fichas: string; fora: string } | null> {
  return jogadora.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas.pp-vista-predio')
    return c === null ? null : { aberturas: c.dataset.aberturas ?? '', fichas: c.dataset.fichasDeBaixo ?? '', fora: c.dataset.fora ?? '' }
  })
}

/** O contorno no mapa do mestre: a assinatura da área de cada abertura (`data-formas`) e a tinta (alfa) num ponto do mapa. */
async function contornoDoMestre(mestre: Page, p: Ponto): Promise<{ formas: string; tinta: number }> {
  return mestre.evaluate(({ x, y }) => {
    const mapa = document.querySelector<HTMLCanvasElement>('.lb-editor__canvas canvas[data-camera]')
    const palco = document.querySelector<HTMLCanvasElement>('canvas.lb-vista-contorno')
    const c = palco === null ? null : palco.getContext('2d')
    const [cx, cy, k] = (mapa?.dataset.camera ?? '').split(' ').map(Number)
    if (palco === null || c === null || cx === undefined || cy === undefined || k === undefined || palco.clientWidth === 0) return { formas: '', tinta: -1 }
    const dpr = palco.width / palco.clientWidth
    const tinta = c.getImageData(Math.round((cx + x * k) * dpr), Math.round((cy + y * k) * dpr), 1, 1).data[3] ?? -1
    return { formas: palco.dataset.formas ?? '', tinta }
  }, p)
}

/** Quanto a coluna do Livro que rola a vista passa da própria largura (a vista transbordava e a coluna rolava de lado). */
async function sobraDoLado(vista: Locator): Promise<number> {
  return vista.evaluate((el) => {
    for (let pai = el.parentElement; pai !== null; pai = pai.parentElement) {
      const rola = getComputedStyle(pai).overflowX
      if (rola === 'auto' || rola === 'scroll' || rola === 'hidden') return pai.scrollWidth - pai.clientWidth
    }
    return el.scrollWidth - el.clientWidth
  })
}

/** O p95 do intervalo entre quadros e a maior tarefa longa da página, numa janela (o mesmo das plataformas). */
async function quadros(pagina: Page, janela: number): Promise<{ p95: number; longaMax: number; quadros: number }> {
  return pagina.evaluate(async (janela) => {
    const longas: number[] = []
    const observador = new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push(e.duration)
    })
    observador.observe({ type: 'longtask', buffered: false })
    const intervalos: number[] = []
    await new Promise<void>((pronto) => {
      const inicio = performance.now()
      let antes = inicio
      const passo = (agora: number) => {
        intervalos.push(agora - antes)
        antes = agora
        if (agora - inicio < janela) requestAnimationFrame(passo)
        else pronto()
      }
      requestAnimationFrame(passo)
    })
    observador.disconnect()
    intervalos.sort((a, b) => a - b)
    return { p95: Number((intervalos[Math.floor(intervalos.length * 0.95)] ?? 0).toFixed(1)), longaMax: Math.round(Math.max(0, ...longas)), quadros: intervalos.length }
  }, janela)
}

/** Um print de 1280 em LAB_PRINTS (sem pasta, nada). */
async function print(pagina: Page, nome: string): Promise<void> {
  if (PRINTS === '') return
  await pagina.screenshot({ path: resolve(PRINTS, `${nome}.png`) })
}

/** Uma página só com as imagens lado a lado, fotografada inteira: a folha do conselho. */
/** Uma figura da folha; `metade` corta a foto do protótipo no lado que mostra a mesma cena (mestre à esquerda, jogadora à direita). */
interface FiguraDaFolha {
  src: string
  legenda: string
  metade?: 'esquerda' | 'direita'
}

function figuraHtml(f: FiguraDaFolha): string {
  const borda = 'border:1px solid #4a3f33'
  const img = f.metade === undefined
    ? `<img src="${urlDoArquivo(resolve(PRINTS, f.src)).href}" style="width:100%;display:block;${borda}">`
    : `<div style="overflow:hidden;${borda}"><img src="${urlDoArquivo(resolve(PRINTS, f.src)).href}" style="width:200%;display:block;margin-left:${f.metade === 'direita' ? '-100%' : '0'}"></div>`
  return `<figure style="margin:0">${img}<figcaption style="padding:4px 0">${f.legenda}</figcaption></figure>`
}

async function folha(page: Page, arquivo: string, titulo: string, figuras: FiguraDaFolha[], colunas: number): Promise<void> {
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:16px;background:#14110f;color:#e9dcc3;font:14px system-ui">
<h1 style="font-size:18px;margin:0 0 12px">${titulo}</h1>
<div style="display:grid;grid-template-columns:repeat(${colunas},1fr);gap:10px;align-items:start">${figuras.map(figuraHtml).join('')}</div></body>`
  const caminho = resolve(PRINTS, `${arquivo}.html`)
  writeFileSync(caminho, html)
  await page.goto(urlDoArquivo(caminho).href)
  await page.waitForLoadState('load')
  await page.screenshot({ path: resolve(PRINTS, `${arquivo}.png`), fullPage: true })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Vista do jogador: o mestre marca o andar, o retrato, o lado de fora e a Sacada; a Bia vê o retrato sem o N07, a paisagem e o andar de baixo, com fichas só no Ao vivo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  if (PRINTS !== '') mkdirSync(PRINTS, { recursive: true })
  // O "Carregar Mapa existente" lista pelo nome do mapa da cena inicial (o Mirante), não pelo nome da aventura.
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CENA_N08.nome, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect.poll(async () => (await naTela(jogadora, LARA.x, LARA.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await jogadora.waitForTimeout(800)

  // Vista VERMELHA: sem nada ligado, a Bia não tem retrato, paisagem nem abertura.
  await expect(jogadora.getByRole('button', { name: 'Retrato do prédio' })).toHaveCount(0)
  expect(await camadaDela(jogadora), 'sem vista ligada, nenhuma camada sobre o mapa dela').toBeNull()
  const fora = await alemDaBeira(jogadora)
  expect(fora, 'algum ponto além da beira do mapa cai no canvas da Bia (o lado de fora precisa de onde aparecer)').not.toBeNull()
  const pontoDeFora = fora ?? { x: 0, y: 0 }
  const foraAntes = await corNoChao(jogadora, pontoDeFora.x, pontoDeFora.y)
  await noMapaDela(jogadora, VIGIA_NA_SACADA)
  const sacadaAntes = await corNoChao(jogadora, VIGIA_NA_SACADA.x, VIGIA_NA_SACADA.y)
  const laraAntes = await corNoChao(jogadora, LARA.x, LARA.y)
  const vazioAntes = await corNoChao(jogadora, VAZIO_DENTRO.x, VAZIO_DENTRO.y)
  await noMapaDela(jogadora, CANTO_VAZIO)
  const cantoAntes = await corNoChao(jogadora, CANTO_VAZIO.x, CANTO_VAZIO.y)
  const salaoAntes = await corNoChao(jogadora, CHAO_DO_SALAO.x, CHAO_DO_SALAO.y)

  // 1) Livro › Esta cena › "A vista do jogador": o mestre marca o andar do Mirante.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const vista = mestre.getByRole('region', { name: 'A vista do jogador' })
  await vista.scrollIntoViewIfNeeded()
  await vista.getByLabel('Prédio', { exact: true }).fill(PREDIO)
  const rotulo = vista.getByLabel('Nome do andar (até 4 letras)')
  await rotulo.fill(CENA_N08.rotulo)
  await expect(rotulo).toHaveValue(CENA_N08.rotulo)

  // 2) O retrato Farol: as divisas dos três andares do prédio ficam à vista no ajuste, o secreto marcado.
  const farol = vista.getByRole('button', { name: 'Farol', exact: true })
  await farol.click()
  await expect(farol).toHaveAttribute('aria-pressed', 'true')
  await expect(vista.getByText(`${CENA_N07.rotulo} (secreto)`), 'a divisa do N07 aparece no ajuste, marcada secreta').toBeVisible()
  const entrega = vista.getByText(/Os números entregam o andar secreto: pula de N06 para N08/)
  await expect(entrega, 'com "Iguais aos seus" o pulo de N06 para N08 entrega o N07').toBeVisible()
  await expect(vista.getByRole('button', { name: 'Mostrar sem números' })).toBeVisible()
  await entrega.scrollIntoViewIfNeeded()
  await print(mestre, 'programa-mestre-retrato-entrega-1280')
  await vista.getByRole('radio', { name: 'Sem número' }).check()
  await expect(vista.getByText(/Os números não entregam/)).toBeVisible()
  await vista.getByText(/Os números não entregam/).scrollIntoViewIfNeeded()
  expect(await sobraDoLado(vista), 'o retrato e as divisas cabem na coluna do Livro').toBeLessThanOrEqual(1)
  await print(mestre, 'programa-mestre-retrato-1280')

  // A Bia abre o retrato: o andar dela aceso ("Você está aqui", sem número) e uma fumaça; o N07 não existe para ela.
  const botaoDoRetrato = jogadora.getByRole('button', { name: 'Retrato do prédio' })
  await expect(botaoDoRetrato, 'o retrato chega à Bia').toBeVisible({ timeout: ESPERA })
  await botaoDoRetrato.click()
  const dialogo = jogadora.getByRole('dialog', { name: 'Retrato do prédio' })
  await expect(dialogo).toBeVisible()
  await expect(dialogo.locator('img')).toHaveJSProperty('complete', true)
  // A entrada do retrato (180 ms) termina antes da foto; só a do próprio diálogo: a fumaça mexe sem parar.
  await dialogo.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const naBeiraDaFigura = await dialogo.locator('.pp-retrato__figura').evaluate((figura) => {
    const r = figura.getBoundingClientRect()
    const el = document.elementFromPoint(r.left + 4, r.top + r.height / 2)
    return el !== null && figura.contains(el)
  })
  expect(naBeiraDaFigura, 'o retrato é modal: o painel dela não cobre a beira da figura').toBe(true)
  expect(await dialogo.evaluate((el) => el.parentElement === document.body), 'o retrato mora no <body>, fora do invólucro do mapa').toBe(true)
  await expect(dialogo.locator('.pp-retrato__nome--aqui'), 'o andar dela, aceso').toHaveCount(1)
  await expect(dialogo.getByText('Você está aqui')).toBeVisible()
  await expect(dialogo.locator('.pp-retrato__nome'), 'só o andar que ela conhece leva nome').toHaveCount(1)
  await expect(dialogo.locator('.pp-retrato__fumaca'), 'o N06 que ela não conhece vira fumaça; o N07 secreto não vira nada').toHaveCount(1)
  // Na página inteira, nada do andar secreto; no retrato, nem o número do andar dela ("Sem número"), nem o prédio.
  for (const segredo of [CENA_N07.rotulo, CENA_N07.nome]) await expect(jogadora.getByText(segredo), `a Bia nunca lê "${segredo}"`).toHaveCount(0)
  for (const fora of [CENA_N08.rotulo, CENA_N06.rotulo, PREDIO]) await expect(dialogo.getByText(fora), `o retrato não diz "${fora}"`).toHaveCount(0)
  await print(jogadora, 'programa-jogadora-retrato-1280')
  await dialogo.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialogo).toHaveCount(0)

  // 3) O fundo da cena: a vista do alto atrás do mapa, com a frase de conferir.
  const ladoDeFora = mestre.locator('[data-secao="fundo-da-cena"]')
  await ladoDeFora.getByRole('button', { name: 'Fundo da cena' }).click()
  await ladoDeFora.getByRole('radio', { name: 'Céu alto' }).click()
  await expect(ladoDeFora.getByText('Os ajustes estão bons. Confira na tela de um jogador.')).toBeVisible()
  await ladoDeFora.scrollIntoViewIfNeeded()
  await print(mestre, 'programa-mestre-fora-1280')
  await expect.poll(async () => (await camadaDela(jogadora))?.fora, { timeout: ESPERA, message: 'a paisagem chega à Bia' }).toBe('ceuAlto')
  await expect.poll(async () => distancia(await corNoChao(jogadora, pontoDeFora.x, pontoDeFora.y), foraAntes), { timeout: ESPERA, message: 'além da beira do mapa a tela da Bia mostra a paisagem' }).toBeGreaterThan(MUDOU)
  await expect.poll(async () => distancia(await corNoChao(jogadora, VAZIO_DENTRO.x, VAZIO_DENTRO.y), vazioAntes), { timeout: ESPERA, message: 'o céu chega até a beira das salas: o vazio dentro do retângulo mostra a paisagem' }).toBeGreaterThan(MUDOU)
  await noMapaDela(jogadora, CANTO_VAZIO)
  await expect.poll(async () => distancia(await corNoChao(jogadora, CANTO_VAZIO.x, CANTO_VAZIO.y), cantoAntes), { timeout: ESPERA, message: 'no canto sem sala do Mirante o céu chega até a beira da Galeria e do Salão' }).toBeGreaterThan(MUDOU)
  expect(distancia(await corNoChao(jogadora, CHAO_DO_SALAO.x, CHAO_DO_SALAO.y), salaoAntes), 'nada de céu por cima do chão do Salão').toBeLessThan(MUDOU)
  await print(jogadora, 'programa-jogadora-fora-1280')

  // 4) A Sacada vira abertura para a Cozinha (N06), em "Imagem parada": o cenário, nunca quem está lá.
  const abertura = vista.getByRole('group', { name: 'Abertura' })
  await abertura.getByLabel('Sala ou buraco').selectOption({ label: 'Sacada' })
  await abertura.getByRole('button', { name: 'Abrir para o andar de baixo' }).click()
  // O select mora dentro do <label>: o nome acessível leva a opção escolhida junto ("Andar de baixo Nenhum…").
  // Primeiro o andar secreto: o aviso vermelho aparece (a prova do conselho); depois a Cozinha.
  await abertura.getByLabel(/^Andar de baixo/).selectOption({ label: `${CENA_N07.nome} (${CENA_N07.rotulo})` })
  await expect(abertura.getByText('Este andar é secreto: pela abertura os jogadores vão vê-lo.')).toBeVisible()
  // O contorno verdadeiro: o mestre vê a Adega no lugar da Sacada, com a área pintada cortada pela parede do fundo dela.
  await expect.poll(async () => (await contornoDoMestre(mestre, MEIO_DA_SACADA)).formas, { timeout: ESPERA, message: 'a área da Adega no mapa do mestre' }).toMatch(/^\d+:/)
  const formaDaAdega = (await contornoDoMestre(mestre, MEIO_DA_SACADA)).formas
  await abertura.scrollIntoViewIfNeeded()
  await print(mestre, 'programa-mestre-baixo-secreto-1280')
  await abertura.getByLabel(/^Andar de baixo/).selectOption({ label: `${CENA_N06.nome} (${CENA_N06.rotulo})` })
  // O contorno verdadeiro no mapa do mestre: a área que os jogadores podem ver, o encaixe e a legenda.
  await expect(vista.getByText('Daqui os jogadores podem ver', { exact: true })).toBeVisible()
  await expect(mestre.locator('canvas.lb-vista-contorno'), 'o contorno da Sacada no mapa do mestre').toHaveAttribute('data-contornos', '1')
  await expect.poll(async () => (await contornoDoMestre(mestre, MEIO_DA_SACADA)).formas, { timeout: ESPERA, message: 'a Cozinha tem outra forma que a Adega (a parede do fundo da Adega corta a área)' }).not.toBe(formaDaAdega)
  expect((await contornoDoMestre(mestre, MEIO_DA_SACADA)).tinta, 'no lugar da Sacada, o andar de baixo e a área pintada').toBeGreaterThan(0)
  expect((await contornoDoMestre(mestre, LARA)).tinta, 'o contorno não pinta o andar de cima nem a ficha da Lara').toBe(0)
  await expect(abertura.getByRole('button', { name: 'Abrir para o andar de baixo' }), 'sem a 2ª cópia do "Sala ou buraco" embaixo do Tirar').toHaveCount(0)
  await expect(abertura.getByRole('radio', { name: /Imagem parada/ }), 'a abertura nasce em "Imagem parada"').toBeChecked()
  await expect(abertura.getByText(/Este andar é secreto/), 'o N06 não é secreto: nada de aviso').toHaveCount(0)
  await abertura.scrollIntoViewIfNeeded()
  expect(await sobraDoLado(vista), 'a abertura cabe na coluna do Livro').toBeLessThanOrEqual(1)
  await print(mestre, 'programa-mestre-baixo-parada-1280')
  await expect.poll(async () => (await camadaDela(jogadora))?.aberturas, { timeout: ESPERA, message: 'a Sacada chega à Bia' }).toBe('1')
  expect((await camadaDela(jogadora))?.fichas, 'na "Imagem parada" nenhuma ficha de baixo chega').toBe('0')
  await noMapaDela(jogadora, VIGIA_NA_SACADA)
  await expect.poll(async () => distancia(await corNoChao(jogadora, VIGIA_NA_SACADA.x, VIGIA_NA_SACADA.y), sacadaAntes), { timeout: ESPERA, message: 'pela Sacada a Bia vê o andar de baixo' }).toBeGreaterThan(MUDOU)
  // A abertura fica entre o chão e as fichas: a ficha dela, encostada na beira, continua por cima e com a cor dela.
  await noMapaDela(jogadora, LARA)
  expect(distancia(await corNoChao(jogadora, LARA.x, LARA.y), laraAntes), 'a ficha da Lara não fica coberta pela abertura').toBeLessThan(MUDOU)
  await jogadora.waitForTimeout(300)
  const sacadaParada = await corNoChao(jogadora, VIGIA_NA_SACADA.x, VIGIA_NA_SACADA.y)
  await print(jogadora, 'programa-jogadora-baixo-parada-1280')

  // 5) "Ao vivo": o Vigia lá embaixo aparece na Sacada, no ponto que a paralaxe do protótipo dá.
  await abertura.getByRole('radio', { name: /Ao vivo/ }).check()
  await print(mestre, 'programa-mestre-baixo-aovivo-1280')
  await expect.poll(async () => (await camadaDela(jogadora))?.fichas, { timeout: ESPERA, message: 'no "Ao vivo" a ficha do Vigia chega' }).toBe('1')
  await noMapaDela(jogadora, VIGIA_NA_SACADA)
  await expect.poll(async () => distancia(await corNoChao(jogadora, VIGIA_NA_SACADA.x, VIGIA_NA_SACADA.y), sacadaParada), { timeout: ESPERA, message: 'o Vigia aparece pela Sacada' }).toBeGreaterThan(MUDOU)
  for (const segredo of [CENA_N07.rotulo, CENA_N07.nome]) await expect(jogadora.getByText(segredo), `a Bia nunca lê "${segredo}"`).toHaveCount(0)
  await print(jogadora, 'programa-jogadora-baixo-aovivo-1280')

  if (MEDIR) {
    await jogadora.waitForTimeout(ASSENTAR_MS)
    const medida = await quadros(jogadora, JANELA_MS)
    const registro = { quando: new Date().toISOString(), rotina: '24 figurantes e um guarda no Pátio do Mirante', abertura: 'Sacada em Ao vivo, Vigia à vista', ladoDeFora: 'Céu alto', janelaMs: JANELA_MS, jogadora: medida }
    console.log(`MEDIDA VISTA: ${JSON.stringify(registro)}`)
    if (PRINTS !== '') writeFileSync(resolve(PRINTS, 'medida-p95.json'), `${JSON.stringify(registro, null, 2)}\n`)
    expect.soft(medida.p95, 'p95 do quadro da Bia com "Ao vivo" e a rotina ligada').toBeLessThanOrEqual(P95_MAXIMO_MS)
    expect.soft(medida.longaMax, 'nenhuma tarefa longa de 200 ms na tela da Bia').toBeLessThan(TAREFA_LONGA_MS)
  }

  if (PRINTS !== '' && !MEDIR) {
    const prototipo = await mestre.context().newPage()
    await prototipo.setViewportSize(TELA)
    // A MESMA cena dos dois lados: a metade da foto do protótipo com a mesma situação, ao lado do print do programa.
    await folha(prototipo, 'folha-lado-a-lado', 'Protótipo × programa, a mesma cena: à esquerda o protótipo (a metade que mostra a situação), à direita o programa (1280)', [
      { src: '../vista/fotos/1-retrato-predio-alto-o-numero-entrega.png', metade: 'esquerda', legenda: 'Protótipo, mestre: "O número pula de N06 para N08" e "Mostrar sem números"' },
      { src: 'programa-mestre-retrato-entrega-1280.png', legenda: 'Programa, mestre: o mesmo aviso vermelho, com "Mostrar sem números"' },
      { src: '../vista/fotos/3-retrato-sem-numeros-para-os-tres.png', metade: 'direita', legenda: 'Protótipo, Bia: "Sem número", o andar aceso, a fumaça até o fim do quadro e "Vocês estão aqui"' },
      { src: 'programa-jogadora-retrato-1280.png', legenda: 'Programa, Bia: o farol na escala do mestre, a fumaça macia e "Você está aqui" com a ficha dela' },
      { src: '../vista/fotos/5-fora-os-ajustes-estao-bons.png', metade: 'direita', legenda: 'Protótipo, Bia: o céu chega até a beira das salas' },
      { src: 'programa-jogadora-fora-1280.png', legenda: 'Programa, Bia: o céu por baixo do mapa entra no canto sem sala do Mirante e chega à beira da Galeria e do Salão (sem parapeito, sem fio claro)' },
      { src: '../vista/fotos/6-baixo-parada-ou-ao-vivo-e-a-recomendada.png', metade: 'direita', legenda: 'Protótipo, Bia: a sacada para o andar de baixo, o guarda por cima' },
      { src: 'programa-jogadora-baixo-aovivo-1280.png', legenda: 'Programa, Bia, "Ao vivo": a Cozinha pela Sacada, o Vigia por cima, a ficha dela por cima da beira' },
      { src: '../vista/fotos/7-baixo-a-area-que-os-jogadores-podem-ver.png', metade: 'esquerda', legenda: 'Protótipo, mestre: a área pintada e "Daqui os jogadores podem ver"' },
      { src: 'programa-mestre-baixo-aovivo-1280.png', legenda: 'Programa, mestre: a Cozinha no lugar da Sacada, com a área pintada cortada pelas salas, o encaixe tracejado e a legenda' },
      { src: '../vista/fotos/8-baixo-a-adega-e-secreta.png', metade: 'esquerda', legenda: 'Protótipo, mestre: a adega é secreta' },
      { src: 'programa-mestre-baixo-secreto-1280.png', legenda: 'Programa, mestre: "Este andar é secreto: pela abertura os jogadores vão vê-lo."' },
    ], 2)
    await prototipo.close()
  }
})

/** O "Prédio alto" do protótipo (fotos 1 e 2): 13 andares, do N11 (a cena inicial) ao SUB, com o N07 secreto no meio. */
const ANDARES_DO_PREDIO_ALTO = ['N11', 'N10', 'N09', 'N08', 'N07', 'N06', 'N05', 'N04', 'N03', 'N02', 'N01', 'SOLO', 'SUB']
const SECRETO_DO_PREDIO_ALTO = 'N07'
/** O Caio da foto 2: conhece os 13 andares (a memória dele nas 13 cenas, na mesa guardada da aventura). */
const CAIO = 'Caio'
const FICHA_DO_CAIO = 'Ruivo'

function discoDoPredioAlto(): { arquivos: Record<string, string>; inicial: string } {
  const cenas = ANDARES_DO_PREDIO_ALTO.map((rotulo, i) => ({ id: `scene_alto_${i}`, nome: `Andar ${rotulo}`, rotulo, file: i === 0 ? 'map.json' : `scenes/scene_alto_${i}/map.json` }))
  const ruivo: Token = { id: 'tok-caio', characterId: null, name: FICHA_DO_CAIO, ...casa(3, 3), size: 1, image: null, color: '#e07030' }
  const arquivos: Record<string, string> = {}
  const mapas = cenas.map((cena, i) => andarDe(`map_alto_${i}`, cena, cena.rotulo === SECRETO_DO_PREDIO_ALTO, '#5b5348', i === 0 ? [ruivo] : []))
  for (const [i, cena] of cenas.entries()) {
    const mapa = mapas[i]
    if (mapa !== undefined) arquivos[`${PASTA}/${cena.file}`] = serializeMap(mapa)
  }
  // A memória do Caio em cada cena, como a mesa grava (`lib/savedTable.ts`): o explorado vazio já conta como "conhece".
  const memoria = mapas.map((m) => ({ mapId: m.id, width: m.width, height: m.height, grid: m.grid, explored: encodeExploration(createExploration({ width: m.width * m.grid, height: m.height * m.grid, grid: m.grid })), doors: [] }))
  const mesa = {
    donos: { version: 1, code: CODIGO, seats: [{ name: CAIO, tokenIds: [ruivo.id], visionRadius: null, sceneKey: null }] },
    explorado: { version: 1, seats: [{ name: CAIO, scenes: memoria }] },
  }
  const inicial = cenas[0]?.nome ?? ''
  arquivos[`${PASTA}/adventure.json`] = JSON.stringify({ version: 1, id: 'adv_alto', name: AVENTURA, startSceneId: cenas[0]?.id, scenes: cenas.map(({ id, nome, file }) => ({ id, name: nome, file })), mesa }, null, 2)
  return { arquivos, inicial }
}

/** Os pares de caixas (texto, topo, pé, esquerda, direita) que se cobrem. */
function encavalados(caixas: readonly { texto: string; topo: number; pe: number; esq: number; dir: number }[]): string[] {
  return caixas.flatMap((a, i) => caixas.slice(i + 1).filter((b) => b.topo < a.pe - 0.5 && a.topo < b.pe - 0.5 && b.esq < a.dir && a.esq < b.dir).map((b) => `${a.texto}/${b.texto}`))
}

test('Prédio alto: o N07 secreto no meio, o aviso "pula de N06 para N08" e os 13 nomes sem encavalar, no mestre e no Caio', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  if (PRINTS !== '') mkdirSync(PRINTS, { recursive: true })
  const { arquivos, inicial } = discoDoPredioAlto()
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: inicial, codigo: CODIGO, guardaAsGravacoes: false, retomar: true })
  await abrirPaginaDoLivro(mestre, 'Cena')
  const vista = mestre.getByRole('region', { name: 'A vista do jogador' })
  await vista.scrollIntoViewIfNeeded()
  const farol = vista.getByRole('button', { name: 'Farol', exact: true })
  await farol.click()
  await expect(farol).toHaveAttribute('aria-pressed', 'true')
  // Os nomes das divisas que estão à vista: a caixa de cada um, de cima para baixo.
  const nomes = await vista.evaluate((el, padrao) => {
    const casa = new RegExp(padrao)
    return [...el.querySelectorAll('*')]
      // O elemento mais fundo que traz o nome (o nome da divisa vem com o traço dela dentro).
      .filter((n) => casa.test((n.textContent ?? '').trim()) && ![...n.children].some((c) => casa.test((c.textContent ?? '').trim())))
      .map((n) => ({ texto: (n.textContent ?? '').trim(), caixa: n.getBoundingClientRect() }))
      .filter((n) => n.caixa.height > 0)
      .map((n) => ({ texto: n.texto, topo: n.caixa.top, pe: n.caixa.bottom, esq: n.caixa.left, dir: n.caixa.right }))
      .sort((a, b) => a.topo - b.topo)
  }, '^(N[0-9][0-9]|SOLO|SUB)( \\(secreto\\))?$')
  // A divisa do secreto vem marcada: "N07 (secreto)".
  expect(new Set(nomes.map((n) => n.texto.replace(' (secreto)', ''))), 'os 13 andares levam nome no retrato do mestre').toEqual(new Set(ANDARES_DO_PREDIO_ALTO))
  expect(encavalados(nomes), 'nenhum nome por cima de outro no mestre').toEqual([])
  // O secreto no meio: a divisa dele marcada e o aviso vermelho do pulo, com o conserto ao lado.
  const secreto = vista.getByText(`${SECRETO_DO_PREDIO_ALTO} (secreto)`)
  const aviso = vista.getByText(/Os números entregam o andar secreto: pula de N06 para N08/)
  await expect(secreto).toBeVisible()
  await expect(aviso).toBeVisible()
  await expect(aviso).toHaveCSS('color', 'rgb(217, 83, 79)')
  await expect(vista.getByRole('button', { name: 'Mostrar sem números' })).toBeVisible()
  await aviso.evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await expect(secreto, 'a divisa "N07 (secreto)" no print').toBeInViewport()
  await expect(aviso, 'o aviso no print').toBeInViewport()
  await print(mestre, 'programa-mestre-predio-alto-1280')

  // O Caio volta à mesa com o nome dele: a ficha e a memória das 13 cenas. O retrato dele traz os 13 nomes.
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA, retomaAssento: true })
  caio.setDefaultTimeout(15_000)
  const botao = caio.getByRole('button', { name: 'Retrato do prédio' })
  await expect(botao, 'o retrato chega ao Caio').toBeVisible({ timeout: ESPERA })
  await botao.click()
  const dialogo = caio.getByRole('dialog', { name: 'Retrato do prédio' })
  await expect(dialogo.locator('img')).toHaveJSProperty('complete', true)
  await dialogo.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  await expect(dialogo.locator('.pp-retrato__nome'), 'os 13 andares que o Caio conhece levam nome').toHaveCount(ANDARES_DO_PREDIO_ALTO.length)
  await expect(dialogo.locator('.pp-retrato__fumaca'), 'ele conhece todos: nada de fumaça').toHaveCount(0)
  const nomesDoCaio = await dialogo.locator('.pp-retrato__nome').evaluateAll((lis) => lis.map((li) => {
    const r = li.getBoundingClientRect()
    return { texto: (li.querySelector('.pp-retrato__rotulo')?.textContent ?? '').trim(), topo: r.top, pe: r.bottom, esq: r.left, dir: r.right }
  }))
  expect(new Set(nomesDoCaio.map((n) => n.texto)), 'os 13 nomes na tela do Caio').toEqual(new Set(ANDARES_DO_PREDIO_ALTO))
  expect(encavalados(nomesDoCaio), 'nenhum nome por cima de outro na tela do Caio').toEqual([])
  await print(caio, 'programa-jogadora-predio-alto-1280')
})
