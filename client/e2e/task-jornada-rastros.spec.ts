// RASTROS (mecânica 1 de docs/planos/mecanicas-novas/PLANO.md, item 6 do goal): só com cliques. O mestre abre a
// página Cena do Livro, liga "Quem anda deixa rastro", põe a duração em 1 minuto e liga a pegada molhada (o mapa tem
// uma poça d'água no caminho). A Bia arrasta a Lara pela linha da poça: as pegadas aparecem no editor e na tela dela,
// as de depois da poça molhadas; passado o minuto, somem das duas telas sozinhas.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. Cada tela conta as marcas que DESENHOU (`data-rastros`, escrito pela camada depois de pintar).
// Vista VERMELHA: sem a camada dos rastros (antes dela, nem a chave nem o `data-rastros` existem).
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-rastros.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta> (docs/design/mecanicas/rastros/). Medida dos quadros com a rotina ligada e muitas
// marcas: LAB_MEDIR=1.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'RAST01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Rastros'
const ID_CENA = 'scene_rastros'
const CHAVE_DO_MAPA = 'map_rastros'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** A duração mínima (1 min) mais a folga do relógio de 1 s da camada e da tela que leva o zero. */
const ATE_SUMIR_MS = 80_000
const PRINTS = process.env.LAB_PRINTS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Quanto tempo a medida dos quadros olha cada tela. */
const JANELA_DA_MEDIDA_MS = 3_000
/** Idas e voltas da Lara na medida (cada uma deixa 4 marcas). */
const IDAS_DA_MEDIDA = 24
const ESPERA_ENTRE_IDAS_MS = 700

interface Ponto {
  x: number
  y: number
}

const centro = (col: number, row: number): Ponto => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })
const LARA_ANTES = centro(3, 4)
const LARA_DEPOIS = centro(7, 4)
/** A poça d'água no meio do caminho: as pegadas depois dela saem molhadas. */
const POCA = centro(4, 4)

/** O pátio da ROTINA DE NPC (a medida é com a rotina ligada): 24 figurantes e um guarda, abaixo da linha da Lara. */
const PATIO: Region = {
  id: 'r-patio',
  tag: 'sala',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Pátio' },
  points: [{ x: 0, y: 300 }, { x: 700, y: 300 }, { x: 700, y: 500 }, { x: 0, y: 500 }],
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA_ANTES, size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda', ...centro(10, 8), size: 1, image: null, color: '#aa3333', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  const gente: NonNullable<MapData['gente']> = [{ id: 'gente-r-patio-1', sala: 'r-patio', quantidade: 24, fazer: 'fila', porHora: { ligada: true, dia: 100, tarde: 100, noite: 100 }, susto: { ligado: true, volta: 90 }, roupaDoLugar: { ligada: false, lugar: 'porto' }, balanco: { ligado: false, forca: 1.2 } }]
  return {
    ...base,
    // Chão de verdade do Meio-Termo (o Calçamento): a pegada se julga sobre ele.
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * GRADE, cy: 5 * GRADE, w: 14 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {}, material: 'calcamento' }],
    regions: [PATIO],
    tokens: [lara, guarda],
    gente,
    pocas: [{ id: 'poca-agua', ...POCA, raio: 0.6, liquido: 'agua' }],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_rastros', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mapa da Bia na tela, conferido: o gesto cai no canvas do mapa dela, não num painel por cima dele. */
async function noMapaDaBia(jogadora: Page, p: Ponto): Promise<Ponto> {
  const tela = await naTela(jogadora, p.x, p.y)
  const noCanvas = await jogadora.evaluate(({ x, y }) => document.elementFromPoint(x, y) instanceof HTMLCanvasElement, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do mapa da Bia (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Arrasta de `de` até `para` em passos, como a mão. */
async function arrastar(pagina: Page, de: Ponto, para: Ponto): Promise<void> {
  await pagina.mouse.move(de.x, de.y)
  await pagina.mouse.down()
  for (let i = 1; i <= 12; i += 1) await pagina.mouse.move(de.x + ((para.x - de.x) * i) / 12, de.y + ((para.y - de.y) * i) / 12)
  await pagina.mouse.up()
}

async function marcasDesenhadas(pagina: Page): Promise<number> {
  return Number((await pagina.locator('[data-rastros]').first().getAttribute('data-rastros')) ?? '-1')
}

/** O p95 do intervalo entre quadros e a maior tarefa longa da página, numa janela de tempo (o mesmo da jornada do gás). */
async function quadros(pagina: Page): Promise<{ p95: number; longaMax: number }> {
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
    return { p95: Number((intervalos[Math.floor(intervalos.length * 0.95)] ?? 0).toFixed(1)), longaMax: Math.max(0, ...longas) }
  }, JANELA_DA_MEDIDA_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Rastros: o mestre liga, a Lara anda, a Bia vê as pegadas (molhadas depois da poça) e elas somem no tempo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(MEDIR ? 600_000 : 300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // A camada existe nas duas telas e começa vazia: rastros nascem desligados.
  await expect.poll(() => marcasDesenhadas(jogadora), { timeout: ESPERA }).toBe(0)
  await expect.poll(() => marcasDesenhadas(mestre), { timeout: ESPERA }).toBe(0)

  // 1) O mestre liga os rastros na página Cena, a duração em 1 minuto, e a pegada molhada (o mapa tem poça).
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('checkbox', { name: 'Quem anda deixa rastro' }).check()
  const duracao = mestre.getByRole('slider', { name: 'Duram' })
  await duracao.focus()
  await duracao.press('Home')
  await expect(duracao).toHaveValue('1')
  await mestre.getByRole('checkbox', { name: 'Pegada molhada ao sair de poça' }).check()

  // 2) A Bia arrasta a Lara pela linha da poça.
  await arrastar(jogadora, await noMapaDaBia(jogadora, LARA_ANTES), await noMapaDaBia(jogadora, LARA_DEPOIS))
  await expect.poll(() => marcasDesenhadas(mestre), { timeout: ESPERA, message: 'o editor deveria desenhar as pegadas da Lara' }).toBeGreaterThan(0)
  await expect.poll(() => marcasDesenhadas(jogadora), { timeout: ESPERA, message: 'a Bia deveria ver as pegadas da Lara' }).toBeGreaterThan(0)
  const vistas = await marcasDesenhadas(jogadora)
  console.log(`RASTROS: o mestre desenhou ${await marcasDesenhadas(mestre)} marcas, a Bia ${vistas}`)
  if (PRINTS !== '') {
    await mestre.waitForTimeout(600)
    await mestre.screenshot({ path: `${PRINTS}/rastros-01-mestre-liga-e-ve-as-pegadas-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/rastros-02-bia-ve-as-pegadas-molhadas-1280.png` })
  }

  // 3) Passado o minuto, somem das duas telas sozinhas (nenhum gesto no meio).
  await expect.poll(() => marcasDesenhadas(jogadora), { timeout: ATE_SUMIR_MS, intervals: [2_000], message: 'as pegadas deveriam sumir da tela da Bia' }).toBe(0)
  await expect.poll(() => marcasDesenhadas(mestre), { timeout: ESPERA, message: 'as pegadas deveriam sumir do editor' }).toBe(0)
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/rastros-03-bia-depois-do-minuto-1280.png` })

  if (!MEDIR) return
  // 4) A medida: rotina ligada (24 figurantes e o guarda), 20 minutos de duração, todos deixam rastro, e a Lara indo
  //    e voltando para encher a cena de marcas; os quadros das duas telas por 3 s, antes e depois.
  const [semMestre, semBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  console.log(`MEDIDA SEM RASTROS (rotina ligada): mestre p95 ${semMestre.p95} ms (tarefa longa máx ${semMestre.longaMax} ms); Bia p95 ${semBia.p95} ms (tarefa longa máx ${semBia.longaMax} ms)`)
  await duracao.focus()
  await duracao.press('End')
  await mestre.getByRole('radio', { name: 'Todos', exact: true }).click()
  for (let ida = 0; ida < IDAS_DA_MEDIDA; ida++) {
    const [de, para] = ida % 2 === 0 ? [LARA_ANTES, LARA_DEPOIS] : [LARA_DEPOIS, LARA_ANTES]
    await arrastar(jogadora, await naTela(jogadora, de.x, de.y), await naTela(jogadora, para.x, para.y))
    // O mestre confirma o passo e a câmera dela segue a Lara: o próximo gesto parte de onde ela está.
    await jogadora.waitForTimeout(ESPERA_ENTRE_IDAS_MS)
  }
  await mestre.waitForTimeout(1_500)
  const [doMestre, daBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  console.log(`MEDIDA COM RASTROS (rotina ligada): mestre ${await marcasDesenhadas(mestre)} marcas, p95 ${doMestre.p95} ms (tarefa longa máx ${doMestre.longaMax} ms); Bia ${await marcasDesenhadas(jogadora)} marcas, p95 ${daBia.p95} ms (tarefa longa máx ${daBia.longaMax} ms)`)
})
