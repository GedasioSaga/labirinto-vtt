// A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): o toque do jogador (plano docs/design/mecanicas/automacao-dos-acionaveis/
// PLANO.md, o aceite da fatia e), SÓ POR GESTO. A manivela de válvula tem a lista "Ao acionar: baixar a água do canal".
// 1. "O jogador, sozinho": a Bia encosta a Lara na manivela e clica nela; o mestre não clica nada e a água baixa NA TELA
//    DELA.
// 2. "O jogador, e eu aprovo": o mesmo toque abre o pedido em Pedidos; o Deixar é o único clique do mestre, e a água
//    baixa na tela dela. Antes do Deixar a água fica como estava.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// escrita. A água na tela da Bia é lida pelo desenho: na Alta a água cobre a ponte; baixou, a laje aparece, e a cor da
// faixa em cima da ponte muda.
//
// COMO RODAR: cd client; npx playwright test e2e/automacao-jornada.spec.ts
// (com outro servidor de pé: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 PW_WORKERS=1 LAB_NAVEGADOR=<chrome.exe>).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Agua, AutomacaoDoAcionavel, MapData, Prop, QuemAciona, Token, Wall } from '../src/types/map'
import { coresNoChao, fotoEm, naTela, type Cor } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const ID_CENA = 'scene_automacao'
const CHAVE_DO_MAPA = 'map_automacao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const COLUNAS = 14
const LINHAS = 10
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** Fotos da tela da Bia e do mestre antes e depois (pasta vazia = não tira). */
const PRINTS = process.env.LAB_PRINTS ?? ''

interface Ponto {
  x: number
  y: number
}

const X_DO_CANAL = 8 * GRADE + GRADE / 2
/** A ponte de laje que cruza o canal: a Alta a cobre, a Baixa a mostra. */
const PONTE: Ponto = { x: X_DO_CANAL, y: 2 * GRADE + GRADE / 2 }
const MANIVELA: Ponto = { x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2 }
/** A Lara encostada na manivela (uma casa à esquerda). */
const LARA: Ponto = { x: 4 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2 }
/** A faixa em cima da ponte, dentro do leito: é onde o nível aparece. */
const FAIXA: Ponto[] = [-0.5, 0, 0.5].map((d) => ({ x: PONTE.x + d * GRADE, y: PONTE.y }))
/** Acima disto a água mudou de verdade (a soma da faixa); o ruído das ondas, medido antes, sobe o piso. */
const MUDOU = 60

function muro(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function lista(quem: QuemAciona): AutomacaoDoAcionavel {
  return { quem, soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'nivel', ligado: true, alvo: 'canal', valor: 'baixa' }] }
}

function mapa(quem: QuemAciona): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, `TESTE-CLAUDE Automacao ${quem}`, COLUNAS, LINHAS, GRADE)
  const W = COLUNAS * GRADE
  const H = LINHAS * GRADE
  const canal: Agua = { id: 'canal', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, nome: 'Canal', nivel: 'alta', pontos: [{ x: X_DO_CANAL, y: 20 }, { x: X_DO_CANAL, y: H - 20 }] }
  const ponte: Prop = { id: 'ponte', src: '', ...PONTE, width: 3 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'ponte', mobiliaForma: 'laje' }
  const manivela: Prop = { id: 'manivela', src: '', ...MANIVELA, width: GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: lista(quem) }
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: W / 2, cy: H / 2, w: W - 20, h: H - 20 }, op: 'add', modifiers: {} }],
    walls: [muro('w-n', 0, 0, W, 0), muro('w-l', W, 0, W, H), muro('w-s', W, H, 0, H), muro('w-o', 0, H, 0, 0)],
    aguas: [canal],
    props: [ponte, manivela],
    tokens: [lara],
  }
}

function disco(quem: QuemAciona, aventura: string): Record<string, string> {
  const ficha = { id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }
  const dados = { version: 1, id: 'adv_automacao', name: aventura, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: aventura, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [ficha] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(quem)),
    [`${PASTA}/adventure.json`]: JSON.stringify(dados, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A distância entre duas leituras da faixa (soma, ponto a ponto, das diferenças de cor). */
function distancia(a: readonly Cor[], b: readonly Cor[]): number {
  return a.reduce((soma, cor, i) => {
    const outra = b[i] ?? cor
    return soma + Math.abs(cor[0] - outra[0]) + Math.abs(cor[1] - outra[1]) + Math.abs(cor[2] - outra[2])
  }, 0)
}

const aFaixa = (jogadora: Page) => coresNoChao(jogadora, FAIXA)

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** A mesa aberta, a Bia com a Lara, e a faixa da água como a tela dela mostra antes do toque (com o ruído das ondas). */
async function montarAMesa(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string, quem: QuemAciona, codigo: string) {
  const aventura = `TESTE-CLAUDE Automacao ${quem}`
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(quem, aventura), aventura, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  // O Painel da Bia cobre o lado direito do mapa, onde corre o canal: ela o fecha, como faria para olhar.
  await jogadora.getByRole('button', { name: 'Fechar painel' }).click()
  await expect.poll(async () => (await naTela(jogadora, MANIVELA.x, MANIVELA.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await jogadora.waitForTimeout(1_500)
  const antes = await aFaixa(jogadora)
  await jogadora.waitForTimeout(600)
  const ruido = distancia(antes, await aFaixa(jogadora))
  await fotoEm(PRINTS, jogadora, `${quem}-1-bia-antes`)
  return { jogadora, antes, limiar: Math.max(MUDOU, 3 * ruido) }
}

/** A Bia clica na manivela (a Lara já está encostada). */
async function biaTocaAManivela(jogadora: Page): Promise<void> {
  const ponto = await naTela(jogadora, MANIVELA.x, MANIVELA.y)
  await jogadora.mouse.click(ponto.x, ponto.y)
}

test('Automação, o jogador sozinho: a Bia toca a manivela, o mestre não clica nada e a água baixa na tela dela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const { jogadora, antes, limiar } = await montarAMesa(mestre, browser, baseURL, 'sozinho', 'AUT001')

  // A partir daqui o mestre não clica em nada.
  await biaTocaAManivela(jogadora)
  // O mestre lê o aviso com o Desfazer (não clica): a lista rodou na hora.
  await expect(mestre.getByText(/Bia acionou .*: 1 coisa mudou na hora\./)).toBeVisible({ timeout: ESPERA })
  await jogadora.waitForTimeout(2_000)
  await fotoEm(PRINTS, jogadora, 'sozinho-2-bia-depois')
  await fotoEm(PRINTS, mestre, 'sozinho-2-mestre-depois')
  await expect.poll(async () => distancia(await aFaixa(jogadora), antes), { timeout: ESPERA, message: `a água do canal deveria baixar na tela da Bia (limiar ${limiar})` }).toBeGreaterThan(limiar)
})

test('Automação, o jogador e eu aprovo: o Deixar é o único clique do mestre, e a água baixa na tela da Bia', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const { jogadora, antes, limiar } = await montarAMesa(mestre, browser, baseURL, 'aprova', 'AUT002')

  await biaTocaAManivela(jogadora)
  const pedido = mestre.getByText(/Bia acionou .*\. Deixar\? 1 coisa muda\./)
  await expect(pedido).toBeVisible({ timeout: ESPERA })
  // Vista VERMELHA: sem o Deixar, a água fica como estava.
  await jogadora.waitForTimeout(1_500)
  expect(distancia(await aFaixa(jogadora), antes), 'antes do Deixar a água não muda').toBeLessThan(limiar)

  await mestre.getByRole('button', { name: 'Deixar', exact: true }).click()
  await jogadora.waitForTimeout(2_000)
  await fotoEm(PRINTS, jogadora, 'aprova-2-bia-depois')
  await fotoEm(PRINTS, mestre, 'aprova-2-mestre-depois')
  await expect.poll(async () => distancia(await aFaixa(jogadora), antes), { timeout: ESPERA, message: `a água do canal deveria baixar na tela da Bia depois do Deixar (limiar ${limiar})` }).toBeGreaterThan(limiar)
})
