// SOMBRA NO PÉ DA PAREDE E DO MÓVEL (goal de 22/12/2026, item 1): só com cliques e teclado. O mestre abre um mapa de
// antes (sem o campo), liga "Sombra macia no chão" na página Cena e muda a largura. Nas DUAS telas o chão junto da parede
// e da mesa escurece, o topo da parede não muda de cor, e o armário secreto não escurece nada na tela da Bia. Desligar
// devolve as cores do começo.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store direto.
// A cor sai do print de cada tela, num quadradinho em volta do ponto do mapa.
// Vista VERMELHA: com a regra do escuro devolvendo 0 (`regras/sombra/faixaDoPe.ts`), o pé da parede não escurece.
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-sombras.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta>.
import { test, expect, type Page } from '@playwright/test'
import { criarMovel } from '../src/lib/doMobilia/catalogo'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token, Wall } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { abrirOsMapasComoForamSalvos } from './helpers/visualNovo'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'SOM001'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Sombra no pe'
const ID_CENA = 'scene_sombra'
const CHAVE_DO_MAPA = 'map_sombra'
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

/** A sala de 8 x 6 casas, com a parede de cima na linha 1. */
const SALA: Region = {
  id: 'r-sala',
  tag: 'region',
  fillColor: '#8a7a64',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: '' },
  points: [casa(1, 1), casa(9, 1), casa(9, 7), casa(1, 7)],
}

const parede = (aresta: number, de: Ponto, ate: Ponto): Wall => ({
  id: `w-${aresta}`, x1: de.x, y1: de.y, x2: ate.x, y2: ate.y, blocksLight: true, blocksMove: true, door: null, regionId: SALA.id, regionEdgeIndex: aresta, material: 'pedra-rustica',
})

/** Os pontos medidos, em casas. O pé fica a 0,2 casa da face da parede, que tem meia espessura para cada lado da linha. */
const NO_TOPO_DA_PAREDE = casa(4.5, 1)
const NO_PE_DA_PAREDE = casa(4.5, 1.42)
const NO_PE_DA_MESA = casa(3.5, 5.16)
const NO_PE_DO_SECRETO = casa(7, 5.16)
const NO_MEIO_DA_SALA = casa(5.3, 3)

function mapa(): MapData {
  const cantos = SALA.points
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...casa(5.5, 6), size: 1, image: null, color: '#3cff00' }
  const mesa = { ...criarMovel('mesa', casa(3.5, 4.5), GRADE, 'mesa'), rotation: 0, width: 2 * GRADE, height: GRADE }
  const armario = { ...criarMovel('armario', casa(7, 4.5), GRADE, 'armario-secreto'), rotation: 0, width: 2 * GRADE, height: GRADE, secret: true }
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 10, 8, GRADE),
    showGrid: false,
    regions: [SALA],
    walls: cantos.map((p, i) => parede(i, p, cantos[(i + 1) % cantos.length])),
    texturas: [{ id: 't1', tipo: 'sala', regiao: SALA.id }, { id: 't2', tipo: 'balde', textura: 'assoalho-claro', forca: 1, alvo: { tipo: 'regiao', id: SALA.id } }],
    props: [mesa, armario],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_sombra', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Lado, em px da tela, do quadradinho lido em volta de cada ponto: cabe dentro do topo da parede. */
const LADO = 6

/** A claridade (0 a 255) em volta de cada ponto do mapa. */
async function claridades(pagina: Page, pontos: Readonly<Record<string, Ponto>>): Promise<Record<string, number>> {
  const saida: Record<string, number> = {}
  for (const [nome, p] of Object.entries(pontos)) {
    const tela = await naTela(pagina, p.x, p.y)
    const png = await pagina.screenshot({ clip: { x: Math.round(tela.x - LADO / 2), y: Math.round(tela.y - LADO / 2), width: LADO, height: LADO } })
    saida[nome] = await pagina.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const g = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (g === null) throw new Error('sem canvas 2d')
      g.drawImage(img, 0, 0)
      const { data } = g.getImageData(0, 0, img.width, img.height)
      let soma = 0
      for (let i = 0; i < data.length; i += 4) soma += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114
      return soma / (data.length / 4)
    }, png.toString('base64'))
  }
  return saida
}

const DA_BIA = { topo: NO_TOPO_DA_PAREDE, peDaParede: NO_PE_DA_PAREDE, peDaMesa: NO_PE_DA_MESA, meio: NO_MEIO_DA_SALA, secreto: NO_PE_DO_SECRETO }
const DO_MESTRE = { topo: NO_TOPO_DA_PAREDE, peDaParede: NO_PE_DA_PAREDE, peDaMesa: NO_PE_DA_MESA, meio: NO_MEIO_DA_SALA }

/** Quantos blocos com sombra a tela desenhou. */
const blocos = async (pagina: Page): Promise<number> => Number((await pagina.locator('[data-sombras-blocos]').first().getAttribute('data-sombras-blocos').catch(() => null)) ?? '0')

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Sombra no pé: o mestre liga e alarga, o chão junto da parede e da mesa escurece nas duas telas, o topo da parede não, e o armário secreto não aparece', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  // Parte da chave desligada, para medir o antes e o depois de ligar (23/12/2026: o mapa de antes já abre ligado).
  await abrirOsMapasComoForamSalvos(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(ESPERA)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.locator('canvas[data-camera]').first()).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => jogadora.evaluate(() => performance.getEntriesByName('chao:pronto').length), { timeout: 90_000, message: 'o chão da Bia deveria terminar de pintar' }).toBeGreaterThan(0)

  await abrirPaginaDoLivro(mestre, 'Cena')
  const chave = mestre.getByRole('checkbox', { name: 'Sombra macia no chão' })
  await expect(chave).not.toBeChecked()
  await mestre.waitForTimeout(3_000)
  const antesNoMestre = await claridades(mestre, DO_MESTRE)
  await fotoEm(PRINTS, mestre, 'jornada-sombras-1-mestre-antes')
  await fotoEm(PRINTS, jogadora, 'jornada-sombras-1-bia-antes')

  // 1) Liga, e com largura 0 não há faixa: é a medida de base.
  await chave.click()
  await expect(chave).toBeChecked()
  // Sem o sol (item 2, `task-jornada-sol.spec.ts`): aqui se mede só a faixa do pé.
  await mestre.getByRole('button', { name: 'Abrir o sol' }).click()
  await mestre.locator('[data-sombra-do-sol]').getByRole('radio', { name: 'Sem sol' }).click()
  await mestre.keyboard.press('Escape')
  const largura = mestre.locator('[data-sombra-no-pe]').getByRole('slider', { name: 'Largura' })
  await largura.press('Home')
  await expect(largura).toHaveAttribute('aria-valuetext', 'sem faixa')
  await expect.poll(() => blocos(mestre), { timeout: ESPERA }).toBe(0)
  await expect.poll(() => blocos(jogadora), { timeout: ESPERA }).toBe(0)
  await mestre.waitForTimeout(2_500)
  const semFaixa = { mestre: await claridades(mestre, DO_MESTRE), bia: await claridades(jogadora, DA_BIA) }

  // 2) A largura toda e a força de fábrica: escurece no pé, e só no pé.
  await largura.press('End')
  await expect(largura).toHaveAttribute('aria-valuetext', '1,2 casa')
  await expect.poll(() => blocos(mestre), { timeout: ESPERA }).toBeGreaterThan(0)
  await expect.poll(() => blocos(jogadora), { timeout: ESPERA, message: 'a tela da Bia deveria desenhar a faixa' }).toBeGreaterThan(0)
  await mestre.waitForTimeout(1_500)
  const comFaixa = { mestre: await claridades(mestre, DO_MESTRE), bia: await claridades(jogadora, DA_BIA) }
  await fotoEm(PRINTS, mestre, 'jornada-sombras-2-mestre-larga')
  await fotoEm(PRINTS, jogadora, 'jornada-sombras-2-bia-larga')
  const laudo = JSON.stringify({ antesNoMestre, semFaixa, comFaixa })
  for (const quem of ['mestre', 'bia'] as const) {
    const sobra = (nome: keyof typeof DO_MESTRE): number => comFaixa[quem][nome] / semFaixa[quem][nome]
    expect(sobra('peDaParede'), `${quem}: o chão no pé da parede escurece 6% ou mais. ${laudo}`).toBeLessThan(0.94)
    expect(sobra('peDaMesa'), `${quem}: o chão no pé da mesa escurece 6% ou mais. ${laudo}`).toBeLessThan(0.94)
    expect(Math.abs(sobra('topo') - 1), `${quem}: o topo da parede não muda. ${laudo}`).toBeLessThan(0.01)
  }
  // O armário é secreto: a Bia não tem o móvel, e a sombra não pode contar que ele existe.
  expect(Math.abs(comFaixa.bia.secreto / semFaixa.bia.secreto - 1), `a sombra do armário secreto aparece para a Bia. ${laudo}`).toBeLessThan(0.02)

  // 3) Desliga: as cores do começo voltam.
  await chave.click()
  await expect(chave).not.toBeChecked()
  await mestre.waitForTimeout(3_000)
  const depois = await claridades(mestre, DO_MESTRE)
  for (const nome of ['topo', 'peDaParede', 'peDaMesa', 'meio'] as const) expect(Math.abs(depois[nome] - antesNoMestre[nome]), `desligado, ${nome} volta ao que era. ${laudo}`).toBeLessThan(1.5)
})
