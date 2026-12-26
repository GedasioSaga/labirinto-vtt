/**
 * ONDE A BALA DO CANHÃO PARA (25/12/2026): o conferente viu o tiro reto atravessar a parede com a ficha prometendo "Para na
 * parede e arromba porta". A regra do que segura é a do olhar e do golpe à distância da batalha.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { DoorState, MapData, Prop, Token, Wall } from '../types/map'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../types/mapa/objetos'
import { bocaDoCanhao, canhaoPadraoDaPeca, espalhamento, frenteDaPeca, mirar, pegosPelasBalas, resolverCanhao, soltarTiro } from './canhao'
import { paredesDoTiro, portasArrombadas } from './paradaDoTiro'

const G = 50
const PAREDE = 10 * G
const ALVO = { x: 14 * G, y: 5 * G }
const ficha = (id: string, col: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: col * G, y: 5 * G, size: 1, image: null, ...extra })
const porta = (extra: Partial<DoorState> = {}): DoorState => ({ open: false, locked: false, kind: 'normal', ...extra })
const parede = (extra: Partial<Wall> = {}): Wall => ({ id: 'w', x1: PAREDE, y1: 0, x2: PAREDE, y2: 10 * G, blocksLight: true, blocksMove: true, door: null, ...extra })

function atirar(walls: Wall[], modelo: ModeloDoCanhao = 'muralha', extra: Partial<CanhaoDoObjeto> = {}) {
  const canhao: CanhaoDoObjeto = { modelo, lado: 'grupo', quem: 'todos', ...extra }
  const peca: Prop = { id: 'p', src: '', x: 2 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao }
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 10, G), walls, props: [peca], tokens: [ficha('antes', 9.6), ficha('atras', 10.4), ficha('no-alvo', 14)] }
  const c = resolverCanhao(canhao)
  const origem = bocaDoCanhao(peca)
  const { quedas, rumos } = soltarTiro(c, origem, mirar(c, origem, 0, ALVO, G), 1, () => 0, G, paredesDoTiro(map, peca))
  const tiro = { peca: 'p', origem, quedas, rumos }
  return { x: (quedas[0]?.x ?? 0) / G, pegos: pegosPelasBalas(c, tiro, map).map((a) => a.id), portas: portasArrombadas(c, tiro, map) }
}

describe('onde a bala do canhão para', () => {
  it('o tiro reto cai antes da parede, da porta fechada e da secreta; janela, grade, porta aberta e parede que não tapa a luz deixam passar', () => {
    const naParede = { x: 9.85, pegos: ['antes'], portas: [] }
    const noAlvo = { x: 14, pegos: ['no-alvo'], portas: [] }
    expect(atirar([])).toEqual(noAlvo)
    const casos: ReadonlyArray<readonly [string, Wall, object]> = [
      ['parede', parede(), naParede],
      ['porta fechada', parede({ door: porta() }), { ...naParede, portas: ['w'] }],
      ['porta trancada', parede({ door: porta({ locked: true }) }), { ...naParede, portas: ['w'] }],
      ['porta secreta, até aberta', parede({ door: porta({ secret: true, open: true }) }), naParede],
      ['janela', parede({ janela: true }), noAlvo],
      ['grade', parede({ door: porta({ kind: 'gate', locked: true }) }), noAlvo],
      ['porta aberta', parede({ door: porta({ open: true }) }), noAlvo],
      ['parede que não tapa a luz', parede({ blocksLight: false }), noAlvo],
      ['parede de outro piso', parede({ piso: 1 }), noAlvo],
    ]
    for (const [caso, w, esperado] of casos) expect(atirar([w]), caso).toEqual(esperado)
    // As duas chaves da ficha: desligada, a bala atravessa; sem arrombar, a porta continua fechada.
    expect(atirar([parede()], 'muralha', { paraNaParede: false })).toEqual(noAlvo)
    expect(atirar([parede({ door: porta() })], 'muralha', { arrombaPorta: false })).toEqual(naParede)
  })

  it('o arco passa por cima e o estrago da área não atravessa a parede', () => {
    // O morteiro mira logo atrás da parede: a área de 2,1 casas chega a quem está do lado de cá, e a parede o salva.
    const logoAtras = [parede({ x1: 13 * G, x2: 13 * G })]
    const comFichas = (extra: Partial<CanhaoDoObjeto>) => atirar(logoAtras, 'morteiro', extra)
    expect(comFichas({})).toMatchObject({ x: 14, pegos: ['no-alvo'], portas: [] })
    const perto = (walls: Wall[], extra: Partial<CanhaoDoObjeto> = {}) => atirar(walls.map((w) => ({ ...w, x1: 11.8 * G, x2: 11.8 * G })), 'gigante', { alcance: 19, ...extra }).pegos
    expect(perto([parede()])).toEqual(['no-alvo'])
    expect(perto([parede()], { paraNaParede: false }), 'o controle: sem a chave, a área pega os três').toEqual(['antes', 'atras', 'no-alvo'])
  })

  /** As peças que nascem com o tiro reto, o leque, a rajada e o jato: os que param na parede. */
  const RETOS = [
    ['canhaoDeMuralha', 3, 1.5], ['canhaoLongo', 8, 1], ['canhaoDeCasamata', 5, 2], ['canhao', 2, 1], ['torreaoComCanhao', 5, 5], ['torretaEmDomo', 3, 3],
    ['canhaoOrgao', 2, 1.5], ['canhaoAntiaereo', 2, 2], ['canhaoDeJato', 3, 1.5],
  ] as const satisfies ReadonlyArray<readonly [Prop['mobilia'], number, number]>
  const TIROS = 40
  /** Um sorteio repetível por tiro (Lehmer); o começo espalhado evita que os tiros vizinhos saiam iguais. */
  const semente = (tiro: number) => {
    let n = ((tiro + 1) * 10_158_713) % 2147483647
    return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646
  }

  /** O canhão no meio de um mapa grande e uma parede a `d` casas da boca, na linha do cano, inclinada `torta` graus; `door` é o trecho de 1 casa do meio. */
  function cena(mobilia: Prop['mobilia'], w: number, h: number, giro: number, longe: 'perto' | 'longe', torta: number, door: DoorState | null) {
    const canhao = canhaoPadraoDaPeca(mobilia)
    const peca: Prop = { id: 'p', src: '', x: 40 * G, y: 40 * G, width: w * G, height: h * G, rotation: giro, linkedMapPath: null, mobilia, canhao }
    const c = resolverCanhao(canhao)
    const origem = bocaDoCanhao(peca)
    const frente = frenteDaPeca(peca)
    const d = longe === 'perto' ? c.min + 1.2 : c.max - 1
    const aoLongo = frente + Math.PI / 2 + (torta * Math.PI) / 180
    /** O ponto a `t` casas do meio da parede, ao longo dela, e a `antes` casas para cá, na linha do cano. */
    const em = (t: number, antes = 0) => ({
      x: origem.x + (Math.cos(frente) * (d - antes) + Math.cos(aoLongo) * t) * G,
      y: origem.y + (Math.sin(frente) * (d - antes) + Math.sin(aoLongo) * t) * G,
    })
    const trecho = (id: string, de: number, ate: number, porta: DoorState | null = null): Wall => ({ ...parede({ id, door: porta }), x1: em(de).x, y1: em(de).y, x2: em(ate).x, y2: em(ate).y })
    const walls = door === null ? [trecho('inteira', -9, 9)] : [trecho('a', -9, -0.5), trecho('w', -0.5, 0.5, door), trecho('b', 0.5, 9)]
    const map: MapData = { ...createEmptyMap('m', 'M', 80, 80, G), walls, props: [peca] }
    const atira = (alvo: { x: number; y: number }, firmeza: number, n: number) => {
      const solto = soltarTiro(c, origem, mirar(c, origem, frente, alvo, G), firmeza, semente(n + 1), G, paredesDoTiro(map, peca))
      return { ...solto, portas: portasArrombadas(c, { peca: 'p', origem, quedas: solto.quedas, rumos: solto.rumos }, map) }
    }
    /** A quantas casas da linha da parede este ponto está. */
    const daParede = (p: { x: number; y: number }) => Math.abs((p.x - em(0).x) * Math.sin(aoLongo) - (p.y - em(0).y) * Math.cos(aoLongo)) / G
    return { c, d, em, atira, daParede }
  }

  it('a mira em cima da porta fechada arromba sempre, nas bocas de tiro reto, em 0, 45 e 90 graus, de frente e de lado; a mira antes dela cai antes', () => {
    const erros: string[] = []
    for (const [mobilia, w, h] of RETOS) {
      for (const giro of [0, 45, 90]) {
        for (const longe of ['perto', 'longe'] as const) {
          for (const torta of [0, 50]) {
            const { c, d, em, atira } = cena(mobilia, w, h, giro, longe, torta, porta({ locked: true }))
            for (const [onde, alvo] of [['no meio', em(0)], ['num batente', em(-0.4)], ['no outro', em(0.4)], ['na beira de cá', em(0, 0.2)], ['na beira de lá', em(0, -0.2)]] as const) {
              for (const firmeza of [0, 1]) {
                const abriu = Array.from({ length: TIROS }, (_, n) => atira(alvo, firmeza, n).portas.includes('w')).filter(Boolean).length
                if (abriu !== TIROS) erros.push(`${mobilia} ${giro} graus, porta ${longe} a ${torta}, mira ${onde}, firmeza ${firmeza}: ${abriu} de ${TIROS}`)
              }
            }
            if (torta !== 0 || longe !== 'longe') continue
            const antes = em(0, c.forma === 'leque' ? 0.6 : espalhamento(c, d, 1) + 0.4)
            for (let n = 0; n < TIROS; n += 1) {
              const { quedas, miradas, portas } = atira(antes, 1, n)
              if (portas.length > 0 || JSON.stringify(quedas) !== JSON.stringify(miradas)) erros.push(`${mobilia} ${giro} graus: a mira antes da porta não caiu onde o sorteio disse`)
            }
          }
        }
      }
    }
    expect(erros).toEqual([])
  })

  it('a mira em cima da parede bate nela, e a porta secreta não se denuncia: com ela e sem ela, as balas caem no mesmo lugar', () => {
    const arredondar = (ps: ReadonlyArray<{ x: number; y: number }>) => ps.map((p) => [p.x.toFixed(6), p.y.toFixed(6)])
    for (const [mobilia, w, h] of RETOS) {
      for (const giro of [0, 45, 90]) {
        const [semPorta, comSecreta] = [null, porta({ secret: true, locked: true })].map((door) => cena(mobilia, w, h, giro, 'longe', 0, door))
        if (semPorta === undefined || comSecreta === undefined) throw new Error('faltou a cena')
        for (const alvo of [semPorta.em(0), semPorta.em(0.45), semPorta.em(0.8, 0.2)]) {
          for (let n = 0; n < TIROS; n += 1) {
            const [sem, com] = [semPorta.atira(alvo, 1, n), comSecreta.atira(alvo, 1, n)]
            expect(Math.max(...sem.quedas.map(semPorta.daParede)), `${mobilia} a ${giro} graus: parou antes da parede`).toBeLessThan(0.16)
            expect(arredondar(com.quedas), `${mobilia} a ${giro} graus`).toEqual(arredondar(sem.quedas))
            expect(com.portas).toEqual([])
          }
        }
      }
    }
  })
})
