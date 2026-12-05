// BUG DO ACENDER (dono, 04/12/2026 23h04, na 0.6.24): "não sei o que você fez mas não consigo mais acender objetos que
// geram luz". No print (tmp/inventario-no-painel/bug-acender-11.png), a Tocha escolhida no Inventário do painel mostrava só
// "Dar a…" e "Largar". O caso real do dono: a ficha da jogadora é uma PEÇA DO ACERVO (`npc: true`) ligada a um personagem
// do tipo Jogador, com a mochila migrada para a ficha (`mochilaMigrada: 2`). O recorte a marca `emprestada`, mas a mesa a
// conta como dela de verdade e aceita o `item.acender`.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como inventario-no-painel.spec.ts. SÓ cliques e teclas: sem
// setState, sem evaluate, sem mexer em store. A Bia toca a Tocha no Inventário do painel, vê "Acender", toca, e a tocha
// acende (o botão vira "Apagar" e continua assim depois que a mesa responde); na tela grande (tecla I), também "Apagar".
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1490 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/acender-no-inventario.spec.ts --workers=1 --trace=off
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ACEND1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Acender no inventario'
const ID_CENA = 'scene_acender_inv'
const CHAVE_DO_MAPA = 'map_acender_inv'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA_DA_BIA = 'Vincent'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000

/** A Tocha do Acervo como está no disco do dono (luz que crepita, empilhável, tipo "outros"). */
const MOCHILA: CarriedItem[] = [
  { id: 'v-tocha', nome: 'Tocha', itemId: 'item_tocha', categoria: 'miscellaneous', empilhavel: true, luz: { cor: '#ffe9c2', alcanceEmCasas: 4.5, forca: 1, crepita: true }, tipo: 'outros' },
  { id: 'v-chave', nome: 'Chave do Calabouço', itemId: 'item_chave', tipo: 'outros' },
]

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A peça do acervo (nasce NPC) ligada ao personagem Jogador; o boneco mostra a mochila da ficha.
  const vincent: Token = { id: 'tok-vincent', characterId: 'p-vincent', name: FICHA_DA_BIA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, npc: true, mochila: MOCHILA }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [vincent],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  // MOCHILA NA FICHA (marcador 2): a ficha é a dona da mochila.
  const personagens = [{ id: 'p-vincent', tipo: 'jogador', nome: FICHA_DA_BIA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: MOCHILA }]
  const aventura = { version: 1, id: 'adv_acender_inv', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A peça do acervo (NPC) não tem o botão de um clique: o mestre a atribui pela lista "Atribuir token" do card. */
async function mestreAtribuiPelaLista(mestre: Page, jogador: string, nomeDaFicha: string): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  const card = mestre.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${jogador} —` })
  await card.getByRole('button', { name: 'Atribuir token', exact: true }).click()
  const lista = mestre.getByRole('dialog', { name: `Atribuir token a ${jogador}` })
  await expect(lista).toBeVisible({ timeout: ESPERA })
  await lista.getByRole('option', { name: new RegExp(`^${nomeDaFicha}\\b`) }).first().click()
  await expect(card.getByRole('button', { name: `Remover ${nomeDaFicha}` }), `${jogador} deveria ficar com ${nomeDaFicha}`).toBeVisible({ timeout: ESPERA })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Bia acende a Tocha da ficha ligada pelo Inventário do painel, e a tela grande também oferece', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribuiPelaLista(mestre, BIA, FICHA_DA_BIA)

  // 1. O painel: a Tocha está no Inventário; tocar mostra a faixa com "Acender".
  const painel = bia.getByRole('region', { name: 'Inventário' })
  await expect(painel, 'o painel da Bia deveria mostrar o "Inventário"').toBeVisible({ timeout: ESPERA })
  const tocha = painel.locator('.pp-comigo__quadrado[title="Tocha"]')
  await expect(tocha, 'a Tocha deveria estar no Inventário da Bia').toBeVisible({ timeout: ESPERA })
  await tocha.click()
  const faixa = painel.getByRole('group', { name: 'Tocha' })
  await expect(faixa.getByRole('button', { name: 'Dar a…' })).toBeVisible()
  await expect(faixa.getByRole('button', { name: 'Acender' }), 'a faixa da Tocha deveria oferecer "Acender" (bug de 04/12)').toBeVisible()

  // 2. Acender: a mesa aceita, a Tocha fica acesa (o botão vira "Apagar" e o ponto da chama aparece no quadrado).
  await faixa.getByRole('button', { name: 'Acender' }).click()
  await expect(faixa.getByRole('button', { name: 'Apagar' }), 'a Tocha deveria acender').toBeVisible({ timeout: ESPERA })
  await expect(painel.locator('.pp-comigo__vaga[data-acesa] .pp-comigo__chama')).toHaveCount(1)
  // A mesa recusaria em silêncio reenviando o recorte (a tela voltaria a "Acender"): depois da volta, continua acesa.
  await bia.waitForTimeout(1500)
  await expect(faixa.getByRole('button', { name: 'Apagar' }), 'a mesa deveria manter a Tocha acesa').toBeVisible()

  // 3. A tela grande (tecla I): a mesma Tocha, acesa, com "Apagar".
  await bia.keyboard.press('Escape')
  await bia.keyboard.press('i')
  const telaGrande = bia.getByRole('dialog', { name: 'Inventário' })
  await expect(telaGrande, 'a tecla I deveria abrir a tela grande').toBeVisible({ timeout: ESPERA })
  await telaGrande.getByRole('grid', { name: `Itens de ${FICHA_DA_BIA}` }).getByRole('button', { name: /^Tocha/ }).click()
  await expect(telaGrande.getByRole('button', { name: 'Apagar' }), 'a tela grande deveria oferecer "Apagar" na Tocha acesa').toBeVisible()
})
