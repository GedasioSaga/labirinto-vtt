// A NARRAÇÃO NA TELA (26/12/2026), só com cliques e teclas: o mestre e duas jogadoras pela LAN de mentira (nenhum setState,
// nenhuma store). O mestre fala como Narrador e a frase sobe nas duas telas, uma de cada vez, sem pegar clique; a fala do
// Mestre não sobe; o sussurro do Narrador sobe só na tela da Bia, e nada dele sai para a Ana. A frase desvia do cartão aberto,
// da barra do canhão, do placar do jogo de cartas e da caixa REAÇÃO, em 1280x720 e em 1920x1080. Quem caiu lê no chat.
//
// COMO RODAR: LAB_PORTA=1549 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome> npx playwright test e2e/narracao-na-tela.spec.ts --workers=1
// Com LAB_PRINTS=<pasta>, guarda as fotos.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha as fichaDeBatalha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import { bastiao } from '../src/lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Pin, Prop, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
test.afterEach(fecharAsJogadoras)

const ESPERA = 10_000
const G = 50
const NOTEBOOK = { width: 1280, height: 720 }
const MONITOR = { width: 1920, height: 1080 }
const TELAS = [NOTEBOOK, MONITOR]
const PRINTS = process.env.LAB_PRINTS ?? ''
const foto = async (pagina: Page, nome: string): Promise<void> => {
  if (PRINTS !== '') await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

const MESA = { x: 9 * G, y: 5.5 * G }
const CANHAO = { x: 3 * G, y: 5 * G }
const PINO = { x: 6 * G, y: 8 * G }
const token = (id: string, name: string, x: number, y: number, color: string, characterId: string | null = null): Token => ({ id, characterId, name, x: x * G, y: y * G, size: 1, image: null, color })

function mapa(chave: string, nome: string, tokens: Token[], props: Prop[] = [], pins: Pin[] = []): MapData {
  return { ...createEmptyMap(chave, nome, 16, 10, G), floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * G, cy: 5 * G, w: 16 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }], tokens, props, pins }
}

const chat = (mestre: Page): Locator => mestre.getByRole('region', { name: 'Chat dos jogadores' })

/** O campo do Global e das cenas; o do sussurro fica montado ao lado, escondido. */
const campoDoChat = (mestre: Page): Locator => chat(mestre).getByRole('form', { name: /^Mandar mensagem/ })

/** O mestre escreve no Global, com a voz escolhida no "Falar como", e manda no Enter. */
async function fala(mestre: Page, voz: string, texto: string): Promise<void> {
  const form = campoDoChat(mestre)
  await form.getByLabel('Falar como').selectOption({ label: voz })
  await form.getByRole('textbox', { name: /^Mensagem para/ }).fill(texto)
  await form.getByRole('textbox', { name: /^Mensagem para/ }).press('Enter')
}

const naTela = (pagina: Page): Locator => pagina.locator('.nr-frase[data-na-tela]')

/** Os textos que a frase mostrou em `ms`, na ordem, e o máximo de frases ao mesmo tempo. */
const frasesQuePassam = (pagina: Page, ms: number): Promise<{ textos: string[]; juntas: number }> =>
  pagina.evaluate(async (duracao) => {
    const textos: string[] = []
    let juntas = 0
    const ate = performance.now() + duracao
    while (performance.now() < ate) {
      const agora = Array.from(document.querySelectorAll('.nr-frase[data-na-tela] .nr-texto'), (um) => um.textContent ?? '')
      juntas = Math.max(juntas, agora.length)
      if (agora[0] !== undefined && textos.at(-1) !== agora[0]) textos.push(agora[0])
      await new Promise((pronto) => setTimeout(pronto, 60))
    }
    return { textos, juntas }
  }, ms)

/** Quanto falta para a frase encostar em `seletor`, em px (0 ou menos = cobre), e se ela cabe inteira na tela. */
async function folga(pagina: Page, seletor: string): Promise<{ folga: number; cabe: boolean }> {
  return pagina.evaluate((alvo) => {
    const frase = document.querySelector('.nr-frase[data-na-tela]')?.closest('.nr-lugar')?.getBoundingClientRect()
    const outros = Array.from(document.querySelectorAll(alvo), (um) => um.getBoundingClientRect()).filter((um) => um.width > 0 && um.height > 0)
    if (frase === undefined || outros.length === 0) return { folga: Number.NaN, cabe: false }
    const vaos = outros.map((o) => Math.max(o.left - frase.right, frase.left - o.right, o.top - frase.bottom, frase.top - o.bottom))
    return { folga: Math.min(...vaos), cabe: frase.left >= 0 && frase.top >= 0 && frase.right <= innerWidth && frase.bottom <= innerHeight }
  }, seletor)
}

/** Nas duas telas, a frase no ar não encosta em `seletor`. A frase é comprida: três linhas, o pior caso da altura. */
async function desviaDe(mestre: Page, pagina: Page, seletor: string, nome: string): Promise<void> {
  for (const tela of TELAS) {
    await pagina.setViewportSize(tela)
    await expect(pagina.locator(seletor).first()).toBeVisible()
    await fala(mestre, 'Narrador', 'O salão inteiro cala quando a porta se abre, e o vento apaga as velas uma por uma, da entrada até a mesa em que vocês jogam agora.')
    await expect(naTela(pagina), `${nome}: a frase deveria achar lugar em ${tela.width}`).toBeVisible({ timeout: ESPERA })
    await pagina.waitForTimeout(700)
    const medida = await folga(pagina, seletor)
    await foto(pagina, `${nome}-${tela.width}`)
    expect(medida.cabe, `${nome} em ${tela.width}: inteira na tela`).toBe(true)
    expect(medida.folga, `${nome} em ${tela.width}: sem encostar em ${seletor}`).toBeGreaterThanOrEqual(8)
    await expect(naTela(pagina)).toHaveCount(0, { timeout: 25_000 })
  }
  await pagina.setViewportSize(NOTEBOOK)
}

/** Tudo o que sai do mestre para esta jogadora, daqui em diante. */
function ouvirOFio(rede: RedeDeMentira, clientId: string): string[] {
  const ws = rede.sockets.get(clientId)
  if (ws === undefined) throw new Error(`sem o socket de ${clientId}`)
  const mandadas: string[] = []
  const mandar = ws.send.bind(ws)
  ws.send = (mensagem) => {
    mandadas.push(String(mensagem))
    mandar(mensagem)
  }
  return mandadas
}

async function noMapa(pagina: Page, p: { x: number; y: number }): Promise<{ x: number; y: number }> {
  const canvas = pagina.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const [x = 0, y = 0, escala = 1] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  return { x: (caixa?.x ?? 0) + x + p.x * escala, y: (caixa?.y ?? 0) + y + p.y * escala }
}

test('a frase sobe para quem lê, uma de cada vez, e desvia do cartão, do canhão e do placar', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  await mestre.setViewportSize(MONITOR)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const AVENTURA = 'TESTE-CLAUDE Narracao'
  const pasta = 'C:/appdata/maps/map_narracao'
  const pista: Pin = { id: 'pista', ...PINO, kind: 'exclamacao', description: 'Um bilhete molhado, com a tinta escorrida.', image: null }
  const mesa: Prop = { id: 'mesa', src: '', ...MESA, width: 2 * G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'mesaDeJogo' }
  const canhao: Prop = { id: 'canhao', src: '', ...CANHAO, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos' } }
  const aventura = { version: 1, id: 'adv_narracao', name: AVENTURA, startSceneId: 's', scenes: [{ id: 's', name: AVENTURA, file: 'map.json' }] }
  const arquivos = {
    [`${pasta}/map.json`]: serializeMap(mapa('map_narracao', AVENTURA, [token('t-bia', 'Corsaria', 2.5, 6.5, '#3cff00'), token('t-ana', 'Grumete', 7.5, 5.5, '#ffd23c')], [mesa, canhao], [pista])),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura),
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA, codigo: 'NARRA1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: NOTEBOOK, espera: ESPERA })
  const ana = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-ana', nome: 'Ana', viewport: MONITOR, espera: ESPERA })
  for (const pagina of [bia, ana]) pagina.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, 'Bia', 'Corsaria')
  await mestreAtribui(mestre, 'Ana', 'Grumete')
  for (const pagina of [bia, ana]) await expect(pagina.locator('canvas[data-camera]').first()).toBeVisible({ timeout: ESPERA })
  await mestre.getByRole('tab', { name: /^Chat/ }).click()

  // 1) A fala do Mestre não sobe, e a chave parada diz por quê. A do Narrador sobe nas duas, e o mestre lê em quantas.
  await expect(campoDoChat(mestre)).toContainText('Só a fala do Narrador sobe.')
  await fala(mestre, 'Mestre', 'Alguém quer água?')
  expect((await frasesQuePassam(bia, 1500)).textos).toEqual([])
  await fala(mestre, 'Narrador', 'A porta range e o frio entra antes de vocês.')
  for (const pagina of [bia, ana]) await expect(naTela(pagina).getByText('A porta range e o frio entra antes de vocês.')).toBeVisible({ timeout: ESPERA })
  await expect(chat(mestre).getByText('Subiu em 2 telas: Bia e Ana.')).toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(700)
  await foto(bia, '1-bia-1280')
  await foto(ana, '1-ana-1920')
  await foto(mestre, '1-mestre')
  // Não pega o clique: no meio da frase, quem está embaixo do ponteiro é o jogo.
  const embaixo = await naTela(bia).evaluate((frase) => {
    const { x, y, width, height } = frase.getBoundingClientRect()
    return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.nr-tela') ?? null
  })
  expect(embaixo).toBeNull()
  await expect(naTela(bia)).toHaveCount(0, { timeout: ESPERA })

  // 2) Duas seguidas esperam a vez; com a chave desligada fica só no chat. As três continuam lá, com a voz do Narrador.
  await fala(mestre, 'Narrador', 'Primeira.')
  await fala(mestre, 'Narrador', 'Segunda.')
  expect(await frasesQuePassam(ana, 9500)).toEqual({ textos: ['Primeira.', 'Segunda.'], juntas: 1 })
  await chat(mestre).getByRole('checkbox', { name: 'Mostrar na tela' }).uncheck()
  await fala(mestre, 'Narrador', 'Esta fica no chat.')
  expect((await frasesQuePassam(ana, 1500)).textos).toEqual([])
  await chat(mestre).getByRole('checkbox', { name: 'Mostrar na tela' }).check()
  await ana.getByRole('tab', { name: /^Chat/ }).click()
  await ana.locator('button.pc-channel').filter({ hasText: 'Global' }).click()
  for (const texto of ['Primeira.', 'Segunda.', 'Esta fica no chat.']) await expect(ana.locator('.pc-msg--narrador').filter({ hasText: texto })).toContainText('Narrador')
  await foto(ana, '2-chat-da-ana')

  // 3) O sussurro do Narrador: só a Bia vê, e do mestre não sai uma mensagem sequer para a Ana.
  const daAna = ouvirOFio(rede, 'c-ana')
  await chat(mestre).getByRole('button', { name: /^Sussurros/ }).click()
  const sussurro = chat(mestre).getByRole('form', { name: 'Mandar sussurro' })
  await sussurro.getByLabel('Para', { exact: true }).selectOption({ label: 'Bia' })
  await sussurro.getByLabel('Falar como').selectOption({ label: 'Narrador' })
  await sussurro.getByRole('textbox', { name: 'Sussurro' }).fill('Só você sente o cheiro de pólvora.')
  await sussurro.getByRole('textbox', { name: 'Sussurro' }).press('Enter')
  await expect(naTela(bia)).toContainText('Só você lê', { timeout: ESPERA })
  await bia.waitForTimeout(700)
  await foto(bia, '3-sussurro-bia')
  await expect(chat(mestre).getByText('Subiu em 1 tela: Bia.')).toBeVisible({ timeout: ESPERA })
  expect((await frasesQuePassam(ana, 2000)).textos).toEqual([])
  expect(daAna.filter((mensagem) => /sussurro|lvora|narra/i.test(mensagem))).toEqual([])
  await expect(naTela(bia)).toHaveCount(0, { timeout: ESPERA })
  await chat(mestre).locator('button.lb-mchat__channel').filter({ hasText: 'Global' }).click()

  // 4) A barra do canhão.
  await bia.getByRole('button', { name: 'Pegar o canhão' }).click()
  await desviaDe(mestre, bia, '.lb-canhao-barra', '4-canhao')
  await bia.getByRole('button', { name: /^Largar/ }).click()

  // 5) O cartão da pista aberto.
  const tocarNaPista = async (abre: string): Promise<void> => {
    for (const acima of [0, 14, 28]) {
      if ((await bia.locator(abre).count()) > 0) break
      const { x, y } = await noMapa(bia, PINO)
      await bia.mouse.click(x, y - acima)
      await bia.waitForTimeout(500)
    }
    await expect(bia.locator(abre)).toBeVisible()
  }
  // Da primeira vez a pista abre como revelação, de tela inteira: a frase espera ela fechar. Da segunda, é o cartão.
  await tocarNaPista('.lb-revelacao-jogo')
  await fala(mestre, 'Narrador', 'A tinta ainda está fresca.')
  expect((await frasesQuePassam(bia, 1500)).textos).toEqual([])
  await bia.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(naTela(bia)).toBeVisible({ timeout: ESPERA })
  await expect(naTela(bia)).toHaveCount(0, { timeout: ESPERA })
  await tocarNaPista('.pp-pincard')
  await desviaDe(mestre, bia, '.pp-pincard', '5-cartao-de-pista')
  await bia.keyboard.press('Escape')
  await expect(bia.locator('.pp-pincard')).toHaveCount(0)

  // 6) O placar do jogo de cartas: a Ana joga Blackjack sozinha contra a banca.
  await ana.setViewportSize(NOTEBOOK)
  const escolha = ana.getByRole('dialog', { name: 'Jogar nesta mesa' })
  for (let i = 0; i < 6 && (await escolha.count()) === 0; i += 1) {
    const { x, y } = await noMapa(ana, MESA)
    if (x > 460 && x < 1190 && y > 30 && y < 690) await ana.mouse.click(x, y)
    await ana.waitForTimeout(600)
    if ((await escolha.count()) === 0) await ana.getByRole('button', { name: 'Afastar' }).click()
  }
  await escolha.getByRole('radio', { name: 'Blackjack', exact: true }).click()
  await escolha.getByRole('button', { name: 'Pôr um robô' }).click()
  await escolha.getByRole('button', { name: 'Jogar' }).click()
  await desviaDe(mestre, ana, '.un-lugares, .bj-caixa, .bj-rodada, .bj-banca', '6-blackjack')

  // 7) A Bia cai, o mestre narra, ela volta: a frase velha não sobe, e está no chat.
  const campo = campoDoChat(mestre).getByRole('textbox', { name: /^Mensagem para/ })
  await campo.fill('O navio some na névoa.')
  await mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-bia', event: 'disconnected' }))
  await rede.sockets.get('c-bia')?.close()
  await campo.press('Enter')
  await expect(bia.locator('.pp-reconnecting')).toBeVisible()
  await expect(naTela(ana)).toBeVisible({ timeout: ESPERA })
  await expect(chat(mestre).getByText('Subiu em 1 tela: Ana.')).toBeVisible({ timeout: ESPERA })
  await expect(bia.locator('.pp-reconnecting')).toHaveCount(0, { timeout: 60_000 })
  expect((await frasesQuePassam(bia, 4000)).textos).toEqual([])
  await bia.getByRole('tab', { name: /^Chat/ }).click()
  await bia.locator('button.pc-channel').filter({ hasText: 'Global' }).click()
  await expect(bia.locator('.pc-msg--narrador').filter({ hasText: 'O navio some na névoa.' })).toBeVisible({ timeout: ESPERA })

  // 8) O pior caso do texto: palavra sem espaço, emoji, linha quebrada, o maior que o campo deixa, e a letra em 160%.
  await expect(naTela(bia)).toHaveCount(0, { timeout: 25_000 })
  const piores = { palavra: `Aaaaa${'rgh'.repeat(45)}!`, emoji: '👻', quebra: 'Silêncio.\nDepois, passos.\nPerto.', comprido: 'O corredor desce, e a água sobe. '.repeat(30).trim() }
  for (const [nome, texto] of Object.entries(piores)) {
    await fala(mestre, 'Narrador', texto)
    await expect(naTela(bia)).toBeVisible({ timeout: ESPERA })
    await bia.waitForTimeout(700)
    await foto(bia, `8-${nome}`)
    expect((await folga(bia, '.pp-panel')).cabe, `${nome}: inteira na tela`).toBe(true)
    if (nome !== 'comprido') await expect(naTela(bia)).toHaveCount(0, { timeout: 30_000 })
  }
  // A comprida sobe em partes, nenhuma repetida em seguida e todas dentro da tela; o mestre apaga a linha, e ela sai na hora.
  const linha = chat(mestre).getByRole('listitem').filter({ hasText: 'O corredor desce, e a água sobe.' })
  await linha.getByRole('button', { name: /Apagar/ }).click()
  await linha.getByRole('group').getByRole('button', { name: 'Apagar' }).click()
  await expect(naTela(bia)).toHaveCount(0, { timeout: 3000 })
  await mestre.getByRole('tab', { name: 'Mesa', exact: true }).click()
  await mestre.getByRole('button', { name: /^Narração na tela/ }).click()
  const letra = mestre.getByRole('slider', { name: 'Tamanho da letra' })
  await letra.focus()
  await letra.press('End')
  await mestre.waitForTimeout(500)
  await foto(mestre, '8-ajustes-do-mestre')
  await mestre.getByRole('tab', { name: /^Chat/ }).click()
  await fala(mestre, 'Narrador', 'A maré levou a ponte, e do outro lado alguém acende uma lanterna, apaga, e acende de novo.')
  await expect(naTela(bia)).toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(700)
  await foto(bia, '8-letra-160')
  expect((await folga(bia, '.pp-panel')).cabe).toBe(true)
})

test('com a caixa REAÇÃO aberta, a frase sobe sem encostar nela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(400_000)
  await mestre.setViewportSize(MONITOR)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const AVENTURA = 'TESTE-CLAUDE Narracao na batalha'
  const pasta = 'C:/appdata/maps/map_narracao_luta'
  const iris = { ...fichaDeBatalha('Iris', { forca: 30, agilidade: 30, resistencia: 30 }, { hp: 900, sp: 200, escudo: 0 }, {}), tipo: 'jogador' }
  const aventura = { version: 1, id: 'adv_narracao_luta', name: AVENTURA, startSceneId: 's', scenes: [{ id: 's', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [iris, { ...bastiao.ficha, tipo: 'npc' }], mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  const arquivos = {
    [`${pasta}/map.json`]: serializeMap(mapa('map_narracao_luta', AVENTURA, [token('t-iris', 'Iris', 5.5, 4.5, '#3cff00', iris.id), token('t-bastiao', bastiao.ficha.nome, 6.5, 4.5, '#c0392b', bastiao.ficha.id)])),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
  const rede = await mestreAbreAMesa(mestre, { arquivos, aventura: AVENTURA, codigo: 'NARRA2', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: NOTEBOOK, espera: ESPERA })
  await mestreAtribui(mestre, 'Bia', 'Iris')
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
  const batalha = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
  const vez = mestre.locator('.bt-turno__quem')
  for (let i = 0; i < 4 && !((await vez.textContent()) ?? '').includes(bastiao.ficha.nome); i += 1) {
    await batalha.getByRole('button', { name: 'Passar a vez' }).click()
    await mestre.waitForTimeout(600)
  }
  await batalha.getByRole('radio', { name: /^Golpe de Escudo/ }).check()
  const naIris = batalha.getByRole('group', { name: /^Alvo/ }).getByRole('radio', { name: /Iris/ })
  if ((await naIris.count()) > 0) await naIris.check()
  await batalha.getByRole('button', { name: /^Lançar Golpe de Escudo/ }).click()
  await expect(bia.getByRole('dialog', { name: 'Reação' })).toBeVisible({ timeout: ESPERA })
  await livro.getByRole('tab', { name: /^Chat/ }).click()
  await desviaDe(mestre, bia, '.pp-batalha-reacao, .pp-batalha-faixa, .bt-vez', '9-reacao')
})
