/**
 * A NÉVOA DO GRUPO (22/12/2026, item 25): quem faltou recebe, na volta, a névoa que o grupo abriu na ausência, se o
 * mestre deixa. Queda de sinal não é falta, e o que é secreto continua secreto.
 */
import { describe, expect, it } from 'vitest'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, Token, Wall } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const CODE = 'AB12CD'
const MINUTO = 60_000
const SALA_A = { x: 150, y: 250 }
/** No meio da sala do lado de lá da parede: Ana, parada na sala A, nunca a vê. */
const SALA_B = { x: 850, y: 250 }
const CENTRO_DO_COFRE = { x: 1050, y: 250 }

function ficha(id: string, p: { x: number; y: number }): Token {
  return { id, characterId: null, name: `ficha-${id}`, x: p.x, y: p.y, size: 1, image: null }
}

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, regionId?: string): Wall => ({
  id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...(regionId === undefined ? {} : { regionId }),
})

function cofre(secret: boolean): Region {
  const points = [{ x: 950, y: 150 }, { x: 1150, y: 150 }, { x: 1150, y: 350 }, { x: 950, y: 350 }]
  return { id: 'cofre', points, tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre do Barão' }, secret }
}

/** Duas salas com uma parede inteira entre elas; na de lá, o cofre secreto. */
function mundo(caio: { x: number; y: number }, cofreSecreto = true): HostWorld {
  const sala = cofre(cofreSecreto)
  const paredesDoCofre = sala.points.map((a, i) => {
    const b = sala.points[(i + 1) % sala.points.length]
    return parede(`cofre-${i}`, a.x, a.y, b.x, b.y, 'cofre')
  })
  const map: MapData = {
    ...createEmptyMap('m-castelo', 'Castelo', 24, 10, 50),
    tokens: [ficha('ana-f', SALA_A), ficha('caio-f', caio)],
    regions: [sala],
    walls: [parede('divisa', 600, 0, 600, 500), ...paredesDoCofre],
  }
  return { open: { sceneId: 's-castelo', name: 'Castelo', map }, background: [] }
}

interface Ausencia {
  deixa: boolean
  minutos: number
  /** O que acontece no cofre com Ana fora: ele entra, ou só passa ao lado e o mestre desmarca o "secreta". */
  cofre?: 'caio-entra' | 'mestre-desmarca'
}

/** Ana e Caio jogam na sala A; Ana sai, Caio abre a sala B, Ana volta. Devolve a tela que ela recebe ao voltar. */
function anaVolta({ deixa, minutos, cofre: noCofre }: Ausencia) {
  let relogio = 1_000 * MINUTO
  let n = 0
  const s = createHostSession({
    code: CODE,
    visionRadius: 300,
    now: () => relogio,
    randomId: () => `id-${(n += 1)}`,
    getNevoaDoGrupo: () => (deixa ? { quemFaltouRecebe: true } : null),
  })
  const entra = (nome: string, agora: HostWorld, resume?: string) => {
    const r = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome, ...(resume === undefined ? {} : { resume }) }, agora)
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    return { ...welcome, outbound: r.outbound }
  }
  const juntos = mundo({ x: 250, y: 250 })
  const ana = entra('Ana', juntos)
  const caio = entra('Caio', juntos)
  s.assignToken(ana.playerId, 'ana-f')
  s.assignToken(caio.playerId, 'caio-f')
  s.broadcast(juntos)
  s.savedGroupFog()

  relogio += MINUTO
  s.disconnect('c-Ana')
  relogio += 1_000
  let agora = mundo(SALA_B)
  s.broadcast(agora)
  // A ponte grava a mesa pouco depois de cada passo: é quando o grupo recolhe o que Caio viu.
  s.savedGroupFog()
  if (noCofre === 'caio-entra') agora = mundo(CENTRO_DO_COFRE)
  if (noCofre === 'mestre-desmarca') agora = mundo(SALA_B, false)
  s.broadcast(agora)
  relogio += minutos * MINUTO

  const volta = entra('Ana', agora, ana.resumeToken)
  const tela = volta.outbound.find((o) => o.clientId === 'c-Ana' && o.msg.type === 'snapshot')?.msg
  if (tela?.type !== 'snapshot') throw new Error('esperava a tela de Ana')
  const explorado = decodeExploration(tela.explored)
  if (explorado === null) throw new Error('explorado inválido')
  return { tela, conhece: (p: { x: number; y: number }) => isPointExplored(explorado, p) }
}

describe('hostSession: a névoa que o grupo abriu para quem faltou', () => {
  it('uma hora fora e o mestre deixa: Ana volta conhecendo a sala B, sem nada do cofre secreto; sem a opção, ou fora só um minuto, nada muda', () => {
    const recebe = anaVolta({ deixa: true, minutos: 60 })
    expect(recebe.conhece(SALA_A)).toBe(true)
    expect(recebe.conhece(SALA_B)).toBe(true)

    expect(anaVolta({ deixa: false, minutos: 60 }).conhece(SALA_B)).toBe(false)
    expect(anaVolta({ deixa: true, minutos: 1 }).conhece(SALA_B)).toBe(false)

    // SEGREDO: o cofre abriu só para Caio. Ana recebe a sala B, e a tela dela não diz que há um cofre.
    const comCaioDentro = anaVolta({ deixa: true, minutos: 60, cofre: 'caio-entra' })
    expect(comCaioDentro.conhece(SALA_B)).toBe(true)
    expect(JSON.stringify(comCaioDentro.tela)).not.toContain('cofre')
    expect(JSON.stringify(comCaioDentro.tela)).not.toContain('Cofre')
    // Desmarcado na ausência dela: ninguém viu lá dentro, então o interior nasce preto, não lembrado.
    const desmarcado = anaVolta({ deixa: true, minutos: 60, cofre: 'mestre-desmarca' })
    expect(desmarcado.conhece(SALA_B)).toBe(true)
    expect(desmarcado.conhece(CENTRO_DO_COFRE)).toBe(false)
  })
})
