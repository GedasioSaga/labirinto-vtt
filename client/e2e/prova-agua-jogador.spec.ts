import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Abismo, Agua, MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

/**
 * PROVA NA TELA DO JOGADOR (09/12/2026, sobra do W2 da água: "cachoeira e ponte coberta não vistas na tela do
 * jogador"). Não é jornada nem portão; só roda com PROVA_AGUA_JOGADOR=1. A Bia entra pela LAN de mentira (o
 * `player.html` inteiro, só o transporte Rust é falso), o mestre troca o nível do lago num clique na lista "Águas
 * desta cena" da ferramenta Água, e a tela DELA é fotografada: a ponte coberta na Alta, com a cachoeira do rio no
 * abismo ao lado, e a ponte descoberta na Baixa. Saída: `docs/design/agua-niveis/app/jogador-*.png`.
 *
 * COMO RODAR (o Chromium da revisão do Playwright não está na máquina):
 *   PROVA_AGUA_JOGADOR=1 LAB_NAVEGADOR=<...>/ms-playwright/chromium-1243/chrome-win64/chrome.exe npx playwright test e2e/prova-agua-jogador.spec.ts --workers=1
 */
test.use({ trace: 'off', video: 'off' })

const PASTA_DA_PROVA = '../docs/design/agua-niveis/app'
const CODIGO = 'AGUAJ1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Agua na tela do jogador'
const ID_CENA = 'scene_agua_jogador'
const CHAVE_DO_MAPA = 'map_agua_jogador'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** A subida e a descida da água duram 1,2 s (PLANO §11); a foto espera a animação e a mensagem chegar. */
const DEPOIS_DA_TROCA_MS = 2_500
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
/** O painel da jogadora, aberto, vai até x = 440 na tela de 1280 (a mesma régua da jornada da ponte). */
const FIM_DO_PAINEL_DO_JOGADOR = 460

type Ponto = { x: number; y: number }

/** O lago com "Barra a passagem", de través (x 450 a 550), e a ponte deitada por cima dele na linha 4. */
const PONTE: Ponto = { x: 500, y: 200 }
/** O rio da direita cai no abismo de baixo: a cachoeira fica na beira de cima do abismo. */
const CACHOEIRA: Ponto = { x: 800, y: 440 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: 225, y: 225, size: 1, image: null, color: '#3cff00' }
  const lago: Agua = {
    id: 'lago',
    tipo: 'lago',
    cor: '#4b87a8',
    barra: true,
    reto: true,
    pontos: [
      { x: 450, y: 20 },
      { x: 550, y: 20 },
      { x: 550, y: 380 },
      { x: 450, y: 380 },
    ],
  }
  const rio: Agua = { id: 'rio', tipo: 'rio', cor: '#4b87a8', largura: 2, pontos: [{ x: 800, y: 20 }, { x: 800, y: 470 }] }
  const abismo: Abismo = { id: 'abismo', pontos: [{ x: 650, y: 430 }, { x: 950, y: 430 }, { x: 950, y: 590 }, { x: 650, y: 590 }] }
  const ponte: Prop = { id: 'ponte-1', src: '', x: PONTE.x, y: PONTE.y, width: 200, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'ponte' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    aguas: [lago, rio],
    abismos: [abismo],
    props: [ponte],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_agua_jogador', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Mundo → tela do jogador, pela câmera que a tela dele publica no canvas (`data-camera`, `player/PlayerView.tsx`). */
async function naTelaDoJogador(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error(`régua: o canvas do jogador não publica a câmera (${camera.join(' ')})`)
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

async function noMapaLivre(jogadora: Page, p: Ponto): Promise<boolean> {
  const naTela = await naTelaDoJogador(jogadora, p)
  return naTela.x > FIM_DO_PAINEL_DO_JOGADOR && naTela.x < TELA.width - 90 && naTela.y > 30 && naTela.y < TELA.height - 30
}

/** Afasta pelo botão "Afastar" até a ponte e a cachoeira caberem no mapa livre da tela dela. */
async function afastarAteCaber(jogadora: Page, pontos: readonly Ponto[]): Promise<void> {
  for (let vez = 0; vez < MAX_AFASTAR; vez += 1) {
    const cabem = await Promise.all(pontos.map((p) => noMapaLivre(jogadora, p)))
    if (cabem.every(Boolean)) return
    await jogadora.getByRole('button', { name: 'Afastar' }).click()
    await jogadora.waitForTimeout(PAUSA_DO_ZOOM_MS)
  }
  throw new Error(`a tela da jogadora não mostra ${JSON.stringify(pontos)} nem afastando ${MAX_AFASTAR} vezes`)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('prova na tela do jogador: ponte coberta na Alta com a cachoeira, e descoberta na Baixa', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_AGUA_JOGADOR !== '1', 'só a prova da água na tela do jogador (PROVA_AGUA_JOGADOR=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await afastarAteCaber(jogadora, [PONTE, CACHOEIRA])

  // O mestre sobe o lago na lista "Águas desta cena", sem escolher a água.
  await pickTool(mestre, 'Água')
  const lista = mestre.getByRole('region', { name: 'Águas desta cena' })
  await lista.getByRole('radiogroup', { name: 'Lago 1' }).getByRole('radio', { name: 'Alta', exact: true }).click()
  await jogadora.waitForTimeout(DEPOIS_DA_TROCA_MS)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/jogador-alta.png` })

  await lista.getByRole('radiogroup', { name: 'Lago 1' }).getByRole('radio', { name: 'Baixa', exact: true }).click()
  await jogadora.waitForTimeout(DEPOIS_DA_TROCA_MS)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/jogador-baixa.png` })
})
