// JORNADA SÓ POR CLIQUES DA L8d pela LAN (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8,
// "Ficou da L8b" (c)): a Bia joga a Lyra da Runa e o Caio joga o Bastião, pela LAN. Na 1ª vez da Lyra, a Bia põe a Runa
// Explosiva (à vista) no chão com a grade da mira: a tela dela e a do Caio pintam as 9 casas. Na 2ª vez, a Runa Oculta
// (escondida): a tela dela pinta as 18; a do Caio segue com as 9 (ele não vê a escondida, `armadilhasVistas` no recorte do
// host). O editor da armadilha fica na outra jornada da L8d (lab-l8d-editor-da-armadilha.spec.ts).
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro com o disco de mentira, as jogadoras são o
// `player.html` inteiro noutros contextos, e só o transporte Rust é falso. Nenhum setState, evaluate de store nem store
// direto: clique e o que a tela de cada uma escreve no elemento (`data-armadilhas`: as casas de armadilha pintadas; o
// canvas WebGL não se lê pelo DOM).
//
// VERMELHOS: (1) com a armadilha fora das dependências do repinte em player/PlayerView.tsx (como estava), o Caio ficava com
// '0' na Runa à vista (só a Bia, que mexeu na mira, repintava); (2) com `armadilhaVistaPor` (lib/batalha/zona.ts) deixando
// todos verem a escondida, o Caio vai a '18'.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8d-armadilha-pela-lan.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { bastiao, lyraDaRuna } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'RUNA01'
const BIA = 'Bia'
const CAIO = 'Caio'
const AVENTURA = 'TESTE-CLAUDE Armadilha escondida'
const ID_CENA = 'scene_runa'
const CHAVE_DO_MAPA = 'map_runa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const LYRA = 'Lyra da Runa'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
/** Quanto o Caio fica olhando a tela dele depois da Runa Oculta (o recorte cruza o fio bem antes disso). */
const OLHAR_MS = 3000
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** A grade "Onde cai" da mira vai `alcance + 1` casas para cada lado de quem usa (`EscolhaDoPonto.tsx`): a Runa tem alcance 6. */
const LADO_DA_GRADE = 7
/** Cada Runa é um raio 1 em volta da casa: 9 casas. */
const UMA_RUNA = '9'
const DUAS_RUNAS = '18'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, linha: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    // A Lyra e o Bastião a 10 casas: as Runas (3 casas à direita e 3 abaixo da Lyra) ficam longe dele.
    tokens: [token('tok-lyra', lyraDaRuna.ficha.id, LYRA, 2, 5, '#3cff00'), token('tok-bastiao', bastiao.ficha.id, 'Bastião', 12, 5, '#c0392b')],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ ...lyraDaRuna.ficha, tipo: 'jogador' }, { ...bastiao.ficha, tipo: 'jogador' }]
  const aventura = { version: 1, id: 'adv_runa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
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
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await passar.click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Na vez da Lyra, a Bia põe a `runa` na casa `linha` e `coluna` da grade da mira (o centro dela é a casa 7, 7). */
async function biaPoe(bia: Page, runa: RegExp, linha: number, coluna: number): Promise<void> {
  await bia.getByRole('list', { name: `Ações de ${LYRA}` }).getByRole('button', { name: /^Habilidades/ }).click({ timeout: ESPERA })
  await bia.getByRole('button', { name: runa }).first().click()
  const grade = bia.getByRole('grid', { name: 'Casas em volta de quem usa' })
  await grade.getByRole('row').nth(linha).getByRole('gridcell').nth(coluna).click()
  await expect(bia.getByText('Centro a 3 casas de quem usa.')).toBeVisible()
  await bia.getByRole('button', { name: /Enter/ }).click()
}

/** O Caio na vez do Bastião, com a janela dele na frente (a janela coberta pode segurar o quadro). */
async function caioNaVez(mestre: Page, caio: Page): Promise<Locator> {
  await vezDe(mestre, 'Bastião')
  await expect(caio.getByRole('list', { name: 'Ações de Bastião' })).toBeVisible({ timeout: ESPERA })
  await caio.bringToFront()
  return caio.locator('[data-armadilhas]').first()
}

test('a Runa à vista aparece na tela da Bia e na do Caio; a Oculta, só na da Bia', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  caio.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(CAIO)
  await mestreAtribui(mestre, BIA, LYRA)
  await mestreAtribui(mestre, CAIO, 'Bastião')

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  const telaDaBia = bia.locator('[data-armadilhas]').first()

  // 1) A Runa Explosiva (à vista) 3 casas à direita da Lyra: as 9 casas na tela da Bia e, na vez do Bastião, na do Caio.
  await vezDe(mestre, LYRA)
  await biaPoe(bia, /^Runa Explosiva/, LADO_DA_GRADE, LADO_DA_GRADE + 3)
  await expect(telaDaBia, 'a Bia deveria ver as 9 casas da Runa à vista').toHaveAttribute('data-armadilhas', UMA_RUNA, { timeout: ESPERA })
  const telaDoCaio = await caioNaVez(mestre, caio)
  await expect(telaDoCaio, 'o Caio deveria ver as 9 casas da Runa à vista').toHaveAttribute('data-armadilhas', UMA_RUNA, { timeout: ESPERA })

  // 2) A Runa Oculta (escondida) 3 casas abaixo da Lyra: a Bia vê as duas (18 casas); o Caio segue só com a à vista.
  await vezDe(mestre, LYRA)
  await bia.bringToFront()
  await biaPoe(bia, /^Runa Oculta/, LADO_DA_GRADE + 3, LADO_DA_GRADE)
  await expect(telaDaBia, 'a Bia deveria ver as 18 casas das duas Runas').toHaveAttribute('data-armadilhas', DUAS_RUNAS, { timeout: ESPERA })
  // O menu da vez recolhido (Esc, como a dica dele diz), para o print mostrar o chão.
  await bia.keyboard.press('Escape')
  await bia.waitForTimeout(800)
  await bia.screenshot({ path: `${PROVAS}/L8-07-bia-ve-a-runa-a-vista-e-a-oculta-pela-lan-1280.png` })
  await caioNaVez(mestre, caio)
  await caio.waitForTimeout(OLHAR_MS)
  await expect(telaDoCaio, 'o Caio não deveria ver a Runa Oculta da Lyra').toHaveAttribute('data-armadilhas', UMA_RUNA)
  await caio.keyboard.press('Escape')
  await caio.waitForTimeout(800)
  await caio.screenshot({ path: `${PROVAS}/L8-08-caio-ve-so-a-runa-a-vista-pela-lan-1280.png` })
})
