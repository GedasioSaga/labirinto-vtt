// O SOL DA CENA (goal de 22/12/2026, item 2): só com cliques e teclado. O mestre abre um mapa com as sombras ligadas,
// estica o sol na janela "Sol e sombra" (Grupo › Período, desde 24/12/2026) e troca o período na aba Grupo. Nas DUAS telas a sombra do pilar cai para a direita de Dia
// e para a esquerda à Tarde; "Sem sol" a tira. O armário secreto não faz sombra na tela da Bia.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store direto.
// A cor sai do print de cada tela, num quadradinho em volta do ponto do mapa.
// Vista VERMELHA: com o ângulo parado em `regras/sombra/sol.ts` (sem somar a hora), a Tarde fica com a sombra do Dia.
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-sol.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta>.
import { test, expect, type Page } from '@playwright/test'
import { criarMovel } from '../src/lib/doMobilia/catalogo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { SOMBRAS_PADRAO } from '../src/regras/sombra/leitura'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { coresNoChao, fotoEm } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirOsMapasComoForamSalvos } from './helpers/visualNovo'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Sol da cena'
const ID_CENA = 'scene_sol'
const CHAVE_DO_MAPA = 'map_sol'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 64
const TELA = { width: 1280, height: 800 }
const ESPERA = 15_000
const PRINTS = process.env.LAB_PRINTS ?? ''

interface Ponto {
  x: number
  y: number
}

const casa = (x: number, y: number): Ponto => ({ x: x * GRADE, y: y * GRADE })

const SALA: Region = {
  id: 'r-sala',
  tag: 'region',
  fillColor: '#a39a86',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: '' },
  points: [casa(1, 1), casa(13, 1), casa(13, 9), casa(1, 9)],
}

const parede = (aresta: number, de: Ponto, ate: Ponto): Wall => ({
  id: `w-${aresta}`, x1: de.x, y1: de.y, x2: ate.x, y2: ate.y, blocksLight: true, blocksMove: true, door: null, regionId: SALA.id, regionEdgeIndex: aresta,
})

/** Longe do painel da Bia, que faz sombra no mapa. O pilar ocupa a casa (6, 3); o armário secreto, a casa (9, 4). Com o comprimento em 100%, a sombra anda perto de uma casa. */
const PONTOS = {
  direitaDoPilar: casa(7.2, 4.35),
  esquerdaDoPilar: casa(5.5, 4.35),
  direitaDoSecreto: casa(10.2, 5.35),
  meio: casa(7.6, 7.2),
}

function mapa(): MapData {
  const cantos = SALA.points
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...casa(7.5, 5.5), size: 1, image: null, color: '#3cff00' }
  const pilar = { ...criarMovel('pilar', casa(6.5, 3.5), GRADE, 'pilar'), rotation: 0, width: GRADE, height: GRADE, alturaDaSombra: 1 }
  const armario = { ...criarMovel('armario', casa(9.5, 4.5), GRADE, 'armario-secreto'), rotation: 0, width: GRADE, height: GRADE, alturaDaSombra: 1, secret: true }
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE),
    showGrid: false,
    // Só a cena externa segue o Dia, Tarde e Noite da mesa.
    externa: true,
    regions: [SALA],
    walls: cantos.map((p, i) => parede(i, p, cantos[(i + 1) % cantos.length])),
    props: [pilar, armario],
    tokens: [lara],
    sombras: { ...SOMBRAS_PADRAO, pe: { ...SOMBRAS_PADRAO.pe, forca: 0 }, sol: { ...SOMBRAS_PADRAO.sol, desfoque: 0.1, forca: 0.45 } },
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_sol', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Meio lado, em px da tela, do quadrado lido: cabe dentro da sombra. */
const MEIO_LADO = 4

type Claros = Record<keyof typeof PONTOS, number>

/** A claridade (0 a 255) em cada ponto. */
async function claridades(pagina: Page): Promise<Claros> {
  const [direitaDoPilar, esquerdaDoPilar, direitaDoSecreto, meio] = (
    await coresNoChao(pagina, [PONTOS.direitaDoPilar, PONTOS.esquerdaDoPilar, PONTOS.direitaDoSecreto, PONTOS.meio], MEIO_LADO)
  ).map(([r, g, b]) => r * 0.299 + g * 0.587 + b * 0.114)
  return { direitaDoPilar, esquerdaDoPilar, direitaDoSecreto, meio }
}

/** A sombra come 8% ou mais da claridade; o chão liso fica a até 3% do chão do meio. */
const COM_SOMBRA = 0.92
const SEM_SOMBRA = 0.97

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('O sol da cena: de Dia a sombra do pilar cai para a direita, à Tarde para a esquerda, nas duas telas; "Sem sol" a tira, e o armário secreto não faz sombra para a Bia', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  // Só o sol é medido: as bordas e os telhados do visual novo, que o mapa de antes ganha ao abrir desde 23/12/2026, ficam de fora.
  await abrirOsMapasComoForamSalvos(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'SOL001', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(ESPERA)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 60_000 })

  const lados = async (momento: string) => {
    await mestre.waitForTimeout(3_000)
    const claros = { mestre: await claridades(mestre), bia: await claridades(jogadora) }
    await fotoEm(PRINTS, mestre, `jornada-sol-${momento}-mestre`)
    await fotoEm(PRINTS, jogadora, `jornada-sol-${momento}-bia`)
    return claros
  }

  // 1) A sombra comprida, pelo teclado no controle.
  const abrirOSol = () => mestre.locator('[data-linha-do-sol]').getByRole('button', { name: 'Expandir' }).click()
  await abrirOSol()
  const sol = mestre.locator('[data-sombra-do-sol]')
  await expect(sol.getByRole('radio', { name: 'Pela hora' })).toHaveAttribute('aria-checked', 'true')
  const comprimento = sol.getByRole('slider', { name: 'Comprimento' })
  for (let k = 0; k < 11; k += 1) await comprimento.press('ArrowRight')
  await expect(comprimento).toHaveAttribute('aria-valuetext', '100% da altura')
  // Fecha a janela: ela fica por cima do mapa que se mede.
  await mestre.keyboard.press('Escape')

  // 2) De Dia, à direita; à Tarde, à esquerda.
  const dia = await lados('1-dia')
  const periodo = mestre.getByRole('radiogroup', { name: 'Período' })
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await periodo.getByRole('radio', { name: 'Tarde' }).click()
  await expect(jogadora.locator('.pp-estado')).toHaveAttribute('data-periodo', 'tarde', { timeout: ESPERA })
  const tarde = await lados('2-tarde')
  const laudo = JSON.stringify({ dia, tarde })
  for (const quem of ['mestre', 'bia'] as const) {
    expect(dia[quem].direitaDoPilar / dia[quem].meio, `${quem}, de Dia: sombra à direita. ${laudo}`).toBeLessThan(COM_SOMBRA)
    expect(dia[quem].esquerdaDoPilar / dia[quem].meio, `${quem}, de Dia: nada à esquerda. ${laudo}`).toBeGreaterThan(SEM_SOMBRA)
    expect(tarde[quem].esquerdaDoPilar / tarde[quem].meio, `${quem}, à Tarde: sombra à esquerda. ${laudo}`).toBeLessThan(COM_SOMBRA)
    expect(tarde[quem].direitaDoPilar / tarde[quem].meio, `${quem}, à Tarde: nada à direita. ${laudo}`).toBeGreaterThan(SEM_SOMBRA)
  }
  // O armário é secreto: a sombra dele não pode contar à Bia que ele existe.
  expect(dia.bia.direitaDoSecreto / dia.bia.meio, `a sombra do armário secreto aparece para a Bia. ${laudo}`).toBeGreaterThan(SEM_SOMBRA)

  // 3) Sem sol: o chão volta liso nas duas telas.
  await abrirOSol()
  await sol.getByRole('radio', { name: 'Sem sol' }).click()
  await expect(sol.getByRole('slider')).toHaveCount(0)
  await mestre.keyboard.press('Escape')
  const semSol = await lados('3-sem-sol')
  for (const quem of ['mestre', 'bia'] as const) expect(semSol[quem].esquerdaDoPilar / semSol[quem].meio, `${quem}: sem sol, sem sombra. ${JSON.stringify(semSol)}`).toBeGreaterThan(SEM_SOMBRA)
})
