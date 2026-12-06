// JORNADA SÓ POR CLIQUES, rodada 2 das transformações, Conserto 2 (docs/design/transformacoes/PLANO.md, "Rodada 2: bugs
// consertados", rede-1). A Bia joga o Kael pela LAN. Na vez dele, ela liga a Brasa ("não deixa desligar antes do fim da
// batalha") pelo menu da batalha. Depois abre a ficha do Kael, aba Transformações: o botão "Ativar Brasa" do cartão NÃO
// pode estar lá (na batalha, a forma liga e desliga só pelo menu, e o host recusa o pedido da ficha); o cartão diz "Ativa".
// Antes do conserto, o botão estava lá e desligava a Brasa travada pela ficha.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora é o
// `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate, dispatchEvent nem
// store: clique, tecla e texto.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1466 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-forma-pela-ficha.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { formaMontada, kaelDragao, rosa } from '../src/lib/laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../src/lib/personagem'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const KAEL = 'Kael'
const AVENTURA = 'TESTE-CLAUDE Forma pela ficha'
const ID_CENA = 'scene_forma_ficha'
const CHAVE_DO_MAPA = 'map_forma_ficha'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/transformacoes/provas'

/** O Kael Dragão do laboratório como ficha de jogador "Kael", só com as formas pedidas, sem o Sopro (pede o Fogo 1). */
function kaelCom(formas: CartaoDaFicha[]): Personagem {
  const dragao = kaelDragao.ficha
  const abas = Object.fromEntries(Object.entries(dragao.abas).map(([aba, cartoes]) => [aba, cartoes.filter((cartao) => cartao.nome !== 'Sopro')]))
  return { ...dragao, nome: KAEL, tipo: 'jogador', abas: { ...abas, transformacoes: formas }, cartoesAtivos: [] }
}

function mapa(kael: Personagem): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const doKael: Token = { id: 'tok-kael', characterId: kael.id, name: KAEL, x: 5 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  const daRosa: Token = { id: 'tok-rosa', characterId: rosa.ficha.id, name: 'Rosa', x: 9 * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color: '#c0392b' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [doKael, daRosa],
  }
}

function disco(kael: Personagem): Record<string, string> {
  const doMestre = { ...rosa.ficha, tipo: 'npc' }
  const aventura = { version: 1, id: 'adv_forma_ficha', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [kael, doMestre], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(kael)),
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
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

test('na batalha, a Brasa ligada pelo menu não tem o botão "Ativar" na ficha da Bia: o cartão só diz "Ativa"', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const kael = kaelCom([formaMontada('Brasa', kaelDragao.ficha, { travada: true })])
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(kael), aventura: AVENTURA, codigo: 'FICHA2', guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, KAEL)

  // O mestre começa a batalha com as duas fichas do mapa e passa até a vez do Kael.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  await vezDe(mestre, KAEL)

  // A Bia liga a Brasa pelo menu da batalha.
  const acoes = jogadora.getByRole('list', { name: `Ações de ${KAEL}` })
  await expect(acoes).toBeVisible({ timeout: ESPERA })
  await acoes.getByRole('button', { name: /^Transformação/ }).click()
  await jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: /^Brasa/ }).click()
  const painel = jogadora.getByRole('form', { name: 'Brasa' })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden({ timeout: ESPERA })

  // A ficha do Kael, aba Transformações: sem o botão da ficha, com o "Ativa".
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('tab', { name: /^Transformações/ }).click()
  const cartao = jogadora.locator('.lb-cartao').filter({ hasText: 'Brasa' }).first()
  await expect(cartao).toBeVisible({ timeout: ESPERA })
  await expect(cartao.getByText('Ativa', { exact: true }), 'a Brasa ligada pelo menu deveria aparecer como "Ativa" na ficha').toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByRole('button', { name: 'Ativar Brasa' }), 'na batalha, o botão da ficha não deveria ligar nem desligar a forma').toHaveCount(0)
  await jogadora.screenshot({ path: `${PROVAS}/R2-rede1-ficha-da-bia-sem-o-botao-da-forma-na-batalha-1280.png` })
})
