// OS OBJETOS DA MARINHA (25/12/2026, docs/planos/objetos-da-marinha-2026-12-25.md): o mestre põe a torre, troca a cor dela,
// põe dois postes e estica o fio entre eles; a jogadora vê a torre na cor escolhida; o mestre salva, sai, reabre e está tudo
// lá. SÓ cliques e teclas (a LAN de mentira); o mapa do mestre só é LIDO.
//
// O QUE PROVA:
//   1. A cor pronta escolhida na ficha pinta a torre nas DUAS telas (a cor lida do print, antes e depois).
//   2. O próximo objeto já nasce com a última cor (o poste sai vermelho sem ninguém pedir).
//   3. O fio clicado NOS postes (um no meio, outro de raspão) encaixa na travessa deles, vira os dois para ele, não abre a
//      ficha de ninguém e não barra a passagem.
//   4. O poste arrastado leva a ponta do fio, e um Ctrl+Z desfaz os dois juntos.
//   5. Salvar, voltar ao início e reabrir devolve as mesmas cores e o mesmo fio.
//
// VERMELHO (a prova de que a jornada enxerga a cor): `LAB_SEM_MASCARA=1` bloqueia as máscaras da pintura na rede do mestre; a
// torre fica no cinza neutro nas duas cores e a jornada tem de falhar no item 1. A cor só vale parada: a medida espera a
// imagem da torre chegar, vai ao vermelho, volta ao branco e azul e vai de novo ao vermelho.
// COMO RODAR: npx playwright test e2e/marinha-jornada.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): MARINHA_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { coresNoChao, fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Posto da Marinha'
const LARA = 'Lara'
const TELA = { width: 1366, height: 768 }
const PROVAS = process.env.MARINHA_PROVAS ?? ''
const SEM_MASCARA = process.env.LAB_SEM_MASCARA === '1'
const GRADE = 50
const CASAS = { largura: 20, altura: 12 }
const TORRE = { x: 425, y: 225 }
const POSTES = [{ x: 625, y: 425 }, { x: 875, y: 425 }] as const
/** O segundo clique do fio pega o poste de raspão: quem leva a ponta à travessa é o encaixe. */
const ERRO_DO_CLIQUE = 18
/** Quanto o arrasto desce o poste: duas casas. */
const POSTE_DESCE = 100
const VERMELHO_E_PRETO = { mobiliaCor: '#a0463b', mobiliaCorDaLinha: '#3f3e42' }
/** Quanto o vermelho tem de passar do azul na torre pintada, a mais do que na branca e azul. */
const DIFERENCA_DA_COR = 12
/** A textura do móvel chega em segundos; na máquina cheia, bem mais. */
const TEXTURA_MS = 120_000
const IMAGEM_DA_TORRE = /\/torreDeComunicacoes\.png$/
/** A cor parou: leituras seguidas iguais, com este espaço entre elas. */
const LEITURAS_IGUAIS = 4
const ENTRE_LEITURAS_MS = 1500
const COR_IGUAL = 1.5

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 425, y: 375, size: 1, image: null, color: '#e0c060' }

function disco(): Record<string, string> {
  const pasta = `C:/appdata/maps/${CHAVE}`
  const w = CASAS.largura * GRADE
  const h = CASAS.altura * GRADE
  const mapa: MapData = {
    ...createEmptyMap(CHAVE, CHAVE, CASAS.largura, CASAS.altura, GRADE),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: w / 2, cy: h / 2, w, h }, op: 'add', modifiers: {} }],
    tokens: [lara],
  }
  const aventura = { version: 1, id: 'adv_marinha', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quanto o vermelho passa do azul na cor média da torre. */
async function vermelhoDaTorre(page: Page): Promise<number> {
  const [[r, , b]] = await coresNoChao(page, [TORRE], 45)
  return r - b
}

/** A imagem da torre chegou nesta página. Antes disso há só a sombra dela no chão, parada também: a cor lida seria de outra coisa. */
function imagemDaTorre(page: Page): Promise<unknown> {
  return page.waitForResponse((resposta) => IMAGEM_DA_TORRE.test(resposta.url()) && resposta.ok(), { timeout: TEXTURA_MS })
}

/** A cor da torre depois que parou de mudar: enquanto a textura não chega, a leitura é de outra coisa. */
async function vermelhoParado(page: Page): Promise<number> {
  const lidas: number[] = []
  await expect
    .poll(async () => {
      lidas.push(await vermelhoDaTorre(page))
      const ultimas = lidas.slice(-LEITURAS_IGUAIS)
      return ultimas.length === LEITURAS_IGUAIS && Math.max(...ultimas) - Math.min(...ultimas) <= COR_IGUAL
    }, { timeout: TEXTURA_MS, intervals: [ENTRE_LEITURAS_MS], message: 'a cor da torre para de mudar' })
    .toBe(true)
  return lidas[lidas.length - 1] ?? Number.NaN
}

interface ObjetoLido {
  readonly tipo: string
  readonly x: number
  readonly y: number
  readonly cor: string | null
  readonly faixa: string | null
  readonly barra: boolean | null
  readonly giro: number
  /** As pontas da linha do fio, em px do mapa. */
  readonly pontas: readonly { x: number; y: number }[]
}

async function objetosDoMapa(mestre: Page): Promise<ObjetoLido[]> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return mapas.useMapStore.getState().map.props.map((p) => {
      const linha = p.tracado ?? []
      const pontas = [linha[0], linha[linha.length - 1]].flatMap((ponto) => (ponto === undefined ? [] : [{ x: Math.round(p.x + (ponto.x - 0.5) * p.width), y: Math.round(p.y + (ponto.y - 0.5) * p.height) }]))
      return { tipo: p.mobilia ?? '', x: p.x, y: p.y, cor: p.mobiliaCor ?? null, faixa: p.mobiliaCorDaLinha ?? null, barra: p.barraPassagem ?? null, giro: p.rotation ?? 0, pontas }
    })
  })
}

async function escolherObjeto(mestre: Page, nome: string): Promise<void> {
  await mestre.getByLabel('Procurar objeto').fill(nome)
  await mestre.getByRole('radio', { name: nome, exact: true }).first().click()
}

/** As seções da ficha lembram se estavam abertas: só clica na que está fechada. */
async function abrirSecao(mestre: Page, nome: RegExp): Promise<void> {
  const botao = mestre.getByRole('button', { name: nome })
  if ((await botao.getAttribute('aria-expanded')) !== 'true') await botao.click()
}

async function clicar(mestre: Page, ponto: { x: number; y: number }, vezes = 1): Promise<void> {
  const onde = await naTela(mestre, ponto.x, ponto.y)
  await mestre.mouse.click(onde.x, onde.y, { clickCount: vezes })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre monta um posto da Marinha, a jogadora vê a cor escolhida, e tudo volta ao reabrir', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  // Só a imagem: o módulo que o Vite serve no mesmo caminho (`?import&url`) tem de passar, senão nenhuma textura carrega.
  if (SEM_MASCARA) await mestre.route(/\/pintura\/.*\.mascara\.png$/, (rota) => rota.abort())
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'MARIN1', guardaAsGravacoes: true })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 180_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  await esconderColunaDireita(mestre)

  // 1. A torre, branca e azul, e depois vermelha e preta, nas duas telas.
  await pickTool(mestre, 'Objetos')
  await escolherObjeto(mestre, 'Torre de comunicações')
  const chegou = Promise.all([imagemDaTorre(mestre), imagemDaTorre(tela)])
  await clicar(mestre, TORRE)
  await chegou
  await pickTool(mestre, 'Selecionar')
  await clicar(mestre, TORRE)
  await abrirSecao(mestre, /^Aparência/)
  const cores = mestre.getByRole('radiogroup', { name: 'Cor' })
  await expect(cores.getByRole('radio', { name: 'Branco e azul' })).toBeChecked()
  // A luz que pisca muda a cor lida: ela sai antes da medida, pela ficha.
  await abrirSecao(mestre, /^Brilho e som/)
  await mestre.getByRole('checkbox', { name: 'Brilha', exact: true }).uncheck()
  await abrirSecao(mestre, /^Aparência/)
  const pintar = async (cor: string): Promise<{ mestre: number; jogadora: number }> => {
    await cores.getByRole('radio', { name: cor }).click()
    await expect(cores.getByRole('radio', { name: cor })).toBeChecked()
    return { mestre: await vermelhoParado(mestre), jogadora: await vermelhoParado(tela) }
  }
  // A primeira volta só apronta as duas cores: a medida é a segunda.
  await pintar('Vermelho e preto')
  const azul = await pintar('Branco e azul')
  await fotoEm(PROVAS, mestre, '1-mestre-branco-e-azul')
  const vermelho = await pintar('Vermelho e preto')
  console.log(`[marinha] vermelho menos azul: branca ${JSON.stringify(azul)}, vermelha ${JSON.stringify(vermelho)}`)
  expect(vermelho.mestre, 'a torre do mestre fica vermelha').toBeGreaterThan(azul.mestre + DIFERENCA_DA_COR)
  expect(vermelho.jogadora, 'a torre da jogadora fica vermelha').toBeGreaterThan(azul.jogadora + DIFERENCA_DA_COR)

  // 2 e 3. Dois postes, já na última cor, e o fio de um ao outro.
  await pickTool(mestre, 'Objetos')
  await escolherObjeto(mestre, 'Poste de fio')
  for (const poste of POSTES) await clicar(mestre, poste)
  await escolherObjeto(mestre, 'Fio esticado')
  await clicar(mestre, POSTES[0])
  await clicar(mestre, { x: POSTES[1].x - ERRO_DO_CLIQUE, y: POSTES[1].y + ERRO_DO_CLIQUE })
  await mestre.keyboard.press('Enter')
  const postos = await objetosDoMapa(mestre)
  expect(postos.map((o) => o.tipo)).toEqual(['torreDeComunicacoes', 'posteDeFio', 'posteDeFio', 'fioEsticado'])
  for (const objeto of postos.slice(0, 3)) expect({ mobiliaCor: objeto.cor, mobiliaCorDaLinha: objeto.faixa }, objeto.tipo).toEqual(VERMELHO_E_PRETO)
  // Os postes viram para o fio, e a travessa, que fica 0,13 casa acima do meio, passa a ficar à direita dele.
  expect(postos.slice(1, 3).map((o) => o.giro)).toEqual([90, 90])
  postos[3].pontas.forEach((ponta, i) => {
    expect(Math.abs(ponta.x - (POSTES[i].x + 0.13 * GRADE)), `ponta ${i}`).toBeLessThanOrEqual(2)
    expect(Math.abs(ponta.y - POSTES[i].y), `ponta ${i}`).toBeLessThanOrEqual(2)
  })
  expect(postos[3].barra).not.toBe(true)
  await mestre.waitForTimeout(TEXTURA_MS / 6)
  await fotoEm(PROVAS, mestre, '2-mestre-com-o-fio')
  await fotoEm(PROVAS, tela, '2-jogadora-com-o-fio')

  // 4. O poste arrastado pelo meio leva a ponta do fio, e um Ctrl+Z devolve os dois.
  await pickTool(mestre, 'Selecionar')
  const de = await naTela(mestre, POSTES[1].x, POSTES[1].y)
  const ate = await naTela(mestre, POSTES[1].x, POSTES[1].y + POSTE_DESCE)
  await mestre.mouse.move(de.x, de.y)
  await mestre.mouse.down()
  await mestre.mouse.move((de.x + ate.x) / 2, (de.y + ate.y) / 2, { steps: 6 })
  await mestre.mouse.move(ate.x, ate.y, { steps: 6 })
  await mestre.mouse.up()
  const puxados = await objetosDoMapa(mestre)
  // O arrasto desceu o poste (a grade acerta o lugar dele), e cada ponta andou o mesmo que o poste dela.
  expect(puxados[2].y - postos[2].y).toBeGreaterThan(POSTE_DESCE / 2)
  puxados[3].pontas.forEach((ponta, i) => {
    const andou = { x: puxados[i + 1].x - postos[i + 1].x, y: puxados[i + 1].y - postos[i + 1].y }
    expect(Math.abs(ponta.x - postos[3].pontas[i].x - andou.x), `ponta ${i} depois do arrasto`).toBeLessThanOrEqual(2)
    expect(Math.abs(ponta.y - postos[3].pontas[i].y - andou.y), `ponta ${i} depois do arrasto`).toBeLessThanOrEqual(2)
  })
  await mestre.waitForTimeout(TEXTURA_MS / 18)
  await fotoEm(PROVAS, mestre, '3-mestre-poste-movido')
  await mestre.keyboard.press('Control+z')
  expect(await objetosDoMapa(mestre)).toEqual(postos)

  // 5. Salvar, sair e reabrir.
  await mestre.keyboard.press('Control+s')
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await mestre.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  const pergunta = mestre.getByRole('alertdialog')
  if (await pergunta.isVisible().catch(() => false)) await pergunta.getByRole('button').first().click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(CHAVE) }).click()
  await mestre.waitForSelector('canvas')
  await expect.poll(() => objetosDoMapa(mestre), { timeout: 30_000, message: 'o mapa reaberto traz os mesmos objetos' }).toEqual(postos)
  await fotoEm(PROVAS, mestre, '4-mestre-reaberto')
})
