/**
 * SEGURANÇA DA IMAGEM DE FUNDO (22/12/2026, item 27b): a Ana está num salão, com uma casa de teto fechado, uma sala secreta e
 * uma zona oculta à vista. A sessão de verdade diz quais quartos de casa da imagem cortar; o teste confere ponto a ponto, por
 * fora, que nenhum pedaço de verdade cai no que ela não viu, no teto nem no segredo, e que o remendo vem de chão que ela já
 * conhece. O salão tem dois pisos, tábua e ladrilho, e um segredo em cada um: o remendo de cada segredo tem o piso dele, senão um
 * quadrado do piso errado diria onde o segredo está. Mutações que deixam vermelho: em `lib/fundo/conhecido.ts`, tratar o
 * `segredo` como o resto (`DE_VERDADE`); em `lib/fundo/chaoEmVolta.ts`, dar a todos os quartos o chão do primeiro; em
 * `sessao/fundoNaSessao.ts`, guardar o remendo ainda não mandado quando a fonte dele vira segredo.
 */
import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { pointInRing } from '../lib/floorContour'
import { type CopiaPequena, guardarCopia } from '../lib/fundo/aparencia'
import { mensagemDoFundo } from '../lib/fundo/cortadorDoFundo'
import { ladosComAPortaNaImagem } from '../lib/fundo/portaNaImagem'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostSession } from './hostSession'
import { CASAS_POR_FOLHA, parseFundoPedacos } from './protocoloDoFundo'
import type { CasaPedida, PedidoDeFundo } from './sessao/fundoNaSessao'

const GRID = 64
const QUARTO = GRID / 4
const SRC = 'C:/mesa/mapas/cripta-do-rei/background.webp'

const retangulo = (x1: number, y1: number, x2: number, y2: number): RegionPoint[] =>
  [[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(([x, y]) => ({ x: x * GRID, y: y * GRID }))
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * GRID, y1: y1 * GRID, x2: x2 * GRID, y2: y2 * GRID, blocksLight: true, blocksMove: true, door: null })
const sala = (id: string, points: RegionPoint[], extra: Partial<Region>): Region => ({ id, points, tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra })
const ana: Token = { id: 'ficha-ana', characterId: null, name: 'Ana', x: 5.5 * GRID, y: 6.5 * GRID, size: 1, image: null }

/** De propósito fora da linha dos quartos: a ponta do segredo cai no meio de um quarto. */
const SECRETA = retangulo(8.1, 3.1, 10.4, 5.3)
const OCULTA = retangulo(3.3, 9.2, 5.6, 10.7)
const CASA_COM_TETO = retangulo(1, 1, 4, 3.5)

const salao = (zonaRevelada = false): MapData => ({
  ...createEmptyMap('map_cripta', 'Cripta do Rei', 24, 14, GRID),
  background: { type: 'image', src: SRC },
  fundoDoJogador: { ligado: true },
  offFloor: 'free',
  walls: [parede('leste', 14, 0, 14, 14)],
  regions: [sala('cofre', SECRETA, { secret: true }), sala('casa', CASA_COM_TETO, { room: { shape: 'rect', name: 'casa', roof: true } })],
  concealZones: [{ id: 'zona-do-alcapao', name: 'Alçapão', revealed: zonaRevelada, points: OCULTA }],
  tokens: [ana],
})

/** Daqui para baixo o chão é ladrilho, com uma marca em cada casa; para cima, tábua corrida. */
const LADRILHO_DESDE = 8 * GRID
const PX_DA_COPIA_POR_CASA = 16

/** A imagem do salão, pequena, com os segredos numa cor que não existe no chão. */
function arteDoSalao(): CopiaPequena {
  const [largura, altura] = [24 * PX_DA_COPIA_POR_CASA, 14 * PX_DA_COPIA_POR_CASA]
  const px = new Uint8ClampedArray(largura * altura * 4)
  for (let y = 0; y < altura; y += 1) {
    for (let x = 0; x < largura; x += 1) {
      const noMapa = { x: ((x + 0.5) / PX_DA_COPIA_POR_CASA) * GRID, y: ((y + 0.5) / PX_DA_COPIA_POR_CASA) * GRID }
      const [dx, dy] = [x % PX_DA_COPIA_POR_CASA, y % PX_DA_COPIA_POR_CASA]
      const tabua = y % 6 === 0 ? [60, 40, 25] : [138, 104, 68]
      const ladrilho = dx === 0 || dy === 0 ? [70, 75, 80] : dx < 7 && dy > 1 && dy < 5 ? [30, 30, 35] : [116, 126, 136]
      const piso = noMapa.y < LADRILHO_DESDE ? tabua : ladrilho
      px.set([...([SECRETA, OCULTA, CASA_COM_TETO].some((anel) => pointInRing(noMapa, anel)) ? [255, 0, 255] : piso), 255], (y * largura + x) * 4)
    }
  }
  return { largura, altura, escala: PX_DA_COPIA_POR_CASA / GRID, px }
}

/** Pontos por dentro do quarto da imagem que começa neste canto, longe da beira dele. */
function pontosDoQuarto({ x, y }: RegionPoint): RegionPoint[] {
  const alturas = [0.06, 0.28, 0.5, 0.72, 0.94]
  return alturas.flatMap((a) => alturas.map((b) => ({ x: x + a * QUARTO, y: y + b * QUARTO })))
}

const quartosDaCasa = ({ c, l, m, remendos }: CasaPedida) =>
  Array.from({ length: 16 }, (_, s) => ({ s, veio: (m & (1 << s)) !== 0, remendo: remendos.find((r) => r.s === s), pontos: pontosDoQuarto({ x: c * GRID + (s % 4) * QUARTO, y: l * GRID + Math.floor(s / 4) * QUARTO }) })).filter((q) => q.veio)

describe('a imagem de fundo que vai à jogadora', () => {
  it('só leva o que ela conhece; no segredo vai um remendo de chão conhecido; a zona revelada reenvia o de verdade', () => {
    let n = 0
    const s = createHostSession({ code: 'FUNDO1', visionRadius: 12 * GRID, randomId: () => `id-${(n += 1)}` })
    const mapa = salao()
    const entrada = s.handleMessage('c-ana', { type: 'join', code: 'FUNDO1', name: 'Ana' }, mapa).outbound[0]?.msg
    if (entrada?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrada.playerId, 'ficha-ana')
    guardarCopia(SRC, arteDoSalao())
    expect(s.fundoAMandar(mapa, () => true)).toEqual([])
    const tela = s.broadcast(mapa).outbound.find((o) => o.msg.type === 'snapshot')?.msg
    if (tela?.type !== 'snapshot') throw new Error('esperava a tela')
    const explorado = decodeExploration(tela.explored)
    if (explorado === null) throw new Error('explorado torto')

    const mandarTudo = (m: MapData): PedidoDeFundo[] => {
      const pedidos: PedidoDeFundo[] = []
      for (let i = 0; i < 40; i += 1) {
        const novos = s.fundoAMandar(m, () => true)
        if (novos.length === 0) return pedidos
        pedidos.push(...novos)
      }
      throw new Error('o pedido não acaba: repete o que já foi')
    }
    // Imagem que ainda não abriu não conta como mandada.
    expect(s.fundoAMandar(mapa, () => false)).toEqual([])
    const pedidos = mandarTudo(mapa)
    expect(pedidos.every((p) => p.casas.length <= CASAS_POR_FOLHA && p.lugar === tela.place)).toBe(true)
    // A primeira folha é a de volta da ficha dela.
    expect(pedidos[0].casas[0]).toMatchObject({ c: 5, l: 6, m: 0xffff })

    const conhece = (p: RegionPoint): boolean => isPointExplored(explorado, p) || tela.vision.some((anel) => pointInRing(p, anel))
    const segredo = (p: RegionPoint): boolean => [SECRETA, OCULTA, CASA_COM_TETO].some((anel) => pointInRing(p, anel))
    const quartos = pedidos.flatMap((p) => p.casas).flatMap(quartosDaCasa)
    const deVerdade = quartos.filter((q) => q.remendo === undefined)
    const remendados = quartos.filter((q) => q.remendo !== undefined)
    expect(deVerdade.filter((q) => q.pontos.some(segredo))).toEqual([])
    expect(quartos.filter((q) => !q.pontos.some(conhece))).toEqual([])
    const fontes = remendados.flatMap(({ remendo }) => (remendo === undefined ? [] : [pontosDoQuarto(remendo)]))
    // O tom da beira também só se mede no que ela conhece: a cor do segredo não mancha o remendo.
    const beiras = remendados.flatMap(({ remendo }) => remendo?.emendas ?? []).flatMap(({ dele, meu }) => [pontosDoQuarto(dele), pontosDoQuarto(meu)])
    expect(beiras.length).toBeGreaterThan(0)
    expect([...fontes, ...beiras].filter((pontos) => pontos.some(segredo) || !pontos.some(conhece))).toEqual([])
    // Cada remendo tem o piso do lugar que ele tapa, e a marca de cada ladrilho vem inteira: um passo só, e não retalhos.
    const ehLadrilho = (p: RegionPoint): boolean => p.y >= LADRILHO_DESDE
    const noLadrilho = remendados.filter((q) => ehLadrilho(q.pontos[12]))
    expect([noLadrilho.length > 0, noLadrilho.length < remendados.length]).toEqual([true, true])
    expect(remendados.filter((q, i) => fontes[i].some((p) => ehLadrilho(p) !== ehLadrilho(q.pontos[12])))).toEqual([])
    const passos = noLadrilho.map((q) => { const de = fontes[remendados.indexOf(q)][0]; return `${Math.round(de.x - q.pontos[0].x)},${Math.round(de.y - q.pontos[0].y)}` })
    expect(new Set(passos).size).toBe(1)
    // O segredo à vista está tapado por inteiro, e não é um buraco: cada ponto dele que ela conhece tem desenho.
    const coberto = (p: RegionPoint): boolean => quartos.some((q) => pointInRing(p, [q.pontos[0], q.pontos[4], q.pontos[24], q.pontos[20]]))
    for (const p of [{ x: 9.35 * GRID, y: 4.15 * GRID }, { x: 4.35 * GRID, y: 10.15 * GRID }]) {
      expect([conhece(p), coberto(p)]).toEqual([true, true])
    }
    // Nem o que está atrás da parede, nem o miolo da casa fechada.
    for (const p of [{ x: 18.4 * GRID, y: 6.4 * GRID }, { x: 2.4 * GRID, y: 2.4 * GRID }]) expect(coberto(p)).toBe(false)

    // No fio não sai o caminho da imagem, o nome nem o id da cena, nem que há remendo.
    const noFio = pedidos.map((p) => mensagemDoFundo(p, { lado: 64, colunas: 8 }, 'data:image/webp;base64,AAAA'))
    expect(Object.keys(noFio[0]).sort()).toEqual(['casas', 'colunas', 'folha', 'lado', 'lugar', 'type'])
    expect(JSON.stringify(noFio)).not.toMatch(/cripta|background|remendo|emenda|cofre|alcapao/i)
    expect(noFio.map((m) => parseFundoPedacos({ ...m }))).toEqual(noFio)

    // O mestre revela a zona: só as casas dela voltam, agora com o desenho de verdade.
    const revelado = salao(true)
    s.broadcast(revelado)
    const depois = mandarTudo(revelado).flatMap((p) => p.casas)
    expect(depois.map(({ c, l }) => `${c},${l}`).sort()).toEqual(['3,10', '3,9', '4,10', '4,9', '5,10', '5,9'])
    expect(depois.flatMap((casa) => casa.remendos)).toEqual([])

    // Só a força muda: nenhuma casa de novo. Desligou: uma mensagem que apaga, e mais nada.
    const [fraca] = mandarTudo({ ...revelado, fundoDoJogador: { ligado: true, forca: 40 } })
    expect(fraca).toMatchObject({ forca: 40, casas: [] })
    const { fundoDoJogador: _ligado, ...desligado } = revelado
    const [apagar, ...resto] = mandarTudo(desligado)
    expect(mensagemDoFundo(apagar, { lado: 64, colunas: 1 }, '')).toEqual({ type: 'fundo.pedacos', lugar: tela.place, lado: 64, colunas: 1, casas: [], folha: '' })
    expect(resto).toEqual([])

    // Uma zona em cima do que ela já tem: a imagem dela troca na hora, sem religar, e o resto da casa fica como estava.
    mandarTudo(revelado)
    const NOVA = retangulo(9, 9, 11, 11)
    const comZonaNova: MapData = { ...revelado, concealZones: [...(revelado.concealZones ?? []), { id: 'zona-nova', name: '', revealed: false, points: NOVA }] }
    s.broadcast(comZonaNova)
    const trocadas = mandarTudo(comZonaNova).flatMap((p) => p.casas)
    expect(trocadas.map(({ c, l }) => `${c},${l}`).sort()).toEqual(['10,10', '10,9', '9,10', '9,9'])
    expect(trocadas.flatMap(quartosDaCasa).filter(({ pontos, remendo }) => (remendo === undefined ? pontos : pontosDoQuarto(remendo)).some((p) => pointInRing(p, NOVA)))).toEqual([])
    s.broadcast(revelado)
    expect(mandarTudo(revelado).flatMap((p) => p.casas).flatMap(({ remendos }) => remendos)).toEqual([])

    // A parede do leste ganha uma porta secreta: ela volta tapada, com a própria parede. Depois uma zona cobre a parede inteira
    // e o que há atrás: ela passa a ver até lá, e o remendo escolhido antes para o lado de trás não pode mais sair dali.
    const comPorta: MapData = { ...revelado, walls: [parede('norte', 14, 0, 14, 6), { ...parede('porta', 14, 6, 14, 7), door: { open: false, locked: false, kind: 'normal', secret: true } }, parede('sul', 14, 7, 14, 14)] }
    s.broadcast(comPorta)
    const naPorta = mandarTudo(comPorta).flatMap((p) => p.casas).filter(({ c, l }) => c === 13 && l === 6).flatMap(quartosDaCasa).filter(({ s: quarto }) => quarto % 4 > 1)
    expect(naPorta.map(({ remendo }) => remendo !== undefined && remendo.x >= 13.5 * GRID && remendo.x < 14 * GRID)).toEqual(Array(8).fill(true))
    // Desenhada aberta, a folha passa do que se tapa: com essa imagem a ficha da porta não promete parede.
    const secreta = comPorta.walls[1].door
    if (secreta === null) throw new Error('esperava a porta')
    const [fechada, aberta] = [arteDoSalao(), arteDoSalao()]
    const [x0, x1, y0, y1] = [13, 14, 6, 6.12].map((casas) => Math.round(casas * GRID * aberta.escala))
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) aberta.px.set([20, 90, 160], (y * aberta.largura + x) * 4)
    expect([null, fechada, aberta].map((copia) => ladosComAPortaNaImagem(comPorta, secreta, copia))).toEqual([0, 0, 1])
    const ATRAS = retangulo(13, -1, 20, 15)
    const comZona: MapData = { ...comPorta, concealZones: [...(comPorta.concealZones ?? []), { id: 'zona-do-leste', name: '', revealed: false, points: ATRAS }] }
    s.broadcast(comZona)
    const novas = mandarTudo(comZona).flatMap((p) => p.casas).filter(({ c }) => c >= 14).flatMap(quartosDaCasa)
    expect(novas.length).toBeGreaterThan(0)
    expect(novas.filter(({ pontos, remendo }) => (remendo === undefined ? pontos : pontosDoQuarto(remendo)).some((p) => pointInRing(p, ATRAS)))).toEqual([])
  })
})
