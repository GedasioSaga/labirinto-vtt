// O "DAR A…" DA FICHA DE UM JOGADOR A UM NPC (pedido do dono de 02/12/2026 12:00: "eu aperto em da item para um npc e
// nunca da certo, mesma coisa aqui [ficha do Vincent no app do mestre, Mochila e equipamento, 'Dar a…']";
// docs/design/itens-rework/PLANO.md, etapa I1). A N1 consertou a regra da batalha e separou Jogadores e NPCs na lista;
// esta jornada prova o gesto inteiro na ficha de uma JOGADORA:
//  1. o mestre abre a ficha da Lara (jogadora), "Mochila e equipamento", a Barra de Ouro, "Dar a…", escolhe o Hector 2
//     no grupo NPCs e toca "Dar": a Barra sai da ficha da Lara;
//  2. (2º teste) o mestre liga a batalha com a Lara e o Zumbi (o Hector 2 fica fora dela) e dá a Chave do mesmo jeito:
//     também passa (antes da N1 a batalha recusava todo NPC "do outro lado");
//  3. o cartão Mochila do Hector 2 mostra o item, nos dois testes.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts) abre a aventura e a mesa como nas outras npc-*. SÓ cliques: sem
// setState, sem evaluate, sem mexer em store. Prints a 1280x800 em docs/qualidade-de-vida/depois/npc-dar-0N-*.png.
//
// COMO RODAR: o vite numa porta própria (sem HMR), no Edge da máquina:
//   LAB_PORTA=1480 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/npc-dar-da-ficha-do-jogador.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NPCFI1'
const AVENTURA = 'TESTE-CLAUDE Dar a NPC pela ficha'
const ID_CENA = 'scene_npc_ficha'
const CHAVE_DO_MAPA = 'map_npc_ficha'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const HECTOR = 'Hector 2'
const ZUMBI = 'Zumbi'
const BARRA = 'Barra de Ouro'
const CHAVE = 'Chave do Calabouço'
const GRADE = 50
const PRINTS = '../docs/qualidade-de-vida/depois'
const MOCHILA_DA_LARA = [
  { id: 'v-ouro', itemId: 'item_barra_ouro', nome: BARRA, tipo: 'outros' as const },
  { id: 'v-chave', itemId: 'item_chave_calabouco', nome: CHAVE, tipo: 'outros' as const },
]

function casa(coluna: number, linha: number): { x: number; y: number } {
  return { x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A Lara (jogadora) e o Hector 2 (cópia de NPC) lado a lado; o Zumbi longe, só para a batalha ter os dois lados.
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, ...casa(7, 4), size: 1, image: null, color: '#3cff00', mochila: MOCHILA_DA_LARA }
  const hector: Token = { id: 'tok-hector-2', characterId: 'p-hector-2', name: HECTOR, ...casa(8, 4), size: 1, image: null, color: '#c0392b', npc: true }
  const zumbi: Token = { id: 'tok-zumbi', characterId: 'p-zumbi', name: ZUMBI, ...casa(13, 7), size: 1, image: null, color: '#6b8e23', npc: true }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, hector, zumbi],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const ficha = (id: string, tipo: string, nome: string, mochila: unknown[] = []) => ({ id, tipo, nome, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila })
  const personagens = [ficha('p-lara', 'jogador', LARA, MOCHILA_DA_LARA), ficha('p-hector-2', 'npc', HECTOR), ficha('p-zumbi', 'npc', ZUMBI)]
  const aventura = { version: 1, id: 'adv_npc_ficha', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

async function print(pagina: Page, nome: string): Promise<void> {
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png`, animations: 'disabled' })
}

/** Cena, busca o token pelo nome e o abre no livro. */
async function abrirToken(mestre: Page, nome: string): Promise<void> {
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(nome)
  await mestre.getByRole('button', { name: nome, exact: true }).first().click()
}

/** A ficha da Lara aberta na aba da mochila ("Mochila e equipamento" no molde com Armas ou Itens, "Itens" nos outros). */
async function abrirFichaDaLara(mestre: Page): Promise<Locator> {
  await abrirToken(mestre, LARA)
  await mestre.getByRole('button', { name: /^Personagem/ }).click()
  await mestre.getByRole('button', { name: 'Abrir ficha' }).click()
  const ficha = mestre.getByRole('dialog').filter({ hasText: LARA }).last()
  await ficha.getByRole('tab', { name: /^(Mochila e equipamento|Itens)/ }).click()
  return ficha
}

/**
 * O "Dar a…" da vaga: o NPC no grupo NPCs da lista e "Dar". O item sai da ficha da Lara. `antesDeDar` roda com o
 * "Dar a…" aberto e o Hector 2 escolhido (o print npc-dar-01; T2, 03/12): a lista nativa aberta não sai no print,
 * e os grupos dela são conferidos aqui.
 */
async function darAoHector(ficha: Locator, item: string, antesDeDar?: () => Promise<void>): Promise<void> {
  await ficha.getByRole('button', { name: item, exact: true }).click()
  await ficha.getByRole('region', { name: `Item: ${item}` }).getByRole('button', { name: 'Dar a…' }).click()
  const form = ficha.getByRole('group', { name: `Dar ${item} a um aliado` })
  await expect(form.locator('optgroup[label="NPCs"] option', { hasText: HECTOR }), `o Hector 2 deveria estar no grupo NPCs do "Dar a…" de ${item}`).toHaveCount(1)
  await form.getByLabel('Para quem').selectOption({ label: HECTOR })
  if (antesDeDar !== undefined) await antesDeDar()
  await form.getByRole('button', { name: 'Dar', exact: true }).click()
  await expect(form.getByRole('alert'), `o "Dar" de ${item} ao Hector 2 não deveria ser recusado`).toHaveCount(0)
  await expect(ficha.getByRole('button', { name: item, exact: true }), `${item} deveria sair da ficha da Lara`).toHaveCount(0, { timeout: 10_000 })
}

/** O cartão Mochila do Hector 2 mostra o item. */
async function naMochilaDoHector(mestre: Page, item: string): Promise<void> {
  await abrirToken(mestre, HECTOR)
  await mestre.getByRole('button', { name: /^Mochila/ }).click()
  await expect(mestre.locator('.lb-mochila-do-npc').getByRole('button', { name: item, exact: true }), `${item} deveria estar na mochila do Hector 2`).toBeVisible({ timeout: 10_000 })
}

async function abrirAMesa(mestre: Page): Promise<void> {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
}

test('sem batalha: o mestre dá a Barra da ficha da Lara ao Hector 2 e ela aparece na mochila do NPC, só com cliques', async ({ page: mestre }) => {
  await abrirAMesa(mestre)
  const ficha = await abrirFichaDaLara(mestre)
  await darAoHector(ficha, BARRA, () => print(mestre, 'npc-dar-01-ficha-da-jogadora-dar-a-npc'))
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await naMochilaDoHector(mestre, BARRA)
  await print(mestre, 'npc-dar-02-mochila-do-npc-pela-ficha')
})

test('com a batalha ligada e o Hector 2 fora dela: a Chave da ficha da Lara também chega ao NPC, só com cliques', async ({ page: mestre }) => {
  await abrirAMesa(mestre)
  const livroDaMesa = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livroDaMesa.getByRole('tab', { name: 'Batalha' }).click()
  await livroDaMesa.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livroDaMesa.getByRole('checkbox', { name: new RegExp(`^${HECTOR}`) }).uncheck()
  await livroDaMesa.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' }), 'a batalha deveria estar ligada').toBeVisible()
  const ficha = await abrirFichaDaLara(mestre)
  await darAoHector(ficha, CHAVE)
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await naMochilaDoHector(mestre, CHAVE)
})
