// JORNADA SÓ POR CLIQUES DO MECANISMO (porta de ferro; docs/design/fechaduras/PLANO.md, tipo 2; pedido de 30/11/2026:
// "É tipo um maquinario que tem que colocar na forma certa para abrir tudo certinho"). A jogadora, na tela DELA pela
// LAN, encostada na porta de ferro trancada com o Mecanismo (Fácil), toca "Tentar abrir", puxa a alavanca vazia (gira
// solto), monta a corrente de engrenagens tocando a peça na bandeja e depois o eixo, puxa a alavanca, e o host
// confere: "A porta abriu", o mestre lê o aviso e a porta fica aberta.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como a jornada do núcleo. A montagem sai do que a tela
// MOSTRA (os eixos, a manivela, a trava, a seta do sentido e a bandeja, lidos dos atributos), resolvida pelo
// `acharSolucao` da lógica, como uma pessoa olhando a placa; a tela é dirigida só por clique.
// A ÚNICA linha de evaluate é a MEDIDA de travada (camada 5): põe um contador de quadro e de tarefa longa na página
// e lê no fim. Ela não toca o estado do app.
//
// Vista VERMELHA com a tela provisória (sem placa: os eixos não existem); a linha está no retorno da F2-mecanismo.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1472 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-mecanismo-abrir.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import type { Fechadura } from '../src/lib/fechaduras/tipos'
import { acharSolucao, type Eixo, type QuadroVisivel, type Sentido, type Tamanho } from '../src/fechaduras/mecanismo/logica'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'MECA01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Mecanismo'
const ID_CENA = 'scene_mecanismo'
const CHAVE_DO_MAPA = 'map_mecanismo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/mecanismo/provas'
/** Camada 5 do teste de jogos. */
const P95_MAX_MS = 20
const TAREFA_LONGA_MS = 200
/** Os prints de layout (camada 6) só com LAB_FOLHA=1, como nos outros 5 specs: o portão não suja `provas/` a cada rodada. */
const GRAVA_PROVAS = process.env.LAB_FOLHA === '1'

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(fechadura: Fechadura, mochila: readonly { id: string; nome: string }[] = []): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00', ...(mochila.length === 0 ? {} : { mochila: [...mochila] }) }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(fechadura: Fechadura, mochila: readonly { id: string; nome: string }[] = []): Record<string, string> {
  const personagens = [
    { id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [...mochila] },
  ]
  // Com mochila, a aventura como o app a grava depois da migração da mochila: a ficha é a dona e o boneco a espelha.
  const aventura = { version: 1, id: 'adv_mecanismo', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, ...(mochila.length === 0 ? {} : { mochilaMigrada: 2 }) }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(fechadura, mochila)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A placa como a jogadora a vê: os atributos dos eixos, da manivela, da trava e da bandeja. */
async function lerAPlaca(pagina: Page): Promise<QuadroVisivel> {
  const caixa = pagina.locator('.fch-mec__placa-caixa')
  const numero = async (nome: string) => Number(await caixa.getAttribute(nome))
  const colunas = await numero('data-colunas')
  const eixos: Eixo[] = []
  for (const botao of await pagina.locator('.fch-mec__alvo').all()) {
    eixos.push({ id: String(await botao.getAttribute('data-eixo')), col: Number(await botao.getAttribute('data-col')), lin: Number(await botao.getAttribute('data-lin')) })
  }
  const pecas = []
  for (const [i, botao] of (await pagina.locator('.fch-mec__peca').all()).entries()) pecas.push({ id: `p${i}`, tamanho: Number(await botao.getAttribute('data-peca-tamanho')) as Tamanho })
  const linDaManivela = await numero('data-manivela-lin')
  const linDaTrava = await numero('data-trava-lin')
  return {
    colunas,
    linhas: await numero('data-linhas'),
    eixos,
    manivela: { eixo: { id: 'manivela', col: 0, lin: linDaManivela }, tamanho: (await numero('data-manivela-tamanho')) as Tamanho },
    trava: { eixo: { id: 'trava', col: colunas - 1, lin: linDaTrava }, tamanho: (await numero('data-trava-tamanho')) as Tamanho, sentido: (await numero('data-trava-sentido')) as Sentido },
    pecas,
    encaixe: await lerOEncaixe(caixa),
  }
}

async function lerOEncaixe(caixa: ReturnType<Page['locator']>): Promise<QuadroVisivel['encaixe']> {
  const id = await caixa.getAttribute('data-encaixe-eixo')
  if (id === null) return null
  const [col, lin] = id.split('-').map(Number)
  return { eixo: { id, col, lin }, tamanho: Number(await caixa.getAttribute('data-encaixe-tamanho')) as Tamanho, nome: '' }
}

/** Toca a engrenagem na bandeja e depois o eixo, para cada peça da montagem. */
async function montar(pagina: Page, montagem: Readonly<Record<string, number>>): Promise<void> {
  const moldura = pagina.getByRole('dialog', { name: 'Porta trancada' })
  for (const [eixo, tamanho] of Object.entries(montagem)) {
    await moldura.locator(`.fch-mec__peca[data-peca-tamanho="${tamanho}"]`).first().click()
    await moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`).click()
    await expect(moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`)).toHaveAttribute('data-ocupado', '')
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora monta as engrenagens do Mecanismo, puxa a alavanca e a porta de ferro abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco({ tipo: 'mecanismo', dificuldade: 'facil' }), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Mecanismo · Fácil')
  await expect(moldura.locator('.fch-mec__alvo').first(), 'a tela do Mecanismo deveria mostrar a placa com os eixos').toBeVisible({ timeout: ESPERA })
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/tela-1-placa-vazia.png` })

  // MEDIDA (camada 5), não dirige a tela: quadros e tarefas longas daqui até a porta abrir.
  await jogadora.evaluate(() => {
    const w = window as unknown as { __medidaDoMecanismo: { quadros: number[]; longas: number[]; parar: boolean } }
    const medida = { quadros: [] as number[], longas: [] as number[], parar: false }
    w.__medidaDoMecanismo = medida
    let antes = performance.now()
    const contar = (agora: number) => {
      medida.quadros.push(agora - antes)
      antes = agora
      if (!medida.parar) requestAnimationFrame(contar)
    }
    requestAnimationFrame(contar)
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) medida.longas.push(e.duration)
    }).observe({ type: 'longtask' })
  })

  // A alavanca sem nada montado: a manivela gira solta.
  const alavanca = moldura.getByRole('button', { name: 'Puxar a alavanca' })
  await alavanca.click()
  await expect(moldura.locator('.fch-mec__status')).toHaveText('Girou solto: a força não chega à trava.', { timeout: ESPERA })
  await expect(alavanca).toBeEnabled()

  // Monta a corrente olhando a placa: toca a engrenagem na bandeja e depois o eixo.
  const montagem = acharSolucao(await lerAPlaca(jogadora))
  expect(montagem, 'a placa que a jogadora vê deveria ter uma montagem que abre').not.toBeNull()
  let primeira = true
  for (const [eixo, tamanho] of Object.entries(montagem ?? {})) {
    await moldura.locator(`.fch-mec__peca[data-peca-tamanho="${tamanho}"]`).first().click()
    if (primeira) {
      await expect(moldura.locator('.fch-mec__status')).toContainText('na mão: toque num eixo')
      if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/tela-2-engrenagem-na-mao.png` })
      primeira = false
    }
    await moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`).click()
    await expect(moldura.locator(`.fch-mec__alvo[data-eixo="${eixo}"]`)).toHaveAttribute('data-ocupado', '')
  }
  await alavanca.click()
  await expect(moldura, 'o host deveria conferir e a moldura dizer que a porta abriu').toContainText('A porta abriu', { timeout: ESPERA })
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/tela-3-a-porta-abriu.png` })

  const medida = await jogadora.evaluate(() => {
    const w = window as unknown as { __medidaDoMecanismo: { quadros: number[]; longas: number[]; parar: boolean } }
    w.__medidaDoMecanismo.parar = true
    return { quadros: w.__medidaDoMecanismo.quadros.slice(1), longas: w.__medidaDoMecanismo.longas }
  })
  const ordenados = [...medida.quadros].sort((a, b) => a - b)
  const p95 = ordenados[Math.floor(ordenados.length * 0.95)] ?? 0
  const maiorLonga = Math.max(0, ...medida.longas)
  console.log(`[travada] quadros=${ordenados.length} p95=${p95.toFixed(1)}ms tarefasLongas=${medida.longas.length} maior=${maiorLonga.toFixed(0)}ms`)
  expect(p95, 'p95 do quadro durante a jogada').toBeLessThanOrEqual(P95_MAX_MS)
  expect(maiorLonga, 'nenhuma tarefa longa >= 200 ms durante a jogada').toBeLessThan(TAREFA_LONGA_MS)

  await expect(mestre.getByText(/Bia abriu a porta\. Mecanismo, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' }), 'a porta aberta não deveria oferecer "Espiar"').toBeHidden({ timeout: ESPERA })
  await expect(tentarAbrir).toBeHidden()
})

test('falta uma peça: sem ela o mecanismo monta mas não gira, e o host recusa quem não tem a peça na mochila, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const PECA = 'Engrenagem de bronze'
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco({ tipo: 'mecanismo', dificuldade: 'facil', peca: PECA }), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await tentarAbrir.click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.locator('.fch-mec__falta'), 'o encaixe tracejado deveria dizer qual peça falta').toHaveText(`falta: ${PECA}`, { timeout: ESPERA })

  const montagem = acharSolucao(await lerAPlaca(jogadora))
  expect(montagem).not.toBeNull()
  await montar(jogadora, montagem ?? {})
  const alavanca = moldura.getByRole('button', { name: 'Puxar a alavanca' })
  await alavanca.click()
  await expect(moldura.locator('.fch-mec__status')).toHaveText(`Montou, mas não gira: falta ${PECA}.`, { timeout: ESPERA })

  // Ela não tem a peça (G1): a tela diz antes de jogar e o "Encaixar" fica desligado; a recusa do host no "venceu"
  // continua provada em net/fechaduraNoHost.test.ts.
  await expect(moldura, 'a tela deveria dizer antes de jogar que a peça não está na mochila').toContainText(`${PECA} não está na sua mochila: sem ela a porta não abre.`)
  await expect(moldura.getByRole('button', { name: `Encaixar ${PECA} (da mochila)` })).toBeDisabled()
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await expect(moldura).toBeHidden()
  await expect(tentarAbrir, 'a porta continua trancada').toBeVisible({ timeout: ESPERA })
})

/** Os prints da G3 (PLANO das fechaduras): só com LAB_FOLHA=1. */
const PROVAS_DA_G3 = '../docs/design/fechaduras/g3'

test('G3: a peça na mochila - a tela diz que está, o Encaixar liga, a porta de ferro Difícil abre e a peça fica no mecanismo, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const PECA = 'Engrenagem de bronze'
  const arquivos = disco({ tipo: 'mecanismo', dificuldade: 'dificil', peca: PECA }, [{ id: 'i-peca', nome: PECA }])
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA, codigo: 'MECA03', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  await jogadora.getByRole('button', { name: 'Tentar abrir' }).click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Mecanismo · Difícil')
  await expect(moldura, 'com a peça na mochila da ficha, a tela deveria dizer antes de jogar que ela está lá').toContainText(`${PECA} está na sua mochila.`, { timeout: ESPERA })
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS_DA_G3}/layout-mecanismo-dificil-1280.png` })

  const montagem = acharSolucao(await lerAPlaca(jogadora))
  expect(montagem, 'a placa Difícil que a jogadora vê deveria ter uma montagem que abre').not.toBeNull()
  await montar(jogadora, montagem ?? {})
  const encaixar = moldura.getByRole('button', { name: `Encaixar ${PECA} (da mochila)` })
  await expect(encaixar, 'com a peça na mochila, o Encaixar fica ligado').toBeEnabled()
  await encaixar.click()
  await moldura.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(moldura, 'o host deveria conferir a peça na mochila e a porta abrir').toContainText('A porta abriu', { timeout: ESPERA })
  await expect(mestre.getByText(new RegExp(`${PECA} ficou no mecanismo`)).first(), 'o mestre lê que a peça saiu da mochila e ficou no mecanismo').toBeVisible({ timeout: ESPERA })
})
