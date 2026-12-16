/**
 * O BARULHO NUMA CENA (R3.1): o "Ruído do mestre" com a linha da Cena em Ouvem, Me avisa e Não; o guarda que ouve claro
 * vai ver e volta à ronda; o terceiro no mesmo lugar o deixa arisco; de dentro da sala secreta, ninguém de fora reage.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Token } from '../../types/map'
import type { DiaDaFicha } from '../../types/mapa/diaDaFicha'
import { furtividadeDe } from '../../regras/vida/furtividade'
import { CUSTOS_DO_SOM } from '../../regras/vida/onda'
import { motorImediato } from '../caminhamento/tiqueDosNpcs'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, sala } from '../perigoPlanta.fixture'
import { barulhoNaCena, type EntradaDoBarulho, estaArisco, type OuvidosDoGuarda } from './barulho'
import { comFichasMovidas, type FichaComVida, passoDasFichasComVida } from './fichas'
import { type PassosNaCena, passosNaCena } from './furtividade'
import { SEM_AVISOS } from './tiro'

const GRID = 50
const ORIGEM = { x: 525, y: 325 }
const RONDA = [
  { x: 125, y: 125 },
  { x: 125, y: 525 },
]
const RONDA_DO_DIA: DiaDaFicha = { dia: { faz: 'ronda', onde: { t: 'ronda', pontos: RONDA } }, tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: RONDA } }, noite: { faz: 'ronda', onde: { t: 'ronda', pontos: RONDA } } }
const guarda = (id: string, x: number, y: number): Token => ({ ...ficha(id, x, y), name: id, vida: { jeito: 'guarda', dia: RONDA_DO_DIA } })

function patio(tokens: Token[], secreta = false): MapData {
  return {
    ...createEmptyMap('m', 'Pátio', 20, 12, GRID),
    walls: [parede('n', 0, 0, 1000, 0), parede('s', 0, 600, 1000, 600), parede('o', 0, 0, 0, 600), parede('l', 1000, 0, 1000, 600)],
    // Com `secreta`, o barulho nasce numa adega secreta no meio do pátio (sem parede: o que segura é a regra).
    regions: [sala('patio', 'Pátio', 0, 0, 1000, 600), ...(secreta ? [sala('adega', 'Adega', 450, 250, 600, 400, { secret: true })] : [])],
    tokens,
  }
}

function entrada(map: MapData, extra: Partial<EntradaDoBarulho> = {}): EntradaDoBarulho {
  const fichas = new Map<string, FichaComVida>(map.tokens.filter((t) => t.vida !== undefined).map((t) => [t.id, { sala: 'patio', alvo: null, esperaAte: 0 }]))
  return { map, origem: ORIGEM, piso: 0, alcance: 12, modo: 'ouvem', secretaSegura: true, deixado: false, custos: CUSTOS_DO_SOM, fichas, ouvidos: new Map(), figurantes: [], paradas: new Set(), pausado: false, jogadoresQueOuviram: ['p-ana'], sustoMs: 6000, agora: 1000, sorte: () => 0.5, ondaId: 1, avisos: SEM_AVISOS, ...extra }
}

describe('o barulho numa cena (R3.1)', () => {
  it('Ouvem: o guarda mais perto que ouviu claro vai ver, o outro só olha, o morador vira o rosto; Me avisa e Não: ninguém reage', () => {
    const morador: Token = { ...ficha('lia', 225, 325), name: 'lia', vida: { jeito: 'morador' } }
    const map = patio([guarda('tome', 325, 325), guarda('bento', 825, 325), morador])
    const b = barulhoNaCena(entrada(map))
    expect(b.reagiram.map((q) => [q.nome, q.reacao])).toEqual([['tome', 'vai'], ['bento', 'olha'], ['lia', 'olha']])
    expect(b.fichas.get('tome')?.vaiVer).toEqual(ORIGEM)
    expect(b.fichas.get('bento')?.vaiVer).toBeUndefined()
    // O "?" vai só nos guardas, e a causa é o barulho que a Ana ouviu.
    expect(b.avisos.marcas.map((m) => [m.tokenId, m.sinal, m.causa])).toEqual([
      ['tome', '?', { tipo: 'barulho', ouviram: ['p-ana'] }],
      ['bento', '?', { tipo: 'barulho', ouviram: ['p-ana'] }],
    ])
    for (const modo of ['avisa', 'nao'] as const) {
      const calado = barulhoNaCena(entrada(map, { modo }))
      expect(calado.reagiram).toEqual([])
      expect(calado.avisos.marcas).toEqual([])
      // A mancha sai igual: o som andou, só os NPCs não reagem.
      expect(calado.avisos.ondas).toHaveLength(1)
    }

    // O Tomé vai ao ponto, olha em volta e volta à ronda.
    const motor = motorImediato()
    let m = map
    let f: ReadonlyMap<string, FichaComVida> = b.fichas
    let chegou = false
    for (let t = 1200; t <= 15_000; t += 200) {
      const tique = passoDasFichasComVida({ sceneId: 'c', map: m, fichas: f, agora: t, dtMs: 200, sorte: () => 0.5, motor, paradas: new Set(), periodo: 'dia' })
      m = comFichasMovidas(m, tique.movimentos)
      f = tique.fichas
      const tome = m.tokens.find((k) => k.id === 'tome')
      if (tome !== undefined && Math.hypot(tome.x - ORIGEM.x, tome.y - ORIGEM.y) < GRID * 0.5) chegou = true
    }
    expect(chegou).toBe(true)
    expect(f.get('tome')?.vaiVer).toBeUndefined()
    const tome = m.tokens.find((k) => k.id === 'tome')
    // Voltou para a ronda: está mais perto da linha da ronda (x = 125) que do barulho.
    expect(Math.abs((tome?.x ?? 0) - RONDA[0].x)).toBeLessThan(Math.abs((tome?.x ?? 0) - ORIGEM.x))
  })

  it('o terceiro barulho no mesmo lugar deixa o guarda arisco; de dentro da sala secreta, quem está fora não reage', () => {
    const map = patio([guarda('tome', 325, 325)])
    let ouvidos: ReadonlyMap<string, OuvidosDoGuarda> = new Map()
    const reacoes: string[] = []
    for (const agora of [1000, 20_000, 40_000]) {
      const b = barulhoNaCena(entrada(map, { ouvidos, agora }))
      reacoes.push(b.reagiram[0]?.reacao ?? 'nada')
      ouvidos = b.ouvidos
    }
    expect(reacoes).toEqual(['vai', 'vai', 'arisco'])
    expect(ouvidos.get('tome')?.ariscoAte).toBe(40_000 + 120_000)
    expect(estaArisco(ouvidos.get('tome'), 159_999)).toBe(true)
    expect(estaArisco(ouvidos.get('tome'), 160_000)).toBe(false)

    const naAdega = barulhoNaCena(entrada(patio([guarda('tome', 325, 325)], true)))
    expect(naAdega.presa?.id).toBe('adega')
    expect(naAdega.reagiram).toEqual([])
    expect(naAdega.avisos.ondas[0]?.presaEm?.id).toBe('adega')
    // "Deixar ouvirem": o mesmo barulho, solto, chama o Tomé.
    expect(barulhoNaCena(entrada(patio([guarda('tome', 325, 325)], true), { deixado: true })).reagiram.map((q) => q.reacao)).toEqual(['vai'])
  })

  it('o passo ouvido sobe a suspeita (40 de longe; o 2º de longe em 10 s conta como claro, 60), fica nos ouvidos e nunca deixa arisco', () => {
    // A Ana correndo (anel de 7) a 5 casas do Tomé: ele ouve de longe. Cada chamada é um passo que soa, 1 s depois do outro.
    const map = patio([guarda('tome', 775, 325), { ...ficha('ana', 525, 325), name: 'Ana' }])
    const fichas = new Map<string, FichaComVida>([['tome', { sala: 'patio', alvo: null, esperaAte: 0 }]])
    const andar = new Map([['ana', { andouCasas: 3, casasEm3s: 9 }]])
    let ouvidos: ReadonlyMap<string, OuvidosDoGuarda> = new Map()
    let suspeitas: PassosNaCena['suspeitas'] = new Map()
    const valores: number[] = []
    for (let i = 0; i < 4; i += 1) {
      const p = passosNaCena({ map, f: furtividadeDe({ ligada: true }), andar, estados: new Map(), fichas, ouvidos, suspeitas, figurantes: [], paradas: new Set(), agora: 1000 + i * 1000, sorte: () => 0.5, ondaId: 1, avisos: SEM_AVISOS })
      ouvidos = p.ouvidos
      suspeitas = p.suspeitas
      valores.push(p.suspeitas.get('tome')?.get('ana')?.valor ?? 0)
    }
    expect(valores).toEqual([40, 60, 60, 60])
    expect(ouvidos.get('tome')?.ouvidos).toHaveLength(4)
    // Foi ver o 2º e o 3º no mesmo lugar: um barulho qualquer o deixaria arisco no 4º; o passo, não.
    expect(estaArisco(ouvidos.get('tome'), 5000)).toBe(false)
  })
})
