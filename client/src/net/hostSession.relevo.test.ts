/**
 * O RELEVO NO FIO: a jogadora recebe só as células e as passagens que conhece, e nada do que recebe conta o resto. As situações da
 * névoa vão todas na mesma prova, porque consertadas uma por vez uma abre a outra:
 *
 *  1. embaixo do penhasco, com e sem o que há em cima e atrás dele;   2. em cima dele, olhando para baixo;
 *  3. o chão que sobe com ela ao lado e com ela em cima;              4. noite: a luz no alto e a luz embaixo;
 *  5. a ponte, com uma por cima e a outra por baixo;                  6. no meio da escada;
 *  7. voando;                                                        8. duas jogadoras em andares diferentes;
 *  9. zona oculta em que o morro mora, em que ele só passa, posta depois e aberta só para uma jogadora;
 * 10. sala secreta assentada na encosta;                             11. camada Terreno escondida;
 * 12. borda do mapa que diminuiu;                                    13. o 1º piso por cima do relevo;
 * 14. o que muda longe dela;                                         15. TV e Visão de jogador;
 * 16. mesa retomada;                                                 17. planta revelada e imagem exportada.
 * Em cada uma a mesa recusa o passo onde o desenho dela o recusa.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForGroup, filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { validateTokenMove } from '../lib/moveValidation'
import { celula as celulaDe, gravarMancha } from '../regras/relevo/celulas'
import { relevosDoMapa } from '../regras/relevo/dePe'
import { celulaEm } from '../regras/relevo/malha'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { encaixarPonte, lancesNaLinha } from '../regras/relevo/passagens'
import type { MapData } from '../types/map'
import type { AlturasDoPiso, FormaDoRelevo } from '../types/mapa/relevo'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, [x, y]: Lugar, piso?: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })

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

// ---------------------------------------------------------------- o relevo

type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]
const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 24, G), offFloor: 'free' }
const mancha = ([x0, y0, x1, y1]: Caixa): NonNullable<ReturnType<typeof gravarMancha>> => {
  const feita = gravarMancha(Array.from({ length: (y1 - y0) * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celulaDe(x0 * 2 + i, y0 * 2 + j))).flat())
  if (feita === null) throw new Error('mancha vazia')
  return feita
}
const doAndar = (map: MapData, piso = 0): AlturasDoPiso => map.alturas?.find((a) => (a.piso ?? 0) === piso) ?? { grade: G, proximo: 1, formas: [], cara: { ...CARA_PADRAO, veLonge: false }, ...(piso === 0 ? {} : { piso }) }
function com(map: MapData, forma: (id: string) => FormaDoRelevo, piso = 0): MapData {
  const antes = doAndar(map, piso)
  const depois = { ...antes, proximo: antes.proximo + 1, formas: [...antes.formas, forma(`r${antes.proximo}`)] }
  return { ...map, alturas: [...(map.alturas ?? []).filter((a) => a !== antes), depois] }
}
const sobe = (map: MapData, caixa: Caixa, quanto: number, piso = 0): MapData => com(map, (id) => ({ id, tipo: 'pincel', sobe: quanto, celulas: mancha(caixa) }), piso)
const malhaDe = (map: MapData) => {
  const malha = relevosDoMapa(map).at(0)?.malha
  if (malha === undefined) throw new Error('mapa sem relevo')
  return malha
}
function comPonte(map: MapData, a: Lugar, b: Lugar): MapData {
  const ponte = encaixarPonte(malhaDe(map), a, b, 'pedra')
  if (typeof ponte === 'string') throw new Error(`ponte: ${ponte}`)
  return com(map, (id) => ({ ...ponte, id, tipo: 'ponte' }))
}
function comEscada(map: MapData, a: Lugar, b: Lugar): MapData {
  const { lances } = lancesNaLinha(malhaDe(map), a, b, 2, 'escada')
  if (lances.length === 0) throw new Error('escada: não coube')
  return lances.reduce((m, lance) => com(m, (id) => ({ ...lance, id, tipo: 'passagem' })), map)
}

const ALTO: Caixa = [22, 3, 34, 21]
/** Um chão a +6 no meio do mapa, com a pedra em volta. */
const morro = sobe(vazio, ALTO, 6)
const EMBAIXO: Lugar = [16, 12]
const EM_CIMA: Lugar = [25, 12]
const LONGE: Lugar = [62, 12]

/** O que ela conhece num lugar: a altura, ou `null`. */
function altura(tela: MapData, [x, y]: Lugar): number | null {
  const malha = relevosDoMapa(tela).at(0)?.malha
  const q = malha === undefined ? -1 : celulaEm(malha, x, y)
  return malha === undefined || malha.conhecido?.[q] !== 1 ? null : malha.H[q]
}
const quemVe = (tela: MapData): string[] => tela.tokens.map((t) => t.id).sort()
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const zonaEm = (lugar: Lugar, meio: number) => ({ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false })
const secretaEm = (lugar: Lugar, meio: number): MapData['regions'][number] => ({ id: 'r', points: quadrado(lugar, meio), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } })

const anda = (map: MapData, [x, y]: Lugar): boolean => validateTokenMove(map, { playerId: 'p1', tokenId: 'ana', x: x * G, y: y * G }, { p1: ['ana'] }).ok

type Ficha = MapData['tokens'][number]

/** O pedido dela pela mesa, com o que mais houver no mapa. `dela`: outras fichas que também são dela. */
function mesaDaAna(map: MapData, de: Lugar, outras: readonly Ficha[] = [], dela: readonly string[] = []) {
  const mesa: MapData = { ...map, tokens: [ficha('ana', de), ...outras] }
  const s = abrirMesa()
  const { id } = entrar(s, 'ana', mesa)
  for (const outra of dela) s.assignToken(id, outra)
  const tela = telaDe(para('ana', s.broadcast(mesa)))
  const aceita = ([x, y]: Lugar): boolean => s.handleMessage('ana', { type: 'token.move', reqId: 'r', tokenId: 'ana', x: x * G, y: y * G }, mesa).outbound.some((o) => o.msg.type === 'token.move.accepted')
  return { tela, aceita }
}

/** Os lugares em volta dela em que a mesa e o desenho dela respondem diferente ao mesmo passo. */
function passosQueDivergem(map: MapData, de: Lugar, outras: readonly Ficha[] = [], dela: readonly string[] = []): string[] {
  const { tela, aceita } = mesaDaAna(map, de, outras, dela)
  const passos = [1.5, 3, 4.5].flatMap((longe) => Array.from({ length: 16 }, (_, k): Lugar => [de[0] + Math.cos((k * Math.PI) / 8) * longe, de[1] + Math.sin((k * Math.PI) / 8) * longe]))
  return passos.filter((p) => aceita(p) !== anda(tela, p)).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
}

const PROIBIDAS = /"(alturas|formas|patamares|neveAcimaDe|veLonge|irregular)":/

describe('o relevo no fio da jogadora', () => {
  it('as situações da névoa: só vai o que ela viu, lembrado como viu, e o passo para onde o desenho dela para', () => {
    // 1. Embaixo: a pedra e a beira de cima, e mais nada. O que há no alto e do outro lado não muda nada no que ela recebe.
    const debaixo = telaDaAna([comAna(morro, EMBAIXO)])
    expect([altura(debaixo, [18, 12]), altura(debaixo, [22.25, 12]), altura(debaixo, EM_CIMA), altura(debaixo, LONGE)]).toEqual([0, 6, null, null])
    expect(passosQueDivergem(morro, EMBAIXO)).toEqual([])
    expect(anda(comAna(morro, EMBAIXO), [23, 12])).toBe(false)
    const passeio: Lugar[] = [EMBAIXO, [12, 9], [17, 15]]
    const fio = fioDaAna(passeio.map((p) => comAna(morro, p)))
    const segredos = [sobe(morro, [26, 6, 32, 18], 5), sobe(morro, [27, 6, 32, 18], -4), sobe(morro, [50, 3, 64, 21], 9), sobe(vazio, [22, 3, 34, 21], 6)]
    for (const segredo of segredos) expect(fioDaAna(passeio.map((p) => comAna(segredo, p)))).toEqual(fio)
    expect(JSON.stringify(fio)).not.toMatch(PROIBIDAS)
    // Longe de tudo, o mapa com relevo é igual ao mapa sem ele.
    expect(fioDaAna([comAna(morro, [6, 12])])).toEqual(fioDaAna([comAna(vazio, [6, 12])]))

    // 2. Em cima: ela vê o chão de baixo, e não anda para fora da beira.
    const deCima = telaDaAna([comAna(morro, EM_CIMA)])
    expect([altura(deCima, EM_CIMA), altura(deCima, [18, 12]), altura(deCima, LONGE)]).toEqual([6, 0, null])
    expect(anda(comAna(morro, EM_CIMA), EMBAIXO)).toBe(false)
    expect(passosQueDivergem(morro, EM_CIMA)).toEqual([])

    // 3. O chão sobe com ela ao lado e com ela em cima.
    expect(altura(telaDaAna([comAna(vazio, EMBAIXO), comAna(morro, EMBAIXO)]), [22.25, 12])).toBe(6)
    expect(altura(telaDaAna([comAna(vazio, EM_CIMA), comAna(morro, EM_CIMA)]), EM_CIMA)).toBe(6)

    // 4. Noite: a luz de baixo não sobe, a de cima desce, e nenhuma conta o que há no alto.
    const noite = (map: MapData, luz: Lugar): MapData => ({ ...map, dark: true, lights: [{ id: 'luz', x: luz[0] * G, y: luz[1] * G, radius: 9 * G, color: '#ffcc66', intensity: 1 }] })
    const comBia = (map: MapData, ana: Lugar, bia: Lugar): MapData => ({ ...map, tokens: [ficha('ana', ana), ficha('bia', bia)] })
    const veNaNoite = (map: MapData, luz: Lugar, ana: Lugar, bia: Lugar): string[] => quemVe(telaDaAna([noite(comBia(map, ana, bia), luz)]))
    expect(veNaNoite(vazio, [17, 12], EM_CIMA, EMBAIXO)).toEqual(['ana', 'bia'])
    expect(veNaNoite(morro, [17, 12], EM_CIMA, EMBAIXO)).toEqual(['ana', 'bia'])
    expect(veNaNoite(vazio, [17, 12], EMBAIXO, EM_CIMA)).toEqual(['ana', 'bia'])
    expect(veNaNoite(morro, [17, 12], EMBAIXO, EM_CIMA)).toEqual(['ana'])
    for (const luz of [[17, 12], EM_CIMA] as Lugar[]) { // as Lugar[]: lista de lugares, e não de números soltos
      const semSegredo = fioDaAna([noite(comAna(morro, EMBAIXO), luz)])
      expect(fioDaAna([noite(comAna(sobe(morro, [29, 6, 32, 18], 5), EMBAIXO), luz)]), String(luz)).toEqual(semSegredo)
    }

    // 5. A ponte entre dois altos: a mesma casa serve a quem vai por cima e a quem passa por baixo.
    const vale = sobe(sobe(vazio, [12, 3, 24, 21], 6), [36, 3, 48, 21], 6)
    const comAPonte = comPonte(vale, [22, 12], [38, 12])
    const NO_MEIO: Lugar = [30, 12]
    const naPonte = doAndar(comAPonte).formas.find((f) => f.tipo === 'ponte')?.id
    const porCima: MapData = { ...comAPonte, tokens: [{ ...ficha('ana', NO_MEIO), naPonte }, ficha('bia', NO_MEIO)] }
    const mesaDaPonte = abrirMesa()
    entrar(mesaDaPonte, 'ana', porCima)
    entrar(mesaDaPonte, 'bia', porCima)
    const naMesa = mesaDaPonte.broadcast(porCima)
    const [telaAna, telaBia] = [telaDe(para('ana', naMesa)), telaDe(para('bia', naMesa))]
    // O número da ponte é o que ela conhece, e não o do mestre.
    expect(telaAna.tokens.find((t) => t.id === 'ana')?.naPonte).toBe(telaAna.caraDasAlturas?.passagens[0]?.id)
    expect(telaAna.tokens.find((t) => t.id === 'ana')?.naPonte).toBe('p1')
    expect(telaBia.tokens.find((t) => t.id === 'bia')?.naPonte).toBeUndefined()
    expect([altura(telaAna, [22, 12]), altura(telaBia, [22, 12])]).toEqual([6, null])
    expect(anda({ ...comAPonte, tokens: [{ ...ficha('ana', NO_MEIO), naPonte }] }, [38, 12])).toBe(true)
    expect(anda({ ...comAPonte, tokens: [{ ...ficha('ana', NO_MEIO), naPonte }] }, [30, 16])).toBe(false)
    expect(anda(comAna(comAPonte, [30, 16]), [30, 8])).toBe(true)
    expect(anda(comAna(comAPonte, NO_MEIO), [38, 12])).toBe(false)
    expect(passosQueDivergem(comAPonte, [30, 14])).toEqual([])
    // De longe ela só tem o pedaço da ponte que viu.
    const daPonta = telaDaAna([comAna(comAPonte, [18, 12])]).caraDasAlturas?.passagens[0]
    expect(daPonta?.acaba).toBe(false)

    // 6. No meio da escada ela vê para baixo; o alto aparece no fim dela.
    const comDegraus = comEscada(morro, [14, 12], [26, 12])
    const lance = doAndar(comDegraus).formas.find((f) => f.tipo === 'passagem')
    if (lance?.tipo !== 'passagem') throw new Error('sem escada')
    const naEscada = (t: number): Lugar => [lance.a[0] + (lance.b[0] - lance.a[0]) * t, lance.a[1] + (lance.b[1] - lance.a[1]) * t]
    expect(anda(comAna(comDegraus, EMBAIXO), [26, 12])).toBe(true)
    expect(passosQueDivergem(comDegraus, naEscada(0.5))).toEqual([])
    expect([altura(telaDaAna([comAna(comDegraus, naEscada(0.1))]), [27, 12]), altura(telaDaAna([comAna(comDegraus, naEscada(0.98))]), [27, 12])]).toEqual([null, 6])

    // 7. Voando acima da beira, ela vê o que há no alto.
    const voando: MapData = { ...morro, tokens: [{ ...ficha('ana', EMBAIXO), movimento: { jeito: 'voar', altura: 8 } }] }
    expect(altura(telaDaAna([voando]), [23.5, 12])).toBe(6)

    // 8. Em andares diferentes: a de cima vê a de baixo, e a de baixo não vê a de cima.
    const separadas = comBia(morro, EMBAIXO, [23, 12])
    const mesa = abrirMesa()
    entrar(mesa, 'ana', separadas)
    entrar(mesa, 'bia', separadas)
    const saiu = mesa.broadcast(separadas)
    expect([quemVe(telaDe(para('ana', saiu))), quemVe(telaDe(para('bia', saiu)))]).toEqual([['ana'], ['ana', 'bia']])
    expect(JSON.stringify(para('ana', saiu))).not.toMatch(PROIBIDAS)

    // 9. Zona oculta: o morro que mora nela não existe; o que só passa por ela fica inteiro.
    const naZona: MapData = { ...morro, concealZones: [zonaEm([28, 12], 11)] }
    const zonaSemNada: MapData = { ...vazio, concealZones: [zonaEm([28, 12], 11)] }
    expect(fioDaAna([comAna(naZona, EMBAIXO)])).toEqual(fioDaAna([comAna(zonaSemNada, EMBAIXO)]))
    expect(anda(comAna(naZona, EMBAIXO), [23, 12])).toBe(true)
    expect(passosQueDivergem(naZona, EMBAIXO)).toEqual([])
    const soPassa: MapData = { ...morro, concealZones: [zonaEm([31, 12], 4)] }
    expect(telaDaAna([comAna(soPassa, EM_CIMA)]).alturasVistas).toEqual(deCima.alturasVistas)
    expect(passosQueDivergem(soPassa, EM_CIMA)).toEqual([])
    // Posta depois, a zona tapa a lembrança; desligada, a lembrança volta.
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(naZona, [6, 12])]), [22.25, 12])).not.toBe(6)
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(naZona, [6, 12]), comAna(morro, [6, 12])]), [22.25, 12])).toBe(6)
    const lado: MapData = { ...naZona, tokens: [ficha('ana', EMBAIXO), ficha('bia', EMBAIXO)] }
    const deDuas = abrirMesa()
    const ana = entrar(deDuas, 'ana', lado)
    entrar(deDuas, 'bia', lado)
    deDuas.setSecretReveal('z', [ana.id])
    const revelou = deDuas.broadcast(lado)
    expect([altura(telaDe(para('ana', revelou)), [22.25, 12]), altura(telaDe(para('bia', revelou)), [22.25, 12])]).toEqual([6, null])

    // 10. A sala secreta assentada na encosta: o morro segue como se ela não estivesse ali.
    const porao = secretaEm([22, 12], 2)
    const assentada: MapData = { ...morro, regions: [porao], alturas: [{ ...doAndar(morro), patamares: [{ h: 6, celulas: mancha([20, 10, 24, 14]), sala: porao.id }] }] }
    expect(altura({ ...assentada }, [20.25, 12])).toBeNull()
    expect(malhaDe(assentada).H[celulaEm(malhaDe(assentada), 20.25, 12)]).toBe(6)
    expect(telaDaAna([comAna(assentada, [14, 12])]).alturasVistas).toEqual(telaDaAna([comAna(morro, [14, 12])]).alturasVistas)
    expect(passosQueDivergem(assentada, [14, 12])).toEqual([])

    // 11. Camada escondida: o relevo não vai nem segura.
    const semTerreno: MapData = { ...morro, versaoDasCamadas: 2, ocultasDoJogador: ['terreno'] }
    expect(fioDaAna([comAna(semTerreno, EMBAIXO)])).toEqual(fioDaAna([comAna({ ...semTerreno, alturas: undefined }, EMBAIXO)]))
    expect(anda(comAna(semTerreno, EMBAIXO), [23, 12])).toBe(true)

    // 12. O mapa que diminuiu: o que ela lembrava do lado de fora some com ele.
    const menor = telaDaAna([comAna(morro, EM_CIMA), comAna({ ...morro, width: 26 }, EM_CIMA)])
    expect([altura(menor, EM_CIMA), altura(menor, [28, 12])]).toEqual([6, null])
    expect(altura(telaDaAna([comAna(morro, EM_CIMA), comAna({ ...morro, width: 26 }, EM_CIMA), comAna(morro, [6, 12])]), [28, 12])).toBeNull()

    // 13. No 1º piso, por cima do relevo: o do térreo não segura nem sobe com ela; o relevo de lá só existe lá.
    expect(altura(telaDaAna([comAna(morro, EM_CIMA, 1)]), EM_CIMA)).toBeNull()
    expect(anda(comAna(morro, EM_CIMA, 1), EMBAIXO)).toBe(true)
    const nosDois = sobe(morro, [8, 8, 20, 16], 3, 1)
    expect(fioDaAna([comAna(nosDois, EMBAIXO)])).toEqual(fioDaAna([comAna(morro, EMBAIXO)]))
    expect(altura(telaDaAna([comAna(nosDois, [14, 12], 1)]), [14, 12])).toBe(3)

    // 14. O que muda longe dela só muda quando ela volta a ver.
    const arrasado = { ...morro, alturas: undefined }
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(morro, LONGE), comAna(arrasado, LONGE)]), [22.25, 12])).toBe(6)
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(arrasado, EMBAIXO)]), [22.25, 12])).not.toBe(6)
    const maisAlto = sobe(morro, ALTO, 3)
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(morro, LONGE), comAna(maisAlto, LONGE)]), [22.25, 12])).toBe(6)
    expect(altura(telaDaAna([comAna(morro, EMBAIXO), comAna(maisAlto, EMBAIXO)]), [22.25, 12])).toBe(9)
    // O chão que ela conhecia plano continua plano na lembrança.
    expect(altura(telaDaAna([comAna(vazio, [26, 12]), comAna(vazio, EMBAIXO), comAna(morro, EMBAIXO)]), [28, 12])).toBe(0)

    // 15. A TV e a Visão de jogador mostram o mesmo que ela.
    const daVisao = filterMapForPlayer(comAna(morro, EMBAIXO), 'p1', { p1: ['ana'] }, RAIO).map
    const daTV = filterMapForGroup(comAna(morro, EMBAIXO), [{ tokenIds: ['ana'], visionRadius: RAIO }]).map
    expect([daVisao.alturasVistas, daTV.alturasVistas]).toEqual([debaixo.alturasVistas, debaixo.alturasVistas])
    expect(JSON.stringify([daVisao, daTV])).not.toMatch(PROIBIDAS)

    // 16. Mesa retomada: volta o que ela já tinha explorado, e nada além.
    const ontem = abrirMesa()
    entrar(ontem, 'ana', comAna(morro, EMBAIXO))
    ontem.broadcast(comAna(morro, EMBAIXO))
    ontem.broadcast(comAna(morro, LONGE))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    const retomou = telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(morro, LONGE)).outbound.map((o) => o.msg))
    expect([altura(retomou, [18, 12]), altura(retomou, [28, 12])]).toEqual([0, null])

    // 17. A planta revelada traz o morro, e não o que a zona esconde; a imagem dos jogadores tapa o mesmo que a tela dela.
    const daPlanta = (map: MapData): MapData => {
      const { relevo } = planOfWholeMap(map)
      return { ...vazio, alturasVistas: relevo?.blocos, caraDasAlturas: relevo?.cara }
    }
    expect([altura(daPlanta(comDegraus), EM_CIMA), daPlanta(comDegraus).caraDasAlturas?.passagens.length]).toEqual([6, doAndar(comDegraus).formas.length - 1])
    expect(altura(daPlanta(naZona), EM_CIMA)).not.toBe(6)
    const daImagem = (map: MapData): number => relevosDoMapa(mapForImageExport(comAna(map, EMBAIXO), { grid: false, masterOnly: false })).at(0)?.malha.H[celulaEm(malhaDe(morro), ...EM_CIMA)] ?? 0
    expect([daImagem(morro), daImagem(naZona)]).toEqual([6, 0])
  }, 60_000)
})
