/**
 * A SONDA DA T1b (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6), uma execução:
 *   (s1) o toque da jogadora de ponta a ponta, SÓ POR GESTO: a Bia puxa o pino Alavanca (lista "baixar a água do canal")
 *        e toca a manivela (lista "abrir a porta"), o mestre não clica nada, e o RECORTE dela muda: o que chega no fio
 *        dela traz o canal em Baixa e a porta aberta. A válvula com "emperrada quando o Esgoto está Parado" recusa com a
 *        frase. Vermelho antes: o primeiro recorte dela tem o canal em Alta e a porta trancada.
 *   (s2) o puzzle de encaixe (o eixo de 6) e dois de tela (números e anéis) montados por script: gravam e voltam do
 *        arquivo; o eixo resolve com as 6 peças e não com 5 (o motor do app); o selo chega ao recorte dela.
 *   (s3) a porta com puzzle e chave: trancada, com fechadura (lock pick), a chave que a abre e o eixo ligado a ela.
 *
 * O recorte é lido no fio (o que o mestre manda ao socket dela na LAN de mentira), sem store nem setState.
 *
 *   cd client; $env:PW_WORKERS='1'; npx playwright test e2e/esgoto/sonda-t1b.spec.ts
 */
import { test, expect, type Page, type WebSocketRoute } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { keyForDoor } from '../../src/lib/doorKey'
import { abrirPacote } from '../../src/net/pacoteComprimido'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { deserializeMap, serializeMap } from '../../src/lib/mapFile'
import { agirNoPuzzle, progressoInicial } from '../../src/puzzles/motor'
import type { ContextoDoMotor, Puzzle } from '../../src/puzzles/tipos'
import type { Agua, CarriedItem, MapData, Pin, Prop, Token, Wall } from '../../src/types/map'
import { naTela } from '../helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from '../helpers/lanDeMentira'
import { automacaoDaValvula, comDesafioDePuzzle, efeitoNivel, efeitoPorta, ENGRENAGENS, ESTADO_DO_ESGOTO, FRASE_EMPERRADA, itemDaEngrenagem, puzzleDeAneis, puzzleDeNumeros, puzzleDoEixo } from './pecasDaT1b'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const G = 50
const COLUNAS = 14
const LINHAS = 10
const CHAVE = 'map_sonda_t1b'
const PASTA = `C:/appdata/maps/${CHAVE}`
const AVENTURA = 'TESTE-CLAUDE Sonda T1b'
const ESPERA = 10_000
const casa = (c: number): number => c * G + G / 2
const muro = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door })

const LARA = { x: casa(4), y: casa(4) }
const VALVULA = { x: casa(4), y: casa(3) }
const MANIVELA = { x: casa(5), y: casa(4) }
const EMPERRADA = { x: casa(3), y: casa(4) }
const CHAVE_DA_SONDA = 'Chave da sonda'

function mapaDaSonda(): MapData {
  const base = createEmptyMap(CHAVE, AVENTURA, COLUNAS, LINHAS, G)
  const canal: Agua = { id: 'canal', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, nome: 'Canal', nivel: 'alta', pontos: [{ x: casa(8), y: 20 }, { x: casa(8), y: LINHAS * G - 20 }] }
  const valvula: Pin = { id: 'valvula-sonda', kind: 'alavanca', x: VALVULA.x, y: VALVULA.y, nome: 'Válvula', description: '', image: null, automacao: automacaoDaValvula([efeitoNivel('canal', 'baixa')], false) }
  const emperrada: Pin = { id: 'valvula-emperrada', kind: 'alavanca', x: EMPERRADA.x, y: EMPERRADA.y, nome: 'Válvula', description: '', image: null, automacao: automacaoDaValvula([efeitoNivel('canal', 'baixa')], true) }
  const manivela: Prop = { id: 'manivela-sonda', src: '', ...MANIVELA, width: G, height: G, rotation: 0, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: automacaoDaValvula([efeitoPorta('porta-sonda', 'abrir')], false) }
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: 'Lara', ...LARA, size: 1, image: null, color: '#3cff00' }
  const W = COLUNAS
  const H = LINHAS
  let mapa: MapData = {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (W * G) / 2, cy: (H * G) / 2, w: W * G - 20, h: H * G - 20 }, op: 'add', modifiers: {} }],
    walls: [
      muro('w-n', 0, 0, W, 0), muro('w-l', W, 0, W, H), muro('w-s', W, H, 0, H), muro('w-o', 0, H, 0, 0),
      muro('w-i-1', 11, 0, 11, 3),
      muro('porta-sonda', 11, 3, 11, 5, { open: false, locked: true, kind: 'normal' }),
      muro('w-i-2', 11, 5, 11, 7),
      muro('porta-chave', 11, 7, 11, 8, { open: false, locked: true, kind: 'normal', abreCom: CHAVE_DA_SONDA, fechadura: { tipo: 'lockpick', dificuldade: 'facil' } }),
      muro('w-i-3', 11, 8, 11, 10),
    ],
    aguas: [canal],
    props: [manivela],
    pins: [valvula, emperrada],
    tokens: [lara],
  }
  // `comDesafioDePuzzle` conta em casas de 64 px (o esgoto grande); esta sala tem casas de 50 px (700 x 500). Antes
  // (T1b) os selos iam em (1,5..3,5; 8,5) casas de 64 = y 544 px, FORA do mapa: por isso o do eixo nunca chegava ao
  // recorte da Bia. Agora ficam dentro, perto dela (ponta A1, 20/12).
  mapa = comDesafioDePuzzle(mapa, 'eixo-da-sonda', puzzleDoEixo(), 2.5, 2.5, 'porta-chave')
  mapa = comDesafioDePuzzle(mapa, 'numeros-da-sonda', puzzleDeNumeros('Números', [2, 7, 1]), 2.5, 5.5, 'porta-sonda')
  return comDesafioDePuzzle(mapa, 'aneis-da-sonda', puzzleDeAneis('Anéis', 7), 2.5, 6.5, 'porta-sonda')
}

function disco(): Record<string, string> {
  const ficha = { id: 'p-lara', tipo: 'jogador', nome: 'Lara', atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }
  const dados = { version: 1, id: 'adv_sonda_t1b', name: AVENTURA, startSceneId: 'scene_sonda', scenes: [{ id: 'scene_sonda', name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [ficha], estados: [ESTADO_DO_ESGOTO] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapaDaSonda()),
    [`${PASTA}/adventure.json`]: JSON.stringify(dados, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** A mensagem como a página dela recebe: o envelope `{gz}` (só no link público; na LAN não vem) é aberto pelo app. */
async function lerMensagem(texto: string): Promise<unknown> {
  const msg: unknown = JSON.parse(texto)
  if (typeof msg !== 'object' || msg === null || !('gz' in msg) || typeof msg.gz !== 'string') return msg
  const aberto = await abrirPacote(msg.gz)
  if (aberto === null) throw new Error('envelope gz que não abriu')
  return JSON.parse(aberto)
}

type Enviado = Parameters<WebSocketRoute['send']>[0]

/** Algum objeto dentro de `valor` (em qualquer fundura) satisfaz `teste`? */
function acha(valor: unknown, teste: (o: Record<string, unknown>) => boolean): boolean {
  if (Array.isArray(valor)) return valor.some((v) => acha(v, teste))
  if (typeof valor !== 'object' || valor === null) return false
  const o = valor as Record<string, unknown> // objeto JSON lido do fio: as chaves são texto
  return teste(o) || Object.values(o).some((v) => acha(v, teste))
}

/** Os sockets da LAN de mentira com uma espia: tudo o que o mestre manda à jogadora `clientId` cai em `caixa`. */
class SocketsComEspia extends Map<string, WebSocketRoute> {
  constructor(private readonly clientId: string, private readonly caixa: Promise<unknown>[]) {
    super()
  }
  override set(id: string, ws: WebSocketRoute): this {
    if (id === this.clientId) {
      const enviar = ws.send.bind(ws)
      ws.send = (m: Enviado) => {
        this.caixa.push(lerMensagem(typeof m === 'string' ? m : String(m)))
        enviar(m)
      }
    }
    return super.set(id, ws)
  }
}

// A água em Baixa é a sem `nivel` (o tipo só tem 'alta'); `tipo` garante que é a água inteira, não outra coisa de id igual.
const canalEm = (nivel: 'alta' | 'baixa') => (o: Record<string, unknown>): boolean => o.id === 'canal' && o.tipo === 'rio' && o.nivel === (nivel === 'alta' ? 'alta' : undefined)
const portaAberta = (o: Record<string, unknown>): boolean => o.id === 'porta-sonda' && acha(o.door, (d) => d.open === true)
// A tranca é do mestre (não vai ao fio): antes, a jogadora vê a porta fechada.
const portaFechada = (o: Record<string, unknown>): boolean => o.id === 'porta-sonda' && acha(o.door, (d) => d.open !== true)
const achados = (mensagens: unknown[], id: string): unknown[] => {
  const saida: unknown[] = []
  acha(mensagens, (o) => (o.id === id ? (saida.push(o), false) : false))
  return saida
}

async function clicarNoMundo(pagina: Page, ponto: { x: number; y: number }): Promise<void> {
  const p = await naTela(pagina, ponto.x, ponto.y)
  await pagina.mouse.click(p.x, p.y)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('s1: a Bia puxa o pino Alavanca e toca a manivela; o mestre não clica nada e o recorte dela muda (a água baixa, a porta abre)', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const caixa: Promise<unknown>[] = []
  const lidas = (desde = 0): Promise<unknown[]> => Promise.all(caixa.slice(desde))
  const rede: RedeDeMentira = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'SONDAS', guardaAsGravacoes: false })
  rede.sockets = new SocketsComEspia('c-bia', caixa)
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await bia.getByRole('button', { name: 'Fechar painel' }).click()
  await expect.poll(async () => (await naTela(bia, MANIVELA.x, MANIVELA.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await bia.waitForTimeout(1_500)

  // VERMELHO ANTES: o recorte dela traz o canal em Alta e a porta trancada.
  const antes = await lidas()
  console.log(`[s1] mensagens até a ficha: ${antes.length}; tipos: ${[...new Set(antes.map((m) => (typeof m === 'object' && m !== null && 'type' in m ? String(m.type) : '?')))].join(', ')}`)
  expect(acha(antes, canalEm('alta')), 'antes: o canal chega em Alta').toBe(true)
  expect(acha(antes, canalEm('baixa')), 'antes: nada em Baixa').toBe(false)
  console.log(`[s1] a porta no fio: ${JSON.stringify(achados(antes, 'porta-sonda'))}`)
  expect(acha(antes, portaFechada), 'antes: a porta chega fechada').toBe(true)
  expect(acha(antes, portaAberta), 'antes: a porta não chega aberta').toBe(false)
  // O selo do eixo, dentro do mapa, chega ao recorte dela (ponta A1); a fechadura, a chave e a lista, só anotados.
  console.log(`[s2] selo do eixo no recorte: ${acha(antes, (o) => o.id === 'eixo-da-sonda')}; dos números: ${acha(antes, (o) => o.id === 'numeros-da-sonda')}`)
  expect(acha(antes, (o) => o.id === 'eixo-da-sonda' && o.kind === 'minigame'), 'o selo do eixo chega ao recorte da Bia').toBe(true)
  console.log(`[s3] fechadura da porta-chave no recorte: ${acha(antes, (o) => o.id === 'porta-chave' && acha(o.door, (d) => typeof d.fechadura === 'object'))}; abreCom no fio: ${acha(antes, (o) => 'abreCom' in o)}; automacao no fio: ${acha(antes, (o) => 'automacao' in o)}`)

  // 1. O pino Alavanca: ela abre o cartão e puxa. Daqui em diante o mestre não clica nada.
  let desde = caixa.length
  await clicarNoMundo(bia, VALVULA)
  await bia.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(mestre.getByText(/Bia acionou .*: 1 coisa mudou na hora\./).first()).toBeVisible({ timeout: ESPERA })
  await expect.poll(async () => acha(await lidas(desde), canalEm('baixa')), { timeout: ESPERA, message: 'o canal em Baixa chega ao recorte dela' }).toBe(true)
  console.log('[s1] pino Alavanca: o canal chegou em Baixa ao recorte da Bia')

  // 2. A manivela (objeto acionável): ela clica no objeto.
  await bia.waitForTimeout(2_500)
  desde = caixa.length
  await clicarNoMundo(bia, MANIVELA)
  await expect.poll(async () => acha(await lidas(desde), portaAberta), { timeout: ESPERA, message: 'a porta aberta chega ao recorte dela' }).toBe(true)
  console.log('[s1] manivela: a porta chegou aberta ao recorte da Bia')

  // 3. A válvula emperrada (Esgoto Parado): recusa com a frase, e o canal não volta.
  await bia.waitForTimeout(2_500)
  desde = caixa.length
  await clicarNoMundo(bia, EMPERRADA)
  await bia.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect.poll(async () => acha(await lidas(desde), (o) => o.type === 'pin.lever.rejected' && o.reason === 'stuck' && o.frase === FRASE_EMPERRADA), { timeout: ESPERA, message: 'a recusa emperrada com a frase' }).toBe(true)
  await expect(bia.getByText(FRASE_EMPERRADA)).toBeVisible({ timeout: ESPERA })
  console.log('[s1] válvula emperrada: recusa stuck com a frase, vista na tela dela')
})

test('s2 e s3: os puzzles e a porta montados por script gravam, voltam e o eixo resolve com 6 e não com 5', () => {
  const mapa = mapaDaSonda()
  const volta = deserializeMap(serializeMap(mapa))
  const desafios = volta.desafios ?? []
  expect(desafios.map((d) => d.id)).toEqual(['eixo-da-sonda', 'numeros-da-sonda', 'aneis-da-sonda'])
  const puzzleDe = (id: string): Puzzle => {
    const d = desafios.find((x) => x.id === id)
    if (d === undefined || d.minigame.jogo !== 'puzzle') throw new Error(`sem o puzzle ${id}`)
    return d.minigame.puzzle
  }
  const eixo = puzzleDe('eixo-da-sonda')
  expect(eixo.encaixes.length).toBe(ENGRENAGENS)
  expect(JSON.stringify(puzzleDe('numeros-da-sonda').futuro)).toContain('"resposta":[2,7,1]')
  expect(puzzleDe('aneis-da-sonda').futuro?.tipo).toBe('giratorias')
  expect(desafios.find((d) => d.id === 'eixo-da-sonda')?.portaLigada).toBe('porta-chave')

  // O motor do app: põe cada engrenagem no encaixe do número dela.
  let id = 0
  const contexto: ContextoDoMotor = { quem: { personagemId: null, tokenId: 'tok-lara', nome: 'Lara' }, agora: 1, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `v${(id += 1)}` }
  const engrenagens: CarriedItem[] = Array.from({ length: ENGRENAGENS }, (_, i) => ({ id: `vaga-${i + 1}`, nome: `Engrenagem ${i + 1}`, itemId: itemDaEngrenagem(i + 1) }))
  const montar = (quantas: number) => {
    let progresso = progressoInicial(eixo)
    let mochila: readonly CarriedItem[] = engrenagens.slice(0, quantas)
    for (let i = 0; i < quantas; i += 1) {
      const r = agirNoPuzzle(eixo, progresso, mochila, { tipo: 'por', encaixeId: `e${i + 1}`, vagaId: `vaga-${i + 1}` }, contexto)
      progresso = r.progresso
      mochila = r.mochila
    }
    return progresso
  }
  const com6 = montar(6)
  const com5 = montar(5)
  console.log(`[s2] eixo com 6 peças: ${com6.resolvido === null ? 'NÃO resolve' : 'resolve'}; com 5: ${com5.resolvido === null ? 'não resolve' : 'RESOLVE'}`)
  expect(com6.resolvido).not.toBeNull()
  expect(com5.resolvido).toBeNull()
  // A peça errada nem entra (Lugar certo).
  const errada = agirNoPuzzle(eixo, progressoInicial(eixo), engrenagens, { tipo: 'por', encaixeId: 'e1', vagaId: 'vaga-2' }, contexto)
  expect(JSON.stringify(errada.efeitos)).toContain('nao_encaixa')

  // (s3) a porta com puzzle e chave: trancada, com lock pick, abre com a chave da mochila e é a porta do eixo.
  const porta = volta.walls.find((w) => w.id === 'porta-chave')?.door
  if (!porta) throw new Error('sem a porta-chave')
  expect(porta.locked).toBe(true)
  expect(porta.fechadura?.tipo).toBe('lockpick')
  const comChave: Token = { id: 'tok-lara', characterId: 'p-lara', name: 'Lara', x: 0, y: 0, size: 1, image: null, color: '#3cff00', mochila: [{ id: 'k1', nome: CHAVE_DA_SONDA }] }
  const semChave: Token = { ...comChave, mochila: [] }
  expect(keyForDoor(porta, [comChave])).not.toBeNull()
  expect(keyForDoor(porta, [semChave])).toBeNull()
})

// ---------------------------------------------------------------- s4: o eixo no mapa grande (ponta A1 da T1b, 20/12)

const PASTA_GRANDE = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/design/esgoto-grande/grande')
const CASA_GRANDE = 64
/** O selo do eixo-mestre (casa das máquinas, sala escura) e a casa ao lado, onde a Lara entra no disco do teste. */
const SELO_DO_EIXO = { x: 41.5 * CASA_GRANDE, y: 34.5 * CASA_GRANDE }
const AO_LADO_DO_EIXO = { x: 40.5 * CASA_GRANDE, y: 34.5 * CASA_GRANDE }
/** O desenho do selo sobe acima do ponto (a cabeça do losango), como em `task-jornada-peca-fora.spec.ts`. */
const CABECA_DO_SELO = 31

/** O disco do teste: o map.json gravado, com a Lara (sem ficha, a mochila no boneco) ao lado do eixo e as 6 engrenagens. */
function discoDoGrande(): Record<string, string> {
  const mapa = JSON.parse(readFileSync(resolve(PASTA_GRANDE, 'map.json'), 'utf8')) as { tokens: unknown[] }
  const mochila: CarriedItem[] = Array.from({ length: ENGRENAGENS }, (_, i) => ({ id: `engrenagem-${i + 1}`, nome: `Engrenagem do eixo ${i + 1}`, itemId: itemDaEngrenagem(i + 1) }))
  const lara: Token = { id: 'lara', characterId: null, name: 'Lara', ...AO_LADO_DO_EIXO, size: 1, image: null, color: '#4a90d9', mochila }
  mapa.tokens.push(lara)
  return {
    'C:/appdata/maps/map_esgoto_grande/map.json': JSON.stringify(mapa),
    'C:/appdata/maps/map_esgoto_grande/adventure.json': readFileSync(resolve(PASTA_GRANDE, 'adventure.json'), 'utf8'),
  }
}

test('s4: no mapa grande, o selo do eixo chega à Bia, ela abre o puzzle por gesto e as 6 engrenagens abrem a sala de partida', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_PROVAR_ESGOTO !== '1', 'só com LAB_PROVAR_ESGOTO=1')
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(20_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const caixa: Promise<unknown>[] = []
  const lidas = (desde = 0): Promise<unknown[]> => Promise.all(caixa.slice(desde))
  const rede: RedeDeMentira = await mestreAbreAMesa(mestre, { arquivos: discoDoGrande(), aventura: 'Esgoto: o grande', codigo: 'EIXOMS', guardaAsGravacoes: false })
  rede.sockets = new SocketsComEspia('c-bia', caixa)
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: 'Bia', viewport: { width: 1280, height: 800 }, espera: ESPERA })
  bia.setDefaultTimeout(20_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain('Bia')
  await mestreAtribui(mestre, 'Bia', 'Lara')
  await bia.getByRole('button', { name: 'Fechar painel' }).click()
  await expect.poll(async () => (await naTela(bia, SELO_DO_EIXO.x, SELO_DO_EIXO.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await bia.waitForTimeout(2_000)

  // 1. O selo chega ao recorte dela (a casa das máquinas é escura; a luz do selo o deixa à vista).
  const antes = await lidas()
  const selo = achados(antes, 'eixo-mestre')
  console.log(`[s4] o selo do eixo no recorte da Bia: ${JSON.stringify(selo.slice(-1))}`)
  expect(acha(antes, (o) => o.id === 'eixo-mestre' && o.kind === 'minigame'), 'o selo do eixo chega ao recorte da Bia').toBe(true)
  expect(acha(antes, (o) => o.id === 'porta-da-partida' && acha(o.door, (d) => d.open === true)), 'antes: a porta da sala de partida não chega aberta').toBe(false)

  // 2. Por gesto: toca o selo, "Examinar", e a tela do puzzle abre.
  await clicarNoMundo(bia, { x: SELO_DO_EIXO.x, y: SELO_DO_EIXO.y - CABECA_DO_SELO })
  // Se outro pino ficar perto, o app pergunta "Aqui há N coisas": ela escolhe o selo.
  const escolha = bia.getByRole('dialog').getByRole('button', { name: /selo de Puzzle/ })
  if (await escolha.isVisible({ timeout: 1_500 }).catch(() => false)) {
    console.log('[s4] o toque abriu a escolha "Aqui há N coisas"; ela escolhe o selo')
    await escolha.click()
  }
  const examinar = bia.getByRole('dialog').getByRole('button', { name: 'Examinar', exact: true })
  await expect(examinar, 'tocar o selo abre o cartão com "Examinar"').toBeVisible({ timeout: ESPERA })
  await expect(examinar, 'encostada, "Examinar" está aceso').toBeEnabled()
  await examinar.click()
  const tela = bia.locator('.tpz')
  await expect(tela, '"Examinar" abre a tela do puzzle').toBeVisible({ timeout: ESPERA })
  console.log(`[s4] a tela do puzzle abriu: "${(await tela.locator('.tpz__titulo').innerText().catch(() => '?')).trim()}"`)

  // 3. Põe cada engrenagem no encaixe do número dela (peça da mochila, depois o encaixe).
  const desde = caixa.length
  for (let i = 1; i <= ENGRENAGENS; i += 1) {
    await tela.locator('.tpz-mochila').getByRole('button', { name: `Engrenagem do eixo ${i}`, exact: true }).click()
    await tela.locator(`[data-alvo="encaixe"][data-enc="e${i}"]`).click()
    await bia.waitForTimeout(400)
  }
  await expect.poll(async () => acha(await lidas(desde), (o) => o.id === 'porta-da-partida' && acha(o.door, (d) => d.open === true)), { timeout: ESPERA, message: 'com as 6 engrenagens, a porta da sala de partida chega aberta ao recorte dela' }).toBe(true)
  console.log('[s4] as 6 engrenagens resolveram o eixo e a porta da sala de partida chegou aberta à Bia')
})
