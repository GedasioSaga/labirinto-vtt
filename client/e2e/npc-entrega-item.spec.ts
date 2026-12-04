// O NPC ENTREGA, N2 (pedido do dono de 02/12/2026, item 2: "a mecânica de npc entregar item"; resposta dele: "Mestre
// manda pelo NPC"; docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do Caderno (02/12)"). Pela mesa online:
//  1. a Bia joga com a Lara, encostada no Hector 2 (NPC do mestre, com 2 Barras de Ouro na mochila);
//  2. o mestre acha o Hector 2 em "Objetos do mapa", abre o cartão Mochila do token, "Entregar item": para a Lara
//     (Bia), da mochila do Hector 2, a Barra de Ouro, 1; "Entregar";
//  3. a Bia lê "Hector 2 te entregou Barra de Ouro" com o desenho do item, e a Barra aparece no Comigo dela;
//  4. de novo, agora do Acervo: o item novo "Poção" nasce na mochila da Bia (o Hector 2 não perde nada);
//  5. a ficha do Hector 2 no mestre (o que a N1 deixou): o "Dar a…" separa Jogadores e NPCs (npc-item-01).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como npc-dar-item-com-aprovacao.spec.ts. SÓ cliques: sem
// setState, sem evaluate, sem mexer em store. Prints a 1280x800 em docs/qualidade-de-vida/depois/npc-entrega-0N-*.png.
//
// COMO RODAR: o vite numa porta própria (sem HMR), no Edge da máquina:
//   LAB_PORTA=1481 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/npc-entrega-item.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NPCEN2'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE NPC entrega'
const ID_CENA = 'scene_npc_entrega'
const CHAVE_DO_MAPA = 'map_npc_entrega'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const HECTOR = 'Hector 2'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = '../docs/qualidade-de-vida/depois'
// As 2 Barras do Hector 2: na ficha dele (a dona, a aventura já migrou a mochila) e no boneco (o espelho dela).
const BARRAS = { id: 'v-ouro', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros' as const, quantidade: 2 }

function casa(coluna: number, linha: number): { x: number; y: number } {
  return { x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A Lara (da Bia) encostada no Hector 2, que tem 2 Barras de Ouro.
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, ...casa(7, 4), size: 1, image: null, color: '#3cff00' }
  const hector: Token = {
    id: 'tok-hector-2',
    characterId: 'p-hector-2',
    name: HECTOR,
    ...casa(8, 4),
    size: 1,
    image: null,
    color: '#c0392b',
    npc: true,
    mochila: [BARRAS],
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, hector],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const ficha = (id: string, tipo: string, nome: string, mochila: unknown[] = []) => ({ id, tipo, nome, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila })
  // A Zulmira (NPC sem token neste mapa) só existe para o grupo NPCs aparecer no "Dar a…" da ficha do Hector 2.
  const personagens = [ficha('p-lara', 'jogador', LARA), ficha('p-hector-2', 'npc', HECTOR, [BARRAS]), ficha('p-zulmira', 'npc', 'Zulmira')]
  const aventura = { version: 1, id: 'adv_npc_entrega', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

function quadrado(comigo: Locator, nome: string): Locator {
  return comigo.getByRole('grid', { name: 'Itens com você' }).getByRole('button', { name: nome, exact: true })
}

async function print(pagina: Page, nome: string): Promise<void> {
  // Sem animação: o aviso entra com fade e o print pegava a linha a meio caminho.
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png`, animations: 'disabled' })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre entrega pelo Hector 2 a Barra da mochila dele e uma Poção do Acervo à Lara, e a Bia lê o aviso com o desenho, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)
  // 04/12/2026: o "Comigo" do painel virou o "Inventário" (pedido do dono), com as ações da tela grande.
  const comigo = bia.getByRole('region', { name: 'Inventário' })

  // 2. O mestre acha o Hector 2 e abre o cartão Mochila do token.
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(HECTOR)
  await mestre.getByRole('button', { name: HECTOR, exact: true }).first().click()
  await mestre.getByRole('button', { name: /^Mochila/ }).click()
  await mestre.getByRole('button', { name: 'Entregar item' }).click()
  const entrega = mestre.getByRole('group', { name: `Entregar item de ${HECTOR}` })
  await expect(entrega.getByLabel('Para quem (encostado)'), 'a Lara está encostada no Hector 2').toHaveValue('tok-lara')
  await expect(entrega.getByLabel('De onde')).toHaveValue('mochila')
  await print(mestre, 'npc-entrega-01-cartao-do-npc')
  await entrega.getByRole('button', { name: 'Entregar', exact: true }).click()

  // 3. A Bia lê o aviso com o desenho, e a Barra está no Comigo dela.
  const aviso = bia.locator('.pp-notice--item').filter({ hasText: `${HECTOR} te entregou Barra de Ouro` })
  await expect(aviso, 'a Bia deveria ler "Hector 2 te entregou Barra de Ouro"').toBeVisible({ timeout: ESPERA })
  // O desenho do item como o Comigo o mostra (a Barra não tem imagem: o glifo do nome), não as iniciais.
  await expect(aviso.locator('.lb-miniatura .lb-miniatura__desenho'), 'o aviso leva o desenho do item').toBeVisible()
  await print(bia, 'npc-entrega-02-aviso-do-jogador')
  await expect(quadrado(comigo, 'Barra de Ouro'), 'a Barra deveria estar no Comigo da Bia').toBeVisible({ timeout: ESPERA })

  // 4. Do Acervo: o item novo "Poção" nasce na mochila da Lara.
  await mestre.getByRole('button', { name: 'Entregar item' }).click()
  await entrega.getByLabel('De onde').selectOption('acervo')
  const doAcervo = mestre.getByRole('group', { name: `Entregar do Acervo a ${LARA}` })
  await doAcervo.getByRole('searchbox').fill('Poção')
  await doAcervo.getByRole('button', { name: 'Item novo: Poção' }).click()
  await expect(bia.getByText(`${HECTOR} te entregou Poção`).first(), 'a Bia deveria ler a Poção que nasceu do Acervo').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(comigo, 'Poção'), 'a Poção deveria estar no Comigo da Bia').toBeVisible({ timeout: ESPERA })
  await print(bia, 'npc-entrega-03-comigo')

  // 5. A ficha do Hector 2 no mestre: o "Dar a…" da Barra que ficou separa Jogadores e NPCs (a lista nativa aberta
  //    não sai no print; a separação é conferida nos grupos dela), e o "Entregar item" também mora ali.
  await mestre.getByRole('button', { name: `Voltar para ${HECTOR}` }).click()
  await mestre.getByRole('button', { name: /^Personagem/ }).click()
  await mestre.getByRole('button', { name: 'Abrir ficha' }).click()
  const ficha = mestre.getByRole('dialog').filter({ hasText: HECTOR }).last()
  // A aba da mochila: "Mochila e equipamento" no molde com Armas ou Itens (o One Piece), "Itens" nos outros.
  await ficha.getByRole('tab', { name: /^(Mochila e equipamento|Itens)/ }).click()
  await ficha.getByRole('button', { name: 'Barra de Ouro', exact: true }).click()
  await ficha.getByRole('region', { name: 'Item: Barra de Ouro' }).getByRole('button', { name: 'Dar a…' }).click()
  const grupos = ficha.getByRole('group', { name: 'Dar Barra de Ouro a um aliado' }).locator('optgroup')
  await expect(grupos.first(), 'o 1º grupo do "Dar a…" é o dos jogadores').toHaveAttribute('label', 'Jogadores')
  await expect(grupos.last(), 'o 2º grupo do "Dar a…" é o dos NPCs').toHaveAttribute('label', 'NPCs')
  await expect(ficha.getByRole('button', { name: 'Entregar item' }), 'a ficha do NPC também entrega').toBeVisible()
  // T1 (03/12): a pilha de avisos do canto tapava as abas da ficha ("Vantagens…", "Mochila e equipamento") até o
  // aviso sair, visto neste print. Com a ficha aberta, os avisos ficam abaixo das abas.
  // T2 (03/12): abaixo das abas ela ainda cobria o conteúdo ("Armas por batalha / Sem limite"). A 1280 px não há
  // lugar ao lado da ficha: os avisos que já estavam na tela recolhem na pílula "Avisos (N)", na margem fora da
  // ficha, e nenhum aviso fica por cima dela. A pílula abre a pilha (abaixo das abas, a regra da T1) e recolhe.
  const pilha = mestre.locator('.lb-toaststack')
  const pilula = mestre.getByRole('button', { name: /^Avisos \(\d+\)$/ })
  await expect(pilula, 'os avisos de antes da ficha deveriam recolher na pílula').toHaveAttribute('aria-expanded', 'false')
  await expect(pilha.locator('.lb-toast').first(), 'recolhida, nenhum aviso cobre a ficha').toBeHidden()
  const daFicha = await ficha.boundingBox()
  const daPilula = await pilula.boundingBox()
  expect(daFicha !== null && daPilula !== null && daPilula.x >= daFicha.x + daFicha.width, `a pílula ${JSON.stringify(daPilula)} cobre a ficha ${JSON.stringify(daFicha)}`).toBe(true)
  await print(mestre, 'npc-item-01-ficha-do-npc-dar-a')
  await pilula.click()
  await expect(pilha.locator('.lb-toast').first(), 'a pílula abre a pilha').toBeVisible()
  const abas = await ficha.getByRole('tablist').first().boundingBox()
  const avisos = await pilha.boundingBox()
  expect(abas !== null && avisos !== null && avisos.y >= abas.y + abas.height, `a pilha de avisos ${JSON.stringify(avisos)} cobre as abas da ficha ${JSON.stringify(abas)}`).toBe(true)
  await pilula.click()
  await expect(pilha.locator('.lb-toast').first(), 'e recolhe de novo').toBeHidden()
})
