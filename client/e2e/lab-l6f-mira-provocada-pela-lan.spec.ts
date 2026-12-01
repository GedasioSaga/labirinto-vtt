// JORNADA SÓ POR CLIQUES DA L6f (g-resto) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6,
// L6, "Ficou da L6e"): a Bia joga a Rosa pela LAN; o Bastião Provocador do mestre usa o Provocar na Rosa. Na vez da Rosa,
// a mira do Tiro Certeiro na tela da Bia só acende o Bastião; a Clériga do mestre nem entra na lista e, no "Mostrar
// todos", fica apagada com o motivo. É a mira do jogador lendo o `soMira` do selo que o host manda (o leitor do fio em
// `net/protocoloDaBatalha.ts`, L6e (g)); sem ele, a Bia miraria a Clériga e o host recusaria.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora
// é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem
// store direto: clique, tecla e texto.
//
// COMO RODAR (o vite do próprio Playwright, na porta da trilha, no Edge da máquina):
//   LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l6f-mira-provocada-pela-lan.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { bastiaoProvocador, cleriga, rosa } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'PROVO1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Provocar'
const ID_CENA = 'scene_provocar'
const CHAVE_DO_MAPA = 'map_provocar'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const BASTIAO = 'Bastião Provocador'
const CLERIGA = 'Clériga'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-bastiao', bastiaoProvocador.ficha.id, BASTIAO, 8, '#c0392b'), token('tok-cleriga', cleriga.ficha.id, CLERIGA, 9, '#8e44ad')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador' }, { ...bastiaoProvocador.ficha, tipo: 'npc' }, { ...cleriga.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_provocar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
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
  for (let passe = 0; passe < 5; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('o Bastião do mestre provoca a Rosa da Bia: na vez dela, a mira da Bia só acende o Bastião', async ({ page: mestre, browser, baseURL }) => {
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
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  // O Bastião provoca a Rosa (o Provocar não erra: ninguém reage).
  await vezDe(mestre, BASTIAO)
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await mesa.getByRole('radio', { name: /Provocar/ }).check()
  await mesa.getByRole('radio', { name: new RegExp(ROSA) }).check()
  await mesa.getByRole('button', { name: /^Lançar Provocar/ }).click()
  await expect(mestre.locator('.bt-carta').filter({ hasText: ROSA }).first(), 'a Rosa deveria ficar Provocada').toContainText(/provocad/i, { timeout: ESPERA })

  // A vez da Rosa: a mira da Bia só acende o Bastião; a Clériga fica fora e, no "Mostrar todos", apagada com o motivo.
  await vezDe(mestre, ROSA)
  await jogadora.getByRole('list', { name: `Ações de ${ROSA}` }).getByRole('button', { name: /^Habilidades/ }).click({ timeout: ESPERA })
  await jogadora.getByRole('button', { name: /^Tiro Certeiro/ }).first().click()
  await expect(jogadora.getByRole('checkbox', { name: new RegExp(BASTIAO) })).toHaveCount(1)
  await expect(jogadora.getByRole('checkbox', { name: new RegExp(CLERIGA) }), 'a Clériga não provocou: não entra na mira').toHaveCount(0)
  await jogadora.getByRole('button', { name: /^Mostrar todos/ }).click()
  await expect(jogadora.getByRole('checkbox', { name: new RegExp(CLERIGA) })).toBeDisabled()
  await expect(jogadora.getByText(`Provocado: só mira ${BASTIAO}`).first()).toBeVisible()
  await expect(jogadora.locator('.pp-batalha-efeitos[data-pulavel="sim"]')).toHaveCount(0, { timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/L6-07-bia-mira-provocada-so-o-bastiao-1280.png` })
})
