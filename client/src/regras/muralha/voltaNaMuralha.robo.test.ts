import { describe, expect, it } from 'vitest'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import { createEmptyMap } from '../../lib/mapFactory'
import { validateTokenMove } from '../../lib/moveValidation'
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { EscolhasDaBase } from '../../types/mapa/marinha'
import { ESCOLHAS_DE_FABRICA } from '../marinha/escolhas'
import { comABase } from '../marinha/montar'
import { plantaDaBase } from '../marinha/planta'
import { aguaEVaoDoPasso } from '../movimento/aguaEVao'
import { ponteDepoisDoPasso } from '../relevo/altura'
import { muralhaDaPeca } from './geometria'

/**
 * O ROBÔ QUE DÁ A VOLTA NA MURALHA: 40 sementes da Fortaleza no mar, em anéis e em estrela. De cada peça ele anda para as que encostam nela, nos dois
 * sentidos, pelo juiz do passo e pela conta da batalha. O mar passa por baixo de muita torre, e lá em cima ninguém o toca. No chão, a mesma água barra.
 */

const G = 50
const SEMENTES = 40
const JOGADORA = 'jogadora'

/** A volta da muralha: de cada alto para os que encostam nele, nos dois sentidos. O portão tem dois, um de cada lado da passarela. */
function voltaDa(map: MapData): (readonly [RegionPoint, RegionPoint])[] {
  const altos = map.props.flatMap((p) => (muralhaDaPeca(p, G)?.altos ?? []).map((alto) => ({
    peca: p.id,
    meia: p.mobilia === 'muralhaPortao' ? 1.5 * G : p.width / 2,
    x: (alto.reduce((s, q) => s + q[0], 0) / alto.length) * G,
    y: (alto.reduce((s, q) => s + q[1], 0) / alto.length) * G,
  })))
  return altos.flatMap((a, i) => altos.slice(i + 1)
    .filter((b) => a.peca === b.peca || Math.hypot(a.x - b.x, a.y - b.y) < a.meia + b.meia + 0.6 * G)
    .flatMap((b) => [[a, b], [b, a]] as const))
}

const ficha = (em: RegionPoint, naPonte?: string): Token => ({ id: 'f', name: 'F', x: em.x, y: em.y, size: 1, imageDataUrl: null, color: '#ffffff', hidden: false, locked: false, ...(naPonte === undefined ? {} : { naPonte }) }) as unknown as Token // as: só o que o passo lê
const porQueNao = (map: MapData, de: RegionPoint, para: RegionPoint): string => {
  const r = validateTokenMove({ ...map, tokens: [ficha(de, ponteDepoisDoPasso(map, ficha(de), de))] }, { playerId: JOGADORA, tokenId: 'f', x: para.x, y: para.y }, { [JOGADORA]: ['f'] })
  return r.ok ? 'anda' : r.reason
}

describe('a volta da muralha', () => {
  it('40 fortalezas: a água de baixo não barra quem anda em cima, em batalha ou fora dela, e barra quem está no chão', () => {
    const ruins: string[] = []
    let molhados = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const escolhas: EscolhasDaBase = { ...ESCOLHAS_DE_FABRICA, tipo: 'fortaleza', jeito: semente % 4 === 0 ? 'estrela' : 'aneis', semente }
      let n = 0
      const posta = comABase(createEmptyMap('mar', 'Mar', 110, 112, G), 0, escolhas, plantaDaBase(escolhas), { x: 55 * G, y: 56 * G }, () => `p${(n += 1)}`)
      if (posta === null) throw new Error(`${semente} não coube`)
      const { map } = posta
      const volta = voltaDa(map)
      expect(volta.length, `${semente}: pedaços da volta`).toBeGreaterThan(90)
      // O mesmo mapa sem a muralha diz onde o mar está de verdade.
      const noMar = aguaQueBarraNoPonto({ ...map, props: [], alturas: undefined }, 0)
      for (const [de, para] of volta) {
        if ([0, 0.25, 0.5, 0.75, 1].some((t) => noMar({ x: de.x + (para.x - de.x) * t, y: de.y + (para.y - de.y) * t }) !== null)) molhados += 1
        const daBatalha = aguaEVaoDoPasso(map, ficha(de), { aguaEscondida: () => false, ponteEscondida: () => false }).noHost.agua
        if (porQueNao(map, de, para) === 'agua') ruins.push(`${semente}: de ${de.x / G},${de.y / G} para ${para.x / G},${para.y / G}`)
        if (daBatalha?.(de, para) === true) ruins.push(`${semente} em batalha: de ${de.x / G},${de.y / G} para ${para.x / G},${para.y / G}`)
      }
      // Do cais para o lado, a pé, até a primeira água.
      const portico = map.props.find((p) => p.mobilia === 'porticoDeEntrada')
      if (portico === undefined) throw new Error(`${semente} sem pórtico`)
      const barra = aguaQueBarraNoPonto(map, 0)
      const praia = Array.from({ length: 60 }, (_, d) => ({ x: portico.x + (d + 1) * G, y: portico.y })).find((p) => barra(p) !== null)
      if (praia === undefined || porQueNao(map, { x: praia.x - 1.2 * G, y: praia.y }, praia) !== 'agua') ruins.push(`${semente}: do chão entrou no mar`)
    }
    expect(molhados, 'trechos com o mar embaixo').toBeGreaterThan(20)
    expect(ruins).toEqual([])
  }, 400_000)
})
