// PROVAS DA ROTINA DE NPC, R1 A R3, NA TELA DO MESTRE E NA DA JOGADORA: as fotos para o conselho (15/12/2026).
// Não é portão: só roda com PROVA_ROTINA_FOTOS=1. Os gestos são os das jornadas que já passam (prova-gente-de-fundo,
// prova-dia-do-npc, prova-guarda-em-6-gestos e rotina-ruido-do-mestre), só por cliques e arrastos, sem setState. O mapa
// e a vida são LIDOS do mestre só para saber onde clicar e onde recortar. A régua da tela sai da FOTO, como nas jornadas.
// As fotos vão para %TEMP%/prova-rotina-fotos; o último teste junta todas na folha
// docs/design/imersao/rotina-no-programa/rotina-r1-r3.png (o índice é o ROTINA-R1-R3.md da mesma pasta).
//
// COMO RODAR (Vite numa porta própria, sem HMR):
//   PROVA_ROTINA_FOTOS=1 LAB_PORTA=1497 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/prova-rotina-fotos.spec.ts --workers=1
import { mkdirSync, readFileSync } from 'node:fs'
import { test, expect, type Browser, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.skip(process.env.PROVA_ROTINA_FOTOS !== '1', 'só a prova das fotos da rotina (PROVA_ROTINA_FOTOS=1)')

/** As fotos soltas ficam no TEMP da máquina (só a folha entra no repo). */
const PASTA_DAS_FOTOS = `${process.env.TEMP ?? '../tmp'}/prova-rotina-fotos`
const FOLHA = '../docs/design/imersao/rotina-no-programa/rotina-r1-r3.png'
const GRID = 50
const ESPERA = 10_000
const TELA = { width: 1280, height: 800 }
/**
 * O mapa do mestre à vista, entre o Livro (à esquerda, até x ≈ 325) e o painel da Mesa online (à direita, de x ≈ 955):
 * é o recorte das fotos do mapa do mestre.
 */
const INICIO_DO_MAPA_NA_TELA = 330
const FIM_DO_MAPA_NA_TELA = 950
const MAPA_NA_TELA = { x: INICIO_DO_MAPA_NA_TELA, y: 70, width: FIM_DO_MAPA_NA_TELA - INICIO_DO_MAPA_NA_TELA, height: 640 }
/** Até onde a régua procura as cores dos marcos na foto do mestre (o painel da direita começa depois). */
const LIMITE_DA_REGUA_DO_MESTRE = 940
/** A tela alta só para a foto do painel da gente inteiro, com os Ajustes abertos (o zoom do mapa não muda). */
const TELA_ALTA = { width: 1280, height: 1700 }
const BIA = 'Bia'
const LARA = 'Lara'
const ID_LARA = 'p-lara'
const AZUL_DA_LARA = '#4a7bd0'
const CINZA_DE_NPC = '#9a9a9a'

interface Ponto {
  x: number
  y: number
}

interface Regua {
  ox: number
  oy: number
  escala: number
}

interface Recorte {
  x: number
  y: number
  width: number
  height: number
}

const foto = (nome: string): string => `${PASTA_DAS_FOTOS}/${nome}.png`

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function paredesDaBorda(largura: number, altura: number): Wall[] {
  return [parede('n', 0, 0, largura, 0), parede('s', 0, altura, largura, altura), parede('o', 0, 0, 0, altura), parede('l', largura, 0, largura, altura)]
}

function sala(id: string, nome: string, x1: number, y1: number, x2: number, y2: number, cor: string, secreta = false): Region {
  return {
    id,
    points: [
      { x: x1, y: y1 },
      { x: x2, y: y1 },
      { x: x2, y: y2 },
      { x: x1, y: y2 },
    ],
    tag: '',
    fillColor: cor,
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
    ...(secreta ? { secret: true } : {}),
  }
}

function ficha(id: string, name: string, p: Ponto, color: string, characterId: string | null = null): Token {
  return { id, characterId, name, ...p, size: 1, image: null, color }
}

/** O disco de mentira: o mapa, a aventura com a Lara (ficha de jogador) e o acervo de itens vazio. */
function disco(chave: string, aventura: string, mapa: MapData): Record<string, string> {
  const idCena = `scene_${chave}`
  const personagens = [{ id: ID_LARA, tipo: 'jogador', nome: LARA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const dados = { version: 1, id: `adv_${chave}`, name: aventura, startSceneId: idCena, scenes: [{ id: idCena, name: aventura, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  const pasta = `C:/appdata/maps/${chave}`
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(dados, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A régua da tela pela FOTO: o centro do verde e o do vermelho; `null` quando a foto não tem os dois. */
async function medirRegua(page: Page, verde: Ponto, vermelho: Ponto, limiteX: number): Promise<Regua | null> {
  const imagem = (await page.screenshot()).toString('base64')
  const centros = await page.evaluate(
    async ({ b64, limite }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const tela = document.createElement('canvas')
      tela.width = img.width
      tela.height = img.height
      const ctx = tela.getContext('2d')
      if (ctx === null) return null
      ctx.drawImage(img, 0, 0)
      const px = ctx.getImageData(0, 0, tela.width, tela.height).data
      const ate = Math.min(limite, tela.width)
      let gx = 0, gy = 0, gn = 0, rx = 0, ry = 0, rn = 0
      for (let y = 0; y < tela.height; y++) for (let x = 0; x < ate; x++) {
        const i = (y * tela.width + x) * 4
        if (Math.abs(px[i] - 60) < 30 && px[i + 1] > 225 && px[i + 2] < 40) { gx += x; gy += y; gn++ }
        if (px[i] > 235 && px[i + 1] < 20 && px[i + 2] < 20) { rx += x; ry += y; rn++ }
      }
      return gn === 0 || rn === 0 ? null : { verdeX: gx / gn, verdeY: gy / gn, vermelhoX: rx / rn, vermelhoY: ry / rn }
    },
    { b64: imagem, limite: limiteX },
  )
  if (centros === null) return null
  const escala = (centros.verdeX - centros.vermelhoX) / (verde.x - vermelho.x)
  return { ox: centros.verdeX - verde.x * escala, oy: centros.verdeY - verde.y * escala, escala }
}

async function reguaDoMestre(mestre: Page, verde: Ponto, vermelho: Ponto): Promise<Regua> {
  const regua = await medirRegua(mestre, verde, vermelho, LIMITE_DA_REGUA_DO_MESTRE)
  if (regua === null) throw new Error('régua: a foto do mestre não tem o verde e o vermelho dos marcos')
  return regua
}

const naTela = (regua: Regua, p: Ponto): Ponto => ({ x: regua.ox + p.x * regua.escala, y: regua.oy + p.y * regua.escala })

/** Um recorte de `largura` x `altura` em volta de `centro`, sem sair da tela (nem de `minX` a `limiteX`). */
function recorte(centro: Ponto, largura: number, altura: number, minX = 0, limiteX: number = TELA.width): Recorte {
  const x = Math.min(Math.max(minX, Math.round(centro.x - largura / 2)), limiteX - largura)
  const y = Math.min(Math.max(0, Math.round(centro.y - altura / 2)), TELA.height - altura)
  return { x, y, width: largura, height: altura }
}

/** O ponto cai no mapa, não sob o Livro do mestre (só leitura): sob o Livro, o clique é "fora do mapa". */
async function confereNoMapa(mestre: Page, p: Ponto): Promise<void> {
  const noMapa = await mestre.evaluate(({ x, y }) => document.querySelector('.lb-editor__canvas')?.contains(document.elementFromPoint(x, y)) === true, p)
  expect(noMapa, `o ponto (${Math.round(p.x)}, ${Math.round(p.y)}) cai no mapa, não sob o Livro`).toBe(true)
}

async function cliqueNoMapa(mestre: Page, p: Ponto): Promise<void> {
  await confereNoMapa(mestre, p)
  await mestre.mouse.click(p.x, p.y)
}

/** Arrasta a peça do Acervo até o ponto do mapa. */
async function arrastarAte(mestre: Page, peca: Locator, p: Ponto): Promise<void> {
  await confereNoMapa(mestre, p)
  const caixa = await peca.boundingBox()
  if (caixa === null) throw new Error('a peça do Acervo não está na tela')
  await mestre.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await mestre.mouse.down()
  await mestre.mouse.move(p.x, p.y, { steps: 12 })
  await mestre.mouse.up()
}

/** A Bia entra pela LAN de mentira e o mestre lhe dá a Lara (aba Grupo). */
async function entraABia(mestre: Page, browser: Browser, baseURL: string, rede: RedeDeMentira): Promise<Page> {
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, LARA)
  await expect(jogadora.locator('canvas').first()).toBeVisible({ timeout: ESPERA })
  // O painel dela abre por cima da beira esquerda do mapa: recolhido, a foto mostra o mapa inteiro da tela dela.
  await jogadora.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(jogadora.getByRole('button', { name: 'Fechar painel' })).toHaveCount(0)
  return jogadora
}

async function fotoDoMapaDoMestre(mestre: Page, nome: string): Promise<void> {
  await mestre.screenshot({ path: foto(nome), clip: MAPA_NA_TELA })
}

/** A gente da cena aberta e as fichas do mestre agora (só leitura). */
async function lerAGente(mestre: Page): Promise<{ figurantes: { id: number; x: number; y: number }[]; fichas: number }> {
  return mestre.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const lista = useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
    return { figurantes: lista.map((f) => ({ id: f.id, x: f.x, y: f.y })), fichas: useMapStore.getState().map.tokens.length }
  })
}

/** As fichas do mestre com o jeito e a posição (só leitura). */
async function lerFichas(mestre: Page): Promise<{ id: string; x: number; y: number; jeito: string | null; cor: string | null }[]> {
  return mestre.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    return useMapStore.getState().map.tokens.map((t) => ({ id: t.id, x: t.x, y: t.y, jeito: t.vida?.jeito ?? null, cor: t.vida?.cor ?? null }))
  })
}

async function lerFicha(mestre: Page, id: string): Promise<{ x: number; y: number; jeito: string | null; cor: string | null }> {
  const achada = (await lerFichas(mestre)).find((t) => t.id === id)
  if (achada === undefined) throw new Error(`a ficha ${id} sumiu do mapa`)
  return achada
}

test.beforeAll(() => {
  mkdirSync(PASTA_DAS_FOTOS, { recursive: true })
})

test.afterEach(async () => {
  await fecharAsJogadoras()
})

// ---------------------------------------------------------------------------------------------------------------------
// 1. GENTE NO MAPA (R1.1, R1.2, R1.4)
// ---------------------------------------------------------------------------------------------------------------------

const MAPA_DA_GENTE = 'map_fotos_gente'
const AVENTURA_DA_GENTE = 'TESTE-CLAUDE Fotos da gente'
const VERDE_1 = { x: 525, y: 75 }
const VERMELHO_1 = { x: 75, y: 425 }
const LARA_1 = { x: 325, y: 325 }
const MEIO_1 = { x: 400, y: 250 }

function mapaDaGente(): MapData {
  const base = createEmptyMap(MAPA_DA_GENTE, AVENTURA_DA_GENTE, 16, 10, GRID)
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 800, h: 500 }, op: 'add', modifiers: {} }],
    walls: paredesDaBorda(800, 500),
    regions: [sala('sala-patio', 'Pátio', 0, 0, 800, 500, '#2b2b2b')],
    tokens: [ficha('tok-verde', 'Marco verde', VERDE_1, '#3cff00'), ficha('tok-vermelho', 'Marco vermelho', VERMELHO_1, '#ff0000'), ficha('tok-lara', LARA, LARA_1, AZUL_DA_LARA, ID_LARA)],
  }
}

test('1. gente de fundo: a ficha da Sala, a legenda, o figurante que vira ficha e a gente andando nas duas telas', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(MAPA_DA_GENTE, AVENTURA_DA_GENTE, mapaDaGente()), aventura: AVENTURA_DA_GENTE, codigo: 'FOTOG1', guardaAsGravacoes: false })
  await pickTool(mestre, 'Selecionar')
  let regua = await reguaDoMestre(mestre, VERDE_1, VERMELHO_1)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })

  // 1a. A Sala: "Gente de fundo", "Média", os Ajustes abertos. A foto do painel inteiro sai numa tela alta; a tela
  // volta ao normal e a régua é medida de novo antes do próximo clique no mapa.
  await cliqueNoMapa(mestre, naTela(regua, MEIO_1))
  const cabecalhoDaGente = livro.getByRole('button', { name: /^Gente de fundo/ })
  await cabecalhoDaGente.click()
  await livro.getByRole('button', { name: /^Média/ }).click()
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.length, { message: 'Média põe 24 figurantes', timeout: ESPERA }).toBe(24)
  const ajustes = livro.locator('.lb-gente__ajustes')
  await ajustes.locator('summary').click()
  await expect(ajustes).toHaveAttribute('open', '')
  await mestre.setViewportSize(TELA_ALTA)
  await cabecalhoDaGente.evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await mestre.waitForTimeout(500)
  await livro.screenshot({ path: foto('1a-sala-gente-de-fundo') })
  await mestre.setViewportSize(TELA)
  await mestre.waitForTimeout(800)
  regua = await reguaDoMestre(mestre, VERDE_1, VERMELHO_1)

  // 1b. A legenda de 3 linhas, no canto do mapa do mestre.
  const legenda = mestre.locator('.lb-legenda-da-gente')
  await expect(legenda.locator('li')).toHaveCount(3)
  await legenda.screenshot({ path: foto('1b-legenda') })

  // 1d. "Falo com aquele ali" e o clique num figurante do meio do pátio: ele vira ficha.
  await livro.getByRole('button', { name: 'Falo com aquele ali' }).click()
  await expect(mestre.getByRole('status').filter({ hasText: 'Clique no figurante com quem quer falar' })).toBeVisible()
  const bomDeClicar = (f: Ponto): boolean => {
    const p = naTela(regua, f)
    return p.x > INICIO_DO_MAPA_NA_TELA + 20 && p.x < FIM_DO_MAPA_NA_TELA - 20 && f.x > 150 && f.x < 700 && f.y > 100 && f.y < 380 && Math.hypot(f.x - LARA_1.x, f.y - LARA_1.y) > 75
  }
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.some(bomDeClicar), { message: 'algum figurante no meio do pátio', timeout: ESPERA }).toBe(true)
  const alvo = (await lerAGente(mestre)).figurantes.find(bomDeClicar)
  if (alvo === undefined) throw new Error('sem figurante para clicar')
  await cliqueNoMapa(mestre, naTela(regua, alvo))
  await expect.poll(async () => (await lerAGente(mestre)).fichas, { message: 'o figurante clicado vira ficha', timeout: ESPERA }).toBe(4)
  await expect(mestre.locator('.lb-toast').filter({ hasText: 'virou ficha' }).first()).toBeVisible()
  await fotoDoMapaDoMestre(mestre, '1d-falo-com-aquele-ali')

  // 1c. A Bia entra com a Lara: a gente andando no mapa do mestre e na tela dela, ao mesmo tempo.
  const jogadora = await entraABia(mestre, browser, baseURL, rede)
  await mestre.waitForTimeout(4_000)
  await Promise.all([fotoDoMapaDoMestre(mestre, '1c-mestre'), jogadora.screenshot({ path: foto('1c-jogadora') })])
})

// ---------------------------------------------------------------------------------------------------------------------
// 2, 3 e 5. O DIA DE CADA UM, OS JEITOS E O SEGREDO (R2.1 a R2.4)
// ---------------------------------------------------------------------------------------------------------------------

const MAPA_DOS_JEITOS = 'map_fotos_jeitos'
const AVENTURA_DOS_JEITOS = 'TESTE-CLAUDE Fotos dos jeitos'
const VERDE_2 = { x: 475, y: 75 }
const VERMELHO_2 = { x: 225, y: 75 }
const TOME = { x: 475, y: 275 }
const MOCA = { x: 275, y: 175 }
const LARA_2 = { x: 325, y: 425 }
/** O clique que escolhe a Sala secreta (Cofre) e o chão onde nasce o guarda dela. */
const NO_COFRE = { x: 100, y: 125 }
const CHAO_DO_COFRE = { x: 100, y: 325 }
/** Os 3 pontos da ronda do Tomé, no chão livre do pátio, longe das fichas e à esquerda do Livro. */
const RONDA = [
  { x: 375, y: 225 },
  { x: 275, y: 325 },
  { x: 425, y: 425 },
]
const COR_DO_TOME = '#2e86de'

function mapaDosJeitos(): MapData {
  const base = createEmptyMap(MAPA_DOS_JEITOS, AVENTURA_DOS_JEITOS, 16, 10, GRID)
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 400, cy: 250, w: 800, h: 500 }, op: 'add', modifiers: {} }],
    walls: [...paredesDaBorda(800, 500), parede('cofre', 200, 0, 200, 500)],
    regions: [sala('sala-cofre', 'Cofre', 0, 0, 200, 500, '#3b2f2a', true), sala('sala-patio', 'Pátio', 200, 0, 800, 500, '#2b2b2b')],
    tokens: [
      ficha('tok-verde', 'Marco verde', VERDE_2, '#3cff00'),
      ficha('tok-vermelho', 'Marco vermelho', VERMELHO_2, '#ff0000'),
      ficha('tok-tome', 'Tomé', TOME, CINZA_DE_NPC),
      ficha('tok-moca', 'Moça', MOCA, CINZA_DE_NPC),
      ficha('tok-lara', LARA, LARA_2, AZUL_DA_LARA, ID_LARA),
    ],
  }
}

test('2, 3 e 5. o dia dele, a pergunta da Noite, os jeitos, o lápis, o cone e o que a jogadora não vê', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(MAPA_DOS_JEITOS, AVENTURA_DOS_JEITOS, mapaDosJeitos()), aventura: AVENTURA_DOS_JEITOS, codigo: 'FOTOJ2', guardaAsGravacoes: false })
  const jogadora = await entraABia(mestre, browser, baseURL, rede)
  await pickTool(mestre, 'Selecionar')
  const regua = await reguaDoMestre(mestre, VERDE_2, VERMELHO_2)
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  const abrirOsJeitos = async () => {
    await livro.getByRole('tab', { name: 'Acervo', exact: true }).click()
    await livro.getByRole('radiogroup', { name: 'O que mostrar' }).getByRole('radio', { name: 'Jeitos' }).click()
  }
  const peca = (nome: string) => livro.getByRole('list', { name: 'Jeitos' }).getByRole('button', { name: nome, exact: true })
  const jeitoDe = async (id: string) => (await lerFicha(mestre, id)).jeito

  // A gente na Sala secreta (Cofre): Pouca.
  await cliqueNoMapa(mestre, naTela(regua, NO_COFRE))
  await livro.getByRole('button', { name: /^Gente de fundo/ }).click()
  await livro.getByRole('button', { name: /^Pouca/ }).click()
  await expect.poll(async () => (await lerAGente(mestre)).figurantes.length, { message: 'Pouca põe 12 figurantes no Cofre', timeout: ESPERA }).toBe(12)

  // Um guarda novo no chão do Cofre (sala secreta): o jeito arrastado até o chão faz nascer um NPC.
  await abrirOsJeitos()
  await arrastarAte(mestre, peca('Guarda'), naTela(regua, CHAO_DO_COFRE))
  await expect.poll(async () => (await lerFichas(mestre)).filter((t) => t.jeito === 'guarda').length, { message: 'nasce um guarda no Cofre' }).toBe(1)

  // 2a. O Guarda arrastado do Acervo até o Tomé: o cartão "O dia dele" abre com Dia, Tarde e Noite.
  await abrirOsJeitos()
  await arrastarAte(mestre, peca('Guarda'), naTela(regua, TOME))
  await expect.poll(() => jeitoDe('tok-tome'), { message: 'o Tomé vira Guarda' }).toBe('guarda')
  await expect(livro.getByText(/^Ronda em \d pontos$/).first()).toBeVisible()
  await livro.screenshot({ path: foto('2a-o-dia-dele') })

  // 3b. O lápis da ronda com 3 pontos no chão (a foto antes do "Pronto"). A ronda só aparece no mapa do mestre com o
  // lápis aberto, então a foto 5 sai aqui: o mestre com a ronda, os cones e a gente do Cofre; a Bia ao mesmo tempo.
  await livro.getByRole('button', { name: 'Desenhar a ronda' }).click()
  for (const p of RONDA) await cliqueNoMapa(mestre, naTela(regua, p))
  await expect(livro.getByRole('button', { name: 'Pronto (3 pontos)' })).toBeVisible()
  await mestre.waitForTimeout(1_500)
  await Promise.all([mestre.screenshot({ path: foto('3b-lapis-da-ronda') }), fotoDoMapaDoMestre(mestre, '5-mestre'), jogadora.screenshot({ path: foto('5-jogadora') })])
  await livro.getByRole('radiogroup', { name: 'Atenção' }).getByRole('radio', { name: 'Esperto' }).click()
  await expect(livro.getByRole('button', { name: 'Desenhar a ronda' }), 'o lápis terminou').toBeVisible()

  // A cor própria do Tomé e "Guardar em Meus jeitos".
  const ajustes = livro.locator('.lb-jeitos__ajustes')
  await ajustes.locator('summary').click()
  await ajustes.locator('input[type="color"]').fill(COR_DO_TOME)
  await livro.getByRole('button', { name: 'Guardar em Meus jeitos' }).click()
  await livro.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(mestre.locator('.lb-toast').filter({ hasText: 'Meus jeitos' }).first()).toBeVisible()

  // 3c. A Moça vira Trabalhador: o cone fica só no Guarda.
  await abrirOsJeitos()
  await arrastarAte(mestre, peca('Trabalhador'), naTela(regua, MOCA))
  await expect.poll(() => jeitoDe('tok-moca'), { message: 'a Moça vira Trabalhador' }).toBe('trabalhador')
  await mestre.waitForTimeout(1_500)
  await fotoDoMapaDoMestre(mestre, '3c-cone-so-no-guarda')

  // 3a. O Acervo: os 5 jeitos e "Meus jeitos", com a cor.
  await abrirOsJeitos()
  const acervo = livro.locator('section.lb-jeitos')
  await expect(acervo.getByRole('list', { name: 'Meus jeitos' }).getByRole('button').first()).toBeVisible()
  await acervo.scrollIntoViewIfNeeded()
  await acervo.screenshot({ path: foto('3a-acervo-dos-jeitos') })

  // 2b. Aba Grupo, Período "Noite": a pergunta de quantos mudam de lugar.
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: 'Noite' }).click()
  const pergunta = mestre.locator('.lb-hora-da-vida')
  await expect(pergunta).toContainText(/Noite: \d+ (vai|vão) mudar de lugar\./, { timeout: ESPERA })
  await pergunta.scrollIntoViewIfNeeded()
  await pergunta.screenshot({ path: foto('2b-pergunta-da-noite') })
})

// ---------------------------------------------------------------------------------------------------------------------
// 4. BARULHO E OLHOS (R3.1 a R3.3)
// ---------------------------------------------------------------------------------------------------------------------

const MAPA_DO_RUIDO = 'map_fotos_ruido'
const AVENTURA_DO_RUIDO = 'TESTE-CLAUDE Fotos do ruido'
const GUARDA_RUI = 'Guarda Rui'
const COLUNAS_3 = 20
const LINHAS_3 = 14
const VERDE_3 = { x: 625, y: 75 }
const VERMELHO_3 = { x: 75, y: 625 }
const centro = (col: number, row: number): Ponto => ({ x: col * GRID + GRID / 2, y: row * GRID + GRID / 2 })
/** O recorte em volta do guarda, onde mora o "?". */
const RECORTE_DO_GUARDA = { largura: 420, altura: 300 }

function mapaDoRuido(): MapData {
  const base = createEmptyMap(MAPA_DO_RUIDO, AVENTURA_DO_RUIDO, COLUNAS_3, LINHAS_3, GRID)
  const largura = COLUNAS_3 * GRID
  const altura = LINHAS_3 * GRID
  const guarda: Token = { ...ficha('tok-guarda', GUARDA_RUI, centro(11, 7), '#a33'), npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    regions: [sala('r-patio', 'Pátio', 0, 0, largura, altura, '#1e8c8c')],
    tokens: [ficha('tok-lara', LARA, centro(8, 7), AZUL_DA_LARA, ID_LARA), guarda, ficha('tok-verde', 'Marco verde', VERDE_3, '#3cff00'), ficha('tok-vermelho', 'Marco vermelho', VERMELHO_3, '#ff0000')],
    // A cena abre com a linha em Não: o clique em Ouvem é o que faz o guarda reagir.
    vidaDaCena: { ruido: 'nao' },
  }
}

test('4. o Ruído do mestre: a linha da Cena, o aviso de quem ouviu e o "?" sobre o guarda nas duas telas', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(MAPA_DO_RUIDO, AVENTURA_DO_RUIDO, mapaDoRuido()), aventura: AVENTURA_DO_RUIDO, codigo: 'FOTOR4', guardaAsGravacoes: false })
  const jogadora = await entraABia(mestre, browser, baseURL, rede)
  const regua = await reguaDoMestre(mestre, VERDE_3, VERMELHO_3)
  await jogadora.waitForTimeout(2_000)
  // A régua da Bia pela foto dela; sem os dois marcos à vista dela, a foto dela vai inteira.
  const reguaDaBia = await medirRegua(jogadora, VERDE_3, VERMELHO_3, TELA.width)

  // 4a. Página Cena: a linha "Ruído do mestre" em Ouvem.
  await abrirPaginaDoLivro(mestre, 'Cena')
  const linha = mestre.getByRole('radiogroup', { name: 'Ruído do mestre' })
  await linha.getByRole('radio', { name: 'Ouvem', exact: true }).click()
  await expect(linha.getByRole('radio', { name: 'Ouvem', exact: true })).toHaveAttribute('aria-checked', 'true')
  const campo = linha.locator('xpath=..')
  await campo.scrollIntoViewIfNeeded()
  await campo.screenshot({ path: foto('4a-linha-do-ruido') })

  // Página Mesa: o Ruído, "A cena toda", armado; o clique no meio do mapa.
  await mestre.getByRole('tab', { name: 'Mesa', exact: true }).click()
  const cabecalho = mestre.locator('button[aria-expanded]').filter({ hasText: /^Ruído/ }).first()
  if ((await cabecalho.getAttribute('aria-expanded')) !== 'true') await cabecalho.click()
  await expect(cabecalho).toHaveAttribute('aria-expanded', 'true')
  await mestre.getByLabel('Alcance do ruído').selectOption({ label: 'A cena toda (60 casas)' })
  const armar = mestre.locator('button[aria-pressed]').filter({ hasText: /^Ruído$/ })
  await armar.click()
  await expect(armar).toHaveAttribute('aria-pressed', 'true')
  await mestre.locator('canvas').first().click()
  await expect(armar, 'o clique no mapa dispara o Ruído').toHaveAttribute('aria-pressed', 'false')

  // 4b e 4c. O aviso e o "?" (a marca vive 4 s): as fotos saem juntas, assim que o aviso aparece.
  const aviso = mestre.locator('.lb-toast').filter({ hasText: `${GUARDA_RUI} ouviu claro e vai ver. ${BIA} ouviu.` }).first()
  await expect(aviso).toBeVisible({ timeout: ESPERA })
  const guarda = await lerFicha(mestre, 'tok-guarda')
  await Promise.all([
    aviso.screenshot({ path: foto('4b-aviso-do-ruido') }),
    mestre.screenshot({ path: foto('4c-mestre'), clip: recorte(naTela(regua, guarda), RECORTE_DO_GUARDA.largura, RECORTE_DO_GUARDA.altura, INICIO_DO_MAPA_NA_TELA, FIM_DO_MAPA_NA_TELA) }),
    reguaDaBia === null
      ? jogadora.screenshot({ path: foto('4c-jogadora') })
      : jogadora.screenshot({ path: foto('4c-jogadora'), clip: recorte(naTela(reguaDaBia, guarda), RECORTE_DO_GUARDA.largura, RECORTE_DO_GUARDA.altura) }),
  ])
  await expect(jogadora.getByText(/Um ruído/).first(), 'a Bia recebe o mesmo barulho, só a direção').toBeVisible({ timeout: ESPERA })
})

// ---------------------------------------------------------------------------------------------------------------------
// A FOLHA: todas as fotos numa folha só, com legenda curta e o número de cada uma.
// ---------------------------------------------------------------------------------------------------------------------

interface FotoDaFolha {
  arquivo: string
  legenda: string
}

const GRUPOS: { titulo: string; fotos: FotoDaFolha[] }[] = [
  {
    titulo: '1. Gente no mapa (R1.1, R1.2, R1.4)',
    fotos: [
      { arquivo: '1a-sala-gente-de-fundo', legenda: '1a. Ficha da Sala: Gente de fundo em Média, Ajustes abertos (painel numa tela alta)' },
      { arquivo: '1b-legenda', legenda: '1b. A legenda de 3 linhas (mestre)' },
      { arquivo: '1d-falo-com-aquele-ali', legenda: '1d. "Falo com aquele ali": o figurante clicado virou ficha' },
      { arquivo: '1c-mestre', legenda: '1c. A gente andando: mapa do mestre' },
      { arquivo: '1c-jogadora', legenda: '1c. A mesma gente, ao mesmo tempo, na tela da Bia' },
    ],
  },
  {
    titulo: '2. O dia de cada um (R2.1 a R2.3)',
    fotos: [
      { arquivo: '2a-o-dia-dele', legenda: '2a. "O dia dele": o Guarda de Dia, Tarde e Noite' },
      { arquivo: '2b-pergunta-da-noite', legenda: '2b. Período Noite: quantos mudam de lugar, [Ir andando] [Já estar lá]' },
    ],
  },
  {
    titulo: '3. Os jeitos (R2.4)',
    fotos: [
      { arquivo: '3a-acervo-dos-jeitos', legenda: '3a. O Acervo: os 5 jeitos e "Meus jeitos" com a cor' },
      { arquivo: '3b-lapis-da-ronda', legenda: '3b. O lápis da ronda com 3 pontos' },
      { arquivo: '3c-cone-so-no-guarda', legenda: '3c. O cone só no Guarda (Tomé); a Moça, Trabalhador, sem cone' },
    ],
  },
  {
    titulo: '4. Barulho e olhos (R3.1 a R3.3)',
    fotos: [
      { arquivo: '4a-linha-do-ruido', legenda: '4a. Cena: a linha "Ruído do mestre" (Não / Me avisa / Ouvem)' },
      { arquivo: '4b-aviso-do-ruido', legenda: '4b. O aviso: quem ouviu e o que fez' },
      { arquivo: '4c-mestre', legenda: '4c. O "?" sobre o guarda: mestre' },
      { arquivo: '4c-jogadora', legenda: '4c. O "?" na tela da Bia (ela ouviu o barulho)' },
    ],
  },
  {
    titulo: '5. Segredo',
    fotos: [
      { arquivo: '5-mestre', legenda: '5. Mestre: gente e guarda no Cofre (sala secreta), cones, ronda do Tomé (lápis aberto)' },
      { arquivo: '5-jogadora', legenda: '5. Bia, ao mesmo tempo: nada do Cofre, sem ronda; do Tomé, que ela vê, só o cone' },
    ],
  },
]

function folhaEmHtml(): string {
  const figura = (f: FotoDaFolha): string => {
    let imagem = '<div class="faltou">faltou esta foto</div>'
    try {
      imagem = `<img src="data:image/png;base64,${readFileSync(foto(f.arquivo)).toString('base64')}" alt="">`
    } catch {
      // A foto não saiu (o teste dela falhou): a folha mostra o buraco, em vez de esconder.
    }
    return `<figure>${imagem}<figcaption>${f.legenda}</figcaption></figure>`
  }
  const grupos = GRUPOS.map((g) => `<section><h2>${g.titulo}</h2><div class="fotos">${g.fotos.map(figura).join('')}</div></section>`).join('')
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>
    body { margin: 0; padding: 24px 32px; background: #1c1e22; color: #e8e6e1; font: 20px/1.35 system-ui, sans-serif; }
    h1 { font-size: 30px; margin: 0 0 8px; }
    h2 { font-size: 24px; margin: 28px 0 12px; border-bottom: 1px solid #3a3d44; padding-bottom: 6px; }
    .fotos { display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; }
    figure { margin: 0; max-width: 1240px; }
    img { display: block; max-height: 600px; max-width: 1240px; border: 1px solid #4a4d55; }
    figcaption { margin-top: 6px; font-size: 19px; color: #d8d4cc; }
    .faltou { width: 400px; height: 120px; display: grid; place-items: center; border: 2px dashed #b5493f; color: #e08a80; }
  </style></head><body><h1>Rotina de NPC no programa: R1 a R3, telas do mestre e da jogadora (Bia)</h1>${grupos}</body></html>`
}

test('a folha: as fotos numa folha só', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1200 })
  await page.setContent(folhaEmHtml())
  await page.screenshot({ path: FOLHA, fullPage: true })
})
