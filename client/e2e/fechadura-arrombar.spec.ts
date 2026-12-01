// ARROMBAR, QUALQUER PORTA SEM FERRAMENTA (docs/design/fechaduras/PLANO.md, tipo 6; o "mais 3 tipos você decide" do
// pedido de 30/11/2026). A jogadora, na tela DELA pela LAN, SEM nenhum item na mochila, com a ficha encostada na porta
// trancada, toca "Tentar abrir" e empurra (clique no botão) quando o marcador passa pela zona clara da barra de força.
// 1ª tentativa: empurra fora da zona até o fôlego acabar; o host diz "A porta aguentou." e o MESTRE lê o barulho
// ("Barulho: Bia tentou arrombar uma porta"). 2ª tentativa ("Tentar de novo"): 3 golpes certos seguidos; o host confere,
// a moldura diz "A porta abriu", o mestre lê "Bia abriu a porta. Arrombar, Fácil." e a porta abre.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como a jornada do núcleo. A jornada é SÓ de cliques: apertar o
// mouse sobre o botão e ler o texto da tela. Nenhum setState, evaluate de store nem store direto. O relógio da página
// da jogadora fica PARADO (page.clock): cada quadro é um runFor de 16 ms, e ela lê o botão ("Agora!" ou "Empurrar")
// antes de apertar. Isso tira a sorte da latência do Playwright (a zona da Fácil dura ~200 ms) sem tocar no estado:
// o que se mede em tempo real (a reação de gente) é a camada 1, o robô. Vista VERMELHA antes da tela de verdade
// existir (a provisória não tem "Empurrar").
//
// O 2º teste (LAB_FOLHA=1) não é jornada: mede a travada (p95 do quadro e tarefa longa) empurrando em tempo real e grava
// a folha de contato e os prints de layout.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1473 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/fechadura-arrombar.spec.ts --workers=1
import { test, expect, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { DificuldadeDaFechadura, Fechadura } from '../src/lib/fechaduras/tipos'
import type { MapData, Token, Wall } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Arrombar'
const ID_CENA = 'scene_arrombar'
const CHAVE_DO_MAPA = 'map_arrombar'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const X_DA_PAREDE = 8 * GRADE
const PROVAS = '../docs/design/fechaduras/arrombar/provas'
/** Um quadro do relógio parado. */
const QUADRO_MS = 16
/** O recuo depois de cada empurrão (logica.ts, RECUO_MS = 380) com folga. */
const DEPOIS_DO_RECUO_MS = 420
/** A tela espera 0,7 s depois do fim para a moldura conferir (ESPERA_DO_FIM_MS) com folga. */
const DEPOIS_DO_FIM_MS = 800
/** O PNG que o screenshot devolve. */
type Foto = Awaited<ReturnType<Locator['screenshot']>>

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PAREDE, y1, x2: X_DA_PAREDE, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(dificuldade: DificuldadeDaFechadura, opcoes: Pick<Fechadura, 'cansaS'>): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      // A porta trancada com Arrombar no padrão: faz barulho (ligado) e não cansa (desligado).
      parede('w-porta', 4 * GRADE, 5 * GRADE, { open: false, locked: true, kind: 'normal', fechadura: { tipo: 'arrombar', dificuldade, ...opcoes } }),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
    ],
    tokens: [lara],
  }
}

function disco(dificuldade: DificuldadeDaFechadura, opcoes: Pick<Fechadura, 'cansaS'>): Record<string, string> {
  const personagens = [
    {
      id: ID_PERSONAGEM,
      tipo: 'jogador',
      nome: FICHA,
      atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
      recursos: { hp: 100, sp: 50 },
      maximos: { hp: 100, sp: 50 },
      // Sem ferramenta: Arrombar não pede item nenhum.
      mochila: [],
    },
  ]
  const aventura = { version: 1, id: 'adv_arrombar', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa(dificuldade, opcoes)),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O mestre abre a mesa, a Bia entra pela LAN e recebe a Lara (encostada na porta). */
async function biaNaPorta(mestre: Page, browser: Parameters<typeof jogadoraEntra>[0], baseURL: string | undefined, codigo: string, dificuldade: DificuldadeDaFechadura, opcoes: Pick<Fechadura, 'cansaS'> = {}): Promise<Page> {
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(dificuldade, opcoes), aventura: AVENTURA, codigo, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  return jogadora
}

/** Para o relógio da página da jogadora: daqui em diante cada quadro é um runFor. */
async function pararORelogio(jogadora: Page): Promise<void> {
  await jogadora.clock.install()
  await jogadora.clock.pauseAt(Date.now() + 1_000)
}

/** Anda o relógio parado de quadro em quadro até o botão dizer `rotulo` (o que a jogadora vê). */
async function esperarOBotaoDizer(jogadora: Page, botao: Locator, rotulo: 'Agora!' | 'Empurrar', tetoDeQuadros = 400): Promise<void> {
  for (let i = 0; i < tetoDeQuadros; i++) {
    if ((await botao.textContent()) === rotulo) return
    await jogadora.clock.runFor(QUADRO_MS)
  }
  throw new Error(`o botão nunca disse "${rotulo}" em ${tetoDeQuadros} quadros`)
}

/** Aperta o mouse sobre o botão (o empurrão sai no apertar) e solta. */
async function empurrar(jogadora: Page, botao: Locator): Promise<void> {
  await botao.hover()
  await jogadora.mouse.down()
  await jogadora.mouse.up()
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a jogadora sem ferramenta arromba a porta: fora da zona o fôlego acaba e o mestre ouve; na zona, 3 golpes seguidos abrem, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'ARRB01', 'facil')

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir, 'a jogadora encostada na porta trancada deveria ver "Tentar abrir"').toBeVisible({ timeout: ESPERA })
  await pararORelogio(jogadora)
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Arrombar · Fácil')

  const botao = moldura.getByRole('button', { name: /^(Empurrar|Agora!)$/ })
  await expect(botao, 'a tela de Arrombar deveria ter o botão de empurrar').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('O relógio começa no primeiro empurrão.')
  await expect(moldura).toContainText('Arrombar faz barulho: o mestre fica sabendo.')
  await expect(moldura.getByRole('img', { name: 'Fôlego: 3 de 3' })).toBeVisible()

  // 1ª tentativa: empurra com o marcador FORA da zona até o fôlego acabar.
  for (let erro = 1; erro <= 3; erro++) {
    await esperarOBotaoDizer(jogadora, botao, 'Empurrar')
    await empurrar(jogadora, botao)
    if (erro < 3) {
      await expect(moldura.getByRole('img', { name: `Fôlego: ${3 - erro} de 3` }), 'fora da zona deveria gastar um fôlego').toBeVisible()
      await jogadora.clock.runFor(DEPOIS_DO_RECUO_MS)
    }
  }
  await expect(moldura.getByRole('button', { name: 'Sem fôlego' })).toBeVisible()
  await jogadora.clock.runFor(DEPOIS_DO_FIM_MS)
  await expect(moldura.getByText('Não abriu', { exact: true }), 'sem fôlego o host deveria dizer que a porta aguentou').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A porta aguentou.')
  await expect(mestre.getByText(/Barulho: Bia tentou arrombar uma porta/).first(), 'o mestre deveria ouvir a tentativa').toBeVisible({ timeout: ESPERA })

  // 2ª tentativa: empurra quando o botão diz "Agora!" (o marcador na zona); 3 golpes certos seguidos.
  await moldura.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(botao).toBeVisible({ timeout: ESPERA })
  for (let golpe = 1; golpe <= 3; golpe++) {
    await esperarOBotaoDizer(jogadora, botao, 'Agora!')
    await empurrar(jogadora, botao)
    if (golpe < 3) {
      await expect(moldura.getByRole('img', { name: `Golpes seguidos: ${golpe} de 3` }), 'na zona deveria contar um golpe certo').toBeVisible()
      await jogadora.clock.runFor(DEPOIS_DO_RECUO_MS)
    }
  }
  await expect(moldura.getByRole('button', { name: 'Cedeu!' })).toBeVisible()
  await jogadora.clock.runFor(DEPOIS_DO_FIM_MS)
  const abriu = moldura.getByText('A porta abriu', { exact: true })
  await expect(abriu, 'com 3 golpes seguidos o host deveria confirmar e a moldura dizer que a porta abriu').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A fechadura cedeu. A porta abriu.')
  await expect(mestre.getByText(/Bia abriu a porta\. Arrombar, Fácil\./).first()).toBeVisible({ timeout: ESPERA })

  await moldura.getByRole('button', { name: 'Fechar' }).click()
  await expect(moldura).toBeHidden()
  await expect(tentarAbrir, 'a porta aberta não deveria oferecer "Tentar abrir"').toBeHidden({ timeout: ESPERA })
})

/** O mestre abre a página Jogos pelo "Ver" do aviso que tem `texto` e lê a linha do registro das tentativas. */
async function mestreLeORegistro(mestre: Page, texto: RegExp): Promise<Locator> {
  const aviso = mestre.getByText(texto).first()
  await expect(aviso, 'o mestre deveria ver o aviso da tentativa').toBeVisible({ timeout: ESPERA })
  await aviso.locator('xpath=ancestor::*[.//button[normalize-space()="Ver"]][1]').getByRole('button', { name: 'Ver' }).click()
  const registro = mestre.getByRole('region', { name: /Tentativas nas fechaduras/ })
  await expect(registro, 'o "Ver" deveria abrir a página Jogos com o registro das tentativas').toBeVisible({ timeout: ESPERA })
  return registro
}

test('Cansa: depois de falhar, a ficha fica sem fôlego na porta pelo tempo do mestre e volta depois; a Força da ficha alarga a zona; o barulho fica no registro da página Jogos, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'ARRB03', 'facil', { cansaS: 5 })

  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await pararORelogio(jogadora)
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  await expect(moldura).toContainText('Arrombar · Fácil')
  // G3: no One Piece a Força tem tabela de rank, e 30 é o R1 (2,5% por rank); antes era 1% por ponto, e quase toda ficha batia no teto.
  await expect(moldura, 'a Força 30 da Lara (R1) deveria alargar a zona pelo rank').toContainText('Força 30 (R1): zona 2,5% maior.')

  const botao = moldura.getByRole('button', { name: /^(Empurrar|Agora!)$/ })
  for (let erro = 1; erro <= 3; erro++) {
    await esperarOBotaoDizer(jogadora, botao, 'Empurrar')
    await empurrar(jogadora, botao)
    if (erro < 3) await jogadora.clock.runFor(DEPOIS_DO_RECUO_MS)
  }
  await jogadora.clock.runFor(DEPOIS_DO_FIM_MS)
  await expect(moldura.getByText('Não abriu', { exact: true })).toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('A porta aguentou. Recupere o fôlego por 5 s.')

  // Sem fôlego: o host recusa a próxima tentativa nesta porta até o tempo do mestre passar.
  await moldura.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(moldura.getByText('Não dá agora', { exact: true }), 'sem fôlego o host deveria recusar').toBeVisible({ timeout: ESPERA })
  await expect(moldura).toContainText('Você ainda está sem fôlego. Espere um pouco.')
  await moldura.getByRole('button', { name: 'Fechar' }).click()

  const registro = await mestreLeORegistro(mestre, /Barulho: Bia tentou arrombar uma porta/)
  await expect(registro.locator('li').first(), 'a tentativa barulhenta deveria ficar no registro').toContainText('Barulho')
  await expect(registro.locator('li').first()).toContainText('Arrombar, Fácil')
  await expect(registro.locator('li').first()).toContainText('Bia (Lara)')

  // Passado o fôlego (5 s no relógio do host), a porta aceita de novo.
  await mestre.waitForTimeout(5_500)
  await tentarAbrir.click()
  await expect(botao, 'descansada, a jogadora volta a empurrar').toBeVisible({ timeout: ESPERA })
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

test('provas do arrombar: travada em tempo real, folha de contato e prints de layout (LAB_FOLHA=1)', async ({ page: mestre, browser, baseURL, context }) => {
  test.skip(process.env.LAB_FOLHA !== '1', 'só com LAB_FOLHA=1: grava as provas em docs/design/fechaduras/arrombar/provas')
  test.setTimeout(420_000)
  const jogadora = await biaNaPorta(mestre, browser, baseURL, 'ARRB02', 'normal')
  const tentarAbrir = jogadora.getByRole('button', { name: 'Tentar abrir' })
  await expect(tentarAbrir).toBeVisible({ timeout: ESPERA })
  await tentarAbrir.click()
  const moldura = jogadora.getByRole('dialog', { name: 'Porta trancada' })
  const botao = moldura.getByRole('button', { name: /^(Empurrar|Agora!)$/ })
  await expect(botao).toBeVisible({ timeout: ESPERA })

  // TRAVADA (camada 5): empurrões em tempo real, com o marcador correndo, medidos como o ux-driver.
  const medida = await medir(jogadora, 'arrombar: empurrões em tempo real', async () => {
    for (let k = 0; k < 4 && (await botao.isVisible()); k++) {
      await jogadora.waitForTimeout(450)
      if (await botao.isVisible()) await empurrar(jogadora, botao)
    }
  })
  writeFileSync(`${PROVAS}/travada.json`, `${JSON.stringify({ ...medida, empurroes: 4, limiteDaTarefaLongaMs: TAREFA_LONGA_MS, limiteDoQuadroP95Ms: 20 }, null, 2)}\n`)
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  if (medida.frameP95Ms !== null) expect(medida.frameP95Ms).toBeLessThanOrEqual(20)

  // Começa de novo, com o relógio da página parado: cada quadro é um runFor.
  await moldura.getByRole('button', { name: /^(Desistir|Fechar)$/ }).click()
  await expect(moldura).toBeHidden()
  await pararORelogio(jogadora)
  await tentarAbrir.click()
  await expect(botao).toBeVisible({ timeout: ESPERA })

  const quadros: { png: Foto; rotulo: string }[] = []
  let t = 0
  const andar = async (ms: number) => {
    await jogadora.clock.runFor(ms)
    t += ms
  }
  const foto = async (rotulo: string) => quadros.push({ png: await moldura.screenshot(), rotulo: `${(t / 1000).toFixed(2)} s · ${rotulo}` })
  /** Anda de quadro em quadro até o botão dizer `rotulo`. */
  const ate = async (rotulo: 'Agora!' | 'Empurrar') => {
    for (let i = 0; i < 400 && (await botao.textContent()) !== rotulo; i++) await andar(QUADRO_MS)
  }
  await foto('aberta, o marcador corre')
  await jogadora.screenshot({ path: `${PROVAS}/layout-1-inicio-1280.png` })
  await andar(240)
  await foto('o marcador vai')
  await ate('Agora!')
  await foto('na zona: Agora!')
  await jogadora.screenshot({ path: `${PROVAS}/layout-2-na-zona-1280.png` })
  await empurrar(jogadora, botao)
  await andar(QUADRO_MS)
  await foto('golpe 1: a fresta abre')
  await andar(200)
  await foto('a zona mudou de lugar')
  await andar(DEPOIS_DO_RECUO_MS - 200)
  await ate('Empurrar')
  await empurrar(jogadora, botao)
  await andar(QUADRO_MS)
  await foto('fora da zona: fôlego gasto')
  await andar(200)
  await foto('a porta volta')
  await andar(DEPOIS_DO_RECUO_MS - 200)
  for (let golpe = 1; golpe <= 3; golpe++) {
    await ate('Agora!')
    if (golpe === 1) await foto('na zona de novo')
    await empurrar(jogadora, botao)
    await andar(QUADRO_MS)
    if (golpe < 3) {
      await foto(`golpe ${golpe} seguido`)
      await andar(DEPOIS_DO_RECUO_MS)
    }
  }
  // A porta gira por transição de CSS, que anda no relógio de verdade (o page.clock não a controla): os quadros
  // daqui saem em tempo real, com o tempo medido no Node.
  const inicioDoGiro = Date.now()
  for (let k = 0; k < 4; k++) {
    quadros.push({ png: await moldura.screenshot(), rotulo: `${(t / 1000).toFixed(2)} s + ${Date.now() - inicioDoGiro} ms reais · a porta cede` })
  }
  await jogadora.screenshot({ path: `${PROVAS}/layout-3-cedeu-1280.png` })
  await andar(DEPOIS_DO_FIM_MS)
  await expect(moldura.getByText('A porta abriu', { exact: true })).toBeVisible({ timeout: ESPERA })
  await foto('o host conferiu: abriu')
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
