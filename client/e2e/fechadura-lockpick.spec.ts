// LOCK PICK, A PORTA SIMPLES DE MADEIRA (docs/design/fechaduras/PLANO.md, tipo 1; pedido de 30/11/2026: "1-lock pick
// porta simples de madeira, para fazer o minigame tem que ter o item lock pick"). A jogadora, na tela DELA pela LAN, com
// o Lock pick na mochila e a ficha encostada na porta trancada, toca "Tentar abrir", SEGURA para erguer cada pino e SOLTA
// quando ele estala ("Solte!"); com os pinos travados o host confere, a moldura diz "A porta abriu" e a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como a jornada do núcleo (fechadura-nucleo-tentar-abrir.spec.ts).
// A jornada é SÓ de gestos: apertar e soltar o mouse sobre o botão, ler o texto da tela. Nenhum setState, evaluate de
// store nem store direto. Vista VERMELHA antes da tela de verdade existir (a provisória não tem "Segure para erguer").
//
// O 2º teste (LAB_FOLHA=1) não é jornada: mede a travada (p95 do quadro e tarefa longa) jogando em tempo real e grava a
// folha de contato e os prints de layout com o relógio da página parado (page.clock), quadro a quadro.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1471 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-lockpick.spec.ts --workers=1
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { DificuldadeDaFechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Lock pick'
const ID_CENA = 'scene_lockpick'
const CHAVE_DO_MAPA = 'map_lockpick'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/lockpick/provas'
/** O PNG que o screenshot devolve. */
type Foto = Awaited<ReturnType<Locator['screenshot']>>

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(dificuldade: DificuldadeDaFechadura, quebra: boolean): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      // A porta de madeira, trancada, com a fechadura de lock pick (sem quebrar: a prova não pode perder o item no meio).
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: quebra ? { tipo: 'lockpick', dificuldade } : { tipo: 'lockpick', dificuldade, quebra: false } }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(dificuldade: DificuldadeDaFechadura, quebra: boolean): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      // G3: a ajuda do atributo vai pelo rank no One Piece (2,5% por rank). Agilidade 950 é o R10, a mesma janela 25% maior
      // com que esta jornada de gestos foi escrita (antes, 30 pontos já davam o teto).
      atributos: { forca: 30, agilidade: 950, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      mochila: [{ id: 'vaga_lockpick', itemId: 'item_lock_pick', nome: 'Lock pick', quantidade: 1 }],
    },
  ]
  const aventura = { version: 1, id: 'adv_lockpick', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(dificuldade, quebra)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre abre a mesa, a Bia entra pela LAN e recebe a Lara (encostada na porta). */
async function biaNaPorta(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined, codigo: string, dificuldade: DificuldadeDaFechadura, quebra = false): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(dificuldade, quebra), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  return jogadora
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora com o Lock pick segura, solta no estalo de cada pino e a porta de madeira abre, só com gestos', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'LOCK01', 'facil')

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Lock pick · Fácil')

  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  await expect(segure, 'a tela do lock pick deveria ter o botão de segurar').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Pino 1 de 3')
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  // Cada pino: segura, espera o estalo ("Solte!") e solta. Passar do ponto só gasta uma folga: tenta de novo.
  for (let toque = 0; toque < 12 && !(await abriu.isVisible()); toque++) {
    if (!(await segure.isVisible())) {
      await segure.or(abriu).first().waitFor({ state: 'visible', timeout: ESPERA })
      continue
    }
    await segure.hover()
    await jogadora.mouse.down()
    await solte.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
    await jogadora.mouse.up()
  }
  await expect(abriu, 'com os 3 pinos travados o host deveria confirmar e a moldura dizer que a porta abriu').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  await expect(mestre.getByText(/Bia abriu a porta\. Lock pick, Fácil\./).first()).toBeVisible({ timeout: ESPERA })

  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(jogadora.getByRole('button', { name: 'Espiar pela porta' }), 'a porta aberta não deveria oferecer "Espiar"').toBeHidden({ timeout: ESPERA })
  await expect(tentarAbrir).toBeHidden()
})

test('a quebra do lock pick: segurando além do estalo os pinos escorregam, a tentativa falha e o host sorteia a quebra; quebrado, a porta pede outro e o mestre lê no registro, só com gestos', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  // Difícil: 40% de quebrar a cada falha; a Lara tem 1 Lock pick.
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'LOCK03', 'dificil', true)
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Lock pick · Difícil')
  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  const naoAbriu = moldura.getByText('Não abriu', { exact: true })
  const quebrou = moldura.getByText('Seu Lock pick quebrou.')

  // Falha de propósito (segura além do estalo) até o host sortear a quebra; 12 falhas a 40% = 99,8% de quebrar.
  for (let falha = 0; falha < 12 && !(await quebrou.isVisible()); falha++) {
    for (let escorregao = 0; escorregao < 10 && !(await naoAbriu.isVisible()); escorregao++) {
      await segure.or(naoAbriu).first().waitFor({ state: 'visible', timeout: ESPERA })
      if (await naoAbriu.isVisible()) break
      await segure.hover()
      await jogadora.mouse.down()
      await solte.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
      await solte.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined)
      await jogadora.mouse.up()
    }
    await expect(naoAbriu, 'os escorregões deveriam acabar a tentativa').toBeVisible({ timeout: ESPERA })
    if (await quebrou.isVisible()) break
    await expect(moldura).toContainText('Não abriu. Tente de novo.')
    await moldura.getByRole('button', { name: 'Tentar de novo' }).click()
  }
  await expect(quebrou, 'em 12 falhas no Difícil o lock pick deveria quebrar').toBeVisible()

  // Sem Lock pick na mochila, o host recusa a próxima tentativa.
  await moldura.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(moldura.getByText('Não dá agora', { exact: true })).toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Você precisa de um Lock pick na mochila.')
  await moldura.getByRole('button', { name: 'Fechar' }).click()

  // O mestre lê a quebra no aviso e, pelo "Ver", no registro da página Jogos.
  const aviso = mestre.getByText(/Bia quebrou um Lock pick/).first()
  await expect(aviso).toBeVisible({ timeout: ESPERA })
  await aviso.locator('xpath=ancestor::*[.//button[normalize-space()="Ver"]][1]').getByRole('button', { name: 'Ver' }).click()
  const registro = mestre.getByRole('region', { name: /Tentativas nas fechaduras/ })
  await expect(registro.locator('li').first(), 'a quebra deveria ficar no registro da página Jogos').toContainText('Quebrou o lock pick')
  await expect(registro.locator('li').first()).toContainText('Lock pick, Difícil')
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

/** Segura sobre o botão e anda o relógio parado em passos de `passoMs` até `pare` (ou o teto), guardando quadros. */
async function andarSegurando(pagina: Page, passoMs: number, vezes: number, aoQuadro: (ms: number) => Promise<void>, pare?: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < vezes; i++) {
    await pagina.clock.runFor(passoMs)
    await aoQuadro(passoMs)
    if (pare !== undefined && (await pare())) return
  }
}

test('provas do lock pick: travada em tempo real, folha de contato e prints de layout (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/lockpick/provas')
  test.setTimeout(420_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'LOCK02', 'normal')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  await expect(segure).toBeVisible({ timeout: ESPERA })

  // TRAVADA (camada 5): 3 toques em tempo real (a Normal tem 4 pinos: a porta continua trancada para a folha), soltando no estalo, medidos como o ux-driver.
  const medida = await medir(jogadora, 'lock pick: 3 toques segurando e soltando no estalo', async () => {
    for (let toque = 0; toque < 3; toque++) {
      await segure.waitFor({ state: 'visible', timeout: ESPERA })
      await segure.hover()
      await jogadora.mouse.down()
      await solte.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined)
      await jogadora.mouse.up()
    }
  })
  writeFileSync(`${PROVAS}/travada.json`, `${JSON.stringify({ ...medida, toques: 3, limiteDaTarefaLongaMs: TAREFA_LONGA_MS, limiteDoQuadroP95Ms: 20 }, null, 2)}\n`)
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  if (medida.frameP95Ms !== null) expect(medida.frameP95Ms).toBeLessThanOrEqual(20)

  // Começa de novo, com o relógio da página parado: cada quadro é um runFor.
  // O Playwright reage devagar para a janela da Normal (~290 ms): a tentativa medida pode ter acabado em "Não abriu".
  await moldura.getByRole('button', { name: /^(Desistir|Fechar)$/ }).click()
  await expect(moldura).toBeHidden()
  await jogadora.clock.install()
  await jogadora.clock.pauseAt((await jogadora.evaluate(() => Date.now())) + 200)
  await tentarAbrir.click()
  await jogadora.clock.runFor(400)
  await expect(segure).toBeVisible()

  const quadros: { png: Foto; rotulo: string }[] = []
  let t = 0
  const foto = async (alvo: Locator, rotulo: string) => quadros.push({ png: await alvo.screenshot(), rotulo: `${(t / 1000).toFixed(2)} s · ${rotulo}` })
  await foto(moldura, 'aberta, pino 1')
  await jogadora.screenshot({ path: `${PROVAS}/layout-1-inicio-1280.png` })
  // Pino 1: segura até o estalo e solta.
  await segure.hover()
  await jogadora.mouse.down()
  await andarSegurando(jogadora, 80, 40, async (ms) => { t += ms; if (quadros.length < 4) await foto(moldura, 'subindo') }, () => solte.isVisible())
  await foto(moldura, 'estalou: Solte!')
  await jogadora.screenshot({ path: `${PROVAS}/layout-2-no-ponto-1280.png` })
  await jogadora.mouse.up()
  await jogadora.clock.runFor(60); t += 60
  await foto(moldura, 'travou')
  await jogadora.clock.runFor(300); t += 300
  // Pino 2: segura e NÃO solta: passa do ponto e cai.
  await segure.hover()
  await jogadora.mouse.down()
  await andarSegurando(jogadora, 80, 40, async (ms) => { t += ms }, () => solte.isVisible())
  await foto(moldura, 'estalou (segue segurando)')
  await andarSegurando(jogadora, 60, 20, async (ms) => { t += ms }, async () => !(await solte.isVisible()))
  await foto(moldura, 'passou do ponto')
  await jogadora.screenshot({ path: `${PROVAS}/layout-3-passou-do-ponto-1280.png` })
  await jogadora.clock.runFor(200); t += 200
  await foto(moldura, 'o pino cai')
  await jogadora.mouse.up()
  await jogadora.clock.runFor(400); t += 400
  await foto(moldura, 'pronto de novo')
  // Os pinos que faltam: solta no estalo.
  for (let pino = 0; pino < 4 && (await segure.isVisible()); pino++) {
    await segure.hover()
    await jogadora.mouse.down()
    await andarSegurando(jogadora, 80, 40, async (ms) => { t += ms }, () => solte.isVisible())
    if (quadros.length < 13) await foto(moldura, `pino ${pino + 2} no ponto`)
    await jogadora.mouse.up()
    await jogadora.clock.runFor(60); t += 60
    if (quadros.length < 14) await foto(moldura, 'travou')
    await jogadora.clock.runFor(300); t += 300
  }
  await foto(moldura, 'o trinco recolhe')
  await jogadora.clock.runFor(800); t += 800
  await foto(moldura, 'conferindo / abriu')
  await gravarFolha(context, quadros.slice(0, 16), `${PROVAS}/folha-de-contato.png`)
  expect(quadros.length).toBeGreaterThanOrEqual(12)

  // O gráfico do estado (camada 2, gerado sem tela por gerar-provas.mts) vira PNG para olhar.
  for (const dificuldade of ['facil', 'normal', 'dificil']) {
    const grafico = await context.newPage()
    await grafico.setViewportSize({ width: 960, height: 360 })
    await grafico.setContent(`<body style="margin:0"><img alt="" src="data:image/svg+xml;base64,${readFileSync(`${PROVAS}/grafico-${dificuldade}.svg`).toString('base64')}"></body>`)
    await grafico.locator('img').screenshot({ path: `${PROVAS}/grafico-${dificuldade}.png` })
    await grafico.close()
  }
})

/**
 * G3b: O TREMOR MEDIDO NO NAVEGADOR (antes só no modelo do WAAPI, `fechaduras/tremor.test.ts`). O estalo treme o corpo
 * da fechadura (1,5 px, 140 ms) e o escorregão treme a gazua (3 px, 140 ms). Só para a medida, as animações novas
 * nascem pausadas e cada instante é posto à mão (o WAAPI corre no relógio de verdade, fora do `clock` do Playwright);
 * mede-se o lado da caixa do desenho a cada instante. Grava `tremor-do-estalo.json` e a folha `folha-do-tremor.png`.
 */
test('provas do lock pick: o tremor do estalo e do escorregão medidos no navegador, com folha de contato (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/lockpick/provas')
  test.setTimeout(300_000)
  // `LAB_PROVAS` desvia o json e a folha para outra pasta: rodar a prova (a vermelha, por exemplo) sem regravar as do plano.
  const destino = process.env.LAB_PROVAS ?? PROVAS
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'LOCK03', 'normal')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await jogadora.clock.install()
  await jogadora.clock.pauseAt((await jogadora.evaluate(() => Date.now())) + 200)
  await tentarAbrir.click()
  await jogadora.clock.runFor(400)
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  const segure = moldura.getByRole('button', { name: 'Segure para erguer o pino' })
  const solte = moldura.getByRole('button', { name: 'Solte!' })
  await expect(segure).toBeVisible()
  await jogadora.evaluate(() => {
    const original = Element.prototype.animate
    Element.prototype.animate = function (this: Element, ...args: Parameters<Element['animate']>) {
      const animacao = original.apply(this, args)
      animacao.pause()
      return animacao
    }
  })
  const INSTANTES = [0, 12, 23, 35, 47, 70, 93, 117, 140]
  const quadros: { png: Foto; rotulo: string }[] = []
  /** Põe as animações no instante e mede quanto o desenho andou de lado (px de tela). */
  async function medirTremor(alvo: Locator, nome: string): Promise<{ ms: number; dx: number }[]> {
    const medida: { ms: number; dx: number }[] = []
    let parado: number | null = null
    for (const ms of [...INSTANTES, 400]) {
      await jogadora.evaluate((instante) => {
        for (const animacao of document.getAnimations()) {
          animacao.pause()
          animacao.currentTime = instante
        }
      }, ms)
      const x = (await alvo.boundingBox())?.x ?? Number.NaN
      parado ??= x
      medida.push({ ms, dx: Math.round((x - parado) * 100) / 100 })
      if (ms !== 400 && quadros.length < 16) quadros.push({ png: await moldura.screenshot({ animations: 'allow' }), rotulo: `${nome} · ${ms} ms` })
    }
    // O tremor medido sai de cena: o próximo instante posto à mão mexe só o tremor seguinte.
    await jogadora.evaluate(() => {
      for (const animacao of document.getAnimations()) animacao.cancel()
    })
    return medida
  }
  // O estalo: segura até "Solte!" (o relógio da página anda em passos de 40 ms).
  await segure.hover()
  await jogadora.mouse.down()
  for (let i = 0; i < 60 && !(await solte.isVisible()); i++) await jogadora.clock.runFor(40)
  await expect(solte).toBeVisible()
  const estalo = await medirTremor(moldura.locator('.lp-corpo'), 'estalo')
  // O escorregão: segue segurando além do ponto até o pino cair.
  for (let i = 0; i < 40 && (await solte.isVisible()); i++) await jogadora.clock.runFor(40)
  const escorregao = await medirTremor(moldura.locator('.lp-gazua__haste'), 'escorregão')
  await jogadora.mouse.up()
  writeFileSync(`${destino}/tremor-do-estalo.json`, `${JSON.stringify({ instantesMs: INSTANTES, estalo, escorregao }, null, 2)}\n`)
  await gravarFolha(context, quadros, `${destino}/folha-do-tremor.png`)
  for (const [nome, medida, nominal] of [['estalo', estalo, 1.5], ['escorregão', escorregao, 3]] as const) {
    const pico = Math.max(...medida.map((q) => Math.abs(q.dx)))
    const texto = `${nome}: ${JSON.stringify(medida)}`
    // Mexe de verdade (pelo menos metade do nominal, na escala do desenho) e volta ao lugar no fim.
    expect(pico, texto).toBeGreaterThanOrEqual(nominal / 2)
    expect(medida[medida.length - 1].dx, texto).toBe(0)
    // Sem o vai e volta espremido no começo (o defeito do ease-out na animação inteira): na metade do 1º trecho
    // (23 ms de 46,7) o desenho está entre 25% e 85% do 1º extremo (47 ms).
    const meio = Math.abs(medida.find((q) => q.ms === 23)?.dx ?? 0)
    const extremo = Math.abs(medida.find((q) => q.ms === 47)?.dx ?? Number.NaN)
    expect(meio / extremo, texto).toBeGreaterThan(0.25)
    expect(meio / extremo, texto).toBeLessThan(0.85)
  }
})
