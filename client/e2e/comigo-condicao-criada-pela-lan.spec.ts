// JORNADA SÓ POR CLIQUES DA LC-2 (i) (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC, o 23 e
// o E6): o mestre tem duas condições criadas no catálogo: a Névoa ("Não pode ser alvo") e o Pacto Oculto. Na batalha, põe a
// Névoa no Brakka, que a Bia vê, e o Pacto na Clériga, atrás da parede, fora da vista dela. Na vez da Rosa, a mira do Tiro
// Certeiro na tela da Bia apaga o Brakka com o motivo da Névoa, como o host recusaria (`EstadoParaJogador.condicoesCriadas`
// e a marca `criada` do selo, lidas em `cartasComAsCriadas`); a Clériga e o Pacto Oculto não chegam à tela dela.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store direto:
// clique, tecla e texto.
//
// COMO RODAR (vite sem HMR na porta da trilha, já de pé; o Edge da máquina):
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-condicao-criada-pela-lan.spec.ts --workers=1 --trace=off --reporter=line
import { test, expect, type Page } from '@playwright/test'
import { brakka, cleriga, rosa } from '../src/lib/laboratorio/personas.testkit'
import { serializarCondicoes } from '../src/lib/condicoesNoDisco'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CondicaoPropria, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'NEVOA1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Névoa criada'
const ID_CENA = 'scene_nevoa'
const CHAVE_DO_MAPA = 'map_nevoa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ROSA = 'Rosa'
const BRAKKA = 'Brakka'
const CLERIGA = 'Clériga'
const NEVOA = 'Névoa'
const PACTO = 'Pacto Oculto'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

const CONDICOES: CondicaoPropria[] = [
  { id: 'cond_nevoa', nome: NEVOA, cor: '#9aa5b1', simbolo: 'olho', tipo: 'positiva', pecas: [{ tipo: 'bloqueio', itens: { naoAlvo: true } }], prazo: { modo: 'ateTirar', deNovo: 'renova' } },
  { id: 'cond_pacto', nome: PACTO, cor: '#552244', simbolo: 'xis', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }], prazo: { modo: 'ateTirar', deNovo: 'renova' } },
]

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Clériga fica atrás desta parede: a Bia não a vê.
    walls: [{ id: 'parede', x1: 11 * GRADE, y1: 0, x2: 11 * GRADE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null }],
    tokens: [token('tok-rosa', rosa.ficha.id, ROSA, 5, '#3cff00'), token('tok-brakka', brakka.ficha.id, BRAKKA, 8, '#c0392b'), token('tok-cleriga', cleriga.ficha.id, CLERIGA, 13, '#8e44ad')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...rosa.ficha, tipo: 'jogador' }, { ...brakka.ficha, tipo: 'npc' }, { ...cleriga.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_nevoa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    [`${PASTA}/condicoes.json`]: serializarCondicoes(CONDICOES),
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

/** O mestre põe a condição criada `condicao` na carta de `nome`, pelo "Pôr selo" da Mesa da batalha. */
async function porSelo(mestre: Page, nome: string, condicao: string): Promise<void> {
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  const carta = mesa.getByRole('button', { name: new RegExp(`^${nome} .*: menu da carta$`) })
  await carta.click()
  await mestre.getByRole('menuitem', { name: /^Pôr selo/ }).click()
  const dialogo = mestre.getByRole('dialog', { name: `Pôr selo em ${nome}` })
  await dialogo.getByRole('button', { name: /^Condição/ }).click()
  await dialogo.getByRole('dialog', { name: 'Escolher a condição' }).getByRole('option', { name: new RegExp(`^${condicao}`) }).click()
  await dialogo.getByRole('button', { name: /^Pôr / }).click()
  await expect(dialogo).toBeHidden()
  await expect(carta).toHaveAccessibleName(new RegExp(condicao))
}

test('a Névoa criada pelo mestre no Brakka apaga o alvo na mira da Bia; a Clériga e o Pacto, fora da vista, não chegam', async ({ page: mestre, browser, baseURL }) => {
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

  // O mestre põe as duas criadas pelo catálogo dele: a Névoa no Brakka (à vista da Bia) e o Pacto na Clériga (atrás da parede).
  await porSelo(mestre, BRAKKA, NEVOA)
  await porSelo(mestre, CLERIGA, PACTO)

  // A vez da Rosa: a mira da Bia apaga o Brakka com o motivo da Névoa; a Clériga nem entra.
  await vezDe(mestre, ROSA)
  await jogadora.getByRole('list', { name: `Ações de ${ROSA}` }).getByRole('button', { name: /^Habilidades/ }).click({ timeout: ESPERA })
  await jogadora.getByRole('button', { name: /^Tiro Certeiro/ }).first().click()
  const mostrarTodos = jogadora.getByRole('button', { name: /^Mostrar todos/ })
  if ((await mostrarTodos.count()) > 0) await mostrarTodos.click()
  await expect(jogadora.getByRole('checkbox', { name: new RegExp(BRAKKA) }), 'a Névoa do Brakka não deixa mirá-lo').toBeDisabled({ timeout: ESPERA })
  await expect(jogadora.getByText(`${NEVOA}: não pode ser alvo de golpe`).first()).toBeVisible()
  await expect(jogadora.getByRole('checkbox', { name: new RegExp(CLERIGA) }), 'a Clériga está atrás da parede').toHaveCount(0)
  expect(await jogadora.content(), 'o Pacto da Clériga, fora da vista, não chega à tela da Bia').not.toContain(PACTO)
  await jogadora.screenshot({ path: `${PROVAS}/LC2i-01-bia-mira-nevoa-criada-1280.png` })
})
