// RASTROS (mecânica 1 de docs/planos/mecanicas-novas/PLANO.md, item 6 do goal): só com cliques, os quatro tipos de
// marca na MESMA jornada. O mestre liga os rastros na página Cena do Livro (1 minuto); a Bia arrasta a Lara (20 de
// 100 PV) no seco: pegada comum (o sangue nasce desligado). O mestre liga a pegada molhada: a Lara passa pela poça e
// as pegadas de depois saem molhadas. O mestre liga o sangue: a Lara, abaixo de 30% de vida, deixa sangue. O mestre
// liga o risco e arrasta o Rui, caído, no editor: o Rui deixa o risco. Entre um tipo e outro, "Limpar rastros desta
// cena". Passado o minuto, o risco some das duas telas sozinho.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto na jornada. Cada tela conta as marcas (`data-rastros`) e as PEÇAS que a camada mostra (`data-rastros-pecas`,
// contadas nos filhos visíveis da camada do Pixi): 2 pés por pegada e molhada, 2 pés e a gota no sangue, 2 traços no
// risco. A marca da casa de chegada fica sob a ficha que acabou de chegar: na foto, 3 marcas mostram 2 pares.
// Vista VERMELHA: sem a camada dos rastros (antes dela, nem a chave nem o `data-rastros` existem).
//
// A MEDIDA (LAB_MEDIR=1, 2º teste): 600 marcas semeadas no `rastrosStore` do mestre (semente fixa, os 4 tipos, todas
// desbotando), com a rotina ligada (24 figurantes e o guarda), nas duas telas. A semente é o único atalho de store,
// e só na medida: 600 marcas por gesto levariam centenas de arrastos.
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-rastros.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta> (docs/design/mecanicas/rastros/).
import { test, expect, type Browser, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import type { MarcaDeRastro } from '../src/types/mapa/rastros'
import type { RastrosState } from '../src/stores/rastrosStore'
import type { StoreApi, UseBoundStore } from 'zustand'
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
/** O teto do PLANO.md (seção 1, desempenho) e o da tarefa longa (`helpers/medirNaJornada.ts`). */
const P95_MAXIMO_MS = 17
const TAREFA_LONGA_MS = 200
const MARCAS_DA_MEDIDA = 600
const SEMENTE_DA_MEDIDA = 1601
/** Quanto acima da borda de cima do mapa cai o clique que fecha a dica da ferramenta. */
const FOLGA_FORA_DO_MAPA_PX = 12
/** Peças que cada tipo desenha (`pixi/rastrosDoMapa.ts`). */
const PECAS = { pegada: 2, molhada: 2, sangue: 3, arrasto: 2 } as const

interface Ponto {
  x: number
  y: number
}

const centro = (col: number, row: number): Ponto => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })
// O caminho da Lara, perto do canto de cima à esquerda (cabe na tela da Bia sem esperar a câmera): no seco pela
// fila 1 (coluna 1 a 4), desce a coluna 4 pela poça (fila 2) até a fila 5 e volta pela fila 5 até a coluna 1.
const LARA_INICIO = centro(1, 1)
const LARA_SECO = centro(4, 1)
const POCA = centro(4, 2)
const LARA_MOLHADA = centro(4, 5)
const LARA_SANGUE = centro(1, 5)
// O Rui, caído, na fila 3: o mestre o arrasta da coluna 0 à 3 (longe das linhas da Lara).
const RUI_ANTES = centro(0, 3)
const RUI_DEPOIS = centro(3, 3)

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
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA_INICIO, size: 1, image: null, color: '#3cff00' }
  // Ficha de jogador sem ficha do sistema (sem vida, sem sangue), caída: arrastada, deixa o risco.
  const rui: Token = { id: 'tok-rui', characterId: null, playerCharacter: true, name: 'Rui', ...RUI_ANTES, size: 1, image: null, color: '#3c8cff', conditions: ['caido'] }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda', ...centro(10, 8), size: 1, image: null, color: '#aa3333', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  const gente: NonNullable<MapData['gente']> = [{ id: 'gente-r-patio-1', sala: 'r-patio', quantidade: 24, fazer: 'fila', porHora: { ligada: true, dia: 100, tarde: 100, noite: 100 }, susto: { ligado: true, volta: 90 }, roupaDoLugar: { ligada: false, lugar: 'porto' }, balanco: { ligado: false, forca: 1.2 } }]
  return {
    ...base,
    // Chão de verdade do Meio-Termo (o Calçamento): a pegada se julga sobre ele.
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * GRADE, cy: 5 * GRADE, w: 14 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {}, material: 'calcamento' }],
    regions: [PATIO],
    tokens: [lara, rui, guarda],
    gente,
    pocas: [{ id: 'poca-agua', ...POCA, raio: 0.6, liquido: 'agua' }],
  }
}

function disco(): Record<string, string> {
  // A Lara com 20 de 100 PV: abaixo dos 30% do sangue (o padrão), mas o sangue nasce desligado.
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 20, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_rastros', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mapa na tela, conferido: o gesto cai no canvas do mapa (`canvas[data-camera]`), não num painel por cima. */
async function noMapa(pagina: Page, quem: string, p: Ponto): Promise<Ponto> {
  const tela = await naTela(pagina, p.x, p.y)
  const noCanvas = await pagina.evaluate(({ x, y }) => {
    const alvo = document.elementFromPoint(x, y)
    return alvo instanceof HTMLCanvasElement && alvo.hasAttribute('data-camera')
  }, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do mapa de ${quem} (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Arrasta de `de` até `para` em passos, como a mão. */
async function arrastar(pagina: Page, de: Ponto, para: Ponto): Promise<void> {
  await pagina.mouse.move(de.x, de.y)
  await pagina.mouse.down()
  for (let i = 1; i <= 12; i += 1) await pagina.mouse.move(de.x + ((para.x - de.x) * i) / 12, de.y + ((para.y - de.y) * i) / 12)
  await pagina.mouse.up()
}

async function contagem(pagina: Page, atributo: 'data-rastros' | 'data-rastros-pecas'): Promise<number> {
  return Number((await pagina.locator(`[${atributo}]`).first().getAttribute(atributo)) ?? '-1')
}

/** As duas telas desenham `marcas` marcas e as peças que o tipo pede (o que a camada mostra, não só a lista). */
async function telasMostram(mestre: Page, jogadora: Page, marcas: number, pecasPorMarca: number, tipo: string): Promise<void> {
  for (const [quem, pagina] of [['o editor', mestre], ['a Bia', jogadora]] as const) {
    await expect.poll(() => contagem(pagina, 'data-rastros'), { timeout: ESPERA, message: `${quem}: ${marcas} marcas de ${tipo}` }).toBe(marcas)
    await expect.poll(() => contagem(pagina, 'data-rastros-pecas'), { timeout: ESPERA, message: `${quem}: ${marcas * pecasPorMarca} peças de ${tipo}` }).toBe(marcas * pecasPorMarca)
  }
}

/** Os prints do tipo, depois do chão pintado (`chao:pronto`, `pixi/drawTexturas.ts`): a marca se julga sobre ele. */
async function fotos(mestre: Page, jogadora: Page, nomeDoMestre: string, nomeDaBia: string): Promise<void> {
  if (PRINTS === '') return
  await expect.poll(() => jogadora.evaluate(() => performance.getEntriesByName('chao:pronto').length), { timeout: 60_000, message: 'o chão da Bia deveria terminar de pintar' }).toBeGreaterThan(0)
  await mestre.waitForTimeout(600)
  await mestre.screenshot({ path: `${PRINTS}/${nomeDoMestre}-1280.png` })
  await jogadora.screenshot({ path: `${PRINTS}/${nomeDaBia}-1280.png` })
}

async function limpar(mestre: Page, jogadora: Page): Promise<void> {
  await mestre.getByRole('button', { name: 'Limpar rastros desta cena' }).click()
  await telasMostram(mestre, jogadora, 0, 0, 'nenhum tipo')
}

/** O mestre abre a mesa com o mapa, a Bia entra e recebe a Lara. */
async function abrirAMesa(mestre: Page, browser: Browser, baseURL: string | undefined): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  // A camada existe nas duas telas e começa vazia: rastros nascem desligados.
  await expect.poll(() => contagem(jogadora, 'data-rastros'), { timeout: ESPERA }).toBe(0)
  await expect.poll(() => contagem(mestre, 'data-rastros'), { timeout: ESPERA }).toBe(0)
  return jogadora
}

/** O mestre liga os rastros na página Cena e põe a duração no mínimo mais `minutosAMais`. */
async function ligarOsRastros(mestre: Page, minutosAMais: number): Promise<void> {
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('checkbox', { name: 'Quem anda deixa rastro' }).check()
  const duracao = mestre.getByRole('slider', { name: 'Duram' })
  await duracao.focus()
  await duracao.press('Home')
  for (let i = 0; i < minutosAMais; i++) await duracao.press('ArrowRight')
  await expect(duracao).toHaveValue(String(1 + minutosAMais))
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Rastros: pegada comum, molhada, sangue e risco na mesma jornada, nas duas telas, e somem no tempo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  const jogadora = await abrirAMesa(mestre, browser, baseURL)
  await ligarOsRastros(mestre, 0)
  // Para as fotos do mestre: a legenda da gente recolhida e a dica da ferramenta fechada por um clique no canvas FORA
  // do mapa (dentro dele o clique escolhe a peça de chão, e o Livro troca a página Cena pela ficha da peça).
  const legenda = mestre.locator('details.lb-legenda-da-gente')
  if ((await legenda.count()) > 0 && (await legenda.getAttribute('open')) !== null) await legenda.locator('summary').click()
  const acimaDoMapa = await naTela(mestre, 9 * GRADE, 0)
  const foraDoMapa = { x: acimaDoMapa.x, y: acimaDoMapa.y - FOLGA_FORA_DO_MAPA_PX }
  expect(await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y) instanceof HTMLCanvasElement, foraDoMapa), 'o clique fora do mapa cai no canvas do mestre').toBe(true)
  await mestre.mouse.click(foraDoMapa.x, foraDoMapa.y)
  await expect(mestre.getByRole('button', { name: 'Limpar rastros desta cena' })).toBeVisible()

  // 1) PEGADA COMUM: a Lara no seco, fila 1, da coluna 1 à 4. Marcas nas colunas 2, 3 e 4 (a 4 sob ela).
  await arrastar(jogadora, await noMapa(jogadora, 'a Bia', LARA_INICIO), await noMapa(jogadora, 'a Bia', LARA_SECO))
  await telasMostram(mestre, jogadora, 3, PECAS.pegada, 'pegada')
  await fotos(mestre, jogadora, 'rastros-04-mestre-pegada-comum', 'rastros-05-bia-pegada-comum')
  await limpar(mestre, jogadora)

  // 2) MOLHADA: o mestre liga a pegada molhada; a Lara desce a coluna 4 pela poça (fila 2). Molhadas nas filas 3, 4 e 5.
  await mestre.getByRole('checkbox', { name: 'Pegada molhada ao sair de poça' }).check()
  await arrastar(jogadora, await noMapa(jogadora, 'a Bia', LARA_SECO), await noMapa(jogadora, 'a Bia', LARA_MOLHADA))
  await telasMostram(mestre, jogadora, 3, PECAS.molhada, 'molhada')
  await fotos(mestre, jogadora, 'rastros-01-mestre-liga-e-ve-as-pegadas', 'rastros-02-bia-ve-as-pegadas-molhadas')
  await limpar(mestre, jogadora)

  // 3) SANGUE: o mestre liga o sangue (abaixo de 30%); a Lara (20%) volta pela fila 5 até a coluna 1. Sangue nas
  //    colunas 3, 2 e 1 (o sangue vale mais que a molhada que ela ainda leva).
  await mestre.getByRole('checkbox', { name: 'Sangue de quem está ferido' }).check()
  await arrastar(jogadora, await noMapa(jogadora, 'a Bia', LARA_MOLHADA), await noMapa(jogadora, 'a Bia', LARA_SANGUE))
  await telasMostram(mestre, jogadora, 3, PECAS.sangue, 'sangue')
  await fotos(mestre, jogadora, 'rastros-06-mestre-sangue', 'rastros-07-bia-sangue')
  await limpar(mestre, jogadora)

  // 4) RISCO: o mestre liga o risco e arrasta o Rui, caído, da coluna 0 à 3 no editor. Risco em 1, 2 e 3 (a 3 sob ele).
  await mestre.getByRole('checkbox', { name: 'Risco de quem é arrastado (caído)' }).check()
  await arrastar(mestre, await noMapa(mestre, 'o mestre', RUI_ANTES), await noMapa(mestre, 'o mestre', RUI_DEPOIS))
  await telasMostram(mestre, jogadora, 3, PECAS.arrasto, 'risco')
  await fotos(mestre, jogadora, 'rastros-08-mestre-risco-do-caido', 'rastros-09-bia-risco-do-caido')

  // 5) Passado o minuto, somem das duas telas sozinhas (nenhum gesto no meio).
  await expect.poll(() => contagem(jogadora, 'data-rastros'), { timeout: ATE_SUMIR_MS, intervals: [2_000], message: 'o risco deveria sumir da tela da Bia' }).toBe(0)
  await expect.poll(() => contagem(mestre, 'data-rastros'), { timeout: ESPERA, message: 'o risco deveria sumir do editor' }).toBe(0)
  await expect.poll(() => contagem(jogadora, 'data-rastros-pecas'), { timeout: ESPERA }).toBe(0)
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/rastros-03-bia-depois-do-minuto-1280.png` })
})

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

test('Rastros: 600 marcas com a rotina ligada, p95 dos quadros nas duas telas', async ({ page: mestre, browser, baseURL }) => {
  test.skip(!MEDIR, 'a medida roda com LAB_MEDIR=1')
  test.setTimeout(300_000)
  const jogadora = await abrirAMesa(mestre, browser, baseURL)
  // 2 minutos: as marcas semeadas desbotam (o relógio troca degraus a cada segundo) e nenhuma some na janela.
  await ligarOsRastros(mestre, 1)
  for (const tipo of ['Sangue de quem está ferido', 'Risco de quem é arrastado (caído)', 'Pegada molhada ao sair de poça']) await mestre.getByRole('checkbox', { name: tipo }).check()
  const [semMestre, semBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  console.log(`MEDIDA SEM RASTROS (rotina ligada): mestre p95 ${semMestre.p95} ms (tarefa longa máx ${semMestre.longaMax} ms); Bia p95 ${semBia.p95} ms (tarefa longa máx ${semBia.longaMax} ms)`)

  // A semente: 600 marcas nas filas 0 a 5 (fora do pátio, à vista da Lara), os 4 tipos, idades de 40 s a 80 s.
  const pecasEsperadas = await mestre.evaluate(async ({ cena, quantas, semente, grade, pecas }) => {
    const caminho = '/src/stores/rastrosStore.ts'
    const modulo: unknown = await import(/* @vite-ignore */ caminho)
    if (typeof modulo !== 'object' || modulo === null || !('useRastrosStore' in modulo)) throw new Error('sem o rastrosStore no servidor de dev')
    const store = modulo.useRastrosStore as UseBoundStore<StoreApi<RastrosState>> // `as`: o servidor de dev serve o MESMO módulo que o app importou (mesma URL), então o formato é o de `stores/rastrosStore.ts`
    let s = semente >>> 0
    const sorteio = (): number => {
      s = (s + 0x6d2b79f5) >>> 0
      let t = Math.imul(s ^ (s >>> 15), 1 | s)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const tipos = ['pegada', 'sangue', 'arrasto', 'molhada'] as const
    const agora = Date.now()
    const marcas: MarcaDeRastro[] = []
    let total = 0
    for (let i = 0; i < quantas; i++) {
      const tipo = tipos[Math.floor(sorteio() * tipos.length)] ?? 'pegada'
      total += pecas[tipo]
      marcas.push({ id: i + 1, x: sorteio() * 14 * grade, y: sorteio() * 6 * grade, ang: sorteio() * Math.PI * 2, tipo, nasceu: agora - 40_000 - sorteio() * 40_000, piso: 0, fichaId: 'tok-lara', ...(tipo === 'molhada' ? { liquido: 'agua' as const } : {}) })
    }
    store.setState({ porCena: new Map([[cena, marcas]]) })
    return total
  }, { cena: ID_CENA, quantas: MARCAS_DA_MEDIDA, semente: SEMENTE_DA_MEDIDA, grade: GRADE, pecas: PECAS })
  for (const pagina of [mestre, jogadora]) {
    await expect.poll(() => contagem(pagina, 'data-rastros'), { timeout: ESPERA }).toBe(MARCAS_DA_MEDIDA)
    await expect.poll(() => contagem(pagina, 'data-rastros-pecas'), { timeout: ESPERA }).toBe(pecasEsperadas)
  }
  const [doMestre, daBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  const marcasNaTela = { mestre: await contagem(mestre, 'data-rastros'), bia: await contagem(jogadora, 'data-rastros') }
  console.log(`MEDIDA COM ${MARCAS_DA_MEDIDA} MARCAS (${pecasEsperadas} peças, rotina ligada): mestre ${marcasNaTela.mestre} na tela, p95 ${doMestre.p95} ms (tarefa longa máx ${doMestre.longaMax} ms); Bia ${marcasNaTela.bia} na tela, p95 ${daBia.p95} ms (tarefa longa máx ${daBia.longaMax} ms)`)
  if (PRINTS !== '') {
    await mestre.screenshot({ path: `${PRINTS}/rastros-10-mestre-600-marcas-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/rastros-11-bia-600-marcas-1280.png` })
  }
  expect(doMestre.p95, 'p95 do mestre com 600 marcas').toBeLessThanOrEqual(P95_MAXIMO_MS)
  expect(daBia.p95, 'p95 da Bia com 600 marcas').toBeLessThanOrEqual(P95_MAXIMO_MS)
  expect(Math.max(doMestre.longaMax, daBia.longaMax), 'tarefa longa com 600 marcas').toBeLessThan(TAREFA_LONGA_MS)
})
