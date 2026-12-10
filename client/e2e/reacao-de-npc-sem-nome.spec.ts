// JORNADA SÓ POR CLIQUES do bug da sessão de 09/12/2026 (v0.6.33, "não ta aparecendo para o jogador fazer reação"): o
// NPC com "Nome para os jogadores: nenhum" (`publicName: null`) ataca a ficha da jogadora pela Mesa da batalha. O mestre
// via "Esperando ... reagir", e a caixa REAÇÃO não abria na tela dela: a tela dela tem o NPC com o nome vazio, o golpe ia
// no fio com `atacante: ''`, e o leitor (`lerReacao`, net/protocoloDaBatalha.ts) recusava o estado inteiro.
//
// COMO PROVA: clique e o que a tela escreve. Nenhum setState, evaluate de store nem store direto. O mestre é o app
// inteiro com o disco de mentira; a jogadora é o `player.html` inteiro noutro contexto (helpers/lanDeMentira.ts).
//
// VERMELHO: com o lib/batalha/vistaDoJogador.ts de antes (o `?? ATACANTE_FORA_DA_VISTA` deixava o nome vazio passar).
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/reacao-de-npc-sem-nome.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { bastiao } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(fecharAsJogadoras)

/** Onde a jornada guarda os prints de layout: só com LAB_PRINTS (sem ele, quem roda não suja nada). */
const PROVAS = process.env.LAB_PRINTS ?? ''
const ESPERA = 10_000
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const CODIGO = 'SEMNOM'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Reação de NPC sem nome'
const ID_CENA = 'scene_sem_nome'
const CHAVE_DO_MAPA = 'map_sem_nome'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const IRIS = 'Iris'
const BASTIAO = bastiao.ficha.nome

const IRIS_FICHA = { ...ficha(IRIS, { forca: 30, agilidade: 30, resistencia: 30 }, { hp: 900, sp: 200, escudo: 0 }, {}), tipo: 'jogador' }

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // O Bastião colado na Iris, com o nome escondido dos jogadores (o "Nenhum" do painel da ficha).
    tokens: [token('tok-iris', IRIS_FICHA.id, IRIS, 5, '#3cff00'), { ...token('tok-bastiao', bastiao.ficha.id, BASTIAO, 6, '#c0392b'), publicName: null }],
  }
}

function disco(): Record<string, string> {
  const personagens = [IRIS_FICHA, { ...bastiao.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_sem_nome', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('o NPC de nome escondido ataca pela Mesa, e a caixa Reação abre na tela da jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, IRIS)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const mesaDaBatalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await expect(mesaDaBatalha).toBeVisible()

  await vezDe(mestre, BASTIAO)
  await mesaDaBatalha.getByRole('radio', { name: /^Golpe de Escudo/ }).check()
  const naIris = mesaDaBatalha.getByRole('group', { name: /^Alvo/ }).getByRole('radio', { name: new RegExp(IRIS) })
  if ((await naIris.count()) > 0) await naIris.check()
  await mesaDaBatalha.getByRole('button', { name: /^Lançar Golpe de Escudo/ }).click()
  await expect(mestre.getByText(new RegExp(`Esperando ${IRIS} reagir`)).first(), 'o mestre espera a reação da Iris').toBeVisible({ timeout: ESPERA })

  // A tela da Bia: a caixa Reação abre sozinha, com o golpe e o Rolar 1d20, sem dizer o nome escondido.
  const reacao = bia.getByRole('dialog', { name: 'Reação' })
  await expect(reacao, 'a caixa Reação deveria abrir na tela da jogadora').toBeVisible({ timeout: ESPERA })
  await expect(reacao).toContainText('Golpe de Escudo')
  await expect(reacao).not.toContainText(BASTIAO)
  await expect(reacao.getByRole('button', { name: /Rolar 1d20/ })).toBeVisible()
  if (PROVAS !== '') await bia.screenshot({ path: `${PROVAS}/reacao-de-npc-sem-nome-jogadora-1280.png` })
})
