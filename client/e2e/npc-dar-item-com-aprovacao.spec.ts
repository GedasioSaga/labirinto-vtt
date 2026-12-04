// TROCA COM NPC, N1 (pedido do dono de 02/12/2026: o jogador entrega item a um NPC; resposta dele: "Mestre aprova
// antes"; docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do Caderno (02/12)"). Pela mesa online:
//  1. a Bia encosta a Lara no Hector 2 (cópia de NPC no mapa), toca a Barra de Ouro no Comigo, "Dar a…" e o Hector 2;
//  2. ela lê "Pedido enviado ao mestre" e a Barra CONTINUA com ela;
//  3. o mestre lê o pedido na caixa "Pedidos" e toca "Aceitar": a Barra sai da Bia e entra na mochila do Hector 2
//     (o mestre atribui o Hector 2 ao Caio, e a Barra aparece no Comigo do Caio: a mochila do NPC, vista por clique);
//  4. a Bia pede para dar a Chave à Zulmira (outro NPC encostado); o mestre escreve o motivo e toca "Recusar"; a Bia
//     lê "O mestre recusou: <motivo>" e a Chave fica com ela.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como comigo-grade-dar.spec.ts. SÓ cliques: sem setState,
// sem evaluate, sem mexer em store. Prints a 1280x800 em docs/qualidade-de-vida/depois/npc-item-0N-*.png.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1480 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/npc-dar-item-com-aprovacao.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NPCDA1'
const BIA = 'Bia'
const CAIO = 'Caio'
const AVENTURA = 'TESTE-CLAUDE Dar ao NPC'
const ID_CENA = 'scene_npc'
const CHAVE_DO_MAPA = 'map_npc'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const HECTOR = 'Hector 2'
const ZULMIRA = 'Zulmira'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = '../docs/qualidade-de-vida/depois'
const MOTIVO = 'A Zulmira não confia em você.'

function casa(coluna: number, linha: number): { x: number; y: number } {
  return { x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A Lara no meio: o Hector 2 à direita e a Zulmira à esquerda, os dois encostados nela.
  const lara: Token = {
    id: 'tok-lara',
    characterId: 'p-lara',
    name: LARA,
    ...casa(7, 4),
    size: 1,
    image: null,
    color: '#3cff00',
    mochila: [
      { id: 'v-ouro', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros' },
      { id: 'v-chave', itemId: 'item_chave_calabouco', nome: 'Chave do Calabouço', tipo: 'outros' },
    ],
  }
  // Sem a marca `npc` no boneco (a ficha é do tipo NPC): é de ninguém, então é NPC para a troca, e o "Atribuir" do Grupo
  // o oferece ao Caio no fim (o jeito por clique de ver a mochila do NPC; o boneco marcado NPC não aparece no Atribuir).
  const hector: Token = { id: 'tok-hector-2', characterId: 'p-hector-2', name: HECTOR, ...casa(8, 4), size: 1, image: null, color: '#c0392b' }
  const zulmira: Token = { id: 'tok-zulmira', characterId: null, name: ZULMIRA, ...casa(6, 4), size: 1, image: null, color: '#8e44ad', npc: true }
  const caio: Token = { id: 'tok-tomas', characterId: 'p-tomas', name: 'Tomás', ...casa(2, 8), size: 1, image: null, color: '#4ea1ff' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, hector, zulmira, caio],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const ficha = (id: string, tipo: string, nome: string) => ({ id, tipo, nome, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } })
  const personagens = [ficha('p-lara', 'jogador', LARA), ficha('p-tomas', 'jogador', 'Tomás'), ficha('p-hector-2', 'npc', HECTOR)]
  const aventura = { version: 1, id: 'adv_npc', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

function quadrado(comigo: Locator, nome: string): Locator {
  return comigo.getByRole('grid', { name: 'Itens com você' }).getByRole('button', { name: nome, exact: true })
}

async function darA(comigo: Locator, item: string, para: string): Promise<void> {
  await quadrado(comigo, item).click()
  await comigo.getByRole('group', { name: item }).getByRole('button', { name: 'Dar a…' }).click()
  await comigo.getByRole('list', { name: 'Dar a quem?' }).getByRole('button', { name: para }).click()
}

async function print(pagina: Page, nome: string): Promise<void> {
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Bia dá a Barra ao Hector 2 e o mestre aceita na Caixa; a Chave para a Zulmira o mestre recusa com motivo, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA })
  for (const pagina of [bia, caio]) pagina.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(CAIO)
  await mestreAtribui(mestre, BIA, LARA)

  // 1-2. A Bia pede: o pedido vai ao mestre, e a Barra fica com ela até ele aceitar.
  // 04/12/2026: o "Comigo" do painel virou o "Inventário" (pedido do dono), com as ações da tela grande.
  const comigo = bia.getByRole('region', { name: 'Inventário' })
  await expect(quadrado(comigo, 'Barra de Ouro'), 'a Barra deveria estar no Comigo da Bia').toBeVisible({ timeout: ESPERA })
  await darA(comigo, 'Barra de Ouro', HECTOR)
  await expect(bia.getByText(/Pedido enviado ao mestre/).first(), 'a Bia deveria ler que o pedido foi ao mestre').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(comigo, 'Barra de Ouro'), 'a Barra não sai antes do Aceitar').toBeVisible()
  await print(bia, 'npc-item-03-jogador-esperando')

  // 3. O mestre lê o pedido na caixa "Pedidos" e aceita.
  const pedidos = mestre.getByRole('region', { name: /^Pedidos/ })
  await expect(pedidos, 'o pedido deveria chegar à caixa do mestre').toContainText(`${BIA} (${LARA}) quer dar Barra de Ouro a ${HECTOR}`, { timeout: ESPERA })
  await print(mestre, 'npc-item-02-pedido-na-caixa')
  await pedidos.getByRole('button', { name: 'Aceitar' }).click()
  await expect(quadrado(comigo, 'Barra de Ouro'), 'depois do Aceitar a Barra sai da Bia').toHaveCount(0, { timeout: ESPERA })
  await expect(bia.getByText(/O mestre aceitou/).first()).toBeVisible({ timeout: ESPERA })
  // A mochila do Hector 2, por clique: o mestre o dá ao Caio, e a Barra aparece no Comigo dele.
  await mestreAtribui(mestre, CAIO, HECTOR)
  await expect(quadrado(caio.getByRole('region', { name: 'Inventário' }), 'Barra de Ouro'), 'a Barra deveria estar na mochila do Hector 2').toBeVisible({ timeout: ESPERA })

  // 4. A recusa com motivo: a Chave para a Zulmira (NPC sem ficha).
  await darA(comigo, 'Chave do Calabouço', ZULMIRA)
  await expect(pedidos).toContainText(`quer dar Chave do Calabouço a ${ZULMIRA}`, { timeout: ESPERA })
  await pedidos.getByRole('textbox').fill(MOTIVO)
  await pedidos.getByRole('button', { name: 'Recusar' }).click()
  await expect(bia.getByText(`O mestre recusou: ${MOTIVO}`).first(), 'a Bia deveria ler o motivo do mestre').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(comigo, 'Chave do Calabouço'), 'recusado, a Chave fica com a Bia').toBeVisible()
  await print(bia, 'npc-item-04-recusa')
})
