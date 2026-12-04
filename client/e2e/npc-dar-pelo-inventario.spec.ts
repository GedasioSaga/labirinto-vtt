// O "DAR ITEM" AO NPC PELO INVENTÁRIO (pedido do dono de 02/12/2026 12:00: "eu aperto em da item para um npc e nunca da
// certo", com o print do painel Inventário do jogador; docs/design/itens-rework/PLANO.md, etapa I1). A N1 provou o
// caminho pelo Comigo (npc-dar-item-com-aprovacao.spec.ts); esta prova o painel Inventário, a tela do print:
//  1. a Bia (Lara) abre o Inventário pela barra de cima, toca a Barra de Ouro, "Dar item" e o Hector 2, NPC encostado;
//  2. ela lê "Pedido enviado ao mestre" e a Barra continua no Inventário dela;
//  3. o mestre toca "Aceitar" na caixa "Pedidos": a Barra sai do Inventário da Bia;
//  4. o mestre abre o cartão Mochila do Hector 2 e a Barra está lá.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). SÓ cliques: sem setState, sem evaluate, sem mexer em store.
// Prints a 1280x800 em docs/qualidade-de-vida/depois/npc-dar-0N-*.png.
//
// COMO RODAR: o vite numa porta própria (sem HMR), no Edge da máquina:
//   LAB_PORTA=1480 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/npc-dar-pelo-inventario.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NPCIN1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Dar ao NPC pelo Inventario'
const ID_CENA = 'scene_npc_inv'
const CHAVE_DO_MAPA = 'map_npc_inv'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const HECTOR = 'Hector 2'
const BARRA = 'Barra de Ouro'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = '../docs/qualidade-de-vida/depois'
const MOCHILA_DA_LARA = [
  { id: 'v-ouro', itemId: 'item_barra_ouro', nome: BARRA, tipo: 'outros' as const },
  { id: 'v-chave', itemId: 'item_chave_calabouco', nome: 'Chave do Calabouço', tipo: 'outros' as const },
]

function casa(coluna: number, linha: number): { x: number; y: number } {
  return { x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A Lara encostada no Hector 2 (cópia de NPC, marcada NPC no boneco). A mochila dela no boneco espelha a da ficha.
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, ...casa(7, 4), size: 1, image: null, color: '#3cff00', mochila: MOCHILA_DA_LARA }
  const hector: Token = { id: 'tok-hector-2', characterId: 'p-hector-2', name: HECTOR, ...casa(8, 4), size: 1, image: null, color: '#c0392b', npc: true }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, hector],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const ficha = (id: string, tipo: string, nome: string, mochila: unknown[] = []) => ({ id, tipo, nome, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila })
  const personagens = [ficha('p-lara', 'jogador', LARA, MOCHILA_DA_LARA), ficha('p-hector-2', 'npc', HECTOR)]
  const aventura = { version: 1, id: 'adv_npc_inv', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

async function print(pagina: Page, nome: string): Promise<void> {
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png`, animations: 'disabled' })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Bia dá a Barra ao Hector 2 pelo painel Inventário, o mestre aceita e a Barra aparece na mochila do NPC, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)

  // 1. O Inventário pela barra de cima (a tela do print do dono), a Barra, "Dar item" e o Hector 2.
  // 04/12/2026: o botão saiu da barra de cima; a tela grande abre pelo expandir do "Inventário" do painel.
  await bia.getByRole('button', { name: 'Abrir o inventário' }).click()
  const inventario = bia.getByRole('dialog', { name: 'Inventário' })
  const grade = inventario.getByRole('grid', { name: `Itens de ${LARA}` })
  await grade.getByRole('button', { name: BARRA, exact: true }).click()
  const dar = inventario.getByRole('button', { name: 'Dar item', exact: true })
  await expect(dar, 'o "Dar item" deveria estar ligado com o Hector 2 encostado').toBeEnabled({ timeout: ESPERA })
  await dar.click()
  await inventario.getByRole('list', { name: 'Dar a quem?' }).getByRole('button', { name: HECTOR }).click()

  // 2. O pedido vai ao mestre; a Barra fica com ela até o "Aceitar".
  await expect(inventario.getByText(/Pedido enviado ao mestre/).first(), 'a Bia deveria ler que o pedido foi ao mestre').toBeVisible({ timeout: ESPERA })
  await expect(grade.getByRole('button', { name: BARRA, exact: true }), 'a Barra não sai antes do Aceitar').toBeVisible()
  await print(bia, 'npc-dar-03-inventario-pedido-enviado')

  // 3. O mestre aceita na caixa "Pedidos": a Barra sai do Inventário da Bia.
  const pedidos = mestre.getByRole('region', { name: /^Pedidos/ })
  await expect(pedidos, 'o pedido deveria chegar à caixa do mestre').toContainText(`${BIA} (${LARA}) quer dar ${BARRA} a ${HECTOR}`, { timeout: ESPERA })
  await pedidos.getByRole('button', { name: 'Aceitar' }).click()
  await expect(grade.getByRole('button', { name: BARRA, exact: true }), 'depois do Aceitar a Barra sai do Inventário da Bia').toHaveCount(0, { timeout: ESPERA })

  // 4. A mochila do Hector 2, pelo cartão Mochila do token no mestre.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(HECTOR)
  await mestre.getByRole('button', { name: HECTOR, exact: true }).first().click()
  await mestre.getByRole('button', { name: /^Mochila/ }).click()
  const mochilaDoNpc = mestre.locator('.lb-mochila-do-npc')
  await expect(mochilaDoNpc.getByRole('button', { name: BARRA, exact: true }), 'a Barra deveria estar na mochila do Hector 2').toBeVisible({ timeout: ESPERA })
  await print(mestre, 'npc-dar-04-mochila-do-npc-pelo-inventario')
})
