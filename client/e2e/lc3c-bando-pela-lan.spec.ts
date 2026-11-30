// JORNADA SÓ POR CLIQUES DA 6 DAS SOBRAS DO S0 (laboratório de mecânicas, L2; LC-3c, sobra (b) da LC-3b): a vez do
// bando pela LAN. A jogadora (player.html) tem o Kael do laboratório com a Armadura Viva "quem comanda: o dono" e
// "nasce colada"; na batalha que o mestre abre, ela invoca a Armadura pela tela dela e, na vez do bando, joga o
// painel do bando ali mesmo. Em 1280 x 800, com o Registro aberto: o cartaz do alvo fica acima do pé preso da mira
// (`alvoAcimaDoPe`) e o painel não passa por baixo do Registro; o Atacar do bando é medido pela jornada.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a jogadora
// é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem
// store direto: clique, tecla e texto.
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lc3c-bando-pela-lan.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { kael } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, servidorDeDev, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { alvoAcimaDoPe, painelLongeDoRegistro } from './helpers/painelDoBando'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'BANDO1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Bando'
const ID_CENA = 'scene_bando'
const CHAVE_DO_MAPA = 'map_bando'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const KAEL = 'Kael'
const NPC = 'Boneco'
const ID_NPC = 'p-boneco-bando'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

/** A Armadura Viva do laboratório com o que a L2 pôs no editor: a dona joga a vez do bando e a Armadura nasce colada. */
const ARMADURA_VIVA = {
  id: 'lab_tec_armadura_viva',
  nome: 'Armadura Viva',
  campos: {},
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: {
    versao: 10,
    acao: 'simples',
    custos: [],
    alvo: { quem: 'escolha', forma: { tipo: 'um' } },
    teste: { tipo: 'reacao' },
    pecas: [{ tipo: 'invocacao', nome: 'Armadura', vida: 150, dano: 40, casas: 2, max: 2, concentracao: 0, ultra: false, carga: 3, comanda: 'dono', nasce: 'colado' }],
  },
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-kael', kael.ficha.id, KAEL, 5, '#3cff00'), token('tok-boneco', ID_NPC, NPC, 8, '#c0392b')],
  }
}

function disco(): Record<string, string> {
  const daBia = { ...kael.ficha, tipo: 'jogador', abas: { ...kael.ficha.abas, habilidades: [ARMADURA_VIVA] } }
  // Agilidade 5: a vez do Boneco vem depois da do Kael.
  const boneco = { id: ID_NPC, tipo: 'npc', nome: NPC, atributos: { forca: 10, agilidade: 5, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }, recursos: { hp: 500, sp: 0 }, maximos: { hp: 500, sp: 0 } }
  const aventura = { version: 1, id: 'adv_bando', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [daBia, boneco], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

/** Passa a vez pela Mesa da batalha do mestre até `pronto` aparecer na tela da jogadora. */
async function passarAte(mestre: Page, pronto: Locator): Promise<void> {
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let vezes = 0; vezes < 4; vezes += 1) {
    // `waitFor` e não `isVisible`: o painel entra depois da faixa "Vez de" (o `isVisible` não espera e passava a vez do bando).
    if (await pronto.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) return
    await passar.click()
  }
  await expect(pronto).toBeVisible({ timeout: ESPERA })
}

test('a jogadora invoca a Armadura pela LAN e joga a vez do bando: o alvo fica acima do pé e o painel longe do Registro, em 1280 x 800', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, KAEL)

  // O mestre abre a batalha; a vez do Kael chega na tela dela.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  const menuDela = jogadora.getByRole('list', { name: `Ações de ${KAEL}` })
  await passarAte(mestre, menuDela)

  // Ela invoca pela tela dela: a Armadura nasce colada no Kael.
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await jogadora.getByRole('button', { name: /^Armadura Viva/ }).first().click()
  await jogadora.getByRole('button', { name: /^Invocar/ }).click()
  // O bando entra na faixa da ordem do mestre (a carta dele, com o membro).
  await expect(mestre.locator('.bt-carta[data-bando="sim"] .bt-carta__membro-nome')).toHaveCount(1, { timeout: ESPERA })

  // A vez do bando: o painel do bando na tela dela (quem comanda: o dono), sem o Dar dano do mestre.
  const bando = jogadora.locator('.pp-batalha-menu').getByRole('region', { name: /^Vez de / })
  await passarAte(mestre, bando)
  await expect(bando.getByRole('button', { name: 'Dar dano' })).toHaveCount(0)
  // A faixa "Vez de Bando de Kael" passa primeiro (os efeitos cobrem a tela).
  await expect(jogadora.locator('.pp-batalha-efeitos[data-pulavel="sim"]')).toHaveCount(0)
  const botaoDoRegistro = jogadora.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')

  // Medido antes de marcar: o "check" rola o painel até o alvo e esconderia o defeito.
  await alvoAcimaDoPe(bando, NPC)
  await painelLongeDoRegistro(jogadora, bando)
  await expect.soft(bando.getByRole('button', { name: /^Atacar/ }), 'o Atacar do bando deveria estar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await expect.soft(bando.getByRole('button', { name: 'Encerrar vez' }), 'o Encerrar vez do bando deveria estar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await jogadora.screenshot({ path: `${PROVAS}/LC3c-03-bando-pela-lan-1280.png` })
  const alvo = bando.getByRole('checkbox', { name: new RegExp(NPC) })
  if (!(await alvo.isChecked())) await alvo.check()
  const atacar = await medir(jogadora, 'bando pela LAN: Atacar', () => bando.getByRole('button', { name: /^Atacar/ }).click())
  if (!(await servidorDeDev(jogadora))) expect(atacar.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
})
