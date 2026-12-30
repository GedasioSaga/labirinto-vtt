/**
 * OS NÍVEIS, O ABISMO E AS PONTES DA CAVERNA NO FIO: a jogadora recebe só as células e os pedaços de ponte que conhece, e nada do que
 * recebe conta o resto. As situações da névoa vão todas na mesma prova, porque consertadas uma por vez uma abre a outra:
 *
 *  1. embaixo do nível alto, com e sem o que há em cima e atrás dele;   2. em cima dele, olhando para baixo;
 *  3. na beira do abismo e no fundo dele, com o motivo de cada recusa;
 *                                                                                                 4. a ponte, com uma por cima e a outra por baixo;
 *  5. a escada, no pé, no meio e no alto;                              6. a luz no fundo e a caverna escura;
 *  7. duas jogadoras em níveis diferentes;                             8. o mestre cava e levanta com ela ao lado, e longe dela;
 *  9. zona oculta em que o nível, o abismo e a ponte moram, em que eles só passam, posta depois e aberta só para uma jogadora;
 * 10. sala secreta com a ponte dentro;                                11. camada Terreno escondida;
 * 12. borda do mapa que diminuiu;                                     13. o 1º piso por cima do abismo;
 * 14. TV e Visão de jogador;                                          15. mesa retomada;
 * 16. planta revelada e imagem exportada.
 * Em cada uma a mesa recusa o passo onde o desenho dela o recusa.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForGroup, filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { validateTokenMove } from '../lib/moveValidation'
import { boardVehicle } from '../lib/vehicle'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encherOResto, type CenaDaCaverna, type GestoFeito } from '../regras/caverna/gestos'
import { ligacoesDoPiso, porLigacao, tirarLigacoes } from '../regras/caverna/ligacoes'
import { ABISMO, ALTO, CELULAS, CHAO, DESCONHECIDA, FUNDO_DA_CAVERNA, MAIS_ALTO, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { porNivel } from '../regras/caverna/niveis'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import type { MapData } from '../types/map'
import type { TipoDeLigacao } from '../types/mapa/caverna'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, [x, y]: Lugar, piso?: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })
const comBia = (map: MapData, ana: Lugar, bia: Lugar): MapData => ({ ...map, tokens: [ficha('ana', ana), ficha('bia', bia)] })

const abrirMesa = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, ...extra })
}

function entrar(s: HostSession, quem: 'ana' | 'bia', onde: MapData) {
  const mensagens = s.handleMessage(quem, { type: 'join', code: 'CD12AB', name: quem }, onde).outbound.map((o) => o.msg)
  const [welcome] = mensagens
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, quem)
  return { id: welcome.playerId, mensagens }
}

/** Tudo o que o cliente da Ana recebe enquanto a mesa passa por estes mapas, um por passo. */
function fioDaAna(mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  const { mensagens } = entrar(s, 'ana', mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...mensagens, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}

function telaDe(mensagens: readonly HostMessage[]): MapData {
  const telas = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  if (telas.length === 0) throw new Error('esperava snapshot')
  return telas[telas.length - 1]
}
const para = (quem: string, { outbound }: ReturnType<HostSession['broadcast']>): HostMessage[] => outbound.filter((o) => o.clientId === quem).map((o) => o.msg)

/** A tela dela no fim destes passos. */
function telaDaAna(mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, 'ana', mapas[0])
  return telaDe(mapas.flatMap((m) => para('ana', s.broadcast(m))))
}
/** As duas na mesma mesa. */
function telasDasDuas(map: MapData): readonly [ana: MapData, bia: MapData] {
  const s = abrirMesa()
  entrar(s, 'ana', map)
  entrar(s, 'bia', map)
  const saiu = s.broadcast(map)
  return [telaDe(para('ana', saiu)), telaDe(para('bia', saiu))]
}

// ---------------------------------------------------------------- a caverna

const JEITO = { casca: 3, irregular: 0 }
const CARA = { grao: 3, aparencia: APARENCIA_PADRAO }
const com = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito, piso = 0): MapData => comOGesto(map, piso, gesto(cenaDaCaverna(map, piso, JEITO)), CARA)
const abre = (map: MapData, pontos: readonly Lugar[], largura: number, piso = 0): MapData => com(map, (c) => cavar(c, pontos.map(([x, y]) => [x, y]), largura), piso)
const nivel = (map: MapData, pontos: readonly Lugar[], largura: number, codigo: number): MapData => com(map, (c) => porNivel(c, pontos.map(([x, y]) => [x, y]), largura, codigo, false))
function liga(map: MapData, a: Lugar, b: Lugar, que: TipoDeLigacao, largura = 1.5): MapData {
  const feita = porLigacao(map, 0, { que, largura }, [a[0], a[1]], [b[0], b[1]])
  if ('motivo' in feita) throw new Error(`${que}: ${feita.motivo}`)
  return feita.map
}

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 80, 32, G), offFloor: 'free' }
/** Um salão de x 5 a 53 e de y 5 a 19, e outro longe, sem ligação. */
const salao = abre(abre(com(vazio, encherOResto), [[12, 12], [46, 12]], 14), [[66, 12], [70, 12]], 8)
const LONGE: Lugar = [68, 12]
const DE_LADO_A_LADO: readonly Lugar[] = [[28, 1], [28, 23]]
/** O meio do salão, de x 22 a 34, um nível acima. */
const morro = nivel(salao, DE_LADO_A_LADO, 12, ALTO)
/** O mesmo pedaço, sem fundo. */
const vala = nivel(salao, DE_LADO_A_LADO, 12, ABISMO)
const EMBAIXO: Lugar = [16, 12]
const EM_CIMA: Lugar = [25, 12]

const noLugar = (blocos: Parameters<typeof lerBlocos>[0] | undefined, [x, y]: Lugar, falta: number): number => celulaEm(lerBlocos(blocos ?? [], falta), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
const celula = (tela: Pick<MapData, 'cavernaVista'>, lugar: Lugar): number => noLugar(tela.cavernaVista, lugar, DESCONHECIDA)
const doMestre = (map: MapData, lugar: Lugar): number => noLugar(map.cavernas?.[0]?.blocos, lugar, DESCONHECIDA)
const passagens = (tela: MapData) => tela.caraDaCaverna?.passagens ?? []
const quemVe = (tela: MapData): string[] => tela.tokens.map((t) => t.id).sort()
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const zonaEm = (lugar: Lugar, meio: number) => ({ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false })
const secretaEm = (lugar: Lugar, meio: number): MapData['regions'][number] => ({ id: 'r', points: quadrado(lugar, meio), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true })

const anda = (map: MapData, [x, y]: Lugar): boolean => validateTokenMove(map, { playerId: 'p1', tokenId: 'ana', x: x * G, y: y * G }, { p1: ['ana'] }).ok

/** Os lugares em volta dela em que a mesa e o desenho dela respondem diferente ao mesmo passo. */
function passosQueDivergem(map: MapData, de: Lugar, naPonte?: string): string[] {
  const mesa: MapData = { ...map, tokens: [{ ...ficha('ana', de), ...(naPonte === undefined ? {} : { naPonte }) }] }
  const s = abrirMesa()
  entrar(s, 'ana', mesa)
  const tela = telaDe(para('ana', s.broadcast(mesa)))
  const aceita = ([x, y]: Lugar): boolean => s.handleMessage('ana', { type: 'token.move', reqId: 'r', tokenId: 'ana', x: x * G, y: y * G }, mesa).outbound.some((o) => o.msg.type === 'token.move.accepted')
  const passos = [1.5, 3, 4.5].flatMap((longe) => Array.from({ length: 16 }, (_, k): Lugar => [de[0] + Math.cos((k * Math.PI) / 8) * longe, de[1] + Math.sin((k * Math.PI) / 8) * longe]))
  return passos.filter((p) => aceita(p) !== anda(tela, p)).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
}

/** O que a mesa responde ao passo da Ana. */
function aMesaDiz(map: MapData, tokens: MapData['tokens'], [x, y]: Lugar, mesaCom: Parameters<typeof abrirMesa>[0] = {}, trilha?: [number, number, number][]): HostMessage[] {
  const mesa: MapData = { ...map, tokens }
  const s = abrirMesa(mesaCom)
  entrar(s, 'ana', mesa)
  s.broadcast(mesa)
  const pedido = { type: 'token.move' as const, reqId: 'r', tokenId: 'ana', x: x * G, y: y * G, ...(trilha === undefined ? {} : { trilha }) } // as const: o tipo da mensagem, e não um texto qualquer
  return s.handleMessage('ana', pedido, mesa).outbound.map((o) => o.msg)
}
/** Por que ela recusou, ou o que parou o veículo antes; `null` = aceitou. */
function porQueNao(...pedido: Parameters<typeof aMesaDiz>): string | null {
  const [porque] = aMesaDiz(...pedido).flatMap((msg) => (msg.type === 'token.move.rejected' ? [msg.reason] : msg.type === 'token.move.accepted' && msg.parou !== undefined ? [msg.parou] : []))
  return porque ?? null
}

/** Um carrinho de 3 por 1 quadrados, virado para a direita, com a Ana dentro. */
function deCarrinho([x, y]: Lugar): MapData['tokens'] {
  const comEle: MapData = { ...vazio, tokens: [ficha('ana', [x, y])], props: [{ id: 'p', src: '', x: x * G, y: y * G, width: 3 * G, height: G, linkedMapPath: null, mobilia: 'carrinhoDeMina' }] }
  const subiu = boardVehicle(objetoViraVeiculo(comEle, 'p', 'carro'), 'carro', 'ana')
  if (!subiu.ok) throw new Error(`não embarcou: ${subiu.motivo}`)
  return subiu.map.tokens
}

/** Folga de arredondamento, em px. */
const FOLGA_DA_CONTA = 0.1
/** A maior diferença entre dois números no mesmo lugar; `Infinity` = o resto não é igual. */
function maiorDiferenca(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b)
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return Object.is(a, b) ? 0 : Infinity
  const [doA, doB] = [Object.entries(a), new Map(Object.entries(b))]
  return doA.length === doB.size ? doA.reduce((maior, [k, v]) => (doB.has(k) ? Math.max(maior, maiorDiferenca(v, doB.get(k))) : Infinity), 0) : Infinity
}

const PROIBIDAS = /"(cavernas|ligacoes|pronta|total|casca|piso|reservas|alturas|patamares)":/

describe('os níveis da caverna no fio da jogadora', () => {
  it('as situações da névoa: só vai o que ela viu, lembrado como viu, e o passo para onde o desenho dela para', () => {
    // 1. Embaixo: a pedra e a beira de cima, e mais nada. O que há no alto e do outro lado não muda nada no que ela recebe.
    const debaixo = telaDaAna([comAna(morro, EMBAIXO)])
    expect([celula(debaixo, [18, 12]), celula(debaixo, [22.25, 12]), celula(debaixo, EM_CIMA), celula(debaixo, [40, 12]), celula(debaixo, LONGE)]).toEqual([CHAO, ALTO, DESCONHECIDA, DESCONHECIDA, DESCONHECIDA])
    expect(anda(comAna(morro, EMBAIXO), [23, 12])).toBe(false)
    expect(passosQueDivergem(morro, EMBAIXO)).toEqual([])
    const passeio: Lugar[] = [EMBAIXO, [12, 9], [18, 15]]
    const fio = fioDaAna(passeio.map((p) => comAna(morro, p)))
    const segredos = [
      nivel(morro, [[30, 10], [30, 14]], 5, MAIS_ALTO),
      nivel(morro, [[30, 10], [30, 14]], 5, ABISMO),
      nivel(morro, [[42, 12]], 6, FUNDO_DA_CAVERNA),
      liga(nivel(morro, [[43, 1], [43, 23]], 6, ABISMO), [38, 12], [48, 12], 'corda'),
    ]
    for (const segredo of segredos) expect(fioDaAna(passeio.map((p) => comAna(segredo, p)))).toEqual(fio)
    expect(JSON.stringify(fio)).not.toMatch(PROIBIDAS)
    // Longe de tudo, a caverna com níveis é igual à de um nível só, e nem o valor do nível a denuncia.
    const outroDegrau = (map: MapData): MapData => ({ ...map, cavernas: map.cavernas?.map((c) => ({ ...c, degrau: 3, aparencia: { ...c.aparencia, patamares: 6 } })) })
    for (const segredo of [morro, vala, outroDegrau(vala)]) expect(fioDaAna([comAna(segredo, LONGE)])).toEqual(fioDaAna([comAna(salao, LONGE)]))

    // 2. Em cima: ela vê o chão de baixo, e não anda para fora da beira.
    const deCima = telaDaAna([comAna(morro, EM_CIMA)])
    expect([celula(deCima, EM_CIMA), celula(deCima, [18, 12]), celula(deCima, LONGE)]).toEqual([ALTO, CHAO, DESCONHECIDA])
    expect(anda(comAna(morro, EM_CIMA), EMBAIXO)).toBe(false)
    expect(passosQueDivergem(morro, EM_CIMA)).toEqual([])

    // 3. O abismo: da beira ela vê o escuro, e não entra. Do fundo não vê o que há em volta, e sai por qualquer beira.
    const NA_BEIRA: Lugar = [20.5, 12]
    const daBeira = telaDaAna([comAna(vala, NA_BEIRA)])
    expect([celula(daBeira, [22.75, 12]), celula(daBeira, [26, 12])]).toEqual([ABISMO, ABISMO])
    expect(anda(comAna(vala, NA_BEIRA), [25, 12])).toBe(false)
    expect(passosQueDivergem(vala, NA_BEIRA)).toEqual([])
    // "Abismo" só do que está na tela dela, a pé, dirigindo e na batalha; o que não está responde como a parede que ela não vê.
    const doisBuracos = nivel(vala, [[46, 1], [46, 23]], 8, ABISMO)
    const naBatalha = { getBatalha: () => true }
    const [BORDA, NA_BOCA, DENTRO, NO_MEIO]: Lugar[] = [[20.5, 12.5], [22.5, 12.5], [25.5, 12.5], [36.5, 12.5]]
    const aPe = (l: Lugar): MapData['tokens'] => [ficha('ana', l)]
    const deCarroca = (l: Lugar): MapData['tokens'] => [ficha('ana', l), { ...ficha('carroca', l), veiculo: { lugares: 2, passageiros: ['ana'] } }]
    for (const quem of [aPe, deCarroca]) {
      expect([RAIO, 0.6 * G].map((visionRadius) => porQueNao(vala, quem(BORDA), DENTRO, { visionRadius }))).toEqual(['abismo', 'wall'])
      expect([30.5, 45.5].map((x) => porQueNao(doisBuracos, quem(NO_MEIO), [x, 12.5], { visionRadius: 4 * G }))).toEqual(['abismo', 'wall'])
    }
    expect([RAIO, 0.6 * G].map((visionRadius) => porQueNao(vala, aPe(BORDA), NA_BOCA, { ...naBatalha, visionRadius }))).toEqual(['abismo', null])
    expect(validateTokenMove(telaDaAna([comAna(vala, BORDA)]), { playerId: 'p1', tokenId: 'ana', x: DENTRO[0] * G, y: DENTRO[1] * G }, { p1: ['ana'] })).toEqual({ ok: false, reason: 'abismo' })
    // O carrinho comprido para com a frente na beira, no passo e no arrasto.
    const noCarrinho = deCarrinho([19.5, 12.5])
    const frente: Lugar = [noCarrinho[0].x / G + 1.9, noCarrinho[0].y / G]
    const arrasto = Array.from({ length: 5 }, (_, i): [number, number, number] => [(19.5 + (i * 1.9) / 4) * G, 12.5 * G, 90])
    for (const trilha of [undefined, arrasto]) expect([RAIO, 1.2 * G].map((visionRadius) => porQueNao(vala, noCarrinho, frente, { visionRadius }, trilha)), trilha === undefined ? 'passo' : 'arrasto').toEqual(['abismo', 'wall'])
    const NO_FUNDO: Lugar = [28, 12]
    expect(celula(telaDaAna([comAna(vala, NO_FUNDO)]), [20, 12])).toBe(DESCONHECIDA)
    expect(anda(comAna(vala, [25, 12]), NA_BEIRA)).toBe(true)
    expect(passosQueDivergem(vala, NO_FUNDO)).toEqual([])
    const vigiada = nivel(vala, [[16, 12]], 5, MAIS_ALTO)
    expect(fioDaAna([comAna(vigiada, NO_FUNDO)])).toEqual(fioDaAna([comAna(vala, NO_FUNDO)]))

    // 4. A ponte: a mesma casa serve a quem vai por cima e a quem está embaixo. O número é o que ela conhece, e não o do mestre.
    const comPonte = tirarLigacoes(liga(liga(vala, [20.5, 8], [35.5, 8], 'corda'), [20.5, 12], [35.5, 12], 'pedra', 2), 0, new Set(['c1']))
    expect(ligacoesDoPiso(comPonte, 0).map((l) => l.id)).toEqual(['c2'])
    const porCima: MapData = { ...comPonte, tokens: [{ ...ficha('ana', NO_FUNDO), naPonte: 'c2' }, ficha('bia', NO_FUNDO)] }
    const [telaAna, telaBia] = telasDasDuas(porCima)
    expect([passagens(telaAna)[0]?.id, telaAna.tokens.find((t) => t.id === 'ana')?.naPonte, telaBia.tokens.find((t) => t.id === 'bia')?.naPonte]).toEqual(['c1', 'c1', undefined])
    expect([celula(telaAna, [20.75, 12]), celula(telaBia, [20.75, 12])]).toEqual([CHAO, DESCONHECIDA])
    const emCimaDela: MapData = { ...comPonte, tokens: [{ ...ficha('ana', NO_FUNDO), naPonte: 'c2' }] }
    expect([anda(emCimaDela, [36, 12]), anda(emCimaDela, [28, 16]), anda(comAna(comPonte, [28, 16]), [28, 8]), anda(comAna(comPonte, NA_BEIRA), [36, 12])]).toEqual([true, false, true, true])
    for (const [de, naPonte] of [[NO_FUNDO, 'c2'], [[28, 15], undefined], [NA_BEIRA, undefined]] as const) expect(passosQueDivergem(comPonte, de, naPonte), String(de)).toEqual([]) // as const: par (lugar, ponte)
    // Na batalha, quem está em cima da ponte também anda por ela, até o outro lado.
    expect(aMesaDiz(comPonte, [{ ...ficha('ana', [28.5, 12.5]), naPonte: 'c2' }], NO_MEIO, naBatalha)[0]).toMatchObject({ type: 'token.move.accepted', x: NO_MEIO[0] * G, y: NO_MEIO[1] * G })
    // De longe ela só tem o pedaço da ponte que viu, e a outra ponta não vai.
    const deLonge = passagens(telaDaAna([comAna(comPonte, [16, 12])]))
    expect([deLonge.length, deLonge[0]?.acaba]).toEqual([1, false])

    // 5. A escada: no pé dela o alto não se vê; no fim dela, sim.
    const comEscada = liga(morro, [19, 12], [24, 12], 'escada')
    expect(anda(comAna(comEscada, [18, 12]), EM_CIMA)).toBe(true)
    for (const x of [18, 21.5, 24.5]) expect(passosQueDivergem(comEscada, [x, 12]), `escada em ${x}`).toEqual([])
    expect([celula(telaDaAna([comAna(comEscada, [18, 12])]), [28, 12]), celula(telaDaAna([comAna(comEscada, [24.5, 12])]), [28, 12])]).toEqual([DESCONHECIDA, ALTO])

    // 6. No escuro: a luz do fundo não sobe, e nenhuma luz conta o que ela não vê.
    const noite = (map: MapData, luz: Lugar): MapData => ({ ...map, dark: true, lights: [{ id: 'luz', x: luz[0] * G, y: luz[1] * G, radius: 9 * G, color: '#ffcc66', intensity: 1 }] })
    const veNaNoite = (map: MapData, luz: Lugar, ana: Lugar, bia: Lugar): string[] => quemVe(telaDaAna([noite(comBia(map, ana, bia), luz)]))
    expect(veNaNoite(vala, NO_FUNDO, NA_BEIRA, [27, 12])).toEqual(['ana', 'bia'])
    expect(veNaNoite(vala, NO_FUNDO, [27, 12], NA_BEIRA)).toEqual(['ana'])
    const escura = (map: MapData): MapData => ({ ...map, cavernas: map.cavernas?.map((c) => ({ ...c, aparencia: { ...c.aparencia, escuro: 0.8 } })) })
    for (const luz of [[17, 12], EM_CIMA] as Lugar[]) { // as Lugar[]: lista de lugares, e não de números soltos
      const semSegredo = fioDaAna([noite(comAna(escura(morro), EMBAIXO), luz)])
      for (const [n, segredo] of segredos.entries()) expect(maiorDiferenca(fioDaAna([noite(comAna(escura(segredo), EMBAIXO), luz)]), semSegredo), `${luz} segredo ${n}`).toBeLessThan(FOLGA_DA_CONTA)
    }

    // 7. Em níveis diferentes: a de cima vê a de baixo, e a de baixo não vê a de cima.
    const [daAna, daBia] = telasDasDuas(comBia(morro, EMBAIXO, [23, 12]))
    expect([quemVe(daAna), quemVe(daBia)]).toEqual([['ana'], ['ana', 'bia']])

    // 8. O mestre mexe com ela ao lado, e a tela muda na hora; longe dela, só quando ela volta a ver.
    expect(celula(telaDaAna([comAna(salao, EMBAIXO), comAna(morro, EMBAIXO)]), [22.25, 12])).toBe(ALTO)
    expect(celula(telaDaAna([comAna(morro, EM_CIMA), comAna(salao, EM_CIMA)]), EM_CIMA)).toBe(CHAO)
    expect(celula(telaDaAna([comAna(morro, EMBAIXO), comAna(morro, LONGE), comAna(vala, LONGE)]), [22.25, 12])).toBe(ALTO)
    const semAPonte = tirarLigacoes(comPonte, 0, new Set(['c2']))
    expect(passagens(telaDaAna([comAna(comPonte, NA_BEIRA), comAna(comPonte, LONGE), comAna(semAPonte, LONGE)])).length).toBe(1)
    expect(passagens(telaDaAna([comAna(comPonte, NA_BEIRA), comAna(semAPonte, NA_BEIRA)])).length).toBe(0)

    // 9. Zona oculta: o nível, o abismo e a ponte que moram nela não existem; o que só passa por ela fica inteiro.
    const comZona = (map: MapData, lugar: Lugar, meio: number): MapData => ({ ...map, concealZones: [zonaEm(lugar, meio)] })
    const [ilha, poco] = [ALTO, ABISMO].map((codigo) => nivel(salao, [[28, 12]], 6, codigo))
    const pocoComPonte = liga(poco, [24, 12], [32, 12], 'madeira')
    const semNada = fioDaAna([comAna(comZona(salao, [28, 12], 4.5), [19, 12])])
    for (const map of [ilha, poco, pocoComPonte]) {
      const naZona = comZona(map, [28, 12], 4.5)
      expect(fioDaAna([comAna(naZona, [19, 12])])).toEqual(semNada)
      expect(anda(comAna(naZona, [22, 12]), [28, 12])).toBe(true)
      expect(passosQueDivergem(naZona, [22, 12])).toEqual([])
    }
    const soPassa = comZona(comPonte, [31, 12], 3)
    expect(telaDaAna([comAna(soPassa, NA_BEIRA)]).cavernaVista).toEqual(telaDaAna([comAna(comPonte, NA_BEIRA)]).cavernaVista)
    expect(passagens(telaDaAna([comAna(soPassa, NA_BEIRA)]))).toEqual(passagens(telaDaAna([comAna(comPonte, NA_BEIRA)])))
    expect(passosQueDivergem(soPassa, NA_BEIRA)).toEqual([])
    // Posta depois, a zona tapa a lembrança; desligada, a lembrança volta, com a ponte.
    const tapado = comZona(pocoComPonte, [28, 12], 4.5)
    const [antes, durante, depois] = [[pocoComPonte], [pocoComPonte, tapado], [pocoComPonte, tapado, pocoComPonte]].map(([primeiro, ...resto]) => telaDaAna([comAna(primeiro, [22, 12]), ...resto.map((m) => comAna(m, LONGE))]))
    expect([antes, durante, depois].map((tela) => [celula(tela, [26, 12]), passagens(tela).length])).toEqual([[ABISMO, 1], [CHAO, 0], [ABISMO, 1]])
    const lado: MapData = { ...tapado, tokens: [ficha('ana', [22, 12]), ficha('bia', [22, 12])] }
    const deDuas = abrirMesa()
    const ana = entrar(deDuas, 'ana', lado)
    entrar(deDuas, 'bia', lado)
    deDuas.setSecretReveal('z', [ana.id])
    const revelou = deDuas.broadcast(lado)
    expect(['ana', 'bia'].map((quem) => celula(telaDe(para(quem, revelou)), [26, 12]))).toEqual([ABISMO, CHAO])

    // 10. Sala secreta encostada no salão: no lugar dela há rocha, e a ponte que mora nela não vai nem deixa rastro.
    const comPorao = (map: MapData): MapData => ({ ...map, regions: [secretaEm([28, 24.5], 4.9)] })
    const cavada = abre(comPorao(salao), [[28, 20], [28, 28]], 3)
    const comDegrau = liga(nivel(cavada, [[28, 26], [28, 30]], 4, FUNDO_DA_CAVERNA), [28, 22.5], [28, 26.5], 'escada', 1)
    expect(fioDaAna([comAna(comDegrau, [28, 16])])).toEqual(fioDaAna([comAna(cavada, [28, 16])]))
    expect(passagens(telaDaAna([comAna(comDegrau, [28, 16])]))).toEqual([])

    // 11. Camada escondida: a caverna não vai nem segura, nem o abismo.
    const semTerreno: MapData = { ...comPonte, versaoDasCamadas: 2, ocultasDoJogador: ['terreno'] }
    expect(fioDaAna([comAna(semTerreno, NA_BEIRA)])).toEqual(fioDaAna([comAna({ ...semTerreno, cavernas: undefined }, NA_BEIRA)]))
    expect(anda(comAna(semTerreno, NA_BEIRA), [25, 15])).toBe(true)

    // 12. O mapa que diminuiu: o que ela lembrava do lado de fora some com ele, e a ponte que ficou sem a outra ponta também.
    const menor = telaDaAna([comAna(comPonte, NA_BEIRA), comAna({ ...comPonte, width: 25 }, NA_BEIRA)])
    expect([celula(menor, [23.5, 12]), celula(menor, [26, 12]), passagens(menor).some((t) => t.b[0] > 25)]).toEqual([ABISMO, DESCONHECIDA, false])

    // 13. No 1º piso, por cima do abismo: ele não segura nem derruba quem anda lá em cima, e não vai na tela dela.
    expect(anda(comAna(vala, NA_BEIRA, 1), [27, 12])).toBe(true)
    expect(celula(telaDaAna([comAna(vala, NA_BEIRA, 1)]), [25, 12])).toBe(DESCONHECIDA)

    // 14. A TV e a Visão de jogador mostram o mesmo que ela.
    const naPonta = comAna(comPonte, NA_BEIRA)
    const dela = telaDaAna([naPonta])
    const daVisao = filterMapForPlayer(naPonta, 'p1', { p1: ['ana'] }, RAIO).map
    const daTV = filterMapForGroup(naPonta, [{ tokenIds: ['ana'], visionRadius: RAIO }]).map
    for (const outra of [daVisao, daTV]) expect([outra.cavernaVista, outra.caraDaCaverna]).toEqual([dela.cavernaVista, dela.caraDaCaverna])
    expect(JSON.stringify([daVisao, daTV, dela])).not.toMatch(PROIBIDAS)

    // 15. Mesa retomada: volta o que ela já tinha explorado, e nada além.
    const ontem = abrirMesa()
    entrar(ontem, 'ana', naPonta)
    ontem.broadcast(naPonta)
    ontem.broadcast(comAna(comPonte, LONGE))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    const retomou = telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(comPonte, LONGE)).outbound.map((o) => o.msg))
    expect([celula(retomou, [18, 12]), celula(retomou, [24, 12]), celula(retomou, [45, 12])]).toEqual([CHAO, ABISMO, DESCONHECIDA])

    // 16. A planta revelada traz o nível e a ponte, e não o que a zona esconde; a imagem dos jogadores tapa o mesmo que a tela dela.
    const planta = planOfWholeMap(comPonte).caverna
    expect([noLugar(planta?.blocos, NO_FUNDO, DESCONHECIDA), planta?.cara.passagens?.length]).toEqual([ABISMO, 1])
    const daZona = planOfWholeMap(tapado).caverna
    expect([noLugar(daZona?.blocos, NO_FUNDO, DESCONHECIDA), daZona?.cara.passagens]).toEqual([CHAO, undefined])
    const daImagem = mapForImageExport(comAna(tapado, [22, 12]), { grid: false, masterOnly: false })
    expect([doMestre(daImagem, NO_FUNDO), ligacoesDoPiso(daImagem, 0)]).toEqual([CHAO, []])
  }, 60_000)
})
