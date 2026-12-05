// JORNADA SÓ POR CLIQUES DA LINHA 6 DA FILA DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §5), a lacuna 1
// do auditor do bloco 19: a assinatura do `App.tsx` (o mestre edita uma condição criada → `notifyMapChanged` → o host manda
// `condicoes.criadas` de novo) só tinha leitura, não execução. Aqui o mestre edita a Névoa PELA TELA, como faria: Grupo ›
// Jogadores › "Abrir o mundo do One Piece" › Condições › Condições do Mestre › Névoa › Editar, o "Quanto" de 7 para 9,
// "Salvar no catálogo". A Bia está na mesa com a Rosa, sem batalha aberta, e a mochila dela (tecla I) já mostra a Bala
// Nebulosa com a frase da Névoa; depois da edição, a mesma frase passa a dizer "9 de vida", sem a Bia sair nem recarregar.
//
// A bala daqui não guarda o número na peça (a peça nova nasce só com o nome, `pecaDePartida`): o que ela faz é o da Névoa
// do mestre. A da jornada do bloco 19 (`comigo-mochila-fora-da-batalha`) guarda o 7 na peça, que vence o do catálogo, e por
// isso não serve para provar a edição.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto:
// clique, tecla e texto.
//
// COMO RODAR (vite sem HMR na porta da trilha, já de pé; o Edge da máquina):
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-mochila-edicao-ao-vivo.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect } from '@playwright/test'
import { rosa } from '../src/lib/laboratorio/personas.testkit'
import { serializarCondicoes } from '../src/lib/condicoesNoDisco'
import { pecasDoItemGuardadas } from '../src/lib/itens/editorDoItem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, CondicaoPropria, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NEVOA9'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Mochila edicao ao vivo'
const ID_CENA = 'scene_edicao'
const CHAVE_DO_MAPA = 'map_edicao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const PASTA_DE_MAPAS = 'pasta_nevoa'
const ROSA = 'Rosa'
const NEVOA = 'Névoa'
const SISTEMA = 'One Piece'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

/** A Névoa do mestre: tira 7 de vida no começo de cada vez de quem está com ela (a regra de antes, que o editor monta em peça). */
const CONDICOES: CondicaoPropria[] = [{ id: 'cond_nevoa', nome: NEVOA, cor: '#9aa5b1', simbolo: 'olho', regra: 'vida', n: 7 }]

const BALA_ID = 'item_nevoa'
/** A Bala Nebulosa: "Ao acertar" põe a Névoa por 2 vezes, sem número próprio na peça. */
const BALA: CarriedItem = {
  id: 'vaga_bala',
  nome: 'Bala Nebulosa',
  itemId: BALA_ID,
  tipo: 'municao',
  quantidade: 6,
  empilhavel: true,
  regra: { bala: { modo: 'soma', valor: 5 }, aoAcertar: pecasDoItemGuardadas([{ tipo: 'condicao', nome: NEVOA, duracao: 2 }], 'acerto') },
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token: Token = { id: 'tok-rosa', characterId: rosa.ficha.id, name: ROSA, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token],
  }
}

/**
 * O disco de mentira: a aventura numa pasta de mapas do One Piece. O "Abrir o mundo do…" do editor precisa da pasta (o
 * mundo do livro é o dela), e aí as fichas e a lista das criadas moram nela (`rpg.json` e `condicoes.json`).
 */
function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador', mochila: [BALA] }]
  const aventura = { version: 1, id: 'adv_edicao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const indice = { versao: 1, pastas: [{ id: PASTA_DE_MAPAS, nome: 'Mesa da Névoa' }], mapas: [{ chave: CHAVE_DO_MAPA, pastaId: PASTA_DE_MAPAS }] }
  const rpg = { versao: 1, sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/pastas/indice.json': JSON.stringify(indice, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/rpg.json`]: JSON.stringify(rpg, null, 2),
    [`C:/appdata/pastas/${PASTA_DE_MAPAS}/condicoes.json`]: serializarCondicoes(CONDICOES),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('sem batalha, o mestre muda a Névoa de 7 para 9 pela tela e a mochila aberta da Bia passa a dizer "9 de vida"', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, ROSA)
  await expect(jogadora.getByRole('region', { name: 'Inventário' }), 'o painel da Bia deveria mostrar o "Inventário"').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toHaveCount(0)

  // Antes: a mochila (tecla I), a Bala Nebulosa, a frase da Névoa com o 7 do mestre. O cartão fica aberto.
  await jogadora.keyboard.press('i')
  const inventario = jogadora.getByRole('dialog', { name: 'Inventário' })
  await expect(inventario, 'a tecla I deveria abrir a tela grande').toBeVisible({ timeout: ESPERA })
  await inventario.getByRole('grid', { name: `Itens de ${ROSA}` }).getByRole('button', { name: /^Bala Nebulosa/ }).click()
  const daNevoa = inventario.locator('.pp-inv__regras li', { hasText: NEVOA })
  await expect(daNevoa, 'antes da edição, a frase da bala deveria dizer o 7 da Névoa').toContainText('7 de vida', { timeout: ESPERA })

  // O mestre, pela tela: Grupo › Jogadores › "Abrir o mundo do One Piece" › Condições › Condições do Mestre › Névoa › Editar.
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('button', { name: /^Jogadores/, expanded: false }).click()
  await mestre.getByRole('button', { name: `Abrir o mundo do ${SISTEMA}` }).click()
  await mestre.getByRole('tablist', { name: 'Partes do livro' }).getByRole('tab', { name: /^Condições/ }).click()
  await mestre.getByRole('tab', { name: /Condições do Mestre/ }).click()
  await mestre.getByRole('list', { name: 'Catálogo de condições' }).getByRole('button', { name: new RegExp(`^${NEVOA}`) }).click()
  await mestre.getByRole('complementary', { name: NEVOA }).getByRole('button', { name: 'Editar', exact: true }).click()
  const quanto = mestre.getByRole('spinbutton', { name: 'Quanto' }).first()
  await expect(quanto, 'o editor deveria abrir com o 7 da Névoa').toHaveValue('7')
  await quanto.fill('9')
  await expect(quanto).toHaveValue('9')
  await mestre.getByRole('button', { name: /^Salvar no catálogo/ }).click()
  await mestre.screenshot({ path: `${PROVAS}/L6-05-mestre-salva-a-nevoa-com-9-1280.png`, animations: 'disabled' })

  // Depois: a mesma frase, no cartão que ficou aberto, diz o 9, sem batalha e sem a Bia recarregar.
  await expect(daNevoa, 'depois da edição do mestre, a frase da bala deveria dizer o 9 da Névoa').toContainText('9 de vida', { timeout: ESPERA })
  await expect(daNevoa).not.toContainText('7 de vida')
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toHaveCount(0)
  await jogadora.screenshot({ path: `${PROVAS}/L6-05-bia-mochila-nevoa-com-9-1280.png`, animations: 'disabled' })
})
