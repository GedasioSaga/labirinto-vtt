/**
 * O RIO DO RELEVO NO FIO: a jogadora vê a água e a queda só até onde viu, e a garganta nunca aparece sem a água dela. As situações da
 * névoa vão todas na mesma prova, porque consertadas uma por vez uma abre a outra:
 *
 *  1. de baixo: a cachoeira cai, e nada do andar de cima;          2. o rio nasce onde ela não vê, e a queda na beira da visão;
 *  3. a ponte por cima e a passagem por baixo;                     4. o som: o da queda vista, sem nome; o da não vista, não; o vídeo, só a quem o ouve agora;
 *  5. noite;                                                       6. zona oculta em que o rio mora, e em que ele só passa;
 *  7. água secreta;                                                8. sala secreta em que o rio mora;
 *  9. camada Chão escondida;                                      10. borda do mapa que diminuiu;
 * 11. o 1º piso por cima dele;                                    12. o rio que nasce longe dela;
 * 13. mesa retomada;                                              14. TV e Visão de jogador;
 * 15. planta revelada e imagem exportada;                          16. a Sala à vista que o rio secreto cortaria;
 * 17. o alcance de quem vê mais longe do alto.
 * Em cada segredo o fio é igual com e sem ele, e a mesa recusa o passo onde o desenho dela o recusa.
 */
import { describe, expect, it } from 'vitest'
import { quedasDoAndar } from '../lib/agua/cachoeiraNoRelevo'
import { PREFIXO_DO_SOM_PRONTO } from '../lib/sons/sonsDosObjetos/listaDosProntos'
import { filterMapForGroup, filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { validateTokenMove } from '../lib/moveValidation'
import { celula as celulaDe, gravarMancha } from '../regras/relevo/celulas'
import { relevosDoMapa } from '../regras/relevo/dePe'
import { celulaEm, type MalhaDoRelevo } from '../regras/relevo/malha'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { comORelevoAcertado, linhaDaAgua } from '../regras/relevo/noMapa'
import { encaixarPonte } from '../regras/relevo/passagens'
import type { Agua, MapData } from '../types/map'
import type { AlturasDoPiso, FormaDoRelevo } from '../types/mapa/relevo'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]
type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]
type Ficha = MapData['tokens'][number]

const ficha = (id: string, [x, y]: Lugar, extra: Partial<Ficha> = {}): Ficha => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
const comAna = (map: MapData, lugar: Lugar, extra: Partial<Ficha> = {}): MapData => ({ ...map, tokens: [ficha('ana', lugar, extra)] })
const abrirMesa = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, ...extra })
}
function entrar(s: HostSession, onde: MapData): HostMessage[] {
  const mensagens = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, onde).outbound.map((o) => o.msg)
  const [welcome] = mensagens
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return mensagens
}
const paraEla = ({ outbound }: ReturnType<HostSession['broadcast']>): HostMessage[] => outbound.filter((o) => o.clientId === 'ana').map((o) => o.msg)
/** Tudo o que ela recebe enquanto a mesa passa por estes mapas. */
function fio(mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  const mensagens = entrar(s, mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...mensagens, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}
function telaDe(mensagens: readonly HostMessage[]): MapData {
  const tela = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (tela === undefined) throw new Error('esperava snapshot')
  return tela
}
/** A tela dela no fim destes passos. */
function tela(...mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, mapas[0])
  return telaDe(mapas.flatMap((m) => paraEla(s.broadcast(m))))
}

// ---------------------------------------------------------------- o relevo e o rio

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 24, G), offFloor: 'free' }
function mancha([x0, y0, x1, y1]: Caixa): NonNullable<ReturnType<typeof gravarMancha>> {
  const feita = gravarMancha(Array.from({ length: (y1 - y0) * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celulaDe(x0 * 2 + i, y0 * 2 + j))).flat())
  if (feita === null) throw new Error('mancha vazia')
  return feita
}
function com(map: MapData, forma: (id: string) => FormaDoRelevo): MapData {
  const antes: AlturasDoPiso = map.alturas?.[0] ?? { grade: G, proximo: 1, formas: [], cara: { ...CARA_PADRAO, veLonge: false } }
  return { ...map, alturas: [{ ...antes, proximo: antes.proximo + 1, formas: [...antes.formas, forma(`r${antes.proximo}`)] }] }
}
const sobe = (map: MapData, caixa: Caixa, quanto: number): MapData => com(map, (id) => ({ id, tipo: 'pincel', sobe: quanto, celulas: mancha(caixa) }))
function comRio(map: MapData, linha: readonly Lugar[], extra: Partial<Agua> = {}): MapData {
  const agua: Agua = { id: 'rio', tipo: 'rio', pontos: linha.map(([x, y]) => ({ x: x * G, y: y * G })), cor: '#3a7ca5', largura: 2, barra: true, ...extra }
  return { ...com(map, (id) => ({ id, tipo: 'rio', agua: agua.id, linha: linhaDaAgua(agua, G), largura: 2 })), aguas: [agua] }
}
function comPonte(map: MapData, a: Lugar, b: Lugar): MapData {
  const ponte = encaixarPonte(malhaDe(map), a, b, 'pedra')
  if (typeof ponte === 'string') throw new Error(`ponte: ${ponte}`)
  return com(map, (id) => ({ ...ponte, id, tipo: 'ponte' }))
}
function malhaDe(map: MapData): MalhaDoRelevo {
  const malha = relevosDoMapa(map).at(0)?.malha
  if (malha === undefined) throw new Error('mapa sem relevo')
  return malha
}

/** Um chão a +6 no meio do mapa. */
const morro = sobe(vazio, [22, 3, 34, 21], 6)
/** Nasce no alto e cai pela beira do oeste. */
const DO_ALTO: Lugar[] = [[32, 12], [29, 12], [27, 12], [25, 12], [23, 12], [21, 12], [18, 12], [10, 12]]
const cachoeira = comRio(morro, DO_ALTO)
/** Vem do chão de baixo e atravessa o morro por uma garganta. */
const garganta = comRio(morro, [[44, 12], [38, 12], [28, 12], [18, 12], [10, 12]])
/** Um rio inteiro no alto, sem queda nenhuma. */
const SO_NO_ALTO: Lugar[] = [[31, 12], [29, 12], [27, 12]]
const EMBAIXO: Lugar = [16, 15]
const EM_CIMA: Lugar = [25, 16]
const LONGE: Lugar = [62, 12]

/** O que ela conhece num lugar: a altura, ou `null`. */
function altura(dela: MapData, [x, y]: Lugar): number | null {
  const malha = relevosDoMapa(dela).at(0)?.malha
  const q = malha === undefined ? -1 : celulaEm(malha, x, y)
  return malha === undefined || malha.conhecido?.[q] !== 1 ? null : malha.H[q]
}
const quedas = (dela: MapData): number => quedasDoAndar(relevosDoMapa(dela).at(0), G, dela.aguas).length
const anda = (map: MapData, [x, y]: Lugar): boolean => validateTokenMove(map, { playerId: 'p1', tokenId: 'ana', x: x * G, y: y * G }, { p1: ['ana'] }).ok
/** Os lugares em volta dela em que a mesa e o desenho dela respondem diferente ao mesmo passo. */
function passosQueDivergem(map: MapData): string[] {
  const s = abrirMesa()
  entrar(s, map)
  const dela = telaDe(paraEla(s.broadcast(map)))
  const [{ x, y }] = map.tokens
  const passos = [1.5, 3, 4.5].flatMap((longe) => Array.from({ length: 16 }, (_, k): Lugar => [x / G + Math.cos((k * Math.PI) / 8) * longe, y / G + Math.sin((k * Math.PI) / 8) * longe]))
  const aceita = ([px, py]: Lugar): boolean => s.handleMessage('ana', { type: 'token.move', reqId: 'r', tokenId: 'ana', x: px * G, y: py * G }, map).outbound.some((o) => o.msg.type === 'token.move.accepted')
  return passos.filter((p) => aceita(p) !== anda(dela, p)).map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`)
}
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const comZona = (map: MapData, lugar: Lugar, meio: number): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false }] })
const comSecreta = (map: MapData, lugar: Lugar, meio: number): MapData => ({ ...map, regions: [{ id: 'r', points: quadrado(lugar, meio), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }] })

const PROIBIDAS = /"(alturas|formas|patamares|linha|proximo)":/

describe('o rio do relevo no fio da jogadora', () => {
  it('ela vê a água e a queda só até onde viu, e a garganta some junto com a água escondida', () => {
    // 1. De baixo: a queda inteira, a beira de onde ela cai, e nada do andar de cima.
    expect(quedas({ ...cachoeira })).toBe(1)
    const debaixo = tela(comAna(cachoeira, EMBAIXO))
    expect([quedas(debaixo), altura(debaixo, [20, 12]), altura(debaixo, [27, 12])]).toEqual([1, 0, null])
    expect(JSON.stringify(fio([comAna(cachoeira, EMBAIXO)]))).not.toMatch(PROIBIDAS)

    // 2. O que há rio acima não muda nada: nem outra queda, nem o morro mais alto. Longe da queda ela tem só o rio.
    expect(fio([comAna(sobe(cachoeira, [28, 5, 33, 19], 4), EMBAIXO)])).toEqual(fio([comAna(cachoeira, EMBAIXO)]))
    const rioAbaixo = tela(comAna(cachoeira, [5, 14]))
    expect([rioAbaixo.aguas?.length, quedas(rioAbaixo)]).toEqual([1, 0])

    // 3. A ponte: por cima se passa seco, e o fundo da garganta segue barrado por quem não está nele.
    const NA_MARGEM: Lugar = [28, 5.5]
    const DO_OUTRO_LADO: Lugar = [28, 18.5]
    const comAPonte = comPonte(garganta, NA_MARGEM, DO_OUTRO_LADO)
    expect([anda(comAna(comAPonte, NA_MARGEM), DO_OUTRO_LADO), anda(comAna(garganta, NA_MARGEM), DO_OUTRO_LADO)]).toEqual([true, false])
    expect(passosQueDivergem(comAna(comAPonte, NA_MARGEM))).toEqual([])
    expect(anda(comAna(garganta, [40, 9]), [40, 15])).toBe(false)
    const naPonte = comAPonte.alturas?.[0]?.formas.find((f) => f.tipo === 'ponte')?.id
    const osDois: MapData = { ...comAPonte, tokens: [ficha('ana', [28, 12], { naPonte }), ficha('bote', [28, 12])] }
    expect(anda(osDois, DO_OUTRO_LADO)).toBe(true)
    // Quem está na água embaixo segue por ela, e não sobe; quem está no fundo, na beira dela, não ganha passagem da ponte lá de cima.
    expect([anda(comAna(comAPonte, [28, 12]), [25, 12]), anda(comAna(comAPonte, [28, 12]), DO_OUTRO_LADO)]).toEqual([true, false])
    expect(anda(comAna(comAPonte, [28, 10.4]), [28, 13.6])).toBe(false)

    // 4. O som vai com a queda que ela viu, sem o nome dele. A que ela não viu não faz som, e o fio não conta que existe um.
    const comSom = comRio(morro, DO_ALTO, { som: { fonte: `${PREFIXO_DO_SOM_PRONTO}agua`, volume: 0.6, alcance: 12 } })
    expect(tela(comAna(comSom, EMBAIXO)).aguas?.[0].som).toEqual({ fonte: `${PREFIXO_DO_SOM_PRONTO}agua`, volume: 0.6, alcance: 12 })
    expect(fio([comAna(comSom, [5, 14])])).toEqual(fio([comAna(cachoeira, [5, 14])]))
    expect(fio([comAna(comSom, LONGE)])).toEqual(fio([comAna(cachoeira, LONGE)]))
    // O id do vídeo só está no fio enquanto ela o ouve: longe da queda que já viu, a água vai como se fosse muda.
    const comVideo = comRio(morro, DO_ALTO, { som: { fonte: 'youtube:abcdefghijk', volume: 0.6, alcance: 12 } })
    expect(tela(comAna(comVideo, EMBAIXO)).aguas?.[0].som?.fonte).toBe('youtube:abcdefghijk')
    expect(tela(comAna(comVideo, EMBAIXO), comAna(comVideo, LONGE)).aguas).toEqual(tela(comAna(cachoeira, EMBAIXO), comAna(cachoeira, LONGE)).aguas)

    // 5. Noite, com a luz no pé da queda.
    const deNoite = (map: MapData): MapData => ({ ...map, dark: true, lights: [{ id: 'luz', x: 18 * G, y: 14 * G, radius: 9 * G, color: '#ffcc66', intensity: 1 }] })
    expect(quedas(tela(comAna(deNoite(cachoeira), EMBAIXO)))).toBe(1)
    expect(fio([comAna(deNoite(sobe(cachoeira, [28, 5, 33, 19], 4)), EMBAIXO)])).toEqual(fio([comAna(deNoite(cachoeira), EMBAIXO)]))

    // 6 a 9. O rio escondido não deixa a garganta nem a marca da água: o fio é o do morro sem rio nenhum.
    const passeio: Lugar[] = [EMBAIXO, [16, 13], [14, 9]]
    const noAlto: Lugar[] = [EM_CIMA, [24, 9], [31, 17]]
    const igual = (comEle: MapData, semEle: MapData, lugares: readonly Lugar[], qual: string): void => {
      expect(fio(lugares.map((p) => comAna(comEle, p))), qual).toEqual(fio(lugares.map((p) => comAna(semEle, p))))
      expect(passosQueDivergem(comAna(comEle, lugares[0])), qual).toEqual([])
    }
    const pequeno = comRio(morro, SO_NO_ALTO)
    igual(comZona(pequeno, [29, 12], 4), comZona(morro, [29, 12], 4), noAlto, 'o rio que mora na zona')
    igual(comSecreta(pequeno, [29, 12], 4), comSecreta(morro, [29, 12], 4), noAlto, 'o rio que mora na sala secreta')
    igual(comRio(morro, DO_ALTO, { secret: true }), morro, passeio, 'a queda secreta, de baixo')
    igual(comRio(morro, DO_ALTO, { secret: true }), morro, noAlto, 'a queda secreta, de cima')
    const semChao = (map: MapData): MapData => ({ ...map, versaoDasCamadas: 2, ocultasDoJogador: ['chao'] })
    igual(semChao(garganta), semChao(morro), passeio, 'a camada Chão escondida, de baixo')
    igual(semChao(garganta), semChao(morro), noAlto, 'a camada Chão escondida, de cima')
    // O que só passa pela zona fica inteiro.
    expect(tela(comAna(comZona(garganta, [31, 12], 2), EM_CIMA)).alturasVistas).toEqual(tela(comAna(garganta, EM_CIMA)).alturasVistas)

    // 10. O mapa que diminuiu: a queda segue, e o segredo também.
    const menor = (map: MapData): MapData => ({ ...map, width: 30 })
    expect(quedas(tela(comAna(cachoeira, EMBAIXO), comAna(menor(cachoeira), EMBAIXO)))).toBe(1)
    expect(fio([comAna(menor(comRio(morro, DO_ALTO, { secret: true })), EMBAIXO)])).toEqual(fio([comAna(menor(morro), EMBAIXO)]))

    // 11. Do 1º piso ela olha o rio do térreo de cima, e ele não a segura. O secreto não aparece nem assim.
    expect(fio([comAna(comRio(morro, DO_ALTO, { secret: true }), [28, 12], { piso: 1 })])).toEqual(fio([comAna(morro, [28, 12], { piso: 1 })]))
    expect(anda(comAna(garganta, NA_MARGEM, { piso: 1 }), DO_OUTRO_LADO)).toBe(true)

    // 12. O rio que nasce longe dela só abre a garganta na tela quando ela volta a ver.
    expect(tela(comAna(morro, EM_CIMA), comAna(morro, LONGE), comAna(garganta, LONGE)).alturasVistas).toEqual(tela(comAna(morro, EM_CIMA), comAna(morro, LONGE)).alturasVistas)
    expect(altura(tela(comAna(morro, EM_CIMA), comAna(garganta, EM_CIMA)), [25, 12])).toBe(0)

    // 13. Mesa retomada: volta o que ela já tinha explorado, com o segredo ou sem.
    const retomada = (map: MapData): MapData => {
      const ontem = abrirMesa()
      entrar(ontem, comAna(map, EMBAIXO))
      for (const p of [EMBAIXO, LONGE]) ontem.broadcast(comAna(map, p))
      const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
      return telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(map, LONGE)).outbound.map((o) => o.msg))
    }
    expect(retomada(comRio(morro, DO_ALTO, { secret: true }))).toEqual(retomada(morro))

    // 14. A TV e a Visão de jogador mostram o mesmo que ela.
    const daVisao = filterMapForPlayer(comAna(cachoeira, EMBAIXO), 'p1', { p1: ['ana'] }, RAIO).map
    const daTV = filterMapForGroup(comAna(cachoeira, EMBAIXO), [{ tokenIds: ['ana'], visionRadius: RAIO }]).map
    expect([quedas(daVisao), quedas(daTV)]).toEqual([1, 1])
    expect([daVisao.alturasVistas, daTV.alturasVistas]).toEqual([debaixo.alturasVistas, debaixo.alturasVistas])

    // 15. A planta revelada e a imagem dos jogadores também não levam a garganta do rio secreto.
    const secreto = comRio(morro, [[44, 12], [38, 12], [28, 12], [18, 12], [10, 12]], { secret: true })
    expect(planOfWholeMap(secreto).relevo).toEqual(planOfWholeMap(morro).relevo)
    const daImagem = (map: MapData): number => malhaDe(mapForImageExport(comAna(map, EMBAIXO), { grid: false, masterOnly: false })).H[celulaEm(malhaDe(morro), 28, 12)]
    expect([daImagem(garganta), daImagem(secreto)]).toEqual([0, 6])

    // 16. A Sala que o rio cortaria fica na altura do morro, com o rio ou sem ele: noutra, ela contaria que ele passa ali.
    const comSala = (map: MapData): MapData => comORelevoAcertado({ ...map, regions: [{ id: 's', points: quadrado([28, 15], 2), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Mirante' } }] }, 0)
    igual(comSala(secreto), comSala(morro), noAlto, 'a sala que o rio secreto cortaria, de cima')
    igual(comSala(secreto), comSala(morro), passeio, 'a sala que o rio secreto cortaria, de baixo')
    expect(malhaDe(comSala(garganta)).H[celulaEm(malhaDe(morro), 28, 14)]).toBe(6)

    // 17. Do alto se vê mais longe: em cima do rio secreto o alcance é o do morro, senão a visão contaria que ele passa ali.
    const veLonge = (map: MapData): MapData => ({ ...map, alturas: map.alturas?.map((a) => ({ ...a, cara: { ...a.cara, veLonge: true } })) })
    expect(fio([comAna(veLonge(morro), [28, 12])])).not.toEqual(fio([comAna(morro, [28, 12])]))
    igual(veLonge(secreto), veLonge(morro), [[28, 12], [25, 12], [31, 12]], 'o rio secreto embaixo de quem vê mais longe')
  }, 90_000)
})
