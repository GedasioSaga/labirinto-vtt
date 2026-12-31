/**
 * A PONTE DO RELEVO PARA TODOS (31/12/2026): uma garganta corta o mapa de cima a baixo, e só a ponte liga os dois lados. O lojista mora de um lado e
 * trabalha do outro, a rua está pintada nos dois, e o carro vai na mão. Ninguém entra na garganta, e quem passa embaixo da ponte não é visto de cima.
 */
import { describe, expect, it } from 'vitest'
import { motorImediato } from '../../lib/caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../lib/dados3d/acaso'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { genteParaJogador, SEM_NUMEROS } from '../../lib/nevoa/genteParaJogador'
import { sala } from '../../lib/perigoPlanta.fixture'
import { passoDaGente } from '../../lib/vida/gente/passo'
import { passoDosMoradores } from '../../lib/vida/moradores/passo'
import { type Figurante, PASSO_DA_GENTE_MS, PASSO_DA_VIDA_MS } from '../../lib/vida/tipos'
import type { MapData, Prop } from '../../types/map'
import type { AlturasDoPiso, FormaDoRelevo } from '../../types/mapa/relevo'
import type { Casa } from '../gas'
import { comRuaPintada } from '../populacao/rua/mancha'
import { objetoViraVeiculo } from '../veiculo/conversao'
import { temCorpo } from '../veiculo/corpo'
import { estradaDoVeiculo, noTrechoInteiro, type Pose } from '../veiculo/estrada'
import { camadaNoFimDoCaminho } from './altura'
import { celula, gravarMancha } from './celulas'
import { debaixoDaPonte } from './genteNaPonte'
import { malhaDoPiso } from './malha'
import { CARA_PADRAO } from './medidas'
import { cenaDoRelevo } from './noMapa'
import { encaixarPonte } from './passagens'

const G = 50
/** A garganta, em casas, e a linha da ponte. */
const [OESTE, LESTE, LINHA] = [28, 38, 12]

function com(map: MapData, forma: (id: string) => FormaDoRelevo): MapData {
  const antes: AlturasDoPiso = map.alturas?.[0] ?? { grade: G, proximo: 1, formas: [], cara: { ...CARA_PADRAO, veLonge: false } }
  return { ...map, alturas: [{ ...antes, proximo: antes.proximo + 1, formas: [...antes.formas, forma(`r${antes.proximo}`)] }] }
}
function sobe(map: MapData, x0: number, x1: number): MapData {
  const celulas = gravarMancha(Array.from({ length: map.height * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celula(x0 * 2 + i, j))).flat())
  if (celulas === null) throw new Error('mancha vazia')
  return com(map, (id) => ({ id, tipo: 'pincel', sobe: 6, celulas }))
}
function garganta(largura = 3): MapData {
  const seco = sobe(sobe({ ...createEmptyMap('m', 'Garganta', 66, 24, G), offFloor: 'free' }, 0, OESTE), LESTE, 66)
  const { piso, medida } = cenaDoRelevo(seco, 0)
  const ponte = encaixarPonte(malhaDoPiso(piso, medida), [OESTE - 1, LINHA], [LESTE + 1, LINHA], 'pedra')
  if (typeof ponte === 'string') throw new Error(ponte)
  return com(seco, (id) => ({ ...ponte, largura, id, tipo: 'ponte' }))
}
const movel = (id: string, mobilia: Prop['mobilia'], x: number, y: number, width: number, height: number): Prop => ({ id, x, y, width, height, src: '', linkedMapPath: null, mobilia })
/** Dentro da garganta, longe da linha da ponte: lugar em que ninguém deste teste pode estar. */
const caiu = ({ x, y }: { x: number; y: number }): boolean => x > (OESTE + 0.5) * G && x < (LESTE - 0.5) * G && Math.abs(y - LINHA * G) > 1.6 * G

describe('a ponte do relevo para todos', () => {
  it('o morador vai trabalhar do outro lado e a gente da rua vai e vem, sem ninguém cair; debaixo dela ninguém é visto', () => {
    const base = garganta()
    const vila: MapData = {
      ...base,
      regions: [sala('c', 'Casa', 200, 200, 600, 500), sala('l', 'Loja', 2300, 200, 2800, 500)],
      props: [movel('cama', 'catre', 300, 300, G, 2 * G), movel('balcao', 'balcao', 2550, 300, 100, G)],
      moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' } }] },
    }
    const sorte = mulberry32(7)
    let moradores: readonly Figurante[] = []
    let proximoId = 1
    let naPonte = 0
    let agora = 0
    const viver = (segundos: number, periodo: 'dia' | 'noite'): void => {
      const motor = motorImediato()
      for (const fim = agora + segundos * 1000; agora < fim; agora += PASSO_DA_GENTE_MS) {
        const r = passoDosMoradores({ sceneId: 'v', map: vila, moradores, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, periodo, sorte, motor })
        moradores = r.moradores
        proximoId = r.proximoId
        if (moradores.some((f) => f.ponte?.nela === true)) naPonte += 1
        expect(moradores.filter(caiu)).toEqual([])
      }
    }
    viver(120, 'dia')
    expect(moradores.map((f) => [f.morador?.fase, f.x > LESTE * G])).toEqual([['atende', true]])
    viver(150, 'noite')
    expect(moradores.map((f) => [f.morador?.fase, f.x < OESTE * G])).toEqual([['dorme', true]])
    expect(naPonte).toBeGreaterThan(0)

    const casas: Casa[] = [[2, OESTE - 1], [LESTE + 1, 64]].flatMap(([de, ate]) => Array.from({ length: (ate - de) * 4 }, (_, i): Casa => [de + (i % (ate - de)), LINHA - 2 + Math.floor(i / (ate - de))]))
    const pintado = comRuaPintada(base, 'z-rua', { casas, piso: 0 }, false)
    const rua: MapData = { ...pintado, gente: (pintado.gente ?? []).map((a) => ({ ...a, quantidade: 16, passagem: { ligada: false, chance: 0 } })) }
    const motor = motorImediato()
    let figurantes: Figurante[] = []
    const lado = new Map<number, boolean>()
    let trocaram = 0
    for (agora = 0; agora < 180_000; agora += PASSO_DA_VIDA_MS) {
      const r = passoDaGente({ sceneId: 'v', map: rua, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
      figurantes = r.figurantes
      proximoId = r.proximoId
      expect(figurantes.filter(caiu)).toEqual([])
      for (const f of figurantes) {
        if (f.x > OESTE * G && f.x < LESTE * G) continue
        const leste = f.x >= LESTE * G
        if (lado.get(f.id) === !leste) trocaram += 1
        lado.set(f.id, leste)
      }
    }
    expect(trocaram).toBeGreaterThanOrEqual(6)

    const escondido = debaixoDaPonte(base, 0)
    const meio = { x: ((OESTE + LESTE) / 2) * G, y: LINHA * G }
    expect([escondido?.(meio), escondido?.({ ...meio, ponte: { id: 'r3', sai: meio, nela: true } }), escondido?.({ ...meio, y: 3 * G }), escondido?.({ x: 10 * G, y: LINHA * G })]).toEqual([true, false, false, false])
  })

  it('para a jogadora, só a ponte que ela conhece esconde quem passa embaixo: a que mora na zona oculta não faz ninguém sumir', () => {
    // A ponte mora na zona pelo eixo dela, e só a beira de baixo passa: é ali que está quem não pode sumir.
    const [ponta, livre] = [{ x: (OESTE + 1.2) * G, y: (LINHA + 1.2) * G }, { x: (OESTE + 1.2) * G, y: (LINHA + 3) * G }]
    const base: MapData = { ...garganta(), tokens: [{ id: 'ficha-ana', characterId: null, name: 'Ana', x: ponta.x, y: (LINHA + 5) * G, size: 1, image: null }] }
    const comZona: MapData = { ...base, concealZones: [{ id: 'z', name: 'Zona', points: [[OESTE - 3, 9], [LESTE + 3, 9], [LESTE + 3, LINHA + 0.8], [OESTE - 3, LINHA + 0.8]].map(([x, y]) => ({ x: x * G, y: y * G })), revealed: false }] }
    const parado = (id: number, p: { x: number; y: number }): Figurante => ({ id, area: 'casa:x', ...p, ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0, morador: { casa: 'x', n: id, piso: 0, cama: 'c#0', meta: 'cama', fase: 'anda', desde: 0, trecho: null } })
    const naTela = (mapa: MapData): number => genteParaJogador({ gente: [parado(1, ponta), parado(2, livre)], mapa, vista: filterMapForPlayer(mapa, 'ana', { ana: ['ficha-ana'] }, 500), zonaReveladaAEla: () => false, numeros: SEM_NUMEROS, sortear: () => 0.3 }).lista.length
    expect(naTela(base)).toBe(1)
    expect(naTela(comZona)).toBe(2)
  })

  it('o carro atravessa pela ponte e não pelo ar, o largo demais não entra, e quem está embaixo segue por baixo', () => {
    /** Um carro de 2 casas de comprimento, com a frente para a direita. */
    const comCarro = (map: MapData, [x, y]: readonly [number, number], largura: number) => {
      const noMapa = objetoViraVeiculo({ ...map, props: [{ id: 'carro', src: '', x: x * G, y: y * G, width: 2 * G, height: largura * G, linkedMapPath: null, mobilia: 'carroModerno' }] }, 'carro', 'v')
      const veiculo = noMapa.tokens.find((t) => t.id === 'v')
      if (veiculo === undefined || !temCorpo(veiculo)) throw new Error('sem veículo')
      return { noMapa, veiculo }
    }
    const vai = (largura: number, de: readonly [number, number], ate: readonly [number, number]): string | null => {
      const { noMapa, veiculo } = comCarro(garganta(), de, largura)
      const pose = ([x, y]: readonly [number, number]): Pose => ({ x: x * G, y: y * G, rotation: 90 })
      const estrada = estradaDoVeiculo(noMapa, veiculo)
      let aqui = pose(de)
      const passos = 80
      for (let k = 1; k <= passos; k += 1) {
        const ali = pose([de[0] + ((ate[0] - de[0]) * k) / passos, de[1] + ((ate[1] - de[1]) * k) / passos])
        const segura = noTrechoInteiro(estrada, aqui, ali, G)
        if (segura !== null) return segura
        aqui = ali
      }
      return null
    }
    expect(vai(1, [20, LINHA], [46, LINHA])).toBeNull()
    expect(vai(1, [20, 4], [46, 4])).toBe('wall')
    expect(vai(6, [20, LINHA], [46, LINHA])).toBe('wall')
    expect(vai(1, [33, 3], [33, 21])).toBeNull()
    // Do chão de fora, pela ponta da ponte e até o meio dela, num gesto só: a altura é contada passo a passo.
    const { noMapa, veiculo } = comCarro(garganta(), [33, 20], 1)
    const [noVale, naPonte] = [[{ x: 33 * G, y: LINHA * G }], [{ x: 20 * G, y: LINHA * G }, { x: 27 * G, y: LINHA * G }, { x: 33 * G, y: LINHA * G }]]
    expect([camadaNoFimDoCaminho(noMapa, veiculo, noVale), camadaNoFimDoCaminho(noMapa, veiculo, naPonte)]).toEqual(['baixo', 'cima'])
  })
})
