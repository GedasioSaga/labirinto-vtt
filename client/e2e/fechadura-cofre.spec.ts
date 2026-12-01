// COFRE DE DISCO, A PORTA DE COFRE (docs/design/fechaduras/PLANO.md, tipo 4; pedido de 30/11/2026: "queria pelo menos
// mais 3 tipos você decide"). A jogadora, na tela DELA pela LAN, com a ficha encostada na porta de cofre trancada, toca
// "Tentar abrir", SEGURA o botão do lado da vez ("Direita ↻" ou "↺ Esquerda") e SOLTA no clique ("Solte!"); os números
// alternam o lado como num cofre de verdade. Com a combinação encaixada o host confere, a moldura diz "A porta abriu" e
// a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como a jornada do Lock pick. A jornada é SÓ de gestos: apertar
// e soltar o mouse sobre o botão que a tela pede, ler o texto da tela. Nenhum setState, evaluate de store nem store
// direto. Vista VERMELHA antes da tela de verdade existir (a provisória não tem "Gire para a direita").
//
// O 2º teste (LAB_FOLHA=1) não é jornada: mede a travada (p95 do quadro e tarefa longa) jogando em tempo real e grava a
// folha de contato e os prints de layout com o relógio da página parado (page.clock), quadro a quadro.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1471 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-cofre.spec.ts --workers=1
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { DificuldadeDaFechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { dedoNaTela, type Dedo } from './helpers/dedoNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Cofre de disco'
const ID_CENA = 'scene_cofre'
const CHAVE_DO_MAPA = 'map_cofre'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
/** Meia volta para a roda pegar e, no pior caso, uma volta inteira até o número (2,5 s): o clique chega antes disto. */
const ATE_O_CLIQUE = 6_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/cofre/provas'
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
      // A porta de cofre, trancada, com o cofre de disco (não pede item).
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'cofre', dificuldade } }),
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
  const aventura = { version: 1, id: 'adv_cofre', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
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

/** O botão que a tela pede agora ("Gire para a direita ↻" → "Direita ↻"), lido do texto da tela. */
async function botaoDaVez(moldura: Locator): Promise<Locator> {
  const vez = moldura.getByText(/^Gire para a (direita|esquerda)/)
  await vez.waitFor({ state: 'visible', timeout: ESPERA })
  const lado = (await vez.innerText()).includes('direita') ? 'Direita ↻' : '↺ Esquerda'
  return moldura.getByRole('button', { name: lado, exact: true })
}

/** Segura o botão da vez até o clique ("Solte!") e solta. */
async function girarAteOClique(pagina: Page, moldura: Locator): Promise<void> {
  const botao = await botaoDaVez(moldura)
  await botao.hover()
  await pagina.mouse.down()
  await moldura.getByRole('button', { name: 'Solte!' }).waitFor({ state: 'visible', timeout: ATE_O_CLIQUE }).catch(() => undefined)
  await pagina.mouse.up()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora gira o disco para o lado da vez, solta no clique de cada número e a porta de cofre abre, só com gestos', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'COFRE1', 'facil')

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Cofre de disco · Fácil')
  await expect(moldura.getByText(/^Gire para a direita/), 'a tela do cofre deveria pedir o 1º número para a direita').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Número 1 de 3')

  // A catraca: o lado errado não gira, e o botão avisa.
  await moldura.getByRole('button', { name: '↺ Esquerda', exact: true }).hover()
  await jogadora.mouse.down()
  await expect(moldura.getByRole('button', { name: 'Outro lado' })).toBeVisible()
  await jogadora.mouse.up()
  await expect(moldura).toContainText('Este número gira para a direita')

  const abriu = moldura.getByText('A porta abriu', { exact: true })
  // Cada número: segura o lado da vez até o clique e solta. Deixar escapar só gasta uma folga: tenta de novo.
  for (let giro = 0; giro < 10 && !(await abriu.isVisible()); giro++) {
    if (!(await moldura.getByText(/^Gire para a (direita|esquerda)/).isVisible())) {
      await abriu.waitFor({ state: 'visible', timeout: ESPERA }).catch(() => undefined)
      continue
    }
    await girarAteOClique(jogadora, moldura)
  }
  await expect(abriu, 'com os 3 números encaixados o host deveria confirmar e a moldura dizer que a porta abriu').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  await expect(mestre.getByText(/Bia abriu a porta\. Cofre de disco, Fácil\./).first()).toBeVisible({ timeout: ESPERA })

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

test('provas do cofre: travada em tempo real, folha de contato e prints de layout (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/cofre/provas')
  test.setTimeout(420_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'COFRE2', 'normal')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.getByText(/^Gire para a direita/)).toBeVisible({ timeout: ESPERA })

  // TRAVADA (camada 5): 2 números em tempo real (a Normal tem 3: a porta continua trancada para a folha), medidos como o ux-driver.
  const medida = await medir(jogadora, 'cofre: 2 giros segurando e soltando no clique', async () => {
    for (let giro = 0; giro < 2; giro++) await girarAteOClique(jogadora, moldura)
  })
  writeFileSync(`${PROVAS}/travada.json`, `${JSON.stringify({ ...medida, giros: 2, limiteDaTarefaLongaMs: TAREFA_LONGA_MS, limiteDoQuadroP95Ms: 20 }, null, 2)}\n`)
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  if (medida.frameP95Ms !== null) expect(medida.frameP95Ms).toBeLessThanOrEqual(20)

  // Começa de novo, com o relógio da página parado: cada quadro é um runFor.
  await moldura.getByRole('button', { name: /^(Desistir|Fechar)$/ }).click()
  await expect(moldura).toBeHidden()
  await jogadora.clock.install()
  await jogadora.clock.pauseAt((await jogadora.evaluate(() => Date.now())) + 200)
  await tentarAbrir.click()
  await jogadora.clock.runFor(400)
  await expect(moldura.getByText(/^Gire para a direita/)).toBeVisible()

  const quadros: { png: Foto; rotulo: string }[] = []
  let t = 0
  const andar = async (ms: number) => {
    await jogadora.clock.runFor(ms)
    t += ms
  }
  const foto = async (rotulo: string) => quadros.push({ png: await moldura.screenshot(), rotulo: `${(t / 1000).toFixed(2)} s · ${rotulo}` })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  /** Segura (o mouse já sobre o botão) e anda até o clique, em passos de `passoMs`. */
  const ateOClique = async (passoMs: number, aoQuadro?: () => Promise<void>) => {
    for (let i = 0; i < 60 && !(await solte.isVisible()); i++) {
      await andar(passoMs)
      await aoQuadro?.()
    }
  }
  await foto('aberta: 1º número, direita')
  await jogadora.screenshot({ path: `${PROVAS}/layout-1-inicio-1280.png` })
  // 1º número: a roda pega na meia volta (o anel enche), o clique, a soltura.
  await (await botaoDaVez(moldura)).hover()
  await jogadora.mouse.down()
  let fotos = 0
  await ateOClique(80, async () => {
    if (t >= 400 * (fotos + 1) && fotos < 3) {
      fotos += 1
      await foto(fotos < 3 ? 'pegando a roda' : 'a roda pegou')
    }
  })
  await foto('clique: Solte!')
  await jogadora.screenshot({ path: `${PROVAS}/layout-2-no-clique-1280.png` })
  await jogadora.mouse.up()
  await andar(60)
  await foto('encaixou: agora esquerda')
  // A catraca: o lado errado.
  await moldura.getByRole('button', { name: 'Direita ↻', exact: true }).hover()
  await jogadora.mouse.down()
  await andar(60)
  await foto('contramão: outro lado')
  await jogadora.mouse.up()
  await andar(300)
  // 2º número: segura e NÃO solta: o número escapa e gasta uma folga.
  await (await botaoDaVez(moldura)).hover()
  await jogadora.mouse.down()
  await ateOClique(100)
  await foto('2º número: clique')
  for (let i = 0; i < 10 && (await solte.isVisible()); i++) await andar(60)
  await andar(40)
  await foto('escapou: uma folga a menos')
  await jogadora.screenshot({ path: `${PROVAS}/layout-3-escapou-1280.png` })
  // Continua segurando: clica de novo na volta seguinte; agora solta.
  await ateOClique(160, async () => {
    if (quadros.length < 10) await foto('mais uma volta')
  })
  await foto('clicou de novo')
  await jogadora.mouse.up()
  await andar(60)
  await foto('encaixou o 2º')
  // 3º número: direita até o clique e solta: a porta destranca.
  await (await botaoDaVez(moldura)).hover()
  await jogadora.mouse.down()
  await ateOClique(120)
  await jogadora.mouse.up()
  await andar(60)
  await foto('o 3º encaixa')
  await andar(200)
  await foto('os ferrolhos correm')
  await andar(800)
  await foto('conferindo / abriu')
  await gravarFolha(context, quadros.slice(0, 16), `${PROVAS}/folha-de-contato.png`)
  expect(quadros.length).toBeGreaterThanOrEqual(12)

  // O gráfico do estado (camada 2, gerado sem tela por gerar-provas.mts) vira PNG para olhar.
  for (const dificuldade of ['facil', 'normal', 'dificil']) {
    const grafico = await context.newPage()
    await grafico.setViewportSize({ width: 960, height: 380 })
    await grafico.setContent(`<body style="margin:0"><img alt="" src="data:image/svg+xml;base64,${readFileSync(`${PROVAS}/grafico-${dificuldade}.svg`).toString('base64')}"></body>`)
    await grafico.locator('img').screenshot({ path: `${PROVAS}/grafico-${dificuldade}.png` })
    await grafico.close()
  }
})

// G3 (PLANO das fechaduras, tabela da G2): o arrasto do PRÓPRIO disco com o mouse, sem os botões. A mão gira o disco
// pelo aro (`.cf-pega-mao`) em arcos pequenos para o lado da vez; o ponteiro solta quando a tela diz "Solte!".

/** Graus de arco por movimento do mouse: um terço de número do disco (9° cada). */
const PASSO_DA_MAO = 3
/** A meia volta para a roda pegar mais uma volta inteira até o número, com folga: 3 voltas e meia. */
const PASSOS_DA_MAO_MAX = 420

/** Segura o aro do disco e arrasta em arco para o lado da vez, até o clique ("Solte!"), e solta. */
async function arrastarODiscoAteOClique(pagina: Page, moldura: Locator, dedo?: Dedo): Promise<void> {
  // Sem dedo, o mouse (a jornada da G3); com dedo, o toque de verdade (G4).
  const mao: Dedo = dedo ?? { descer: async () => pagina.mouse.down(), mover: async (x, y) => pagina.mouse.move(x, y), subir: async () => pagina.mouse.up() }
  const vez = moldura.getByText(/^Gire para a (direita|esquerda)/)
  await vez.waitFor({ state: 'visible', timeout: ESPERA })
  const horario = (await vez.innerText()).includes('direita')
  const caixa = await moldura.locator('.cf-pega-mao').boundingBox()
  if (caixa === null) throw new Error('o aro do disco não está na tela')
  const cx = caixa.x + caixa.width / 2
  const cy = caixa.y + caixa.height / 2
  const raio = caixa.width * 0.4
  // Ângulo da tela (y para baixo): crescer é girar no sentido do relógio, como o `anguloDoPonteiro` da tela.
  const ponto = (graus: number) => ({ x: cx + raio * Math.cos((graus * Math.PI) / 180), y: cy + raio * Math.sin((graus * Math.PI) / 180) })
  let angulo = -90
  const inicio = ponto(angulo)
  if (dedo === undefined) await pagina.mouse.move(inicio.x, inicio.y)
  await mao.descer(inicio.x, inicio.y)
  const solte = moldura.getByText('Solte!', { exact: true }).first()
  for (let passo = 0; passo < PASSOS_DA_MAO_MAX; passo++) {
    angulo += horario ? PASSO_DA_MAO : -PASSO_DA_MAO
    const proximo = ponto(angulo)
    await mao.mover(proximo.x, proximo.y)
    if (await solte.isVisible()) break
  }
  await mao.subir()
}

test('G3: a jogadora arrasta o próprio disco com o mouse para o lado da vez, solta no clique de cada número e a porta de cofre abre', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'COFRE3', 'facil')
  await jogadora.getByRole('button', { name: 'Tentar abrir' }).click({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.getByText(/^Gire para a direita/), 'a tela do cofre deveria pedir o 1º número').toBeVisible({ timeout: ESPERA })

  // O 1º número pelo arrasto: o disco encaixa um (o aria-label do desenho conta os encaixados).
  await arrastarODiscoAteOClique(jogadora, moldura)
  await expect(moldura.getByRole('img', { name: /1 de 3 números encaixados/ }), 'arrastar o disco até o clique e soltar deveria encaixar o 1º número').toBeVisible({ timeout: ESPERA })

  const abriu = moldura.getByText('A porta abriu', { exact: true })
  for (let giro = 0; giro < 10 && !(await abriu.isVisible()); giro++) {
    if (!(await moldura.getByText(/^Gire para a (direita|esquerda)/).isVisible())) {
      await abriu.waitFor({ state: 'visible', timeout: ESPERA }).catch(() => undefined)
      continue
    }
    await arrastarODiscoAteOClique(jogadora, moldura)
  }
  await expect(abriu, 'só arrastando o disco, com os 3 números encaixados, a porta deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Cofre de disco, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
})

test('G4: no tablet, a jogadora arrasta o disco com o dedo (toque de verdade) até o clique de cada número e a porta de cofre abre', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'COFRE4', 'facil', true)
  const dedo = await dedoNaTela(jogadora)
  await jogadora.getByRole('button', { name: 'Tentar abrir' }).tap({ timeout: ESPERA })
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.getByText(/^Gire para a direita/), 'a tela do cofre deveria pedir o 1º número').toBeVisible({ timeout: ESPERA })

  await arrastarODiscoAteOClique(jogadora, moldura, dedo)
  await expect(moldura.getByRole('img', { name: /1 de 3 números encaixados/ }), 'arrastar o disco com o dedo até o clique e tirar o dedo deveria encaixar o 1º número').toBeVisible({ timeout: ESPERA })

  const abriu = moldura.getByText('A porta abriu', { exact: true })
  for (let giro = 0; giro < 10 && !(await abriu.isVisible()); giro++) {
    if (!(await moldura.getByText(/^Gire para a (direita|esquerda)/).isVisible())) {
      await abriu.waitFor({ state: 'visible', timeout: ESPERA }).catch(() => undefined)
      continue
    }
    await arrastarODiscoAteOClique(jogadora, moldura, dedo)
  }
  await expect(abriu, 'só com o dedo no disco, com os 3 números encaixados, a porta deveria abrir').toBeVisible({ timeout: ESPERA })
  await expect(mestre.getByText(/Bia abriu a porta\. Cofre de disco, Fácil\./).first()).toBeVisible({ timeout: ESPERA })
})
