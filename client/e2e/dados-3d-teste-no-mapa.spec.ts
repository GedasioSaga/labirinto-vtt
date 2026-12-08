// JORNADA SÓ POR CLIQUES DA C2 DOS DADOS 3D (docs/design/dados-3d/PLANO.md, seção C2; lacunas (2) e (3) do auditor da
// fila wf_ef301e68-d09). O bug do dono de 07/12: o teste contra CD dizia "Esquivou". A E10 provou a Marca só na Arena; esta
// jornada prova, no MAPA DO MESTRE (BatalhaDoMestre) e, ao mesmo tempo, na tela da jogadora da LAN (BatalhaDoJogador),
// cada teste contra CD na mesa 3D com a palavra dele, nunca "Esquivou". Dois jogadores na LAN: a Bia joga o Grumete e o
// Caio o Vincent G. (a ficha de jogador só se joga na tela do dono, e cada jogador tem um token):
//   1) a Carcereira (o mestre, pela Mesa da batalha) prende o Grumete com o Grilhão: o Grumete rola Resistência contra o
//      Impacto com teste (origem 'selo') e resiste: "Resistiu";
//   2) o Caio atira com o Vincent G. no Marinheiro, que não reage, e clica o teste da Marca: "Marcado";
//   3) na vez do Grumete, a Bia clica "Rolar Força" do "Tentar sair" do Amarrado (CD 5): "Saiu";
//   4) o mestre passa a vez do Grumete e o Preso testa no fim da vez (Força CD 30): "Não saiu";
//   5) na rodada 2, o Lamaçal Fundo nasce com o Vincent G. e o Grumete dentro: os DOIS testes numa mesa só (o lote),
//      "Não resistiu" duas vezes.
// Em cada um, na tela do mestre e na da Bia: a caixa assenta na mesa 3D com a face de cima igual ao d20 da conta, a palavra
// certa, o anúncio do leitor de tela (a região viva) com a palavra, e nenhum hexágono da reação nem "Esquivou" na página.
// Correções 2: e cada tela toca o som 'dado' UMA vez por efeito 'teste' (também a zona, com 2 testes numa mesa).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, a Bia é o
// `player.html` inteiro noutro contexto, só o transporte Rust é falso. O d20 do mestre (o host rola tudo) fixo em 15
// (`fixarOD20`). Nenhum setState nem store, e nada do app é trocado: clique e o que cada tela mostra. Duas leituras na
// página, só de leitura: a caixa é lida no instante em que a mesa assenta (a vigia do `verOTeste`: o modo curto a deixa
// assentada ~320 ms) e o som é contado pelas fontes de áudio que começam (helpers/somDoDado.ts, como a
// task-sons-do-mestre). Fichas inventadas (helpers/testesNaMesa.ts e as de treino), nunca as do dono.
//
// COMO RODAR (client/): o Vite de dev sem HMR numa porta livre e o teste reaproveitando o servidor, no Edge:
//   LAB_PORTA=1730 npx vite --config ../tmp/rel-sobras/vite-sem-hmr.config.ts
//   LAB_PORTA=1730 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/dados-3d-teste-no-mapa.spec.ts --workers=1 --trace=off --reporter=line
// Prints (até 4, só layout) com LAB_PRINTS=../docs/design/dados-3d/provas.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { MARINHEIRO, VINCENT } from '../src/lib/treino/fichasDeTreino.testkit'
import type { Personagem } from '../src/lib/personagem'
import type { MapData, Token } from '../src/types/map'
import { fixarOD20 } from './helpers/arenaDosDados'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { contarOsSons, dadosTocados, FOLGA_DO_SOM_MS } from './helpers/somDoDado'
import { CARCEREIRA, carcereira, D20_DOS_TESTES, GRILHAO, LAMACAL, verOTeste } from './helpers/testesNaMesa'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = process.env.LAB_PRINTS ?? ''
const CODIGO = 'TESTE3'
const BIA = 'Bia'
const CAIO = 'Caio'
const AVENTURA = 'TESTE-CLAUDE Testes na mesa'
const ID_CENA = 'scene_testes'
const CHAVE_DO_MAPA = 'map_testes'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const VINCENT_G = 'Vincent G.'
const MARINHEIRO_NOME = 'Marinheiro'
const GRUMETE = 'Grumete'

/** A ficha da Bia: Agilidade 20, age por último (a Carcereira 60, o Vincent 35, o Marinheiro 30). */
const DO_GRUMETE: Personagem = { ...ficha(GRUMETE, { forca: 20, agilidade: 20, resistencia: 20, espirito: 20 }, { hp: 900, sp: 100, escudo: 0 }, {}), tipo: 'jogador' }
const DA_CARCEREIRA = carcereira({ tipo: 'npc', amarrado: true, alcance: 1 })

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // Numa fila: o Marinheiro colado no Vincent (o tiro), o Vincent e o Grumete colados na Carcereira (o Grilhão e o raio
    // 2 do Lamaçal), o Marinheiro fora do raio dela.
    tokens: [
      token('tok-marinheiro', MARINHEIRO.id, MARINHEIRO_NOME, 3, 5, '#c0392b'),
      token('tok-vincent', VINCENT.id, VINCENT_G, 5, 5, '#2e86de'),
      token('tok-carcereira', DA_CARCEREIRA.id, CARCEREIRA, 6, 5, '#8e44ad'),
      token('tok-grumete', DO_GRUMETE.id, GRUMETE, 7, 5, '#3cff00'),
    ],
  }
}

function disco(): Record<string, string> {
  const personagens = [VINCENT, MARINHEIRO, DA_CARCEREIRA, DO_GRUMETE]
  const aventura = { version: 1, id: 'adv_testes', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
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

/**
 * O mestre usa o golpe pela Mesa da batalha, como no mapa de verdade (lab-l8g-armadilha-pela-mesa.spec.ts): marca o golpe
 * e os alvos e lança. O golpe de área a Mesa manda para o menu no mapa ("Usar pelo menu no mapa"), onde a mira marca os
 * alvos e o Enter lança.
 */
async function usar(mestre: Page, quem: string, golpe: string, alvos: readonly string[]): Promise<void> {
  const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  await mesa.getByRole('radio', { name: new RegExp(`^${golpe}`) }).check()
  const peloMapa = mesa.getByRole('button', { name: 'Usar pelo menu no mapa' })
  if (await peloMapa.isVisible()) {
    await peloMapa.click()
    await mestre.getByRole('list', { name: `Ações de ${quem}` }).getByRole('button', { name: /^Habilidades/ }).click()
    await mestre.getByRole('button', { name: new RegExp(`^${golpe}`) }).first().click()
    for (const alvo of alvos) {
      const caixa = mestre.getByRole('checkbox', { name: new RegExp(alvo) })
      if (!(await caixa.isChecked())) await caixa.check()
    }
    await mestre.getByRole('button', { name: /Enter/ }).click()
    return
  }
  for (const alvo of alvos) {
    const escolha = mesa.locator('.mb-op--alvo').filter({ hasText: alvo }).locator('input')
    if (!(await escolha.isChecked())) await escolha.check()
  }
  await mesa.locator('.mb-bt--golpe').click()
}

/** Quantos 'dado' do combate cada tela já tocou (helpers/somDoDado.ts). */
interface DadosTocados {
  mestre: number
  /**
   * `null` = não se conta: a Bia ainda não tocou na tela depois de entrar. O áudio só destrava num gesto, e o
   * `player.html` só escuta o gesto depois do Entrar (`instalarSonsDoJogador`, com a sessão). O 1º gesto dela é o
   * "Rolar Força" do passo 3.
   */
  bia: number | null
}

async function dadosNasDuasTelas(mestre: Page, bia: Page, contaABia = true): Promise<DadosTocados> {
  const [doMestre, daBia] = await Promise.all([dadosTocados(mestre), contaABia ? dadosTocados(bia) : Promise.resolve(null)])
  return { mestre: doMestre, bia: daBia }
}

/** Espera as duas telas até o fim e, se alguma caiu, diz cada uma (o `Promise.all` só contava o 1º erro). */
async function nasDuas(telas: readonly [Promise<void>, Promise<void>]): Promise<void> {
  const fim = await Promise.allSettled(telas)
  const erros = fim.flatMap((tela) => (tela.status === 'rejected' ? [tela.reason instanceof Error ? tela.reason.message : String(tela.reason)] : []))
  if (erros.length > 0) throw new Error(erros.join('\n\n'))
}

/** A caixa sai e, passada a folga de um som atrasado, a tela tocou o 'dado' UMA vez para este efeito 'teste'. */
async function umDado(page: Page, quem: string, origem: string, antes: number): Promise<void> {
  await expect(page.locator(`.dados3d-teste[data-origem="${origem}"]`), `${quem}: a caixa do teste '${origem}' sai`).toHaveCount(0, { timeout: ESPERA })
  await page.waitForTimeout(FOLGA_DO_SOM_MS)
  expect((await dadosTocados(page)) - antes, `${quem}: o teste '${origem}' toca o 'dado' uma vez`).toBe(1)
}

/**
 * O mesmo teste nas duas telas, ao mesmo tempo (a caixa fica ~1 s: olhar uma depois da outra perderia a segunda), e o som:
 * `antes` é quantos 'dado' cada tela tinha tocado antes do clique que leva ao teste.
 */
async function nasDuasTelas(mestre: Page, bia: Page, origem: string, palavras: readonly string[], antes: DadosTocados, prints: { mestre?: string; bia?: string } = {}): Promise<void> {
  const caminho = (nome: string | undefined): string => (PROVAS === '' || nome === undefined ? '' : `${PROVAS}/${nome}`)
  await nasDuas([verOTeste(mestre, 'o mestre', origem, palavras, caminho(prints.mestre)), verOTeste(bia, 'a Bia', origem, palavras, caminho(prints.bia))])
  await nasDuas([umDado(mestre, 'o mestre', origem, antes.mestre), antes.bia === null ? Promise.resolve() : umDado(bia, 'a Bia', origem, antes.bia)])
}

test('C2: no mapa do mestre e na tela da Bia, o selo, a Marca, o Tentar sair, o fim da vez e a zona com 2 testes rolam na mesa 3D com a palavra do teste', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await fixarOD20(mestre, D20_DOS_TESTES)
  await contarOsSons(mestre)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA, antesDeAbrir: contarOsSons })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  // A Bia joga o Grumete e o Caio, o Vincent G. (de tipo jogador, o mestre não age por eles: "joga na tela própria").
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA })
  caio.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(CAIO)
  await mestreAtribui(mestre, BIA, GRUMETE)
  await mestreAtribui(mestre, CAIO, VINCENT_G)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com \d/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  // 1) O Grilhão no Grumete: o Impacto com teste (Resistência CD 5), e ele resiste.
  await vezDe(mestre, CARCEREIRA)
  const antesDoSelo = await dadosNasDuasTelas(mestre, bia, false)
  await usar(mestre, CARCEREIRA, GRILHAO, [GRUMETE])
  await nasDuasTelas(mestre, bia, 'selo', ['Resistiu'], antesDoSelo)

  // 2) A Marca: na tela dele, o Caio atira com o Vincent no Marinheiro; o mestre responde que ele não reage; o Caio rola
  //    a Percepção do lembrete da Marca (15 + o modificador dele contra a CD 15). O mestre e a Bia veem o teste.
  await vezDe(mestre, VINCENT_G)
  await caio.bringToFront()
  await caio.getByRole('list', { name: `Ações de ${VINCENT_G}` }).getByRole('button', { name: /^Atacar/ }).click()
  const arma = caio.getByRole('button', { name: /^Rosa Fúnebre/ }).first()
  if (await arma.isVisible()) await arma.click()
  const alvo = caio.getByRole('checkbox', { name: new RegExp(MARINHEIRO_NOME) })
  if (!(await alvo.isChecked())) await alvo.check()
  await caio.getByRole('button', { name: /Enter/ }).click()
  await mestre.getByRole('button', { name: /^Não reagir/ }).first().click()
  const lembrete = caio.locator('.bt-lembrete--marca').filter({ hasText: `Marcar ${MARINHEIRO_NOME}?` })
  const antesDaMarca = await dadosNasDuasTelas(mestre, bia, false)
  await lembrete.getByRole('button', { name: /^Teste de Percepção/ }).click()
  await nasDuasTelas(mestre, bia, 'marca', ['Marcado'], antesDaMarca)

  // 3) Na vez do Grumete, o "Tentar sair" do Amarrado na tira da Bia: ela rola a Força (CD 5), e ele sai.
  await vezDe(mestre, GRUMETE)
  await bia.bringToFront()
  const antesDoSair = await dadosNasDuasTelas(mestre, bia)
  await bia.getByRole('button', { name: /^Rolar Força/ }).first().click()
  await nasDuasTelas(mestre, bia, 'sairDoSelo', ['Saiu'], antesDoSair, { bia: 'C2-01-jogadora-tentar-sair-saiu-1280.png' })

  // 4) O mestre passa a vez do Grumete: o Preso testa no fim da vez (Força CD 30), e ele não sai.
  const antesDoFim = await dadosNasDuasTelas(mestre, bia)
  await mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' }).click()
  await nasDuasTelas(mestre, bia, 'fimDaVez', ['Não saiu'], antesDoFim)

  // 5) Rodada 2: o Lamaçal Fundo nasce com o Vincent e o Grumete dentro: os dois testes de Espírito numa mesa só, e um
  //    'dado' só (um efeito 'teste').
  await vezDe(mestre, CARCEREIRA)
  const antesDaZona = await dadosNasDuasTelas(mestre, bia)
  await usar(mestre, CARCEREIRA, LAMACAL, [VINCENT_G, GRUMETE])
  await nasDuasTelas(mestre, bia, 'zona', ['Não resistiu', 'Não resistiu'], antesDaZona, { mestre: 'C2-02-mestre-zona-dois-testes-numa-mesa-1280.png' })
})
