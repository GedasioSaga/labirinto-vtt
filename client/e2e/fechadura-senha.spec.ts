// SENHA, A PORTA DE TECNOLOGIA (docs/design/fechaduras/PLANO.md, tipo 3; pedido de 30/11/2026: "3-Eu quero um para porta
// tecnologia que tem que colocar uma senha"). A jogadora, na tela DELA pela LAN, com a ficha encostada na porta trancada,
// toca "Tentar abrir", lê a dica do mestre, digita no painel uma senha errada (o host confere: NEGADO, "Restam 2
// tentativas", o mestre lê "Bia errou a senha"), digita a certa e a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como as jornadas do núcleo e do lock pick. A jornada é SÓ de
// cliques nas teclas do painel e leitura da tela. Nenhum setState, evaluate de store nem store direto. Vista VERMELHA
// antes da tela de verdade existir (a provisória não tem as teclas do painel).
//
// O 2º teste (LAB_FOLHA=1) não é jornada: mede a travada (p95 do quadro e tarefa longa) digitando em tempo real e grava a
// folha de contato e os prints de layout com o relógio da página parado (page.clock). Ali um evaluate faz a animação
// nova (o tremor do NEGADO) nascer pausada e outro a põe em cada instante, para a folha; nada do estado do app.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1473 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-senha.spec.ts --workers=1
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Fechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Senha'
const ID_CENA = 'scene_senha'
const CHAVE_DO_MAPA = 'map_senha'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/senha/provas'
/** A porta de tecnologia da prova: senha 4271, dica do mestre, trava depois de 3 erros. */
const FECHADURA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '4271', dica: 'O ano da queda, de trás para frente.', travaApos: 3 }
/** O PNG que o screenshot devolve. */
type Foto = Awaited<ReturnType<Locator['screenshot']>>

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: FECHADURA }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
    },
  ]
  const aventura = { version: 1, id: 'adv_senha', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre abre a mesa, a Bia entra pela LAN e recebe a Lara (encostada na porta). */
async function biaNaPorta(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined, codigo: string): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  return jogadora
}

/** Clica as teclas do painel, uma por uma. */
async function digitar(moldura: Locator, texto: string): Promise<void> {
  for (const tecla of texto) await moldura.getByRole('button', { name: tecla, exact: true }).click()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora digita a senha no painel da porta de tecnologia: a errada dá NEGADO, a certa abre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'SENHA1')

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Senha · Normal')

  const um = moldura.getByRole('button', { name: '1', exact: true })
  await expect(um, 'a tela da senha deveria ter o painel com as teclas').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('O ano da queda, de trás para frente.')
  const visor = moldura.getByRole('img', { name: /^Visor/ })
  await expect(visor).toHaveAccessibleName('Visor vazio')

  // A errada: o host confere e responde NEGADO; a senha nunca chegou à jogadora.
  await digitar(moldura, '1234')
  await expect(visor, 'o visor mostra só pontos').toHaveAccessibleName('Visor: 4 caracteres')
  await expect(visor, 'no Normal o visor não mostra nenhum número').toHaveText('')
  await moldura.getByRole('button', { name: 'Confirmar a senha' }).click()
  await expect(moldura.getByRole('img', { name: 'Visor: negado' }), 'a senha errada deveria dar NEGADO no visor').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Senha errada. Restam 2 tentativas.')
  await expect(mestre.getByText('Bia errou a senha').first(), 'o mestre deveria ler a tentativa errada').toBeVisible({ timeout: ESPERA })

  // A certa: apagar um no meio também vale.
  await digitar(moldura, '427')
  await moldura.getByRole('button', { name: 'Apagar um' }).click()
  await expect(visor).toHaveAccessibleName('Visor: 2 caracteres')
  await digitar(moldura, '71')
  await moldura.getByRole('button', { name: 'Confirmar a senha' }).click()
  await expect(moldura.getByText('A porta abriu', { exact: true }), 'com a senha certa o host deveria abrir a porta').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  await expect(mestre.getByText(/Bia abriu a porta\. Senha, Normal\./).first()).toBeVisible({ timeout: ESPERA })

  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(tentarAbrir, 'a porta aberta não oferece mais "Tentar abrir"').toBeHidden({ timeout: ESPERA })
})

test('o TRAVADO da senha: 3 erros travam o painel, a porta recusa a próxima tentativa e o mestre lê no registro da página Jogos, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'SENHA3')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura.getByRole('button', { name: '1', exact: true })).toBeVisible({ timeout: ESPERA })

  const avisos = ['Senha errada. Restam 2 tentativas.', 'Senha errada. Resta 1 tentativa.', 'Senha errada. A fechadura travou.']
  for (const [i, aviso] of avisos.entries()) {
    await digitar(moldura, `111${i}`)
    await moldura.getByRole('button', { name: 'Confirmar a senha' }).click()
    await expect(moldura, `o ${i + 1}º erro`).toContainText(aviso, { timeout: ESPERA })
    if (i < 2) await expect(moldura.getByRole('img', { name: 'Visor: negado' })).toBeVisible({ timeout: ESPERA })
  }
  await expect(moldura, 'no 3º erro o visor deveria dizer TRAVADO').toContainText('TRAVADO')

  // Travada, a porta recusa até o mestre destravar.
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await tentarAbrir.click()
  await expect(moldura.getByText('Não dá agora', { exact: true }), 'a porta travada deveria recusar').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura travou. Só o mestre destrava.')
  await moldura.getByRole('button', { name: 'Fechar' }).click()

  const aviso = mestre.getByText(/A fechadura travou: destrave no editor da porta/).first()
  await expect(aviso).toBeVisible({ timeout: ESPERA })
  await aviso.locator('xpath=ancestor::*[.//button[normalize-space()="Ver"]][1]').getByRole('button', { name: 'Ver' }).click()
  const registro = mestre.getByRole('region', { name: /Tentativas nas fechaduras/ })
  await expect(registro.locator('li').first(), 'a trava deveria ficar no registro').toContainText('Travou')
  await expect(registro.locator('li').nth(1)).toContainText('Senha errada')
  await expect(registro.locator('li')).toHaveCount(3)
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

test('provas da senha: travada em tempo real, folha de contato e prints de layout (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/senha/provas')
  test.setTimeout(420_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'SENHA2')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  const ok = moldura.getByRole('button', { name: 'Confirmar a senha' })
  const negado = moldura.getByRole('img', { name: 'Visor: negado' })
  await expect(moldura.getByRole('button', { name: '1', exact: true })).toBeVisible({ timeout: ESPERA })
  await jogadora.screenshot({ path: `${PROVAS}/layout-1-inicio-1280.png` })

  // O teclado ABC (print de layout), depois volta ao 123 limpo.
  await moldura.getByRole('button', { name: 'ABC' }).click()
  await digitar(moldura, 'LAB')
  await jogadora.screenshot({ path: `${PROVAS}/layout-2-teclado-abc-1280.png` })
  for (let i = 0; i < 3; i++) await moldura.getByRole('button', { name: 'Apagar um' }).click()
  await moldura.getByRole('button', { name: '123' }).click()

  // TRAVADA (camada 5): 4 teclas e o Enter DO TECLADO DO COMPUTADOR em tempo real, até o NEGADO (a senha errada: a porta
  // continua trancada para a folha). Prova também que o teclado físico digita, apaga e confirma.
  const visor = moldura.getByRole('img', { name: /^Visor/ })
  await jogadora.keyboard.type('x9')
  await expect(visor, 'o teclado do computador digita no painel').toHaveAccessibleName('Visor: 2 caracteres')
  await jogadora.keyboard.press('Backspace')
  await jogadora.keyboard.press('Backspace')
  await expect(visor, 'o Backspace apaga um').toHaveAccessibleName('Visor vazio')
  const medida = await medir(jogadora, 'senha: 4 teclas e Enter no teclado do computador, e o NEGADO do host', async () => {
    await jogadora.keyboard.type('9876', { delay: 120 })
    await jogadora.keyboard.press('Enter')
    await negado.waitFor({ state: 'visible', timeout: ESPERA })
  })
  writeFileSync(`${PROVAS}/travada.json`, `${JSON.stringify({ ...medida, gesto: '4 teclas e Enter no teclado do computador, e o NEGADO do host', limiteDaTarefaLongaMs: TAREFA_LONGA_MS, limiteDoQuadroP95Ms: 20 }, null, 2)}\n`)
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  if (medida.frameP95Ms !== null) expect(medida.frameP95Ms).toBeLessThanOrEqual(20)
  await jogadora.screenshot({ path: `${PROVAS}/layout-3-negado-1280.png` })

  // A folha, com o relógio da página parado: cada quadro é um runFor.
  await moldura.getByRole('button', { name: 'Desistir' }).click()
  await expect(moldura).toBeHidden()
  await jogadora.clock.install()
  await jogadora.clock.pauseAt((await jogadora.evaluate(() => Date.now())) + 200)
  await tentarAbrir.click()
  await jogadora.clock.runFor(400)
  await expect(ok).toBeVisible()

  const quadros: { png: Foto; rotulo: string }[] = []
  let t = 0
  const foto = async (rotulo: string) => quadros.push({ png: await moldura.screenshot({ animations: 'allow' }), rotulo: `${(t / 1000).toFixed(2)} s · ${rotulo}` })
  const andar = async (ms: number) => {
    await jogadora.clock.runFor(ms)
    t += ms
  }
  await foto('aberta, visor vazio')
  // O aperto da tecla: segura o 1 e fotografa afundada.
  await moldura.getByRole('button', { name: '1', exact: true }).hover()
  await jogadora.mouse.down()
  await foto('apertando 1')
  await jogadora.mouse.up()
  await andar(300)
  await foto('1 ponto')
  for (const [i, tecla] of [...'235'].entries()) {
    await moldura.getByRole('button', { name: tecla, exact: true }).click()
    await andar(320)
    if (i > 0) await foto(`${i + 2} pontos`)
  }
  // Só para a folha: a animação nova (o tremor do NEGADO, WAAPI, que corre no relógio de verdade) nasce pausada.
  await jogadora.evaluate(() => {
    const original = Element.prototype.animate
    Element.prototype.animate = function (this: Element, ...args: Parameters<Element['animate']>) {
      const animacao = original.apply(this, args)
      animacao.pause()
      return animacao
    }
  })
  await ok.click()
  await negado.waitFor({ state: 'visible', timeout: ESPERA })
  // O tremor do NEGADO, quadro a quadro: põe as animações do documento no instante pedido (só o desenho).
  const painel = moldura.locator('.fch-senha__painel')
  const tremor: { ms: number; dx: number }[] = []
  let xParado: number | null = null
  for (const ms of [0, 30, 60, 120, 180, 300]) {
    await jogadora.evaluate((instante) => {
      for (const animacao of document.getAnimations()) {
        animacao.pause()
        animacao.currentTime = instante
      }
    }, ms)
    const x = (await painel.boundingBox())?.x ?? 0
    xParado ??= x
    tremor.push({ ms, dx: Math.round((x - xParado) * 10) / 10 })
    if (ms !== 30) quadros.push({ png: await moldura.screenshot({ animations: 'allow' }), rotulo: `${((t + ms) / 1000).toFixed(2)} s · NEGADO, tremor ${ms} ms` })
  }
  // O tremor medido (px de lado a cada instante): mexe e volta ao lugar.
  writeFileSync(`${PROVAS}/tremor-do-negado.json`, `${JSON.stringify(tremor)}\n`)
  expect(Math.max(...tremor.map((q) => Math.abs(q.dx))), JSON.stringify(tremor)).toBeGreaterThan(2)
  expect(tremor[tremor.length - 1].dx).toBe(0)
  await andar(500)
  await foto('NEGADO ainda no visor')
  await andar(450)
  await foto('o visor volta a pedir')
  await digitar(moldura, '42')
  await andar(300)
  await foto('a certa: 2 pontos')
  await digitar(moldura, '71')
  await andar(300)
  await foto('a certa: 4 pontos')
  await ok.click()
  await expect(moldura.getByText('A porta abriu', { exact: true })).toBeVisible({ timeout: ESPERA })
  await andar(300)
  await foto('o host confere: a porta abriu')
  await gravarFolha(context, quadros.slice(0, 16), `${PROVAS}/folha-de-contato.png`)
  expect(quadros.length).toBeGreaterThanOrEqual(12)

  // O gráfico do estado (camada 2, gerado sem tela por gerar-provas.mts) vira PNG para olhar.
  for (const dificuldade of ['facil', 'normal', 'dificil']) {
    const grafico = await context.newPage()
    await grafico.setViewportSize({ width: 960, height: 340 })
    await grafico.setContent(`<body style="margin:0"><img alt="" src="data:image/svg+xml;base64,${readFileSync(`${PROVAS}/grafico-${dificuldade}.svg`).toString('base64')}"></body>`)
    await grafico.locator('img').screenshot({ path: `${PROVAS}/grafico-${dificuldade}.png` })
    await grafico.close()
  }
})
