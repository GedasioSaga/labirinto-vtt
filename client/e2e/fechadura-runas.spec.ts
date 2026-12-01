// SELO RÚNICO, A PORTA DE PEDRA ANTIGA (docs/design/fechaduras/PLANO.md, tipo 5; pedido de 30/11/2026: "queria pelo
// menos mais 3 tipos você decide"). A jogadora, na tela DELA pela LAN, com a ficha encostada na porta de pedra
// trancada, toca "Tentar abrir" e gira os anéis de pedra (botões ↺ ↻ de cada anel). Girar um anel arrasta o vizinho,
// e ela descobre isso vendo o vizinho andar. Com a ᛟ de todos os anéis sob a marca, o host confere, a moldura diz
// "A porta abriu" e a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como as jornadas do Lock pick e do Cofre. A jornada é SÓ de
// cliques: tocar os botões dos anéis e ler o que a tela mostra (o giro de cada anel está no atributo data-posicao da
// linha do anel, o mesmo número que o desenho gira). O caminho até abrir sai do acharSolucao da lógica, alimentado só
// pelo que a tela mostra. Nenhum setState, evaluate de store nem store direto. Vista VERMELHA antes da tela de verdade
// existir (a provisória não tem os anéis).
//
// O 2º teste (LAB_FOLHA=1) não é jornada: mede a travada (p95 do quadro e tarefa longa) girando em tempo real e grava a
// folha de contato e os prints de layout com o relógio da página parado (page.clock) e as transições do CSS paradas
// no instante de cada quadro (document.getAnimations).
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1472 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-runas.spec.ts --workers=1
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { DificuldadeDaFechadura } from '../src/lib/fechaduras/tipos'
import { acharSolucao, CONFIG_DAS_RUNAS } from '../src/fechaduras/runas/logica'
import type { MapData, Token, Wall } from '../src/types/map'
import { dedoNaTela, type Dedo } from './helpers/dedoNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Selo runico'
const ID_CENA = 'scene_runas'
const CHAVE_DO_MAPA = 'map_runas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/runas/provas'
/** O PNG que o screenshot devolve. */
type Foto = Awaited<ReturnType<Locator['screenshot']>>

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(dificuldade: DificuldadeDaFechadura): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      // A porta de pedra antiga, trancada, com o selo rúnico (não pede item).
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'runas', dificuldade } }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(dificuldade: DificuldadeDaFechadura): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      mochila: [],
    },
  ]
  const aventura = { version: 1, id: 'adv_runas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(dificuldade)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre abre a mesa, a Bia entra pela LAN e recebe a Lara (encostada na porta). */
async function biaNaPorta(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined, codigo: string, dificuldade: DificuldadeDaFechadura, toque = false): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(dificuldade), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA, toque })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  return jogadora
}

/** O giro de cada anel que a tela mostra (de dentro para fora), lido das linhas dos anéis. */
async function giroDosAneis(moldura: Locator, aneis: number): Promise<number[]> {
  const giros: number[] = []
  for (let anel = 0; anel < aneis; anel++) giros.push(Number(await moldura.locator(`li[data-anel="${anel}"]`).getAttribute('data-posicao')))
  return giros
}

/** O botão ↺ (-1) ou ↻ (1) de um anel. */
function botao(moldura: Locator, anel: number, sentido: 1 | -1): Locator {
  return moldura.locator(`button[data-anel="${anel}"][data-sentido="${sentido}"]`)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora gira os anéis de pedra, descobre que o vizinho vai junto, alinha as ᛟ e a porta abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'RUNAS1', 'facil')

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Selo rúnico · Fácil')
  await expect(moldura.locator('li[data-anel]'), 'a tela do selo deveria mostrar os 3 anéis de pedra com os botões de girar').toHaveCount(3, { timeout: ESPERA })
  await expect(moldura).toContainText('na marca')
  await expect(moldura).toContainText('O relógio começa no primeiro giro.')

  // A regra se descobre girando: o anel do centro para a direita arrasta o anel 2 junto, e o 3 fica.
  const antes = await giroDosAneis(moldura, 3)
  await botao(moldura, 0, 1).click()
  const depois = await giroDosAneis(moldura, 3)
  expect(depois[0]).toBe((antes[0] + 1) % 8)
  expect(depois[1], 'girar o anel do centro deveria arrastar o vizinho de fora').toBe((antes[1] + 1) % 8)
  expect(depois[2]).toBe(antes[2])
  await expect(moldura).toContainText('Andou também: anel 2 (junto)')
  await expect(moldura).not.toContainText('O relógio começa no primeiro giro.')

  // O teclado também gira: ↑ escolhe o anel de fora do que ela tocou (o 2) e → gira para a direita, arrastando o 3.
  await jogadora.keyboard.press('ArrowUp')
  await expect(moldura.locator('li[data-anel="1"]')).toHaveAttribute('data-selecionado', 'true')
  await jogadora.keyboard.press('ArrowRight')
  const peloTeclado = await giroDosAneis(moldura, 3)
  expect(peloTeclado).toEqual([depois[0], (depois[1] + 1) % 8, (depois[2] + 1) % 8])

  // Agora, girando pelo que a tela mostra, até as ᛟ formarem a coluna.
  const caminho = acharSolucao(CONFIG_DAS_RUNAS.facil, peloTeclado)
  expect(caminho.length).toBeGreaterThan(0)
  for (const giro of caminho) await botao(moldura, giro.anel, giro.sentido).click()

  const abriu = moldura.getByText('A porta abriu', { exact: true })
  await expect(abriu, 'com as 3 ᛟ na marca o host deveria confirmar e a moldura dizer que a porta abriu').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Selo rúnico, Fácil\./).first()).toBeVisible({ timeout: ESPERA })

  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' }), 'a porta aberta não deveria oferecer "Espiar"').toBeHidden({ timeout: ESPERA })
  await expect(tentarAbrir).toBeHidden()
})

/** A folha de contato: quadros da moldura com o tempo embaixo, em 4 colunas. */
async function gravarFolha(context: BrowserContext, quadros: { png: Foto; rotulo: string }[], caminho: string): Promise<void> {
  const celulas = quadros.map((q) => `<figure><img src="data:image/png;base64,${q.png.toString('base64')}"><figcaption>${q.rotulo}</figcaption></figure>`).join('')
  const folha = await context.newPage()
  await folha.setViewportSize({ width: 1400, height: 900 })
  await folha.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#14100c;color:#f3e6c8;font:14px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:14px}figure{margin:0;display:grid;gap:4px;justify-items:center}img{max-width:100%;border-radius:4px}figcaption{font-variant-numeric:tabular-nums}</style><main>${celulas}</main>`)
  await folha.locator('main').screenshot({ path: caminho })
  await folha.close()
}

test('provas do selo: travada em tempo real, folha de contato e prints de layout (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/runas/provas')
  test.setTimeout(420_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'RUNAS2', 'normal')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.locator('li[data-anel]')).toHaveCount(4, { timeout: ESPERA })

  // TRAVADA (camada 5): 12 giros em tempo real, indo e voltando (o selo começa sem nenhuma ᛟ na marca e volta a ele).
  const medida = await medir(jogadora, 'runas: 12 giros indo e voltando', async () => {
    for (let i = 0; i < 6; i++) {
      await botao(moldura, i % 4, 1).click()
      await jogadora.waitForTimeout(120)
      await botao(moldura, i % 4, -1).click()
      await jogadora.waitForTimeout(120)
    }
  })
  writeFileSync(`${PROVAS}/travada.json`, `${JSON.stringify({ ...medida, giros: 12, limiteDaTarefaLongaMs: TAREFA_LONGA_MS, limiteDoQuadroP95Ms: 20 }, null, 2)}\n`)
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  if (medida.frameP95Ms !== null) expect(medida.frameP95Ms).toBeLessThanOrEqual(20)

  // Começa de novo, com o relógio da página parado: cada quadro é um runFor, e as transições do CSS param no instante.
  await moldura.getByRole('button', { name: /^(Desistir|Fechar)$/ }).click()
  await expect(moldura).toBeHidden()
  await jogadora.clock.install()
  await jogadora.clock.pauseAt((await jogadora.evaluate(() => Date.now())) + 200)
  await tentarAbrir.click()
  await jogadora.clock.runFor(400)
  await expect(moldura.locator('li[data-anel]')).toHaveCount(4)

  const quadros: { png: Foto; rotulo: string }[] = []
  let t = 0
  const andar = async (ms: number) => {
    await jogadora.clock.runFor(ms)
    t += ms
  }
  /** Para as transições e o piscar no instante `ms` desde o giro. */
  const congelar = (ms: number) => jogadora.evaluate((em) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = em }), ms)
  const soltarTudo = () => jogadora.evaluate(() => document.getAnimations().forEach((a) => a.finish()))
  const foto = async (rotulo: string, ms = 0) => quadros.push({ png: await moldura.screenshot(), rotulo: `${((t + ms) / 1000).toFixed(2)} s · ${rotulo}` })

  await foto('o selo, nenhuma ᛟ na marca')
  await jogadora.screenshot({ path: `${PROVAS}/layout-1-inicio-1280.png` })
  // 1º giro: o anel 2 para a direita; o 3 vai junto e o 1 ao contrário, 40 ms depois, e piscam.
  await botao(moldura, 1, 1).click()
  for (const ms of [0, 50, 110, 180, 320]) {
    await congelar(ms)
    await foto(ms === 0 ? 'girou o anel 2' : ms < 180 ? 'o vizinho vai junto' : 'assentou', ms)
    if (ms === 110) await jogadora.screenshot({ path: `${PROVAS}/layout-2-arrastou-1280.png` })
  }
  await soltarTudo()
  await andar(500)
  // Resolve pelo que a tela mostra; foto a cada giro que acende uma ᛟ.
  const caminho = acharSolucao(CONFIG_DAS_RUNAS.normal, await giroDosAneis(moldura, 4))
  for (let i = 0; i < caminho.length; i++) {
    const giro = caminho[i]
    const naMarca = await moldura.locator('li[data-alinhado="true"]').count()
    await botao(moldura, giro.anel, giro.sentido).click()
    if (i === caminho.length - 1) break
    await soltarTudo()
    await andar(400)
    if ((await moldura.locator('li[data-alinhado="true"]').count()) !== naMarca) await foto(`ᛟ na marca: ${await moldura.locator('li[data-alinhado="true"]').count()} de 4`)
  }
  // O último giro: a coluna acende e o miolo afunda.
  for (const ms of [0, 120, 260, 450]) {
    await congelar(ms)
    await foto(ms === 0 ? 'a coluna fechou' : 'o miolo afunda', ms)
  }
  await jogadora.screenshot({ path: `${PROVAS}/layout-3-aberta-1280.png` })
  await soltarTudo()
  await andar(1_100)
  await foto('a moldura confere')
  await andar(600)
  await expect(moldura.getByText('A porta abriu', { exact: true })).toBeVisible({ timeout: ESPERA })
  await foto('a porta abriu')
  await gravarFolha(context, quadros.slice(0, 16), `${PROVAS}/folha-de-contato.png`)
  expect(quadros.length).toBeGreaterThanOrEqual(12)

  // O gráfico do estado (camada 2, gerado sem tela por gerar-provas.mts) vira PNG para olhar.
  for (const dificuldade of ['facil', 'normal', 'dificil']) {
    // O mais alto (Difícil, 5 anéis) tem 566 px: cabe; o print é só do <img>.
    const grafico = await context.newPage()
    await grafico.setViewportSize({ width: 960, height: 600 })
    await grafico.setContent(`<body style="margin:0"><img alt="" src="data:image/svg+xml;base64,${readFileSync(`${PROVAS}/grafico-${dificuldade}.svg`).toString('base64')}"></body>`)
    await grafico.locator('img').screenshot({ path: `${PROVAS}/grafico-${dificuldade}.png` })
    await grafico.close()
  }
})

// G3 (PLANO das fechaduras, tabela da G2): o arrasto do PRÓPRIO anel com o mouse, sem os botões. Apertar sobre um
// anel do selo e arrastar em arco gira aquele anel um passo a cada 45° (pega a partir de 30°).

/** O arco de um giro: passa dos 30° que pegam e fica antes dos 75° do 2º passo. */
const ARCO_DE_UM_GIRO = 50
const PASSO_DO_ARCO = 5

/** Aperta no meio do anel `anel` (de dentro para fora), arrasta o arco de um giro no `sentido` e solta. */
async function arrastarOAnel(pagina: Page, moldura: Locator, anel: number, sentido: 1 | -1, aneis: number, dedo?: Dedo): Promise<void> {
  // Sem dedo, o mouse (a jornada da G3); com dedo, o toque de verdade (G4).
  const mao: Dedo = dedo ?? { descer: async () => pagina.mouse.down(), mover: async (x, y) => pagina.mouse.move(x, y), subir: async () => pagina.mouse.up() }
  const caixa = await moldura.locator('svg[aria-label^="Selo de pedra"]').boundingBox()
  if (caixa === null) throw new Error('o selo não está na tela')
  // O desenho tem 300 de lado; o miolo vai até 30 e o anel de fora até 136 (`runas/Tela.tsx`).
  const escala = caixa.width / 300
  const raio = (30 + ((anel + 0.5) * (136 - 30)) / aneis) * escala
  const cx = caixa.x + 150 * escala
  const cy = caixa.y + 150 * escala
  // Ângulo a partir do alto, crescendo no sentido do relógio (o `lerPonteiro` da tela); começa embaixo, longe da marca.
  const ponto = (graus: number) => ({ x: cx + raio * Math.sin((graus * Math.PI) / 180), y: cy - raio * Math.cos((graus * Math.PI) / 180) })
  const inicio = ponto(180)
  if (dedo === undefined) await pagina.mouse.move(inicio.x, inicio.y)
  await mao.descer(inicio.x, inicio.y)
  for (let andou = PASSO_DO_ARCO; andou <= ARCO_DE_UM_GIRO; andou += PASSO_DO_ARCO) {
    const proximo = ponto(180 + sentido * andou)
    await mao.mover(proximo.x, proximo.y)
  }
  await mao.subir()
}

test('G3: a jogadora arrasta os anéis de pedra com o mouse, um passo por arco, alinha as ᛟ e a porta abre', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'RUNAS3', 'facil')
  await jogadora.getByRole('button', { name: 'Tentar abrir' }).click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.locator('li[data-anel]')).toHaveCount(3, { timeout: ESPERA })

  const antes = await giroDosAneis(moldura, 3)
  await arrastarOAnel(jogadora, moldura, 2, 1, 3)
  await expect(moldura.locator('li[data-anel="2"]'), 'arrastar o anel de fora um arco para a direita deveria girá-lo um passo').toHaveAttribute('data-posicao', String((antes[2] + 1) % 8), { timeout: ESPERA })
  await arrastarOAnel(jogadora, moldura, 2, -1, 3)
  await expect(moldura.locator('li[data-anel="2"]'), 'e o arco para a esquerda, voltar').toHaveAttribute('data-posicao', String(antes[2]), { timeout: ESPERA })

  // Até as ᛟ formarem a coluna, só arrastando.
  const caminho = acharSolucao(CONFIG_DAS_RUNAS.facil, await giroDosAneis(moldura, 3))
  for (const giro of caminho) await arrastarOAnel(jogadora, moldura, giro.anel, giro.sentido, 3)
  await expect(moldura.getByText('A porta abriu', { exact: true }), 'só arrastando os anéis, com as 3 ᛟ na marca, a porta deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Selo rúnico, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
})

test('G4: no tablet, a jogadora arrasta os anéis de pedra com o dedo (toque de verdade), alinha as ᛟ e a porta abre', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'RUNAS4', 'facil', true)
  const dedo = await dedoNaTela(jogadora)
  await jogadora.getByRole('button', { name: 'Tentar abrir' }).tap({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.locator('li[data-anel]')).toHaveCount(3, { timeout: ESPERA })

  const antes = await giroDosAneis(moldura, 3)
  await arrastarOAnel(jogadora, moldura, 2, 1, 3, dedo)
  await expect(moldura.locator('li[data-anel="2"]'), 'arrastar o anel de fora com o dedo um arco para a direita deveria girá-lo um passo').toHaveAttribute('data-posicao', String((antes[2] + 1) % 8), { timeout: ESPERA })
  await arrastarOAnel(jogadora, moldura, 2, -1, 3, dedo)
  await expect(moldura.locator('li[data-anel="2"]'), 'e o arco para a esquerda, voltar').toHaveAttribute('data-posicao', String(antes[2]), { timeout: ESPERA })

  const caminho = acharSolucao(CONFIG_DAS_RUNAS.facil, await giroDosAneis(moldura, 3))
  for (const giro of caminho) await arrastarOAnel(jogadora, moldura, giro.anel, giro.sentido, 3, dedo)
  await expect(moldura.getByText('A porta abriu', { exact: true }), 'só com o dedo nos anéis, com as 3 ᛟ na marca, a porta deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Selo rúnico, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
})
