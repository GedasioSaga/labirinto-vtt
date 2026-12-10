// BUG DO DONO NA 0.6.33 (sessão ao vivo de 09/12/2026, literal): "porque não ta aparecendo a parte azul [...] o jogador
// não consegue, quando eu começo uma batalha fica essa parte dourada envolta mas não a parte azul." / "quando a pessoa se
// mexe o range diminui e o quadrado de outro tambem." / "É só no site que isso acontece na hora da sessão." / "quando se
// move desaparece". A mesa como a do dono, com dados INVENTADOS: grade de 64, fichas de tamanho quebrado fora do meio da
// casa, a arma de fogo do jogador com o Alcance posto no Acervo DEPOIS de a ficha do mapa ter ganhado o item (a cópia da
// mochila no boneco ainda sem o Alcance, só a regra diferente da vaga da ficha).
//
// O QUE PROVA, só por clique e arrasto (o que as telas escrevem no elemento do mapa: `data-alcance-do-golpe` =
// miras:casas:anima, `data-alcance-de-andar` = as casas douradas; e o pixel azul na foto da tela do jogador):
//   1. A mira da arma no SITE acende as 5 casas azuis (e o mestre vê as mesmas); com elas, o dourado sai.
//      VERMELHO (vite servindo o espelho.ts de antes do 32e654cec): "Sem alcance definido: nada acende no mapa.", 0 casas
//      azuis no site e no mestre, e o dourado fica em volta da ficha (os prints do dono).
//   2. O dourado é ATÉ ONDE DÁ PARA ANDAR NESTA VEZ (Mov da regra menos o andado): encolhe a cada passo e some quando o
//      Mov acaba ("MOV 3/2" no print do dono); a ficha do outro não muda. As casas azuis NÃO mudam com o passo: a mira
//      aberta de novo acende as mesmas 5, da casa nova.
//
// COMO RODAR (vite sem HMR na porta própria, já de pé; o Edge da máquina):
//   LAB_PORTA=1783 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/alcance-no-site-ao-andar.spec.ts --workers=1 --trace=off --reporter=line
// Prints (só layout, dados inventados): ALC_PROVAS=../docs/design/batalha/alcance-no-site
import { test, expect, type Page } from '@playwright/test'
import { brakka, cleriga, kaelDragao, rosa } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ALC001'
const BIA = 'Bia'
const IVO = 'Ivo'
const LIA = 'Lia'
const AVENTURA = 'TESTE-CLAUDE Alcance no site'
const ID_CENA = 'scene_alcance_site'
const CHAVE_DO_MAPA = 'map_alcance_site'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 64
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PROVAS = process.env.ALC_PROVAS ?? ''

const ARMA_ID = 'item_pistola_teste'
const BALA_ID = 'item_bala_teste'
const ATAQUE = { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }
const ALCANCE = { tipo: 'linha', ate: 5 } as const

/** A vaga da arma; `comAlcance` = a regra nova (a do Acervo, na ficha), sem = a cópia velha do boneco. */
function pistola(comAlcance: boolean): CarriedItem {
  return {
    id: 'vaga_pistola_teste',
    nome: 'Pistola Teste',
    itemId: ARMA_ID,
    categoria: 'Arma',
    tipo: 'fogo',
    equipado: true,
    municoes: [{ itemId: BALA_ID, nome: 'Bala Teste' }],
    pente: { balaId: BALA_ID, n: 7 },
    regra: { ataque: comAlcance ? { ...ATAQUE, alcance: ALCANCE } : ATAQUE, pente: { capacidade: 10, aceita: [BALA_ID] } },
  }
}
const BALA: CarriedItem = { id: 'vaga_bala_teste', nome: 'Bala Teste', itemId: BALA_ID, tipo: 'municao', quantidade: 12, empilhavel: true, regra: { bala: { modo: 'soma', valor: 0 } } }

const ivo = { ...rosa.ficha, id: 'pers_ivo_teste', nome: IVO, tipo: 'jogador' as const, mochila: [pistola(true), BALA] }
const lia = { ...kaelDragao.ficha, id: 'pers_lia_teste', nome: LIA, tipo: 'jogador' as const }

/** A ficha no ponto (em casas, fracionário) e de tamanho quebrado, como as do dono. */
function ficha(id: string, characterId: string, name: string, col: number, row: number, size: number, color: string, mochila?: CarriedItem[]): Token {
  return { id, characterId, name, x: col * GRADE, y: row * GRADE, size, image: null, color, ...(mochila === undefined ? {} : { mochila }) }
}

/** O Ivo na casa 5,5 (fora do meio dela); a Lia ao lado; os dois NPCs a leste. */
function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 20, 12, GRADE)
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 10 * GRADE, cy: 6 * GRADE, w: 20 * GRADE - 20, h: 12 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [
      // O boneco do Ivo com a cópia VELHA da pistola (sem o Alcance), o resto da mochila igual à ficha.
      ficha('tok-ivo', ivo.id, IVO, 5.8, 5.72, 0.573, '#3cff00', [pistola(false), BALA]),
      ficha('tok-lia', lia.id, LIA, 4.23, 6.16, 0.567, '#3c8cff'),
      ficha('tok-brakka', brakka.ficha.id, 'Brakka', 9.5, 5.5, 1, '#c0392b'),
      ficha('tok-cleriga', cleriga.ficha.id, 'Clériga', 10.6, 5.3, 0.889, '#8e44ad'),
    ],
  }
}

function disco(): Record<string, string> {
  const personagens = [ivo, lia, { ...brakka.ficha, tipo: 'npc' }, { ...cleriga.ficha, tipo: 'npc' }]
  const aventura = { version: 1, id: 'adv_alcance_site', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const itens = [
    { id: ARMA_ID, nome: 'Pistola Teste', categoria: 'Arma', preco: null, empilhavel: false, municoes: [BALA_ID], tipo: 'fogo', ataque: { ...ATAQUE, alcance: ALCANCE }, pente: { capacidade: 10, aceita: [BALA_ID], recarga: { acao: 'Ação Simples', rodadas: 1 } } },
    { id: BALA_ID, nome: 'Bala Teste', categoria: 'Munição', preco: null, empilhavel: true, tipo: 'municao', bala: { modo: 'soma', valor: 0 } },
  ]
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 6, categorias: [], pastas: [], itens }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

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

/** As casas azuis que o chão desenha (miras:casas:anima). */
const golpe = (page: Page) => page.locator('[data-alcance-do-golpe]').first()
/** As casas douradas ("col,row" por espaço; vazio = nenhuma). */
const andar = (page: Page) => page.locator('canvas[data-alcance-de-andar]').first()
const quantasCasas = (texto: string | null) => (texto === null || texto === '' ? 0 : texto.split(' ').length)

/** O ponto da tela de um ponto do mapa (em casas), pela câmera que o mapa publica. */
async function naTela(page: Page, col: number, row: number): Promise<{ x: number; y: number }> {
  const canvas = page.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x: caixa.x + x + col * GRADE * escala, y: caixa.y + y + row * GRADE * escala }
}

/** Arrasta a ficha como gente: aperta, segura, anda em passos e solta. */
async function arrastar(page: Page, de: { col: number; row: number }, para: { col: number; row: number }): Promise<void> {
  // A câmera desliza ao fechar a mira: espera ela parar antes de apertar a ficha.
  const camera = page.locator('canvas[data-camera]').first()
  let antes = ''
  await expect
    .poll(async () => {
      const agora = (await camera.getAttribute('data-camera')) ?? ''
      const parada = agora === antes
      antes = agora
      return parada
    }, { intervals: [300], timeout: ESPERA })
    .toBe(true)
  const inicio = await naTela(page, de.col, de.row)
  const fim = await naTela(page, para.col, para.row)
  await page.mouse.move(inicio.x, inicio.y)
  await page.mouse.down()
  await page.waitForTimeout(250)
  await page.mouse.move(fim.x, fim.y, { steps: 12 })
  await page.waitForTimeout(250)
  await page.mouse.up()
}

/** A cor média de um quadrado de 7 px no meio da casa, na foto da tela (decodificada pelo navegador). */
async function corDaCasa(page: Page, col: number, row: number): Promise<{ r: number; g: number; b: number }> {
  const ponto = await naTela(page, col + 0.5, row + 0.5)
  const png = await page.screenshot()
  return page.evaluate(
    async ({ b64, cx, cy }) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = document.createElement('canvas')
      c.width = bmp.width
      c.height = bmp.height
      const ctx = c.getContext('2d')
      if (ctx === null) throw new Error('sem 2d')
      ctx.drawImage(bmp, 0, 0)
      const d = ctx.getImageData(Math.round(cx) - 3, Math.round(cy) - 3, 7, 7).data
      let r = 0
      let g = 0
      let b = 0
      for (let i = 0; i < d.length; i += 4) {
        r += d[i]
        g += d[i + 1]
        b += d[i + 2]
      }
      const n = d.length / 4
      return { r: r / n, g: g / n, b: b / n }
    },
    { b64: png.toString('base64'), cx: ponto.x, cy: ponto.y },
  )
}
const azul = (cor: { r: number; g: number; b: number }) => cor.b > cor.r + 30 && cor.b > cor.g + 10

test('a arma de fogo do Ivo acende as casas azuis no site; o dourado encolhe ao andar e as azuis ficam', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, IVO)

  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 4/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()
  await vezDe(mestre, IVO)
  const acoes = jogadora.getByRole('list', { name: `Ações de ${IVO}` })
  await expect(acoes).toBeVisible({ timeout: ESPERA })
  const cabeca = jogadora.getByText(/^Mov \d+\/\d+$/i).first()
  await expect(cabeca).toHaveText(/0\/2/i)
  // Mov 2: o dourado é o quadrado de 5x5 em volta da casa do Ivo.
  await expect.poll(async () => quantasCasas(await andar(jogadora).getAttribute('data-alcance-de-andar')), { timeout: ESPERA }).toBe(25)
  if (PROVAS !== '') await jogadora.screenshot({ path: `${PROVAS}/01-site-vez-do-ivo-dourado.png` })

  const mira = jogadora.locator('form.bt-mira')
  const abrirAMira = async () => {
    await acoes.getByRole('button', { name: /^Atacar/ }).click({ timeout: ESPERA })
    await jogadora.getByRole('button', { name: /^Pistola Teste/ }).first().click()
    await expect(mira).toBeVisible({ timeout: ESPERA })
  }
  const fecharAMira = async () => {
    await mira.getByRole('button', { name: /^Voltar/ }).click()
    await jogadora.keyboard.press('Escape')
    await expect(mira).toBeHidden()
  }
  /** A mira aberta: as 5 casas azuis no site (pelo elemento e pela cor da casa colada à frente) e no mestre; o dourado sai. */
  const confereAsAzuis = async (rotulo: string, frente: { col: number; row: number }) => {
    await expect(mira.locator('.bt-mira__alcance-texto'), `${rotulo}: a mira do site deveria dizer o Alcance (não "Sem alcance definido")`).toHaveText(/^Linha reta de 5 casas/, { timeout: ESPERA })
    await expect(mira.getByText(/Sem alcance definido/), rotulo).toHaveCount(0)
    await expect(golpe(jogadora), `${rotulo}: casas azuis no site`).toHaveAttribute('data-alcance-do-golpe', /^1:5:/, { timeout: ESPERA })
    await expect(golpe(mestre), `${rotulo}: as mesmas casas azuis no mestre`).toHaveAttribute('data-alcance-do-golpe', /^1:5:/, { timeout: ESPERA })
    await expect(andar(jogadora), `${rotulo}: com as azuis, o dourado sai`).toHaveAttribute('data-alcance-de-andar', '')
    await expect.poll(async () => azul(await corDaCasa(jogadora, frente.col, frente.row)), { message: `${rotulo}: a casa ${frente.col},${frente.row} deveria estar azul na tela do site`, timeout: ESPERA }).toBe(true)
  }

  // 1. A mira da Pistola no site, virada para cima: a casa 5,4 (colada à frente) azul.
  await abrirAMira()
  await confereAsAzuis('mira aberta', { col: 5, row: 4 })
  if (PROVAS !== '') await jogadora.screenshot({ path: `${PROVAS}/02-site-mira-casas-azuis.png` })
  if (PROVAS !== '') await mestre.screenshot({ path: `${PROVAS}/03-mestre-mesmas-casas-azuis.png` })

  // 2. Fecha a mira e anda 1 casa (diagonal até a 6,6): Mov 1/2, o dourado encolhe para 3x3; a Lia fica onde está.
  await fecharAMira()
  await arrastar(jogadora, { col: 5.8, row: 5.72 }, { col: 6.5, row: 6.5 })
  await expect(cabeca).toHaveText(/1\/2/i, { timeout: ESPERA })
  await expect.poll(async () => quantasCasas(await andar(jogadora).getAttribute('data-alcance-de-andar')), { timeout: ESPERA }).toBe(9)
  await expect.poll(async () => quantasCasas(await andar(mestre).getAttribute('data-alcance-de-andar')), { timeout: ESPERA }).toBe(9)
  // A mira de novo, da casa nova: as mesmas 5 azuis (a 6,5 colada à frente).
  await abrirAMira()
  await confereAsAzuis('mira depois de 1 passo', { col: 6, row: 5 })

  // 3. Passa do Mov (mais 2 casas: Mov 3/2): o dourado some (não sobra passo); as azuis seguem na mira.
  await fecharAMira()
  await arrastar(jogadora, { col: 6.5, row: 6.5 }, { col: 8.5, row: 6.5 })
  await expect(cabeca).toHaveText(/3\/2/i, { timeout: ESPERA })
  await expect(andar(jogadora)).toHaveAttribute('data-alcance-de-andar', '')
  await abrirAMira()
  await confereAsAzuis('mira depois de passar do Mov', { col: 8, row: 5 })
  if (PROVAS !== '') await jogadora.screenshot({ path: `${PROVAS}/04-site-passou-do-mov-azuis-seguem.png` })
})
