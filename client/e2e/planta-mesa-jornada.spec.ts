// A CASA DIVIDIDA NA MESA ABERTA (24/12/2026, o conselho dos cômodos, itens 1 a 4). Só com cliques, com a jogadora na
// mesa: o mestre escolhe o tipo da casa, divide, tira e põe o portão do quintal e o chão por cômodo, arrasta uma parede
// dela, arrasta a casa inteira pelo muro, puxa o canto da casa (o comum do dia a dia), volta à ficha (a planta e "Outros móveis" continuam lá, e o "Mobiliar" parado diz por quê), troca de planta (a pergunta diz o
// que se perde; Cancelar não muda nada) e desfaz passo a passo até a casa vazia.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira e a jogadora de verdade pela rede de mentira. O mapa da
// store só é LIDO; o que chega à jogadora é lido no fio dela.
//
// COMO RODAR (de client/): npx playwright test e2e/planta-mesa-jornada.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'only-on-failure' })

const AVENTURA = 'TESTE-CLAUDE Casa na mesa'
const CHAVE_DO_MAPA = 'map_casa_na_mesa'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_casa_na_mesa'
const G = 50
const SALA = 'r-casa'
const NOME = 'Casa do ferreiro'
const [X0, Y0, X1, Y1] = [3 * G, 2 * G, 21 * G, 14 * G]
const PORTA = 9 * G
const BIA = 'Bia'
const LARA = 'Lara'
const ESPERA = 15_000
/** As plantas na tela: 1 a 2 s com a máquina livre; no servidor de desenvolvimento, com ela cheia, passou de 15 s (24/12/2026). */
const ESPERA_DAS_PLANTAS = 60_000

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 28, 19, G)
  const parede = (id: string, lado: number, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door, regionId: SALA, regionEdgeIndex: lado })
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: PORTA + G / 2, y: Y1 + 1.5 * G, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    regions: [{ id: SALA, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: NOME }, points: [{ x: X0, y: Y0 }, { x: X1, y: Y0 }, { x: X1, y: Y1 }, { x: X0, y: Y1 }] }],
    walls: [
      parede('w-cima', 0, X0, Y0, X1, Y0),
      parede('w-direita', 1, X1, Y0, X1, Y1),
      parede('w-baixo-1', 2, X1, Y1, PORTA + G, Y1),
      parede('w-porta', 2, PORTA + G, Y1, PORTA, Y1, { open: true, locked: false, kind: 'normal' }),
      parede('w-baixo-2', 2, PORTA, Y1, X0, Y1),
      parede('w-esquerda', 3, X0, Y1, X0, Y0),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const aventura = { version: 1, id: 'adv_casa_na_mesa', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface CasaLida {
  /** As paredes da planta, com id e pontas. */
  readonly paredes: readonly { id: string; x1: number; y1: number; x2: number; y2: number; porta: boolean; deFora: boolean }[]
  readonly moveis: readonly string[]
  readonly direita: number
  readonly baixo: number
  /** Os portões que a planta abriu no muro do quintal. */
  readonly portoes: number
  /** As pinceladas de chão que a planta pôs (o quintal, a cozinha e o banheiro). */
  readonly chaos: number
}

/** A casa no mapa do mestre, LIDA da store (nada é escrito). */
async function lerCasa(page: Page): Promise<CasaLida> {
  return page.evaluate(async (sala) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { map } = mapas.useMapStore.getState()
    return {
      paredes: map.walls.filter((w) => w.planta?.casa === sala).map((w) => ({ id: w.id, x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, porta: w.door !== null, deFora: w.planta?.deFora === true })),
      moveis: map.props.filter((p) => p.mobilia !== undefined).map((p) => `${p.id}@${Math.round(p.x)},${Math.round(p.y)}`).sort(),
      portoes: map.walls.filter((w) => w.planta?.casa === sala && w.planta.deFora === true && w.door?.kind === 'gate').length,
      chaos: (map.texturas ?? []).filter((t) => t.tipo === 'balde' && t.planta?.casa === sala).length,
      direita: Math.round(Math.max(...(map.regions.find((r) => r.id === sala)?.points ?? []).map((p) => p.x))),
      baixo: Math.round(Math.max(...(map.regions.find((r) => r.id === sala)?.points ?? []).map((p) => p.y))),
    }
  }, SALA)
}

const assinatura = (c: CasaLida): string => JSON.stringify([c.paredes.map((w) => `${w.id}:${[w.x1, w.y1, w.x2, w.y2].map(Math.round).join(',')}`).sort(), c.moveis, c.direita, c.baixo])

/**
 * O ponto da parede em que a mão pega: nenhum painel na frente dele, longe dos móveis e das outras paredes, para o gesto
 * pegar a parede e não o que está encostado nela. A de `dentro` anda sozinha; o `muro` é parede da casa, e leva a casa inteira.
 */
async function ondePegar(page: Page, casa: CasaLida, qual: 'dentro' | 'muro'): Promise<{ ponto: { x: number; y: number }; deitada: boolean }> {
  const moveis = casa.moveis.map((m) => m.slice(m.lastIndexOf('@') + 1).split(',').map(Number))
  const candidatos = casa.paredes.filter((w) => w.deFora === (qual === 'muro') && !w.porta && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= 3 * G).flatMap((w) =>
    [0.25, 0.4, 0.5, 0.6, 0.75].map((t) => {
      const ponto = { x: w.x1 + (w.x2 - w.x1) * t, y: w.y1 + (w.y2 - w.y1) * t }
      const pontas = casa.paredes.filter((o) => o.id !== w.id).flatMap((o) => [[o.x1, o.y1], [o.x2, o.y2]])
      return { ponto, deitada: w.y1 === w.y2, folga: Math.min(...[...moveis, ...pontas].map(([x, y]) => Math.hypot(x - ponto.x, y - ponto.y))) }
    }),
  )
  for (const c of candidatos.sort((a, b) => b.folga - a.folga)) {
    const p = await naTela(page, c.ponto.x, c.ponto.y)
    if (await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS', p)) return c
  }
  throw new Error(`nenhuma parede da planta livre para pegar: ${qual}`)
}

async function arrastar(page: Page, de: { x: number; y: number }, para: { x: number; y: number }): Promise<void> {
  const [a, b] = [await naTela(page, de.x, de.y), await naTela(page, para.x, para.y)]
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 })
  await page.mouse.move(b.x, b.y, { steps: 5 })
  await page.mouse.up()
}

/**
 * O mestre roda a roda do mouse até estes pontos do mapa saírem de baixo dos painéis: a casa arrastada para a direita leva
 * o canto para trás do painel da mesa, e ali a mão pega o painel, não o canto.
 */
async function afastarAte(page: Page, pontos: readonly { x: number; y: number }[]): Promise<void> {
  const livres = async (): Promise<boolean> => {
    for (const { x, y } of pontos) {
      const p = await naTela(page, x, y)
      if (!(await page.evaluate((q) => document.elementFromPoint(q.x, q.y)?.tagName === 'CANVAS', p))) return false
    }
    return true
  }
  const meio = await naTela(page, X0 + 6 * G, Y0 + 6 * G)
  await page.mouse.move(meio.x, meio.y)
  for (let i = 0; i < 10 && !(await livres()); i += 1) {
    await page.mouse.wheel(0, 120)
    await page.waitForTimeout(250)
  }
  expect(await livres(), 'o canto da casa continua debaixo de um painel').toBe(true)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Casa dividida com a mesa aberta: mexer, fechar a ficha, puxar o canto, trocar de planta com a pergunta e desfazer', async ({ page, browser, baseURL }) => {
  test.setTimeout(420_000)
  page.setDefaultTimeout(20_000)
  page.setDefaultNavigationTimeout(180_000)
  // Em 1280x800 a casa fica atrás do painel da mesa aberta, e a mão não alcança a parede.
  await page.setViewportSize({ width: 1680, height: 1000 })
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(page, { arquivos: disco(), aventura: AVENTURA, codigo: 'CASA24', guardaAsGravacoes: false })
  await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: { width: 1280, height: 800 }, espera: ESPERA })
  await mestreAtribui(page, BIA, LARA)
  // O que chega ao fio da jogadora, daqui em diante.
  const fio = rede.sockets.get('c-bia')
  if (fio === undefined) throw new Error('a jogadora não abriu o socket')
  const recebido: string[] = []
  const mandar = fio.send.bind(fio)
  fio.send = (mensagem) => {
    recebido.push(mensagem.toString())
    mandar(mensagem)
  }
  /** Da porta da rua a Lara vê só parte da casa: basta uma das paredes novas no fio dela. */
  const chegou = (casa: CasaLida): Promise<void> => expect.poll(() => casa.paredes.some((w) => recebido.some((t) => t.includes(w.id))), { message: 'nenhuma parede da planta chegou à jogadora', timeout: ESPERA }).toBe(true)

  await pickTool(page, 'Selecionar')
  const nome = page.locator('#lb-room-name')
  /** O mestre clica no chão vazio: na casa mobiliada o canto pode ter um móvel, e então ele clica noutro lugar. */
  const abrirAFicha = async (): Promise<void> => {
    const [colunas, linhas] = [Math.floor((X1 - X0) / G) - 1, Math.floor((Y1 - Y0) / G) - 1]
    for (let i = 0; i < 30; i += 1) {
      const chao = await naTela(page, X0 + G * (0.5 + ((i * 5) % colunas)), Y0 + G * (0.5 + ((i * 3) % linhas)))
      await page.mouse.click(chao.x, chao.y)
      if (await nome.waitFor({ state: 'visible', timeout: 1_000 }).then(() => true, () => false)) break
      await page.keyboard.press('Escape')
    }
    await expect(nome).toHaveValue(NOME)
  }
  await abrirAFicha()
  const vazia = assinatura(await lerCasa(page))

  // 1. Dividir: o tipo que serve se escolhe, o que não serve diz por quê, e a planta 1 vai ao mapa e à jogadora.
  await page.getByRole('button', { name: 'Dividir em cômodos', exact: true }).click()
  const plantas = page.getByRole('radiogroup', { name: 'Plantas', exact: true })
  const tipos = page.getByRole('radiogroup', { name: 'Tipo de casa', exact: true })
  await expect(tipos.getByRole('radio', { name: 'Casa de família', exact: true })).toHaveAttribute('aria-checked', 'true')
  await tipos.getByRole('radio', { name: 'Casa do mercador', exact: true }).click()
  // O mercador é o tipo que mais demora a desenhar: de 1 a 2 segundos com a máquina livre.
  await expect(plantas.getByRole('radio', { name: 'Planta 1', exact: true })).toBeVisible({ timeout: ESPERA_DAS_PLANTAS })
  await tipos.getByRole('radio', { name: 'Casa de família', exact: true }).click()
  // Enquanto as da família não chegam, os cartões na tela são os do mercador.
  await expect(plantas).toHaveAttribute('aria-busy', 'false', { timeout: ESPERA_DAS_PLANTAS })
  await plantas.getByRole('radio', { name: 'Planta 1', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: /Pronto: Casa de família · Planta 1/ })).toBeVisible({ timeout: ESPERA_DAS_PLANTAS })
  const posta = await lerCasa(page)
  expect(posta.paredes.length).toBeGreaterThan(0)
  expect(posta.portoes, 'a planta 1 desta casa tem quintal com portão').toBe(1)
  await chegou(posta)

  // A chave do portão, no mesmo passo da planta: desligada o muro fecha inteiro, ligada ele volta.
  const chaveDoPortao = page.getByRole('checkbox', { name: 'Portão no muro do quintal', exact: true })
  await chaveDoPortao.uncheck()
  await expect.poll(async () => (await lerCasa(page)).portoes, { message: 'a chave desligada não tirou o portão' }).toBe(0)
  await chaveDoPortao.check()
  await expect.poll(async () => (await lerCasa(page)).portoes, { message: 'a chave ligada não devolveu o portão' }).toBe(1)
  // A chave do chão, também no passo da planta: desligada sobra só o chão do quintal.
  const chaveDoChao = page.getByRole('checkbox', { name: 'Chão por cômodo', exact: true })
  const comChao = (await lerCasa(page)).chaos
  await chaveDoChao.uncheck()
  await expect.poll(async () => (await lerCasa(page)).chaos, { message: 'a chave desligada não tirou o chão da cozinha' }).toBeLessThan(comChao)
  await chaveDoChao.check()
  await expect.poll(async () => (await lerCasa(page)).chaos, { message: 'a chave ligada não devolveu o chão' }).toBe(comChao)
  const dividida = await lerCasa(page)

  // 2. A ficha fecha, e o mestre arrasta uma parede da planta uma casa para o lado; depois a casa inteira, pelo muro.
  await page.keyboard.press('Escape')
  await expect(page.locator('#lb-room-name')).toBeHidden()
  const { ponto: meio, deitada } = await ondePegar(page, dividida, 'dentro')
  await arrastar(page, meio, { x: meio.x + (deitada ? 0 : G), y: meio.y + (deitada ? G : 0) })
  await expect.poll(async () => assinatura(await lerCasa(page)), { message: 'a parede arrastada não andou' }).not.toBe(assinatura(dividida))
  const mexida = await lerCasa(page)
  expect(mexida.direita, 'a parede de dentro não leva a casa').toBe(dividida.direita)
  await page.keyboard.press('Escape')
  const { ponto: noMuro } = await ondePegar(page, mexida, 'muro')
  await arrastar(page, noMuro, { x: noMuro.x + G, y: noMuro.y })
  await expect.poll(async () => (await lerCasa(page)).direita, { message: 'o muro arrastado não levou a casa' }).toBe(X1 + G)
  const andou = await lerCasa(page)
  await page.keyboard.press('Escape')

  // 3. O canto da casa anda para a direita e para baixo: a planta acompanha no mesmo gesto, e nenhuma parede dela fica curta.
  await abrirAFicha()
  const [canto, destino] = [{ x: andou.direita, y: andou.baixo }, { x: andou.direita + 2 * G, y: andou.baixo + G }]
  await afastarAte(page, [canto, destino])
  await arrastar(page, canto, destino)
  await expect.poll(async () => (await lerCasa(page)).direita, { message: 'o canto puxado não aumentou a casa duas casas' }).toBe(andou.direita + 2 * G)
  const maior = await lerCasa(page)
  // O lado da rua: na planta 1 o quintal fica à direita, e ali nenhuma parede de dentro encosta.
  const naRua = (c: CasaLida): number => c.paredes.filter((w) => Math.abs(w.x1 - w.x2) < 0.5 && Math.abs(Math.max(w.y1, w.y2) - c.baixo) < 0.5).length
  expect(maior.baixo, 'o canto puxado não desceu uma casa').toBe(andou.baixo + G)
  expect(naRua(andou), 'a planta 1 precisa ter parede que encosta no lado da rua').toBeGreaterThan(0)
  expect(naRua(maior), 'as paredes que encostavam no lado da rua continuam encostando').toBe(naRua(andou))

  // 4. A ficha reaberta conhece a casa: a planta e "Outros móveis" estão na tela, e o "Mobiliar" parado diz por quê.
  await page.keyboard.press('Escape')
  await abrirAFicha()
  await expect(page.getByRole('button', { name: 'Outros móveis', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tirar a planta', exact: true })).toBeVisible()
  await expect(page.getByText('Som, segredo e gente valem para a casa inteira.')).toBeVisible()

  // 5. Trocar de planta pergunta, em palavras. Cancelar não muda nada; Trocar põe a outra, e ela chega à jogadora.
  await page.getByRole('button', { name: 'Planta da casa', exact: true }).click()
  const antesDaTroca = assinatura(await lerCasa(page))
  await plantas.getByRole('radio', { name: 'Planta 2', exact: true }).click()
  const pergunta = page.getByRole('alertdialog', { name: 'Trocar de planta?' })
  await expect(pergunta).toContainText('Você mudou 1 coisa: 1 parede.')
  await pergunta.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(pergunta).toBeHidden()
  expect(assinatura(await lerCasa(page)), 'Cancelar mexeu na casa').toBe(antesDaTroca)
  await plantas.getByRole('radio', { name: 'Planta 2', exact: true }).click()
  await pergunta.getByRole('button', { name: 'Trocar', exact: true }).click()
  await expect.poll(async () => assinatura(await lerCasa(page))).not.toBe(antesDaTroca)
  await chegou(await lerCasa(page))

  // 6. Desfazer: a troca, o tamanho, a casa arrastada, a parede e a divisão, um Ctrl+Z para cada.
  await expect(pergunta).toBeHidden()
  for (const [passo, casa] of [['a troca', antesDaTroca], ['o tamanho', assinatura(andou)], ['a casa arrastada', assinatura(mexida)], ['a parede', assinatura(dividida)], ['a divisão', vazia]] as const) {
    await page.keyboard.press('Control+z')
    await expect.poll(async () => assinatura(await lerCasa(page)), { message: `um Ctrl+Z deveria desfazer ${passo}` }).toBe(casa)
  }
})
