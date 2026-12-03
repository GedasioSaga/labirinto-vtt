// JORNADA SÓ POR CLIQUES DA L8f pela LAN (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8,
// "Ficou da L8e" (b)): a Bia joga a Rosa Guiada pela LAN, com a Pedra Guiada na mochila (o item com o Ricochete Guiado e
// "quem usa escolhe"), contra o Bastião, a Yume colada nele e a Sombra a 3 casas. Na vez da Rosa, a mira do item na tela da
// Bia abre o 1º salto na Yume (a mais perto); a Bia escolhe a Sombra com o mouse, e o pedido `item` leva a escolha pelo fio
// (o salto do item chega no recorte, `ItemParaJogador.salta`, e o host confere): o salto cai na Sombra.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto.
//
// COMO RODAR: LAB_PORTA=1466 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8f-item-que-salta-pela-lan.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { bastiao, ricocheteGuiado, rosaGuiada, sombra, yume } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import { paraJson } from '../src/lib/nuvem/json'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'SALTO2'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Item que salta'
const ID_CENA = 'scene_item_salto'
const CHAVE_DO_MAPA = 'map_item_salto'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa Guiada'
const PEDRA = 'Pedra Guiada'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Rosa a 6 do Bastião (no alcance de 8); a Yume colada nele (1 casa) e a Sombra a 3 (cabe no salto, mais longe).
    tokens: [token('tok-rosa', rosaGuiada.ficha.id, ROSA, 2, 5, '#3cff00'), token('tok-bastiao', bastiao.ficha.id, 'Bastião', 8, 5, '#c0392b'), token('tok-yume', yume.ficha.id, 'Yume', 9, 5, '#c0392b'), token('tok-sombra', sombra.ficha.id, 'Sombra', 8, 8, '#8e44ad')],
  }
}

/** A Pedra Guiada: o item com as peças do Ricochete Guiado (40, e o salto de 20 a até 3 casas, "quem usa escolhe"). */
function pedraGuiada(): CarriedItem {
  const pecas = paraJson(ricocheteGuiado(rosaGuiada.ficha).mecanica)
  if (pecas === null || typeof pecas !== 'object' || Array.isArray(pecas)) throw new Error('o Ricochete Guiado não virou peças')
  return { id: 'vaga_pedra_guiada', nome: PEDRA, quantidade: 2, tipo: 'consumivel', efeito: { mecanica: pecas, gasta: 'um', onde: 'sempre' } }
}

function disco(): Record<string, string> {
  // A mochila migrada: a dona do item é a ficha da Rosa (como em toda aventura que o app de hoje abre).
  const personagens = [{ ...rosaGuiada.ficha, tipo: 'jogador', mochila: [pedraGuiada()] }, { ...bastiao.ficha, tipo: 'npc' }, { ...yume.ficha, tipo: 'npc' }, { ...sombra.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_item_salto', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 6; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('a Bia usa pela LAN a Pedra Guiada, escolhe com o mouse a Sombra para o salto, e o host salta nela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, ROSA)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 4/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  await vezDe(mestre, ROSA)
  await jogadora.getByRole('list', { name: `Ações de ${ROSA}` }).getByRole('button', { name: /^Itens/ }).click({ timeout: ESPERA })
  await jogadora.getByRole('button', { name: new RegExp(`^${PEDRA}`) }).first().click()
  const noBastiao = jogadora.getByRole('checkbox', { name: /Bastião/ })
  if (!(await noBastiao.isChecked())) await noBastiao.check()
  for (const outro of ['Yume', 'Sombra']) {
    const caixa = jogadora.getByRole('checkbox', { name: new RegExp(outro) })
    if ((await caixa.count()) > 0 && (await caixa.isChecked())) await caixa.uncheck()
  }
  const salto = jogadora.getByRole('group', { name: '1º salto · de Bastião' })
  await expect(salto.getByRole('radio', { name: /^Yume/ })).toBeChecked()
  await salto.getByText(/^Sombra · 3 casas/).click()
  await expect(salto.getByRole('radio', { name: /^Sombra/ })).toBeChecked()
  await jogadora.screenshot({ path: `${PROVAS}/L8-11-bia-escolhe-o-salto-do-item-pela-lan-1280.png` })
  await jogadora.getByRole('button', { name: /Enter/ }).click()

  // O host salta na Sombra que a Bia escolheu (sem a escolha no pedido do item, iria para a Yume).
  await expect.poll(async () => (await mestre.locator('body').textContent()) ?? '', { timeout: ESPERA }).toContain(`${PEDRA} (1º salto) em Sombra`)
  expect((await mestre.locator('body').textContent()) ?? '').not.toContain(`${PEDRA} (1º salto) em Yume`)
})
