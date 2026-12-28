// O FUNDO NO LUGAR DO ESCURO EM TODAS AS SITUAÇÕES (27/12/2026). O `fundo-no-escuro.spec.ts` olha uma situação; este olha a
// lista inteira, cada uma com um mapa pequeno feito aqui e a tela da jogadora fotografada com a chave ligada e desligada.
//
// A REGRA:
//   - o que ela vê e o que já viu ficam iguais, ponto a ponto, com a chave ligada e desligada;
//   - só o que ela nunca viu troca o preto pelo fundo, e só do lado de fora: a sala fechada no meio do chão que ela conhece
//     continua escura (28/12/2026, `src/player/vista/escuroDeDentro.ts`);
//   - num andar de cima fica o escuro de sempre, e o chão de baixo aparece igual ao da chave desligada;
//   - o que o mestre esconde não aparece na comparação entre uma cena com o escondido e outra sem.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). A ficha anda por arrasto dela, a chave é a do painel do mestre, e a
// classe de cada ponto (à vista, lembrado, nunca visto) sai do que a página dela recebeu (helpers/fundoNaTela.ts).
// COMO RODAR, solto ou em partes: npx playwright test e2e/fundo-todas-as-situacoes.spec.ts --workers=1 -g "andar de cima"
// Folhas (ligada, desligada, diferença): FUNDO_FOTOS=<pasta fora do repositório, com barras normais>
import { expect, test, type Browser, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { PIN_HEAD_OFFSET } from '../src/lib/pins'
import type { Light, MapData, Pin, Region, Stair, Token, Wall } from '../src/types/map'
import { FICHA as FICHA_DAS_SITUACOES, SITUACOES, type Situacao } from '../src/player/vista/escuroDeDentro.fixture'
import { anotarOQueVe, comparar, coresNosPontos, estadoDela, MAPA_DELA, pontoNaTela, telasDiferentes, type Conta, type Fotos, type NomeDaClasse, type Ponto } from './helpers/fundoNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from './helpers/lanDeMentira'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })
/** As duas telas da última mesa, para a foto de quando um passo da jornada não acontece. */
let naTelaAgora: Page[] = []
test.afterEach(async () => {
  const { status, title } = test.info()
  if (FOTOS !== '' && status !== 'passed') for (const [i, p] of naTelaAgora.entries()) await p.screenshot({ path: `${FOTOS}/queda-${nomeDoArquivo(title)}-${i}.png` }).catch(() => undefined)
  naTelaAgora = []
  await fecharAsJogadoras()
})

const FOTOS = process.env.FUNDO_FOTOS ?? ''
const G = 40
const COLUNAS = 32
const LINHAS = 18
const TELA = { width: 1280, height: 720 }
const ESPERA = 20_000
const PASTA = 'C:/appdata/maps/map_fundo'
const ANA = 'Ana'
const FICHA = 'Lara'
/** Até onde ela enxerga, em casas: curto, para sobrar lembrado e nunca visto numa tela só. */
const VISAO = 7
/** A parte dos pontos conhecidos que pode mudar: o arredondamento da beira das paredes. */
const FOLGA = 0.0005
/** Onde a vista acabou no meio do chão, a mancha escura passa um pouco da linha da sala: ela não sabe que a parede continua. */
const MANCHA_NA_BEIRA = 0.015
/** O corredor livre do meio do mapa: a ficha anda nele. */
const Y = 8.5
const casa = (x: number, y: number): Ponto => ({ x: x * G, y: y * G })

// ── Os mapas ────────────────────────────────────────────────────────────────────────────────────────────────────────────

function muro(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function sala(id: string, nome: string, x0: number, y0: number, x1: number, y1: number, fillColor: string, extra: Partial<Region> = {}): Region {
  return { id, tag: 'sala', fillColor, fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [casa(x0, y0), casa(x1, y0), casa(x1, y1), casa(x0, y1)], ...extra }
}

function ficha(onde: Ponto, extra: Partial<Token> = {}): Token {
  return { id: 'tok-lara', characterId: null, name: FICHA, ...onde, size: 1, image: null, color: '#3cff00', ...extra }
}

const MAR: MapData['ladoDeFora'] = { paisagem: 'marAberto', altura: 'rente' }

/** O térreo: um pátio com duas anteparas (vão no meio) e a parede do sul aberta, por onde ela vê o vazio lá fora. */
function terreo(extra: Partial<MapData> = {}, nome = 'Patio'): MapData {
  return {
    ...createEmptyMap('map_fundo', nome, COLUNAS, LINHAS, G),
    visionCells: VISAO,
    ladoDeFora: MAR,
    regions: [sala('patio', 'Pátio', 3, 3, 29, 15, '#7a5a3a')],
    walls: [
      muro('n', 3, 3, 29, 3), muro('l', 29, 3, 29, 15), muro('o', 3, 15, 3, 3), muro('s1', 3, 15, 10, 15), muro('s2', 22, 15, 29, 15),
      muro('a1', 12, 3, 12, 7.5), muro('a2', 12, 9.5, 12, 15), muro('b1', 20, 3, 20, 7.5), muro('b2', 20, 9.5, 20, 15),
    ],
    ...extra,
  }
}

const ESCADA: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 16 * G, y1: 8 * G, x2: 16 * G, y2: 9 * G }], stepWidth: G, levaAoPiso: 1 }

/**
 * O térreo com um piso acrescentado por cima, na mesma cena: um terraço de mureta (vê-se o pátio lá embaixo) e, à esquerda,
 * um quarto de parede inteira, com um vão ou fechado de todo.
 */
function comPisoDeCima(extra: Partial<MapData> = {}, quartoFechado = false): MapData {
  const base = terreo({}, 'Predio')
  const p = { piso: 1 }
  const mureta = { piso: 1, blocksLight: false }
  return {
    ...base,
    regions: [...base.regions, sala('terraco', 'Terraço', 12, 5, 24, 12, '#4f5d7a', p), sala('quarto', 'Quarto', 8, 5, 12, 12, '#6a4f7a', p)],
    walls: [
      ...base.walls,
      muro('q-o', 8, 5, 8, 12, p), muro('q-n', 8, 5, 12, 5, p), muro('q-s', 8, 12, 12, 12, p),
      ...(quartoFechado ? [muro('q-l', 12, 5, 12, 12, p)] : [muro('q-l1', 12, 5, 12, 8, p), muro('q-l2', 12, 9, 12, 12, p)]),
      muro('t-n', 12, 5, 24, 5, mureta), muro('t-l', 24, 5, 24, 12, mureta), muro('t-s', 12, 12, 24, 12, mureta),
    ],
    stairs: [ESCADA],
    ...extra,
  }
}

/** Sem o nome escrito nas salas: ele muda de lugar com a vista dela, e no meio do passo atrapalha a conta. */
const semNomes = (map: MapData): MapData => ({ ...map, regions: map.regions.map(({ room: _nome, ...r }) => r) })

const luz = (id: string, x: number, y: number, raio: number, extra: Partial<Light> = {}): Light => ({ id, ...casa(x, y), radius: raio * G, color: '#ffcc66', intensity: 0.8, ...extra })

const viagem = (id: string, x: number, y: number, description: string, sceneId: string, pinId: string, extra: Partial<Pin> = {}): Pin => ({ id, ...casa(x, y), kind: 'viagem', description, image: null, passagem: 'livre', destino: { sceneId, pinId }, ...extra })

const comFicha = (map: MapData, onde: Ponto, extra: Partial<Token> = {}): MapData => ({ ...map, tokens: [...map.tokens, ficha(onde, extra)] })

/** O disco: a primeira cena é a que o mestre abre. */
function disco(cenas: readonly MapData[]): Record<string, string> {
  const scenes = cenas.map((m, i) => ({ id: `s${i + 1}`, name: m.name, file: i === 0 ? 'map.json' : `cena${i + 1}.json` }))
  return {
    ...Object.fromEntries(cenas.map((m, i) => [`${PASTA}/${i === 0 ? 'map.json' : `cena${i + 1}.json`}`, serializeMap({ ...m, id: i === 0 ? 'map_fundo' : `map_fundo_${i + 1}` })])),
    [`${PASTA}/adventure.json`]: JSON.stringify({ version: 1, id: 'adv_fundo', name: 'TESTE Fundo', startSceneId: 's1', scenes }),
  }
}

// ── A mesa ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Mesa {
  mestre: Page
  dela: Page
  rede: RedeDeMentira
  /** Ela arrasta a própria ficha até a casa. */
  anda(ate: Ponto): Promise<void>
  /** A chave do painel do mestre, e a espera de ela chegar à página dela. */
  chave(ligada: boolean): Promise<void>
  abreOFundo(): Promise<void>
  /** Depois de ela reconectar: a escuta do fundo recomeça no socket novo. */
  escuta(): void
  foto(): Promise<string>
  /** Ligada, desligada e ligada de novo. */
  tresFotos(): Promise<Fotos>
  /** Fotografa ligada, desligada e ligada de novo, conta os pontos e cobra a regra. `noAlto`: num andar de cima, nada muda. */
  mede(rotulo: string, regra?: 'normal' | 'noAlto'): Promise<Conta>
}

const nomeDoArquivo = (...partes: string[]): string => partes.join('-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '-').toLowerCase()

/** A última notícia do fundo que saiu para ela: `true` = no lugar do escuro. */
function escutarOFundo(rede: RedeDeMentira, clientId: string): () => boolean | null {
  const ws = rede.sockets.get(clientId)
  if (ws === undefined) throw new Error('sem o socket dela')
  let ultimo: boolean | null = null
  const manda = ws.send.bind(ws)
  ws.send = (bruto) => {
    const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
    if (texto.includes('"vista.predio"')) ultimo = texto.includes('"noEscuro":true')
    manda(bruto)
  }
  return () => ultimo
}

async function abrirPagina(browser: Browser, baseURL: string, rede: RedeDeMentira, clientId: string, nome: string, fichaDela: string, relogio: boolean): Promise<Page> {
  const pagina = await jogadoraEntra(browser, baseURL, rede, {
    clientId, nome, viewport: TELA, espera: ESPERA,
    ...(relogio ? { antesDeAbrir: async (p: Page) => { await p.clock.install() } } : {}),
  })
  pagina.setDefaultTimeout(ESPERA)
  await expect.poll(() => rede.mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(nome)
  await mestreAtribui(rede.mestre, nome, fichaDela)
  await expect(pagina.locator(MAPA_DELA)).toHaveAttribute('data-camera', /\d/, { timeout: ESPERA })
  return pagina
}

/** A linha da tabela de cada medida: [mudaram, pontos, pretos ligada, pretos desligada] por classe. */
function diz(rotulo: string, regra: string, c: Conta): void {
  console.log(`[conta] ${JSON.stringify({ titulo: test.info().titlePath.slice(1).join(' › '), rotulo, regra, ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'number' ? v : [v.mudaram, v.pontos, v.pretosLigada, v.pretosDesligada]])) })}`)
}

/** `soOConhecido`: o nunca visto é cobrado à parte, ponto a ponto. */
function cobrar(rotulo: string, c: Conta, regra: 'normal' | 'noAlto' | 'soOConhecido'): void {
  const mudaram = (nome: NomeDaClasse) => c[nome].mudaram
  const teto = (nome: NomeDaClasse) => Math.ceil(c[nome].pontos * FOLGA)
  const iguais: NomeDaClasse[] = ['aVista', 'lembrado', 'lembradoDeBaixo', 'foraDoMapa', ...(regra === 'noAlto' ? ['nunca' as const, 'nuncaNoChao' as const] : [])]
  for (const nome of iguais) expect.soft(mudaram(nome), `${rotulo}: ${nome} mudou em ${mudaram(nome)} de ${c[nome].pontos} pontos`).toBeLessThanOrEqual(teto(nome))
  if (regra !== 'normal') return
  const pontos = c.nunca.pontos + c.nuncaNoChao.pontos
  expect.soft(pontos, `${rotulo}: há nunca visto na tela`).toBeGreaterThan(5_000)
  expect.soft((c.nunca.pretosDesligada + c.nuncaNoChao.pretosDesligada) / pontos, `${rotulo}: desligada, o nunca visto é escuro`).toBeGreaterThan(0.95)
  if (c.nunca.pontos > 0) expect.soft(c.nunca.pretosLigada / c.nunca.pontos, `${rotulo}: ligada, o nunca visto do lado de fora é o fundo`).toBeLessThan(MANCHA_NA_BEIRA)
}

async function abrirMesa(mestre: Page, browser: Browser, baseURL: string | undefined, cenas: readonly MapData[], opcoes: { menosMovimento?: boolean; relogio?: boolean; vistaDoAlto?: boolean } = {}): Promise<Mesa> {
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  const [primeira] = cenas
  if (primeira === undefined) throw new Error('sem cena')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(cenas), aventura: primeira.name, codigo: 'FUNDO1', guardaAsGravacoes: false })
  const dela = await abrirPagina(browser, baseURL, rede, 'c-ana', ANA, FICHA, opcoes.relogio === true)
  naTelaAgora = [mestre, dela]
  if (opcoes.menosMovimento !== false) await dela.emulateMedia({ reducedMotion: 'reduce' })
  const fechar = dela.getByRole('button', { name: 'Fechar painel' })
  if (await fechar.isVisible().catch(() => false)) await fechar.click()
  let doFundo = escutarOFundo(rede, 'c-ana')
  const escuta = () => { doFundo = escutarOFundo(rede, 'c-ana') }
  const titulo = test.info().titlePath.slice(1).join(' ')

  const abreOFundo = async () => {
    await abrirPaginaDoLivro(mestre, 'Cena')
    if (!(await mestre.locator('[data-fundo="marAberto"]').isVisible())) await mestre.getByRole('button', { name: /^Fundo da cena/ }).first().click()
    await expect(mestre.locator('[data-fundo="marAberto"]')).toBeVisible()
  }
  const foto = async () => {
    await dela.mouse.move(2, 2)
    await dela.waitForTimeout(900)
    return (await dela.screenshot()).toString('base64')
  }
  const chave = async (ligada: boolean) => {
    await abreOFundo()
    const botao = mestre.getByRole('checkbox', { name: 'Fundo no lugar do escuro' })
    if ((await botao.isChecked()) === ligada) return
    await botao.click()
    await expect.poll(() => doFundo(), { timeout: ESPERA, message: 'a escolha do mestre chegou a ela' }).toBe(ligada)
    await dela.waitForTimeout(300)
  }
  const anda = async (ate: Ponto) => {
    await anotarOQueVe(dela)
    await arrastaAte(dela, ate)
    await anotarOQueVe(dela)
  }
  const tresFotos = async (): Promise<Fotos> => {
    await chave(true)
    // O desenho grande leva um instante: antes dele a tela dela é só a cor, e a comparação pegava a troca no meio.
    // As três Vistas do alto moram noutro canvas, sem esse aviso.
    if (opcoes.vistaDoAlto !== true) await expect(dela.locator('[data-fundo-da-cena]:not([data-fundo-da-cena=""])').first()).toBeAttached({ timeout: ESPERA })
    const ligada = await foto()
    await chave(false)
    const desligada = await foto()
    await chave(true)
    return { ligada, desligada, deNovo: await foto() }
  }
  const mede: Mesa['mede'] = async (rotulo, regra = 'normal') => {
    const fotos = await tresFotos()
    const { temVistaDeBaixo, piso } = await estadoDela(dela)
    const c = await comparar(dela, fotos, FOTOS === '' ? '' : `${FOTOS}/${nomeDoArquivo(titulo, rotulo)}.jpg`, piso > 0)
    diz(`${rotulo}${temVistaDeBaixo ? ' (com vista para baixo)' : ''}`, regra, c)
    cobrar(rotulo, c, regra)
    return c
  }
  return { mestre, dela, rede, anda, chave, abreOFundo, escuta, foto, tresFotos, mede }
}

/** O arrasto mais longo de uma vez, em casas: o destino tem de caber na tela dela. */
const PASSADA = 6

/** Ela arrasta a própria ficha até o ponto, em passadas, com a ficha no meio da tela antes de cada uma. */
async function arrastaAte(pagina: Page, ate: Ponto): Promise<void> {
  await pagina.bringToFront()
  for (let falta = Infinity; falta > 0.8;) {
    await pagina.getByRole('button', { name: 'Centralizar' }).first().click()
    await pagina.waitForTimeout(500)
    const { ficha: de } = await estadoDela(pagina)
    if (de === null) throw new Error('sem a ficha dela')
    const longe = Math.hypot(ate.x - de.x, ate.y - de.y) / G
    if (longe <= 0.8) return
    const parte = Math.min(1, PASSADA / longe)
    const destino = { x: de.x + (ate.x - de.x) * parte, y: de.y + (ate.y - de.y) * parte }
    const a = await pontoNaTela(pagina, de)
    const b = await pontoNaTela(pagina, destino)
    await pagina.mouse.move(a.x, a.y, { steps: 4 })
    await pagina.mouse.down()
    await pagina.mouse.move(b.x, b.y, { steps: 14 })
    await pagina.waitForTimeout(200)
    await pagina.mouse.up()
    const distancia = async (p: Ponto) => {
      const { ficha: agora } = await estadoDela(pagina)
      return agora === null ? Infinity : Math.hypot(agora.x - p.x, agora.y - p.y) / G
    }
    await expect.poll(() => distancia(destino), { timeout: ESPERA, message: 'a ficha chegou' }).toBeLessThan(0.8)
    await pagina.waitForTimeout(700)
    falta = await distancia(ate)
  }
}

async function periodo(mestre: Page, nome: 'Dia' | 'Noite'): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.locator('#lb-rail-panel-room').getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: nome }).click()
  await mestre.waitForTimeout(1_200)
}

/** Ela troca de piso pelo botão da escada. */
async function pelaEscada(m: Mesa, botao: 'Subir ao 1º piso' | 'Descer ao térreo', piso: number): Promise<void> {
  await anotarOQueVe(m.dela)
  await m.dela.bringToFront()
  await m.dela.getByRole('button', { name: botao }).click()
  await expect.poll(async () => (await estadoDela(m.dela)).piso, { timeout: ESPERA }).toBe(piso)
  await m.dela.waitForTimeout(1_500)
  await anotarOQueVe(m.dela)
}

/** Ela passa por um pino de viagem. */
async function peloPino(m: Mesa, pino: Pin, botao: 'Passar' | 'Entrar', cenaDepois: string): Promise<void> {
  await m.dela.bringToFront()
  const p = await pontoNaTela(m.dela, { x: pino.x, y: pino.y - PIN_HEAD_OFFSET })
  await m.dela.mouse.move(p.x, p.y)
  await m.dela.mouse.down()
  await m.dela.waitForTimeout(120)
  await m.dela.mouse.up()
  await m.dela.getByRole('button', { name: botao, exact: true }).click()
  await m.mestre.getByRole('tab', { name: 'Cenas', exact: true }).click()
  await m.mestre.locator('.lb-cenas__nome').filter({ hasText: cenaDepois }).first().click()
  await m.dela.waitForTimeout(2_500)
}

const NO_TERREO = [casa(16.5, Y), casa(26, Y), casa(16.5, Y)]

// ── No andar de baixo ───────────────────────────────────────────────────────────────────────────────────────────────────

test.describe('andar de baixo', () => {
  test.setTimeout(300_000)

  test('parada, e depois de andar', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo(), casa(6, Y))])
    await m.mede('parada')
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.mede('depois de andar')
  })

  // FIXME (27/12/2026): o Período foi clicado, mas a tela dela continuou de dia: falta conferir que anoiteceu antes de medir.
  test.fixme('de noite, com e sem luz', async ({ page, browser, baseURL }) => {
    const lights = [luz('l1', 16, 5, 4), luz('l2', 26, 13, 4)]
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo({ lights }), casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.mede('de dia com luz')
    await periodo(page, 'Noite')
    await m.mede('de noite com luz')
    await m.anda(casa(6, Y))
    await m.mede('de noite longe da luz')
  })

  test('o Chão cobre o mapa inteiro', async ({ page, browser, baseURL }) => {
    const floor: MapData['floor'] = [{ id: 'chao', shape: { kind: 'rect', cx: (COLUNAS * G) / 2, cy: (LINHAS * G) / 2, w: COLUNAS * G, h: LINHAS * G }, op: 'add', modifiers: {} }]
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo({ floor }), casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.mede('depois de andar')
  })

  test('zona oculta posta e tirada', async ({ page, browser, baseURL }) => {
    const concealZones: MapData['concealZones'] = [{ id: 'z', name: 'Zona', points: [casa(14, 10), casa(18, 10), casa(18, 13), casa(14, 13)], revealed: false }]
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo({ concealZones }), casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.mede('com a zona, ao lado dela')
    await m.anda(casa(26, Y))
    await m.mede('com a zona, longe dela')
    const centro = await page.locator('.lb-editor__canvas canvas[data-camera]').first().evaluate((el, p) => {
      const [cx = 0, cy = 0, e = 1] = (el.dataset.camera ?? '').split(' ').map(Number)
      const r = el.getBoundingClientRect()
      return { x: r.x + cx + p.x * e, y: r.y + cy + p.y * e }
    }, casa(14, 11.5))
    await page.mouse.click(centro.x, centro.y)
    await page.getByText('Revelar para jogadores').first().click()
    await m.dela.waitForTimeout(1_000)
    await m.mede('zona tirada, longe dela')
    await m.anda(casa(16.5, Y))
    await m.mede('zona tirada, ao lado dela')
  })

  test('planta revelada pelo mestre', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo(), casa(6, Y))])
    await page.getByRole('tab', { name: 'Grupo' }).click()
    const grupo = page.locator('#lb-rail-panel-room')
    const visao = grupo.getByRole('radio', { name: 'Visão', exact: true })
    if (!(await visao.isVisible())) await grupo.getByRole('button', { name: new RegExp(`^${ANA}`) }).first().click()
    await visao.click()
    await grupo.getByRole('button', { name: 'Revelar planta' }).click()
    await m.dela.waitForTimeout(1_200)
    // Revelada, não sobra nunca visto: nada na tela pode mudar.
    await m.mede('planta revelada', 'noAlto')
  })

  test('placa de vídeo sem a borda macia', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo(), casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    // O navegador perde o contexto de vídeo de verdade; a página monta o desenho leve no lugar.
    await m.dela.locator(MAPA_DELA).evaluate((el) => {
      if (el instanceof HTMLCanvasElement) (el.getContext('webgl2') ?? el.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext()
    })
    await m.dela.waitForTimeout(4_000)
    await m.mede('desenho leve')
  })

  test('ela recarrega a página', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo(), casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    await recarrega(m)
    await m.mede('depois de recarregar')
  })

  test('o mestre põe o fundo e mexe na chave com ela na mesa', async ({ page, browser, baseURL }) => {
    const { ladoDeFora: _sem, ...semFundo } = terreo()
    const m = await abrirMesa(page, browser, baseURL, [comFicha(semFundo, casa(6, Y))])
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.abreOFundo()
    await page.locator('[data-fundo="marAberto"]').click()
    await expect(m.dela.locator('[data-fundo-da-cena="marAberto"]').first()).toBeAttached({ timeout: ESPERA })
    await m.dela.waitForTimeout(1_500)
    await m.mede('fundo posto agora')
    await page.locator('[data-fundo="campo"]').click()
    await expect(m.dela.locator('[data-fundo-da-cena="campo"]').first()).toBeAttached({ timeout: ESPERA })
    await m.dela.waitForTimeout(1_500)
    await m.mede('fundo trocado')
  })

  test('Vistas do alto', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo({ ladoDeFora: { paisagem: 'mar', altura: 'media', noEscuro: true } }), casa(6, Y))], { vistaDoAlto: true })
    for (const ate of NO_TERREO) await m.anda(ate)
    await m.mede('depois de andar')
  })

  // FIXME (27/12/2026): a conta do meio do passo foi reescrita e ainda não rodou; a primeira comparava dois passos que não começavam no mesmo instante.
  test.fixme('andando, quadro a quadro na troca do passo', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(semNomes(terreo()), casa(6, Y))], { relogio: true, menosMovimento: false })
    for (const ate of [casa(16.5, Y), casa(9, Y), casa(15, Y), casa(9, Y)]) await m.anda(ate)
    await noPasso(m, casa(9, Y), casa(15, Y), 'normal')
  })
})

/** A página dela abre de novo, e a sala avisa o mestre da queda, como a de verdade. */
async function recarrega(m: Mesa): Promise<void> {
  await m.mestre.evaluate(() => window.__apEmitirTauri?.('net:peer', { clientId: 'c-ana', event: 'disconnected' }))
  await m.dela.reload({ waitUntil: 'commit', timeout: 90_000 })
  await expect(m.dela.locator(MAPA_DELA)).toHaveAttribute('data-camera', /\d/, { timeout: 90_000 })
  await m.dela.waitForTimeout(2_500)
  const fechar = m.dela.getByRole('button', { name: 'Fechar painel' })
  if (await fechar.isVisible().catch(() => false)) await fechar.click()
  // O socket é outro: a escuta do fundo recomeça nele.
  m.escuta()
}

/**
 * O meio do passo: com o relógio dela parado, o passo sai quadro a quadro com a chave ligada. As duas telas paradas (antes e
 * depois), com a chave desligada, dizem entre quais cores cada ponto conhecido pode ficar.
 */
async function noPasso(m: Mesa, de: Ponto, ate: Ponto, regra: 'normal' | 'noAlto'): Promise<void> {
  const INSTANTES = [16, 48, 80, 120, 160, 240]
  const { dela } = m
  const camera = () => dela.locator(MAPA_DELA).getAttribute('data-camera')
  /** O passo sem centralizar de novo: a câmera é a mesma nas três telas. */
  const passo = async (para: Ponto, noMeio: () => Promise<void>) => {
    const { ficha: onde } = await estadoDela(dela)
    if (onde === null) throw new Error('sem a ficha dela')
    const a = await pontoNaTela(dela, onde)
    const b = await pontoNaTela(dela, para)
    await dela.bringToFront()
    await dela.mouse.move(a.x, a.y, { steps: 3 })
    await noMeio()
    await dela.mouse.down()
    await dela.mouse.move(b.x, b.y, { steps: 6 })
  }
  const passoSolto = async (para: Ponto) => {
    await passo(para, async () => undefined)
    await dela.waitForTimeout(200)
    await dela.mouse.up()
    await dela.waitForTimeout(1_800)
  }
  await m.anda(de)
  await m.chave(false)
  await dela.getByRole('button', { name: 'Centralizar' }).first().click()
  await dela.waitForTimeout(900)
  const daqui = await camera()
  const antes = await m.foto()
  await passoSolto(ate)
  const depois = await m.foto()
  expect(await camera(), 'a câmera não andou').toBe(daqui)
  for (const ligada of [false, true]) {
    await passoSolto(de)
    await m.chave(ligada)
    await passo(ate, async () => { await dela.clock.pauseAt((await dela.evaluate(() => Date.now())) + 200) })
    await dela.clock.runFor(48)
    await dela.mouse.up()
    // O pedido vai ao mestre e a resposta volta no tempo de verdade; o relógio dela continua parado.
    await dela.waitForTimeout(900)
    const quadros: string[] = []
    let andou = 0
    for (const t of INSTANTES) {
      await dela.clock.runFor(t - andou)
      andou = t
      quadros.push((await dela.screenshot()).toString('base64'))
    }
    await dela.clock.resume()
    await dela.waitForTimeout(1_500)
    for (const [i, t] of INSTANTES.entries()) {
      const quadro = quadros[i] ?? ''
      const rotulo = `${ligada ? 'ligada' : 'desligada'} aos ${t} ms`
      const c = await comparar(dela, { ligada: quadro, desligada: depois, deNovo: quadro, antes }, FOTOS === '' || !ligada ? '' : `${FOTOS}/${nomeDoArquivo(test.info().title, rotulo)}.jpg`, regra === 'noAlto', { y0: (Y - 1.6) * G, y1: (Y + 1.6) * G })
      diz(rotulo, regra, c)
      cobrar(rotulo, c, ligada ? regra : 'noAlto')
    }
  }
}

// ── O nunca visto de dentro ─────────────────────────────────────────────────────────────────────────────────────────────

/** A tela dela, para o mapa inteiro caber. */
const TELA_LARGA = { width: 1600, height: 900 }
/** Do escuro e do fundo: até onde a cor bate com a da chave desligada, e quanto o fundo passa dela. */
const MESMA_COR = 3
const OUTRA_COR = 8

/** Com a roda, como ela faria: o mapa inteiro no meio da tela dela. */
async function mapaInteiro(pagina: Page, mapa: MapData): Promise<void> {
  const escala = Math.min(TELA_LARGA.width / (mapa.width * G + 2 * G), (TELA_LARGA.height - 120) / (mapa.height * G + 2 * G), 1)
  const meio = { x: TELA_LARGA.width / 2, y: TELA_LARGA.height / 2 }
  await pagina.mouse.move(meio.x, meio.y)
  const agora = Number(((await pagina.locator(MAPA_DELA).getAttribute('data-camera')) ?? '').split(' ')[2])
  await pagina.mouse.wheel(0, Math.log(agora / escala) * 1000)
  await pagina.waitForTimeout(400)
  const p = await pontoNaTela(pagina, { x: (mapa.width * G) / 2, y: (mapa.height * G) / 2 })
  await pagina.mouse.wheel(Math.abs(p.x - meio.x) < 0.5 ? 0.5 : p.x - meio.x, p.y - meio.y)
  await pagina.waitForTimeout(400)
}

test.describe('o nunca visto de dentro continua escuro', () => {
  test.setTimeout(300_000)

  const [navio] = SITUACOES
  const escondido: Partial<MapData> = {
    walls: [...navio.mapa.walls, muro('s1', 10, 8, 13, 8), muro('s2', 10, 9, 13, 9)],
    regions: [...navio.mapa.regions, sala('segredo', 'Cripta', 10, 8, 13, 9, '#ff00ff', { secret: true })],
    concealZones: [{ id: 'z', name: 'Zona', points: [casa(17.5, 7.8), casa(21.5, 7.8), casa(21.5, 9), casa(17.5, 9)], revealed: false }],
  }
  const casos: readonly Situacao[] = [
    ...SITUACOES,
    { ...navio, nome: 'navio de noite', mapa: { ...navio.mapa, periodoFixo: 'noite' } },
    { ...navio, nome: 'navio com sala secreta e zona oculta nas cabines', mapa: { ...navio.mapa, ...escondido } },
  ]
  for (const { nome, mapa, caminho, escuros, fundos } of casos) {
    test(nome, async ({ page, browser, baseURL }) => {
      const [inicio, ...resto] = caminho.map(([x, y]) => casa(x, y))
      if (inicio === undefined) throw new Error('situação sem caminho')
      const m = await abrirMesa(page, browser, baseURL, [comFicha(mapa, inicio, { id: FICHA_DAS_SITUACOES })])
      await m.dela.setViewportSize(TELA_LARGA)
      for (const ate of resto) await m.anda(ate)
      await mapaInteiro(m.dela, mapa)
      const fotos = await m.tresFotos()
      const c = await comparar(m.dela, fotos, FOTOS === '' ? '' : `${FOTOS}/${nomeDoArquivo('dentro', nome)}.jpg`, false)
      diz(nome, 'soOConhecido', c)
      cobrar(nome, c, 'soOConhecido')
      const pontos = [...escuros, ...fundos]
      const [ligada = [], desligada = []] = await coresNosPontos(m.dela, [fotos.ligada, fotos.desligada], pontos.map(([x, y]) => casa(x, y)))
      for (const [i, onde] of pontos.entries()) {
        const [cor = [], semFundo = []] = [ligada[i], desligada[i]]
        const longe = Math.max(...cor.map((v, k) => Math.abs(v - (semFundo[k] ?? 0))))
        const diga = `${nome}, ${onde.join(' x ')}: ${cor.join()} com o fundo no lugar do escuro, ${semFundo.join()} sem`
        if (i < escuros.length) expect.soft(longe, `${diga}; é de dentro e fica escuro`).toBeLessThanOrEqual(MESMA_COR)
        else expect.soft(longe, `${diga}; é do lado de fora e mostra o fundo`).toBeGreaterThan(OUTRA_COR)
      }
    })
  }
})

// ── Na cena escura ──────────────────────────────────────────────────────────────────────────────────────────────────────

test.describe('cena escura', () => {
  test.setTimeout(300_000)

  test('o nunca visto continua preto, com luz e sem luz', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(terreo({ dark: true, lights: [luz('l1', 16, 8, 5)] }), casa(6, Y))])
    for (const [rotulo, ate] of [['perto da luz', casa(14, Y)], ['longe da luz', casa(26, Y)]] as const) {
      await m.anda(ate)
      const f = await m.foto()
      const c = await comparar(m.dela, { ligada: f, desligada: f, deNovo: f }, FOTOS === '' ? '' : `${FOTOS}/${nomeDoArquivo(test.info().title, rotulo)}.jpg`, false)
      console.log(`[conta] ${JSON.stringify({ titulo: test.info().title, rotulo, nunca: c.nunca })}`)
      expect.soft(c.nunca.pontos).toBeGreaterThan(5_000)
      expect.soft(c.nunca.pretosLigada / c.nunca.pontos, `${rotulo}: o nunca visto é escuro`).toBeGreaterThan(0.95)
    }
  })
})

// ── No andar de cima, piso acrescentado na mesma cena ───────────────────────────────────────────────────────────────────

test.describe('andar de cima', () => {
  test.setTimeout(300_000)
  const EM_CIMA = { piso: 1 }

  test('terraço com vista para baixo, parada', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima(), casa(14, Y), EM_CIMA)])
    expect((await estadoDela(m.dela)).temVistaDeBaixo, 'ela vê o piso de baixo').toBe(true)
    await m.mede('parada', 'noAlto')
  })

  test('terraço com vista para baixo, depois de andar', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima(), casa(14, Y), EM_CIMA)])
    await m.anda(casa(22, Y))
    await m.mede('na outra ponta', 'noAlto')
  })

  test('quarto fechado, sem vista para baixo', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima({}, true), casa(10, Y), EM_CIMA)])
    await m.mede('no quarto', 'noAlto')
  })

  // FIXME (27/12/2026): subir foi medido; o clique em "Descer ao térreo" não trocou de piso em 20 s, e a causa não foi vista.
  test.fixme('sobe e desce no meio', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima(), casa(6, Y))])
    await m.anda(casa(16.5, Y))
    await pelaEscada(m, 'Subir ao 1º piso', 1)
    await m.mede('acabou de subir', 'noAlto')
    await m.anda(casa(22, Y))
    await m.anda(casa(16.5, Y))
    await pelaEscada(m, 'Descer ao térreo', 0)
    await m.mede('acabou de descer')
    await pelaEscada(m, 'Subir ao 1º piso', 1)
    await m.mede('subiu de novo', 'noAlto')
  })

  // FIXME (27/12/2026): o Período foi clicado, mas a tela dela continuou de dia: falta conferir que anoiteceu antes de medir.
  test.fixme('de noite, com luz nos dois pisos', async ({ page, browser, baseURL }) => {
    const lights = [luz('l1', 16, 14, 4), luz('l2', 20, 7, 4, EM_CIMA)]
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima({ lights }), casa(14, Y), EM_CIMA)])
    await periodo(page, 'Noite')
    await m.anda(casa(22, Y))
    await m.mede('de noite', 'noAlto')
  })

  test('Vistas do alto', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima({ ladoDeFora: { paisagem: 'mar', altura: 'media', noEscuro: true } }), casa(14, Y), EM_CIMA)], { vistaDoAlto: true })
    await m.anda(casa(22, Y))
    await m.mede('depois de andar', 'noAlto')
  })

  test('o Chão do térreo cobre o mapa inteiro', async ({ page, browser, baseURL }) => {
    const floor: MapData['floor'] = [{ id: 'chao', shape: { kind: 'rect', cx: (COLUNAS * G) / 2, cy: (LINHAS * G) / 2, w: COLUNAS * G, h: LINHAS * G }, op: 'add', modifiers: {} }]
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima({ floor }), casa(14, Y), EM_CIMA)])
    await m.anda(casa(22, Y))
    await m.mede('depois de andar', 'noAlto')
  })

  test('ela recarrega a página', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima(), casa(14, Y), EM_CIMA)])
    await m.anda(casa(22, Y))
    await recarrega(m)
    await m.mede('depois de recarregar', 'noAlto')
  })

  // FIXME (27/12/2026): a conta do meio do passo foi reescrita e ainda não rodou; a primeira comparava dois passos que não começavam no mesmo instante.
  test.fixme('andando, quadro a quadro na troca do passo', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(semNomes(comPisoDeCima()), casa(14, Y), EM_CIMA)], { relogio: true, menosMovimento: false })
    for (const ate of [casa(22, Y), casa(14, Y), casa(20, Y), casa(14, Y)]) await m.anda(ate)
    await noPasso(m, casa(14, Y), casa(20, Y), 'noAlto')
  })

  test('cena escura', async ({ page, browser, baseURL }) => {
    const m = await abrirMesa(page, browser, baseURL, [comFicha(comPisoDeCima({ dark: true, lights: [luz('l2', 18, 8, 5, EM_CIMA)] }), casa(16, Y), EM_CIMA)])
    const f = await m.foto()
    const c = await comparar(m.dela, { ligada: f, desligada: f, deNovo: f }, FOTOS === '' ? '' : `${FOTOS}/${nomeDoArquivo('andar-de-cima', test.info().title)}.jpg`, true)
    console.log(`[conta] ${JSON.stringify({ titulo: `andar de cima ${test.info().title}`, nunca: c.nunca })}`)
    expect(c.nunca.pretosLigada / c.nunca.pontos, 'o nunca visto é escuro').toBeGreaterThan(0.95)
  })
})

// ── No prédio de cenas ligadas (cada andar é uma cena) ──────────────────────────────────────────────────────────────────

test.describe('prédio de cenas ligadas', () => {
  test.setTimeout(300_000)

  // FIXME (27/12/2026): o clique no pino não abriu o "Passar"; nenhuma medida deste caso rodou ainda.
  test.fixme('do 1F ao 2F, a aba do outro andar, e a volta', async ({ page, browser, baseURL }) => {
    const sobe = viagem('p-sobe', 16, 11, 'Sobe', 's2', 'p-desce')
    const desce = viagem('p-desce', 16, 11, 'Desce', 's1', 'p-sobe')
    const andar1 = comFicha(terreo({ andar: { predio: 'Torre', rotulo: '1F' }, pins: [sobe] }, 'Embaixo'), casa(6, Y))
    const abertura: NonNullable<MapData['aberturas']> = [{ id: 'buraco', tipo: 'buraco', pontos: [casa(22, 5), casa(25, 5), casa(25, 7), casa(22, 7)], fundo: 'andar', mostrar: 'parada', deOnde: 'qualquer', altura: 'media', cenaDeBaixo: 's1' }]
    const andar2 = terreo({ andar: { predio: 'Torre', rotulo: '2F' }, pins: [desce], aberturas: abertura, regions: [sala('alto', 'Alto', 3, 3, 29, 15, '#4f5d7a')] }, 'Em cima')
    const m = await abrirMesa(page, browser, baseURL, [andar1, andar2])
    await m.anda(casa(16.5, Y))
    await peloPino(m, sobe, 'Passar', 'Em cima')
    await m.mede('chegou ao 2F')
    await m.anda(casa(26, Y))
    await m.mede('no 2F, ao lado do buraco no chão')
    await m.dela.getByRole('tablist', { name: 'Andares do prédio' }).getByRole('tab', { name: /1F/ }).click()
    await m.dela.waitForTimeout(1_200)
    await m.mede('a aba do 1F, de memória', 'noAlto')
    await m.dela.getByRole('tablist', { name: 'Andares do prédio' }).getByRole('tab', { name: /2F/ }).click()
    await m.anda(casa(16.5, Y))
    await peloPino(m, desce, 'Passar', 'Embaixo')
    await m.mede('voltou ao 1F')
  })
})

// ── No veículo com mapa dentro ──────────────────────────────────────────────────────────────────────────────────────────

test.describe('barco com mapa dentro', () => {
  test.setTimeout(300_000)

  test('entra no convés, anda, e sai', async ({ page, browser, baseURL }) => {
    const porta = viagem('p-porta', 16, Y, 'Entrada', 's2', 'p-saida', { presoA: 'tok-barco' })
    const saida = viagem('p-saida', 5, 11, 'Saida', 's1', 'p-porta')
    const barco: Token = { id: 'tok-barco', characterId: null, name: 'Andorinha', ...casa(16, Y), size: 3, image: null, color: '#7a4a24', veiculo: { lugares: 4, entrada: 'p-porta' } }
    const rua = comFicha(terreo({ tokens: [barco], pins: [porta] }, 'Cais'), casa(13.5, Y))
    const conves = terreo({ pins: [saida], regions: [sala('conves', 'Convés', 3, 3, 29, 15, '#8a6a3a')] }, 'Conves')
    const m = await abrirMesa(page, browser, baseURL, [rua, conves])
    await m.mede('na rua, ao lado do barco')
    await peloPino(m, porta, 'Entrar', 'Conves')
    await m.mede('acabou de entrar')
    await m.anda(casa(6, Y))
    await m.anda(casa(16.5, Y))
    await m.mede('andou no convés')
  })
})

// ── O que o mestre esconde ──────────────────────────────────────────────────────────────────────────────────────────────

test.describe('o que o mestre esconde', () => {
  test.setTimeout(300_000)

  // Numa cena há o que esconder; na outra, nada. As duas telas têm de sair iguais.
  const cubiculo = [muro('c-n', 4, 11, 8, 11), muro('c-l', 8, 11, 8, 15)]
  const espiao: Token = { id: 'tok-npc', characterId: null, name: 'Vulto', ...casa(6, 13), size: 1, image: null, color: '#ff00ff' }
  const CASOS: Record<string, (m: MapData, piso: number) => MapData> = {
    'sala secreta': (m) => ({ ...m, walls: [...m.walls, ...cubiculo], regions: [...m.regions, sala('segredo', 'Cripta', 4, 11, 8, 15, '#ff00ff', { secret: true })], tokens: [...m.tokens, espiao] }),
    'zona oculta': (m) => ({ ...m, concealZones: [{ id: 'z', name: 'Zona', points: [casa(13, 10.5), casa(19, 10.5), casa(19, 14), casa(13, 14)], revealed: false }], tokens: [...m.tokens, { ...espiao, ...casa(16, 12) }] }),
    'camada oculta': (m) => ({ ...m, versaoDasCamadas: 2, ocultasDoJogador: ['desenhos'], drawings: [{ id: 'd', kind: 'rect', x: 14 * G, y: 10 * G, w: 3 * G, h: 3 * G, color: '#ff00ff', width: 2, filled: true, fillAlpha: 1 }] }),
  }
  for (const [nome, esconder] of Object.entries(CASOS)) {
    for (const piso of [0, 1]) {
      // FIXME (27/12/2026): na sala secreta e na camada oculta, a cena de comparação foi corrigida e ainda não rodou.
      const roda = nome === 'zona oculta' ? test : test.fixme
      roda(`${nome}, ${piso === 0 ? 'no mesmo andar' : 'vista do andar de cima'}`, async ({ page, browser, baseURL }) => {
        const inicio = casa(piso === 0 ? 6 : 14, Y)
        const base = piso === 0 ? terreo() : comPisoDeCima()
        const limpa: MapData = base
        const comSegredo = comFicha({ ...esconder(limpa, piso), name: 'Com' }, inicio, piso === 0 ? {} : { piso })
        const semSegredo = comFicha({ ...limpa, name: 'Sem' }, inicio, { id: 'tok-lia', name: 'Lia', ...(piso === 0 ? {} : { piso }) })
        const m = await abrirMesa(page, browser, baseURL, [comSegredo, semSegredo])
        if (baseURL === undefined) throw new Error('sem baseURL')
        const outra = await abrirPagina(browser, baseURL, m.rede, 'c-bia', 'Bia', 'Lia', false)
        await outra.emulateMedia({ reducedMotion: 'reduce' })
        const fechar = outra.getByRole('button', { name: 'Fechar painel' })
        if (await fechar.isVisible().catch(() => false)) await fechar.click()
        const rota = piso === 0 ? [casa(16.5, Y), casa(6, Y), casa(16.5, Y)] : [casa(22, Y), casa(14, Y)]
        for (const ate of rota) {
          await m.anda(ate)
          await arrastaAte(outra, ate)
        }
        const chaveNaOutra = async () => {
          await page.getByRole('tab', { name: 'Cenas', exact: true }).click()
          await page.locator('.lb-cenas__nome').filter({ hasText: 'Sem' }).first().click()
          await page.waitForTimeout(800)
          await m.abreOFundo()
          await page.getByRole('checkbox', { name: 'Fundo no lugar do escuro' }).click()
          await page.waitForTimeout(1_000)
        }
        const compara = async (rotulo: string): Promise<number> => {
          const a = await m.foto()
          await outra.mouse.move(2, 2)
          await outra.waitForTimeout(900)
          const b = (await outra.screenshot()).toString('base64')
          expect(await outra.locator(MAPA_DELA).getAttribute('data-camera'), 'a mesma câmera nas duas').toBe(await m.dela.locator(MAPA_DELA).getAttribute('data-camera'))
          const { ficha: onde } = await estadoDela(m.dela)
          const semAFicha = onde === null ? { x: 0, y: 0 } : await pontoNaTela(m.dela, onde)
          const n = await telasDiferentes(m.dela, a, b, { ...semAFicha, raio: G * 1.6 }, FOTOS === '' ? '' : `${FOTOS}/${nomeDoArquivo('escondido', test.info().title, rotulo)}.jpg`)
          console.log(`[conta] ${JSON.stringify({ titulo: `escondido ${test.info().title}`, rotulo, diferentes: n })}`)
          return n
        }
        const ligada = await compara('ligada')
        await m.chave(false)
        await chaveNaOutra()
        const desligada = await compara('desligada')
        expect.soft(ligada, 'chave ligada: com e sem o escondido, a tela é a mesma').toBeLessThanOrEqual(20)
        expect.soft(desligada, 'chave desligada: com e sem o escondido, a tela é a mesma').toBeLessThanOrEqual(20)
      })
    }
  }
})
