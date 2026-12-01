// EMPURRAR ESTÁTUAS NO MAPA (docs/design/puzzles/FILA.md, "As estátuas no mapa"; pedido de 19/11, feito em 01/12): só
// com cliques. O mestre abre a Galeria na página Jogos, troca para "No mapa", marca a estátua de cavalo e a placa de
// pressão e salva. A Bia, pela LAN de mentira, encostada na estátua, aperta "Empurrar" duas vezes: a estátua para na
// placa, a porta ligada abre e as duas telas leem isso.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de
// store nem store direto. Vista VERMELHA com a barra "Empurrar" desligada em `player/main.tsx`, e (01/12, o deslize)
// com o empurrão desligado no host: a linha de cada falha está no PLANO dos puzzles (seção "Estátuas no mapa").
//
// COMO RODAR: o vite numa porta própria, sem HMR, no Edge da máquina:
//   LAB_PORTA=1472 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/estatuas-no-mapa.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { novoDesafio } from '../src/lib/desafios'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { estatuasPadrao } from '../src/puzzles/estatuas/estatuas'
import { puzzleDoModelo } from '../src/puzzles/padroes'
import type { MinigamePuzzle } from '../src/puzzles/tipos'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ESTM01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Estatuas no mapa'
const ID_CENA = 'scene_estatuas'
const CHAVE_DO_MAPA = 'map_estatuas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const X_DA_PORTA = 11 * GRADE
/** Onde a jornada guarda os prints de layout (só layout; a prova é o texto das telas). */
const PRINTS = process.env.LAB_PRINTS ?? ''

const centro = (col: number, row: number) => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })

function objeto(id: string, col: number, row: number, mobilia: Prop['mobilia']): Prop {
  return { id, src: '', ...centro(col, row), width: GRADE, height: GRADE, linkedMapPath: null, mobilia } as Prop
}

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PORTA, y1, x2: X_DA_PORTA, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(4, 4), size: 1, image: null, color: '#3cff00' }
  const molde = puzzleDoModelo('porta')
  const desafio = novoDesafio('d-galeria', 'puzzle')
  const minigame = { ...(desafio.minigame as MinigamePuzzle), puzzle: { ...molde, futuro: estatuasPadrao(11), desfecho: { ...molde.desfecho, abrePorta: true } } }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-cima', 0, 4 * GRADE, null), parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal' }), parede('w-baixo', 5 * GRADE, 10 * GRADE, null)],
    props: [objeto('estatua-cavalo', 5, 4, 'estatuaDeCavalo'), objeto('placa', 7, 4, 'placaDePressao')],
    tokens: [lara],
    desafios: [{ ...desafio, nome: 'Galeria', nomeProprio: true, minigame, portaLigada: 'w-porta' }],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_estatuas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Estátuas no mapa: o mestre liga a galeria no mapa e a Bia empurra a estátua até a placa, e a porta abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // A galeria ainda é da tela: encostada na estátua, a Bia não vê "Empurrar".
  const empurrar = jogadora.getByRole('button', { name: /^Empurrar/ })
  await expect(jogadora.locator('canvas').first()).toBeVisible({ timeout: ESPERA })
  await expect(empurrar).toHaveCount(0)

  // 1) O mestre abre a Galeria na página Jogos, troca para "No mapa", marca a estátua e a placa e salva.
  const livro = mestre.getByRole('complementary', { name: 'Livro do mestre' })
  await livro.getByRole('tab', { name: 'Jogos' }).click()
  await livro.getByRole('tab', { name: /^Puzzles/ }).click()
  await livro.getByRole('button', { name: /Galeria/ }).first().click()
  await mestre.getByRole('button', { name: 'Abrir editor' }).click()
  await mestre.getByRole('radio', { name: 'No mapa', exact: true }).click()
  await mestre.getByRole('checkbox', { name: /Estátua de cavalo \(coluna 6, linha 5\)/ }).check()
  await mestre.getByRole('checkbox', { name: /Placa de pressão \(coluna 8, linha 5\)/ }).check()
  await expect(mestre.getByText(/Resolve em 2 movimentos, no mínimo/)).toBeVisible({ timeout: ESPERA })
  if (PRINTS !== '') await mestre.screenshot({ path: `${PRINTS}/estatuas-01-ficha-no-mapa-1280.png` })
  await mestre.getByRole('button', { name: 'Salvar a cópia deste lugar' }).click()

  // 2) A Bia, encostada à esquerda da estátua, vê "Empurrar →" e empurra duas vezes. A casa de cada estátua é a que
  // a TELA dela desenha parada (`data-casas-das-estatuas`, escrita pelo desenho dos objetos depois do deslize).
  const casas = jogadora.locator('[data-casas-das-estatuas]')
  await expect(empurrar, 'com a galeria no mapa, a Bia encostada deveria ver "Empurrar"').toBeVisible({ timeout: ESPERA })
  await expect(casas).toHaveAttribute('data-casas-das-estatuas', /estatua-cavalo@6,5/, { timeout: ESPERA })
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/estatuas-02-empurrar-da-jogadora-1280.png` })
  await empurrar.click()
  // O passo de verdade: a estátua desenhada saiu da coluna 6 e assentou na 7; a ficha andou junto e o botão volta.
  await expect(casas, 'o 1º empurrão deveria levar a estátua da coluna 6 para a 7').toHaveAttribute('data-casas-das-estatuas', /estatua-cavalo@7,5/, { timeout: ESPERA })
  await expect(jogadora.getByRole('button', { name: 'Empurrar estátua à direita' })).toBeVisible({ timeout: ESPERA })
  await empurrar.click()
  await expect(casas, 'o 2º empurrão deveria pôr a estátua na placa, coluna 8').toHaveAttribute('data-casas-das-estatuas', /estatua-cavalo@8,5/, { timeout: ESPERA })

  // 3) A estátua parou na placa: a porta abriu, nas duas telas.
  await expect(jogadora.getByText(/A porta abriu\./), 'a jogadora deveria ler que a porta abriu').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText('Bia resolveu Galeria').first(), 'o mestre deveria ler quem resolveu').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText('A porta ligada abriu.').first()).toBeVisible({ timeout: ESPERA })
  await expect(empurrar, 'resolvida, a estátua para de andar').toHaveCount(0, { timeout: ESPERA })
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/estatuas-03-porta-aberta-1280.png` })
})
