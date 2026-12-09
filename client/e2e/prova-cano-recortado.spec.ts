import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

/**
 * PROVA NA TELA DO JOGADOR (bug do dono de 09/12/2026, "era para aparecer só a parte visivel"): o cano de 5 casas
 * sai de fora do mapa (a sala encosta na borda esquerda, como no esgoto do dono), passa pela parede oeste e entra na sala onde a ficha está. A tela DELA é fotografada: só a
 * ponta dentro da sala aparece, cortada na borda do que ela vê. Não é jornada nem portão; só roda com PROVA_CANO=1.
 * Saída: `docs/design/esgoto/provas/cano-recortado/<PROVA_CANO_NOME ou jogador>.png`.
 *
 * COMO RODAR (o Chromium da revisão do Playwright não está na máquina):
 *   PROVA_CANO=1 PROVA_CANO_NOME=depois LAB_NAVEGADOR=<...>/ms-playwright/chromium-1243/chrome-win64/chrome.exe npx playwright test e2e/prova-cano-recortado.spec.ts --workers=1
 */
test.use({ trace: 'off', video: 'off' })

const PASTA_DA_PROVA = '../docs/design/esgoto/provas/cano-recortado'
const CODIGO = 'CANOR1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Cano recortado'
const ID_CENA = 'scene_cano_recortado'
const CHAVE_DO_MAPA = 'map_cano_recortado'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
const DEPOIS_DE_CABER_MS = 1_500
/** O painel da jogadora, aberto, vai até x = 440 na tela de 1280 (a mesma régua da prova da água). */
const FIM_DO_PAINEL_DO_JOGADOR = 460
/** A sala: x de 0 a 400, y de 100 a 500, encostada na borda esquerda do mapa, como a do dono (parede oeste em x = 0). */
const PAREDE_OESTE = 0
const PAREDE_LESTE = 400
/** O centro do cano, 30 px fora da parede e do mapa: a ponta da direita entra uns 95 px na sala, o resto sobra fora do mapa. */
const CENTRO_DO_CANO = PAREDE_OESTE - 30

type Ponto = { x: number; y: number }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: 225, y: 325, size: 1, image: null, color: '#3cff00' }
  const cano: Prop = { id: 'o-cano', src: '', x: CENTRO_DO_CANO, y: 300, width: 5 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'cano' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (PAREDE_OESTE + PAREDE_LESTE) / 2, cy: 300, w: PAREDE_LESTE - PAREDE_OESTE, h: 400 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-o', PAREDE_OESTE, 100, PAREDE_OESTE, 500),
      parede('w-n', PAREDE_OESTE, 100, PAREDE_LESTE, 100),
      parede('w-l', PAREDE_LESTE, 100, PAREDE_LESTE, 500),
      parede('w-s', PAREDE_LESTE, 500, PAREDE_OESTE, 500),
    ],
    tokens: [lara],
    props: [cano],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_cano_recortado', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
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

test('prova na tela do jogador: o cano pela parede aparece só dentro da sala', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_CANO !== '1', 'só a prova do cano recortado (PROVA_CANO=1)')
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
  await afastarAteCaber(jogadora, [{ x: CENTRO_DO_CANO - 3 * GRADE, y: 300 }, { x: PAREDE_LESTE, y: 300 }])
  await jogadora.waitForTimeout(DEPOIS_DE_CABER_MS)
  await jogadora.screenshot({ path: `${PASTA_DA_PROVA}/${process.env.PROVA_CANO_NOME ?? 'jogador'}.png` })
})
