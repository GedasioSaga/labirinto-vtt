// G3b DAS FECHADURAS (docs/design/fechaduras/PLANO.md, seção "G3b"): jornadas SÓ DE CLIQUES, sem setState, evaluate
// nem store direto.
//   1. O mestre abre o pino que destranca a porta: o editor da fechadura com segredo sugere pôr a fechadura na própria
//      porta, e "Selecionar a porta" leva à ficha da porta, onde mora "Fechadura".
//   2. A Bia, com a Lara encostada na porta trancada, vê o selo da fechadura INTEIRO: a camada do selo fica acima da
//      névoa (a metade do lado de lá não some) e acima da ficha (a Lara não o cobre). O elemento do mapa conta os
//      selos de cima (`data-selos-das-portas`).
// Com LAB_FOLHA=1 grava o print a 1280x800 em docs/design/fechaduras/g3/ (o selo acima da névoa e da ficha).
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Fechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Pin, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Fechaduras G3b'
const ID_CENA = 'scene_g3b'
const CHAVE_DO_MAPA = 'map_g3b'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/g3'
const GRAVA_PROVAS = process.env.LAB_FOLHA === '1'
const SENHA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '4271' }

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

/** A Lara encostada na porta trancada da Senha (o meio da porta fica meia casa à direita dela), e o pino que a destranca. */
function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  const cofre: Pin = { id: 'pino-cofre', x: 3 * GRADE, y: 2 * GRADE, kind: 'exclamacao', description: 'Cofre do capitão', image: null, segredo: { resposta: '12', forma: 'teclado', abrePorta: 'w-senha' } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-senha', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: SENHA }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
    pins: [cofre],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_g3b', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

async function abrirAMesa(mestre: Page, codigo: string) {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(TELA)
  return mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
}

/** Abre a ficha recolhível pelo nome, se ainda não estiver aberta. */
async function abrirFicha(mestre: Page, nome: RegExp): Promise<void> {
  const ficha = mestre.getByRole('button', { name: nome })
  await expect(ficha).toBeVisible({ timeout: ESPERA })
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  await expect(ficha).toHaveAttribute('aria-expanded', 'true')
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('G3b: o editor do pino sugere a fechadura na própria porta e "Selecionar a porta" abre a ficha dela, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  await abrirAMesa(mestre, 'GTRESB')
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('button').filter({ hasText: 'Pino de exclamação' }).first().click()
  await abrirFicha(mestre, /^Fechadura com segredo/)
  await expect(mestre.getByText('A própria porta pode ter a fechadura', { exact: false }), 'o pino que destranca uma porta deveria sugerir a fechadura na porta').toBeVisible({ timeout: ESPERA })
  await mestre.getByRole('button', { name: 'Selecionar a porta' }).click()
  // A porta selecionada: o pino saiu do painel e a ficha da porta tem "Fechadura" (o minigame da própria porta).
  await expect(mestre.getByRole('button', { name: /^Fechadura com segredo/ })).toHaveCount(0, { timeout: ESPERA })
  await abrirFicha(mestre, /^Fechadura/)
})

test('G3b: a Bia, encostada na porta trancada, vê o selo da fechadura acima da névoa e da ficha', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await abrirAMesa(mestre, 'GTRESC')
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect(jogadora.getByRole('button', { name: 'Tentar abrir' })).toBeVisible({ timeout: ESPERA })
  // A camada de cima tem o selo da porta trancada que ela vê (a Lara encostada nele, o lado de lá na névoa).
  await expect(jogadora.locator('[data-walls-count]'), 'o selo da porta deveria sair na camada acima da névoa e das fichas').toHaveAttribute('data-selos-das-portas', '1', { timeout: ESPERA })
  if (GRAVA_PROVAS) await jogadora.screenshot({ path: `${PROVAS}/layout-selo-acima-da-nevoa-e-da-ficha-1280.png` })
})
