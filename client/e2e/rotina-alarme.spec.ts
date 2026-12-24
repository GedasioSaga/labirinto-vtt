// O ALARME E O NÍVEL DA CENA (rotina de NPC, R4.3; docs/design/imersao/rotina/DESENHO.md §6): só com cliques. O mestre
// clica no sino do mapa, abre "Alarme" na ficha do objeto e liga "Este é um alarme". Depois dá a Lara à Bia: o Guarda
// Rui, com "Ao flagrar: Vai ao alarme", flagra a Lara colada nele, corre ao sino e leva 3 s para tocar. Tocado, a cena
// entra em Caçada e o cartão dos guardas diz "Guarda Rui tocou o alarme.". O mestre clica "Calar o alarme": o toque para
// e a cena segue fora do Calmo até descer sozinha, ou até o mestre clicar "Acalmar também". O nível em si não aparece na
// tela desde 24/12/2026 (pedido do dono); por isso a jornada o lê pelo "Acalmar também", que só existe fora do Calmo.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como em rotina-guarda-alcanca.spec.ts. Nenhum setState,
// evaluate de store nem store direto. O único clique no mapa (o sino) confere antes que o ponto cai no canvas e não sob
// o Livro (`document.elementFromPoint` dentro de `.lb-editor__canvas`).
//
// COMO RODAR: o vite numa porta própria, sem HMR, no navegador da máquina:
//   LAB_PORTA=1476 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/rotina-alarme.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ALAR43'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Alarme da cena'
const ID_CENA = 'scene_alarme'
const CHAVE_DO_MAPA = 'map_alarme'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GUARDA = 'Guarda Rui'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 14
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
/** Encher a suspeita (colada, Esperto), o flagra de 2 s, a corrida de 4 casas e os 3 s do toque cabem nisto com folga. */
const ESPERA_DO_TOQUE = 45_000

const centro = (col: number, row: number) => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })
/** O sino fica à esquerda do posto: longe do Livro, que tapa a direita da tela. */
const SINO = centro(3, 7)

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  const largura = COLUNAS * GRADE
  const altura = LINHAS * GRADE
  const patio: Region = {
    id: 'r-patio',
    points: [{ x: 0, y: 0 }, { x: largura, y: 0 }, { x: largura, y: altura }, { x: 0, y: altura }],
    tag: '',
    fillColor: '#1e8c8c',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Pátio' },
  }
  const posto = centro(7, 7)
  const fica = { faz: 'fica' as const, onde: { t: 'ponto' as const, ...posto } }
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(8, 7), size: 1, image: null, color: '#3cff00' }
  const guarda: Token = {
    id: 'tok-guarda',
    characterId: null,
    name: GUARDA,
    ...posto,
    size: 1,
    image: null,
    color: '#a33',
    npc: true,
    vida: { sala: 'r-patio', jeito: 'guarda', atencao: 'esperto', aoFlagrar: 'alarme', dia: { dia: fica, tarde: fica, noite: fica } },
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    regions: [patio],
    tokens: [lara, guarda],
    // Um baú desenhado (a mobília é o que o clique acha; um objeto sem desenho não se clica).
    props: [{ id: 'sino', src: '', x: SINO.x, y: SINO.y, width: GRADE, height: GRADE, linkedMapPath: null, mobilia: 'bau' }],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_alarme', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  // A Furtividade da cena ligada (R5.1: desligada, o guarda que flagra só avisa). Vai pelo arquivo, no formato do disco,
  // para a jornada não depender do tipo do R5: o leitor tolerante lê o campo, e sem o R5 ele é ignorado.
  const arquivo: { vidaDaCena?: object } = JSON.parse(serializeMap(mapa())) // JSON.parse é any: o formato é o do serializeMap logo ao lado
  arquivo.vidaDaCena = { ...arquivo.vidaDaCena, furtividade: { ligada: true } }
  return {
    [`${PASTA}/map.json`]: JSON.stringify(arquivo),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Alarme: o mestre marca o sino, o guarda flagra, corre, toca; a cena entra em Caçada e "Calar o alarme" para o toque, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const errosDoMestre: string[] = []
  mestre.on('pageerror', (e) => errosDoMestre.push(e.message))
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)

  // 1) O sino vira alarme: um clique nele (no mapa, não sob o Livro), "Alarme" na ficha do objeto e a chave.
  const p = await naTela(mestre, SINO.x, SINO.y)
  const noMapa = await mestre.evaluate(({ x, y }) => document.querySelector('.lb-editor__canvas')?.contains(document.elementFromPoint(x, y)) === true, p)
  expect(noMapa, `o sino (tela ${Math.round(p.x)}, ${Math.round(p.y)}) está no mapa, não sob o Livro`).toBe(true)
  await mestre.mouse.click(p.x, p.y)
  await mestre.getByRole('button', { name: /^Alarme/ }).click()
  const chave = mestre.getByRole('checkbox', { name: 'Este é um alarme' })
  await chave.check()
  await expect(chave).toBeChecked()
  await expect(mestre.getByRole('button', { name: 'Tocar agora' })).toBeVisible()

  // 2) A Lara vai para a Bia: o guarda passa a olhar para ela, flagra, corre ao sino e toca. A cena entra em Caçada.
  await mestreAtribui(mestre, BIA, FICHA)
  const cartao = mestre.getByRole('region', { name: 'Guardas' })
  await expect(cartao.getByText(`${GUARDA} tocou o alarme.`), 'o cartão deveria dizer que ele tocou o alarme').toBeVisible({ timeout: ESPERA_DO_TOQUE })
  await expect(mestre.getByText('Nível da cena'), 'o controle do nível está escondido').toHaveCount(0)
  await expect(jogadora.getByText(/Caçada|alarme/i), 'a Bia não lê o nível nem o alarme').toHaveCount(0)

  // 3) "Calar o alarme": o toque para; a cena segue fora do Calmo, e "Acalmar também" a devolve ao Calmo.
  await cartao.getByRole('button', { name: 'Calar o alarme', exact: true }).click()
  await expect(cartao.getByText(`${GUARDA} tocou o alarme.`), 'calado, o cartão não diz mais que toca').toHaveCount(0, { timeout: ESPERA })
  const acalmar = cartao.getByRole('button', { name: 'Acalmar também', exact: true })
  await expect(acalmar, 'o alarme tirou a cena do Calmo, e calar o som não a devolve').toBeVisible({ timeout: ESPERA })
  expect(errosDoMestre, 'o app do mestre não deveria dar erro').toEqual([])
})
