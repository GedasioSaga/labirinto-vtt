// OS OBJETOS DO CASSINO (26/12/2026, docs/planos/objetos-do-cassino-2026-12-26.md): o mestre põe um caça-níquel, liga o jogo
// nele, escreve o nome da casa no letreiro e traça o cordão de veludo; a jogadora vê as luzes andando; o mestre salva, sai,
// reabre e está tudo lá. SÓ cliques e teclas (a LAN de mentira); o mapa do mestre só é LIDO.
//
// O QUE PROVA:
//   1. "Jogando" faz a luz andar nas DUAS telas, e desligar as luzes na ficha para as duas (a mesma lâmpada, lida várias
//      vezes em seguida: com a luz andando o claro dela muda; desligada, fica igual). A volta ao desligado é o controle.
//   2. O texto do letreiro fica no objeto, em uma escrita só para o Ctrl+Z.
//   3. O cordão clicado em três pontos guarda a linha inteira e não barra a passagem.
//   4. Salvar, voltar ao início e reabrir devolve os mesmos objetos.
//
// COMO RODAR: npx playwright test e2e/cassino-jornada.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): CASSINO_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { coresNoChao, fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CHAVE = 'TESTE-CLAUDE Salao do Cassino'
const LARA = 'Lara'
const TELA = { width: 1366, height: 768 }
const PROVAS = process.env.CASSINO_PROVAS ?? ''
const GRADE = 50
const CASAS = { largura: 20, altura: 12 }
const MAQUINA = { x: 425, y: 225 }
/** Uma lâmpada da beira esquerda da máquina, em px do mapa (o ponto dela está no catálogo, em casas). */
const LAMPADA = { x: MAQUINA.x - 0.335 * GRADE, y: MAQUINA.y - 0.071 * GRADE }
const LETREIRO = { x: 675, y: 225 }
const CORDAO = [{ x: 375, y: 425 }, { x: 525, y: 425 }, { x: 625, y: 475 }] as const
const NOME_DA_CASA = 'Ouro Negro'
/** Quanto o claro da lâmpada muda numa volta: com a luz andando passa disto, parada fica bem abaixo. */
const LUZ_ANDOU = 12
const LUZ_PARADA = 6
const LEITURAS = 10
const ENTRE_LEITURAS_MS = 170
/** A textura do móvel chega em segundos; na máquina cheia, bem mais. */
const TEXTURA_MS = 120_000

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 425, y: 325, size: 1, image: null, color: '#e0c060' }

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
  const aventura = { version: 1, id: 'adv_cassino', name: CHAVE, startSceneId: 'cena', scenes: [{ id: 'cena', name: CHAVE, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quanto o claro da lâmpada muda em pouco mais de um ciclo da onda. */
async function quantoAndou(page: Page): Promise<number> {
  const claros: number[] = []
  for (let k = 0; k < LEITURAS; k += 1) {
    const [[r, g, b]] = await coresNoChao(page, [LAMPADA], 3)
    claros.push((r + g + b) / 3)
    await page.waitForTimeout(ENTRE_LEITURAS_MS)
  }
  return Math.max(...claros) - Math.min(...claros)
}

interface ObjetoLido {
  readonly tipo: string
  readonly versao: string | null
  readonly luminoso: { texto?: string; forca?: number; desligado?: boolean } | null
  readonly barra: boolean
  /** Os pontos da linha do cordão, em px do mapa. */
  readonly linha: readonly { x: number; y: number }[]
}

async function objetosDoMapa(mestre: Page): Promise<ObjetoLido[]> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return mapas.useMapStore.getState().map.props.map((p) => ({
      tipo: p.mobilia ?? '',
      versao: p.mobiliaVersao ?? null,
      luminoso: p.luminoso ?? null,
      barra: p.barraPassagem === true,
      linha: (p.tracado ?? []).map((ponto) => ({ x: Math.round(p.x + (ponto.x - 0.5) * p.width), y: Math.round(p.y + (ponto.y - 0.5) * p.height) })),
    }))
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

async function clicar(mestre: Page, ponto: { x: number; y: number }): Promise<void> {
  const onde = await naTela(mestre, ponto.x, ponto.y)
  await mestre.mouse.click(onde.x, onde.y)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre monta o salão do Cassino, a jogadora vê as luzes andando, e tudo volta ao reabrir', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(600_000)
  mestre.setDefaultTimeout(30_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: CHAVE, codigo: 'CASSI1', guardaAsGravacoes: true })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 180_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  await esconderColunaDireita(mestre)

  // 1. O caça-níquel nasce parado; "Jogando" acende a onda nas duas telas, e o interruptor para as duas.
  await pickTool(mestre, 'Objetos')
  await escolherObjeto(mestre, 'Caça-níquel moderno')
  await clicar(mestre, MAQUINA)
  await pickTool(mestre, 'Selecionar')
  await clicar(mestre, MAQUINA)
  // O clarão que a máquina joga no chão pulsa devagar e mudaria a cor lida: ele sai antes da medida.
  await abrirSecao(mestre, /^Brilho e som/)
  await mestre.getByRole('checkbox', { name: 'Brilha', exact: true }).uncheck()
  await abrirSecao(mestre, /^Aparência/)
  await mestre.getByRole('radiogroup', { name: 'Versão' }).getByRole('radio', { name: 'Jogando' }).click()
  const medidas: Record<string, number> = {}
  for (const [nome, page] of [['mestre', mestre], ['jogadora', tela]] as const) {
    await expect.poll(async () => (medidas[nome] = await quantoAndou(page)), { timeout: TEXTURA_MS, message: `a luz anda na tela: ${nome}` }).toBeGreaterThan(LUZ_ANDOU)
  }
  await fotoEm(PROVAS, mestre, '1-mestre-jogando')
  await fotoEm(PROVAS, tela, '1-jogadora-jogando')
  const luzes = mestre.getByRole('switch', { name: 'Luzes andando' })
  await luzes.uncheck()
  for (const [nome, page] of [['mestre', mestre], ['jogadora', tela]] as const) {
    await expect.poll(async () => (medidas[`${nome}, desligada`] = await quantoAndou(page)), { timeout: 30_000, message: `a luz para na tela: ${nome}` }).toBeLessThan(LUZ_PARADA)
  }
  await luzes.check()
  console.log(`[cassino] quanto o claro da lâmpada muda: ${JSON.stringify(medidas)}`)

  // 2. O letreiro com o nome da casa, um Ctrl+Z para o texto inteiro.
  await pickTool(mestre, 'Objetos')
  await escolherObjeto(mestre, 'Letreiro de néon')
  await clicar(mestre, LETREIRO)
  await pickTool(mestre, 'Selecionar')
  await clicar(mestre, LETREIRO)
  await abrirSecao(mestre, /^Aparência/)
  const texto = mestre.getByLabel('Texto do letreiro')
  await expect(texto).toHaveValue('CASSINO')
  await texto.click()
  await mestre.keyboard.press('Control+a')
  await mestre.keyboard.type(NOME_DA_CASA, { delay: 40 })
  expect((await objetosDoMapa(mestre))[1].luminoso).toEqual({ texto: NOME_DA_CASA })

  // 3. O cordão em três cliques.
  await pickTool(mestre, 'Objetos')
  await escolherObjeto(mestre, 'Cordão de veludo')
  for (const ponto of CORDAO) await clicar(mestre, ponto)
  await mestre.keyboard.press('Enter')
  const postos = await objetosDoMapa(mestre)
  expect(postos.map((o) => [o.tipo, o.versao, o.barra])).toEqual([['cacaNiquelModerno', 'jogando', false], ['letreiroDeNeon', null, false], ['cordaoDeVeludo', null, false]])
  expect(postos[0].luminoso).toBeNull()
  expect(postos[2].linha).toHaveLength(CORDAO.length)
  postos[2].linha.forEach((ponto, i) => {
    expect(Math.hypot(ponto.x - CORDAO[i].x, ponto.y - CORDAO[i].y), `ponto ${i} do cordão`).toBeLessThanOrEqual(GRADE / 2)
  })
  await mestre.waitForTimeout(TEXTURA_MS / 6)
  await fotoEm(PROVAS, mestre, '2-mestre-salao')
  await fotoEm(PROVAS, tela, '2-jogadora-salao')

  // 4. Salvar, sair e reabrir.
  await mestre.keyboard.press('Control+s')
  await mestre.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await mestre.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  const pergunta = mestre.getByRole('alertdialog')
  if (await pergunta.isVisible().catch(() => false)) await pergunta.getByRole('button').first().click()
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(CHAVE) }).click()
  await mestre.waitForSelector('canvas')
  await expect.poll(() => objetosDoMapa(mestre), { timeout: 30_000, message: 'o mapa reaberto traz os mesmos objetos' }).toEqual(postos)
  await fotoEm(PROVAS, mestre, '3-mestre-reaberto')
})
