/**
 * O VULCÃO VIVO NO FIO: a jogadora recebe só o que vê e o que sente de onde está agora. As situações vão todas na mesma prova, porque
 * consertadas uma por vez uma abre a outra:
 *
 *  1. longe, com "Quem está longe também sente" ligado e desligado;   2. perto, sem ver a cratera: as pedras só nos blocos que ela vê;
 *  3. no topo, com a cratera à vista;                                 4. zona oculta, sala secreta e lago secreto: nem que ele existe;
 *  5. zona em que ele só passa;                                       6. camada Chão escondida e outro piso;
 *  7. lembrança e mesa retomada: nada da erupção fica;                8. mudança longe dela: o fio não mexe;
 *  9. TV e Visão de jogador;                                         10. duas jogadoras, cada uma com o seu;
 * 11. sala coberta: a pedra não cai nela, nem na tela dela;          12. o que é só do mestre nunca vai;
 * 13. noite;                                                         14. dormindo.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForGroup, filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { erupcoesDoAndar } from '../regras/erupcao'
import { mudarAtividade, mudarErupcao, porVulcao, VULCAO_NOVO } from '../regras/relevo/vulcao'
import type { MapData } from '../types/map'
import type { EscolhasDaErupcao } from '../types/mapa/vulcao'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]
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
/** Tudo o que ela recebe enquanto a mesa passa por estes mapas. */
function fio(...mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  const mensagens = entrar(s, mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...mensagens, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}
function telaDe(mensagens: readonly HostMessage[]): MapData {
  const ultima = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (ultima === undefined) throw new Error('esperava snapshot')
  return ultima
}
/** A tela dela no fim destes passos. */
function tela(...mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, mapas[0])
  return telaDe(mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg)))
}

const MEIO: Lugar = [60, 40]
const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 100, 80, G), offFloor: 'free' }
let ids = 0
const nascido = porVulcao(vazio, 0, { ...VULCAO_NOVO, raio: 12, rios: 1, cinza: 1, pedras: 0, arvores: 0 }, { lugar: [...MEIO], semente: 7, novoId: () => `agua-${(ids += 1)}` })
const ID = nascido.id ?? ''
const com = (muda: Partial<EscolhasDaErupcao>, map: MapData = nascido.map): MapData => mudarErupcao(map, 0, ID, { alcance: 20, ...muda }).map
const vulcao = com({})
const soPerto = com({ longe: false })
const dormindo = mudarAtividade(vulcao, 0, ID, 'dormindo').map

const [doMestre] = erupcoesDoAndar(vulcao, 0)
const boca = doMestre?.boca
const LONGE: Lugar = [8, 40]
const PERTO: Lugar = [38, 40]
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const comZona = (map: MapData, lugar: Lugar, meio: number): MapData => ({ ...map, concealZones: [{ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false }] })
const comSala = (map: MapData, lugar: Lugar, meio: number, secret?: true): MapData => ({ ...map, regions: [{ id: 'r', points: quadrado(lugar, meio), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, ...(secret === undefined ? { closedPolygon: true } : { secret }), room: { shape: 'rect', name: 'Porão', ...(secret === undefined ? { comodo: true } : {}) } }] })
const DO_MESTRE = /"(vulcao|alturas|formas|partes|erupcao|quantoDano|dano|alcance|quantasPedras|larguraDoRio)":/

describe('o vulcão vivo no fio da jogadora', () => {
  it('ela recebe só o que vê e o que sente agora, e o escondido não muda nada na tela dela', () => {
    if (doMestre === undefined || boca === undefined || doMestre.pedras === undefined) throw new Error('o vulcão não entrou em erupção')
    const NO_TOPO: Lugar = [boca.x / G + boca.raio / G + 1.5, boca.y / G]

    // 1. Longe: o que se sente, em graus, sem lugar nenhum. Com a chave desligada, nada.
    const deLonge = tela(comAna(vulcao, LONGE)).erupcaoNaTela
    expect(deLonge).toEqual([{ grade: G, ciclo: doMestre.ciclo, cinza: 0.75, tremor: 0.75, clarao: 0.75 }])
    expect(tela(comAna(soPerto, LONGE)).erupcaoNaTela).toBeUndefined()

    // 2. Perto: as pedras dos blocos que ela vê, todos eles ao lado dela, e nada que diga onde fica a cratera.
    const [dePerto] = tela(comAna(soPerto, PERTO)).erupcaoNaTela ?? []
    expect([dePerto?.boca, dePerto?.fumaca, dePerto?.cinza]).toEqual([undefined, undefined, undefined])
    const blocos = dePerto?.pedras?.blocos ?? []
    expect(blocos.length).toBeGreaterThan(0)
    expect(blocos.length).toBeLessThan(doMestre.pedras.blocos.length)
    for (const id of blocos) {
      const [c, l] = id.split(',').map(Number)
      const [dx, dy] = [Math.max(c * 8 - PERTO[0], PERTO[0] - (c + 1) * 8, 0), Math.max(l * 8 - PERTO[1], PERTO[1] - (l + 1) * 8, 0)]
      expect(Math.hypot(dx, dy), id).toBeLessThanOrEqual(RAIO / G)
    }

    // 3. No topo: a cratera, a fumaça e a força de verdade.
    const [noTopo] = tela(comAna(soPerto, NO_TOPO)).erupcaoNaTela ?? []
    expect([noTopo?.boca, noTopo?.fumaca, noTopo?.tremor]).toEqual([doMestre.boca, doMestre.fumaca, doMestre.tremor])

    // 4. Escondido, ele não existe: o fio é o do vulcão que dorme, de longe, de perto e do lado.
    const passeio: readonly Lugar[] = [LONGE, PERTO, [60, 66]]
    const andando = (map: MapData): HostMessage[] => fio(...passeio.map((p) => comAna(map, p)))
    const lago = (map: MapData): MapData => ({ ...map, aguas: map.aguas?.map((a) => ({ ...a, secret: true })) })
    for (const [nome, esconde] of [['zona oculta', (m: MapData) => comZona(m, MEIO, 22)], ['sala secreta', (m: MapData) => comSala(m, MEIO, 22, true)]] as const) {
      expect(andando(esconde(vulcao)), nome).toEqual(andando(esconde(dormindo)))
      for (const p of passeio) expect(tela(comAna(esconde(vulcao), p)).erupcaoNaTela, `${nome} ${p}`).toBeUndefined()
    }
    for (const p of [...passeio, NO_TOPO]) {
      expect(tela(comAna(lago(vulcao), p)).erupcaoNaTela, `lago secreto ${p}`).toBeUndefined()
      // Uma zona oculta em outro canto tira toda água secreta antes da conta: o lago continua sendo segredo.
      expect(tela(comAna(comZona(lago(vulcao), [92, 72], 2), p)).erupcaoNaTela, `lago secreto e uma zona longe ${p}`).toBeUndefined()
    }

    // 5. A zona que só cobre uma beira: a cratera segue à vista, e nela não cai pedra.
    const [comBeira] = tela(comAna(comZona(soPerto, [NO_TOPO[0], NO_TOPO[1] + 6], 2), NO_TOPO)).erupcaoNaTela ?? []
    expect(comBeira?.boca).toEqual(doMestre.boca)
    // Só a cratera coberta: a montanha pode estar à vista, e mesmo assim nada diz que ela solta fogo.
    expect(tela(comAna(comZona(vulcao, [boca.x / G, boca.y / G], boca.raio / G + 1), PERTO)).erupcaoNaTela).toBeUndefined()

    // 6. A camada Chão escondida, e o piso de cima.
    expect(tela(comAna({ ...vulcao, versaoDasCamadas: 2, ocultasDoJogador: ['chao'] }, PERTO)).erupcaoNaTela).toBeUndefined()
    expect(tela(comAna(vulcao, PERTO, { piso: 1 })).erupcaoNaTela).toBeUndefined()

    // 7. Ela desceu e foi embora: nada da erupção fica na lembrança, nem na mesa retomada, nem na planta revelada.
    expect(tela(comAna(soPerto, NO_TOPO), comAna(soPerto, LONGE)).erupcaoNaTela).toBeUndefined()
    const ontem = abrirMesa()
    entrar(ontem, comAna(soPerto, NO_TOPO))
    for (const p of [NO_TOPO, LONGE]) ontem.broadcast(comAna(soPerto, p))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    expect(telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(soPerto, LONGE)).outbound.map((o) => o.msg)).erupcaoNaTela).toBeUndefined()
    expect(JSON.stringify(ontem.savedExploration())).not.toContain('erupcao')
    expect(Object.keys(planOfWholeMap(vulcao))).toEqual(Object.keys(planOfWholeMap(dormindo)))

    // 8. O mestre mexe no vulcão que ela não vê nem sente: nada chega.
    const mexido = com({ forca: 90, corDaFumaca: '#ffffff', alcance: 12, desde: 99_000 }, soPerto)
    expect(fio(comAna(soPerto, LONGE), comAna(mexido, LONGE))).toEqual(fio(comAna(soPerto, LONGE), comAna(soPerto, LONGE)))

    // 9. A TV e a Visão de jogador mostram o mesmo que ela.
    const dela = tela(comAna(vulcao, NO_TOPO)).erupcaoNaTela
    expect(filterMapForPlayer(comAna(vulcao, NO_TOPO), 'p1', { p1: ['ana'] }, RAIO).map.erupcaoNaTela).toEqual(dela)
    expect(filterMapForGroup(comAna(vulcao, NO_TOPO), [{ tokenIds: ['ana'], visionRadius: RAIO }]).map.erupcaoNaTela).toEqual(dela)

    // 10. Duas jogadoras no mesmo mapa: a do topo vê a cratera; a de longe, não.
    const asDuas: MapData = { ...soPerto, tokens: [ficha('ana', NO_TOPO), ficha('bia', LONGE)] }
    const donas = { p1: ['ana'], p2: ['bia'] }
    expect(filterMapForPlayer(asDuas, 'p1', donas, RAIO).map.erupcaoNaTela?.[0].boca).toEqual(doMestre.boca)
    expect(filterMapForPlayer(asDuas, 'p2', donas, RAIO).map.erupcaoNaTela).toBeUndefined()

    // 11. O cômodo em que ela está é coberto também na tela dela, mesmo sem Ambiente na cena.
    expect(tela(comAna(comSala(vulcao, PERTO, 2), PERTO)).ambienteSeco).toEqual(['r'])

    // 12. O dano, o alcance e a receita nunca saem do mestre.
    const comTudo = com({ dano: true, quantoDano: 9 })
    for (const p of [LONGE, PERTO, NO_TOPO]) expect(JSON.stringify(fio(comAna(comTudo, p)))).not.toMatch(DO_MESTRE)

    // 13. De noite, de longe, o que ela sente é o mesmo.
    expect(tela(comAna({ ...vulcao, periodoFixo: 'noite' }, LONGE)).erupcaoNaTela).toEqual(deLonge)

    // 14. Dormindo, nada.
    expect(tela(comAna(dormindo, NO_TOPO)).erupcaoNaTela).toBeUndefined()
  })
})
