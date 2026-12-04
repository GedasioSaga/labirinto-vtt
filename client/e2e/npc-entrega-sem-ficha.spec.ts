// O NPC SEM FICHA ENTREGA, N3 (o que a N2 deixou: "a jornada com NPC SEM ficha não foi feita por cliques";
// docs/design/itens-rework/PLANO.md, "Troca com NPC e fim do Caderno (02/12)"). Pela mesa online:
//  1. a Bia joga com a Lara, encostada no Guarda (NPC do mestre SEM ficha: a mochila mora no token, `Token.mochila`);
//  2. o mestre acha o Guarda em "Objetos do mapa", abre o cartão Mochila do token, "Entregar item": para a Lara
//     (Bia), da mochila do Guarda, a Chave do Porão; "Entregar";
//  3. a Bia lê "Guarda te entregou Chave do Porão" e a Chave aparece no Comigo dela;
//  4. no mestre, a Chave saiu do Guarda: o cartão Mochila diz "Nada com Guarda".
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como npc-entrega-item.spec.ts. SÓ cliques: sem setState,
// sem evaluate, sem mexer em store. Sem print: o layout é o mesmo do npc-entrega-01 (só o dono da mochila muda).
//
// COMO RODAR: o vite numa porta própria (sem HMR), no Edge da máquina:
//   LAB_PORTA=1480 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/npc-entrega-sem-ficha.spec.ts --workers=1
import { test, expect } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NPCEN3'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE NPC sem ficha entrega'
const ID_CENA = 'scene_npc_sem_ficha'
const CHAVE_DO_MAPA = 'map_npc_sem_ficha'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LARA = 'Lara'
const GUARDA = 'Guarda'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const CHAVE = { id: 'v-chave', itemId: 'item_chave_porao', nome: 'Chave do Porão', tipo: 'outros' as const, quantidade: 1 }

function casa(coluna: number, linha: number): { x: number; y: number } {
  return { x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // A Lara (da Bia) encostada no Guarda, NPC sem ficha (`characterId: null`) com a Chave na mochila do token.
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, ...casa(7, 4), size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: GUARDA, ...casa(8, 4), size: 1, image: null, color: '#7f8c8d', npc: true, mochila: [CHAVE] }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, guarda],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const aventura = { version: 1, id: 'adv_npc_sem_ficha', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre entrega pelo Guarda (NPC sem ficha) a Chave da mochila do token à Lara, e a Bia lê o aviso, só com cliques', async ({ page: mestre, browser, baseURL }) => {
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

  // 2. O mestre acha o Guarda e abre o cartão Mochila do token (a mochila do token, sem ficha).
  await abrirPaginaDoLivro(mestre, 'Cena')
  await mestre.getByRole('searchbox', { name: 'Buscar objeto' }).fill(GUARDA)
  await mestre.getByRole('button', { name: GUARDA, exact: true }).first().click()
  await mestre.getByRole('button', { name: /^Mochila/ }).click()
  await mestre.getByRole('button', { name: 'Entregar item' }).click()
  const entrega = mestre.getByRole('group', { name: `Entregar item de ${GUARDA}` })
  await expect(entrega.getByLabel('Para quem (encostado)'), 'a Lara está encostada no Guarda').toHaveValue('tok-lara')
  await expect(entrega.getByLabel('De onde')).toHaveValue('mochila')
  await entrega.getByRole('button', { name: 'Entregar', exact: true }).click()

  // 3. A Bia lê o aviso e a Chave está no Comigo dela.
  const aviso = bia.locator('.pp-notice--item').filter({ hasText: `${GUARDA} te entregou ${CHAVE.nome}` })
  await expect(aviso, `a Bia deveria ler "${GUARDA} te entregou ${CHAVE.nome}"`).toBeVisible({ timeout: ESPERA })
  await expect(
    comigo.getByRole('grid', { name: 'Itens com você' }).getByRole('button', { name: CHAVE.nome, exact: true }),
    'a Chave deveria estar no Comigo da Bia',
  ).toBeVisible({ timeout: ESPERA })

  // 4. No mestre, a Chave saiu da mochila do token do Guarda.
  await expect(mestre.getByText(`Nada com ${GUARDA}.`, { exact: false }), 'a Chave deveria ter saído do Guarda').toBeVisible({ timeout: ESPERA })
})
