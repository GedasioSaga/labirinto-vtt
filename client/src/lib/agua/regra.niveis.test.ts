/**
 * ÁGUA ALTA E BAIXA (pedido de 08/12/2026, `docs/design/agua-niveis/PLANO.md`
 * §3): na Alta a água cobre a ponte e os degraus para o canal, e a água que
 * "Barra a passagem" segura a ficha do JOGADOR por cima deles; na Baixa, eles
 * abrem passagem. A água SEM "Barra a passagem" não barra nem na Alta
 * (pergunta 1 do plano, recomendação seguida). A ficha que estava na ponte
 * quando a água subiu está dentro da água: sai.
 *
 * Geometria (a de `regra.ponte.test.ts`, px de mundo, grade 40, cena livre):
 * o lago de 440 a 560 em x e de 400 a 520 em y; a ponte deitada no meio dele,
 * de 360 a 640 em x e de 440 a 480 em y.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Prop, RegionPoint, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove } from '../moveValidation'

const GRADE = 40
const POSSE = { p1: ['heroi'] }
const PAREDE_DE_AGUA = { ok: false, reason: 'agua' }
const OUTRO_LADO = { x: 700, y: 460 }

const rect = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const lago = (extra: Partial<Agua> = {}): Agua => ({ id: 'lago', tipo: 'lago', pontos: rect(440, 400, 560, 520), cor: '#2f7f8f', barra: true, ...extra })
const ponte = (extra: Partial<Prop> = {}): Prop => ({ id: 'ponte', src: '', x: 500, y: 460, width: 280, height: 40, linkedMapPath: null, mobilia: 'ponte', ...extra })
const heroiEm = (x: number, y: number): Token => ({ id: 'heroi', characterId: null, name: 'heroi', x, y, size: 1, image: null })

function cena(heroi: Token, agua: Agua, props: Prop[]): MapData {
  return { ...createEmptyMap('m', 'M', 25, 25, GRADE), offFloor: 'free', tokens: [heroi], aguas: [agua], props }
}

function andar(map: MapData, para: RegionPoint): ReturnType<typeof validateTokenMove> {
  return validateTokenMove(map, { playerId: 'p1', tokenId: 'heroi', x: para.x, y: para.y }, POSSE, {})
}
const passa = (para: RegionPoint): { ok: true; x: number; y: number } => ({ ok: true, x: para.x, y: para.y })

describe('a água alta cobre a ponte e os degraus', () => {
  it('na Alta, nem a ponte nem os degraus abrem passagem; na Baixa, os dois abrem', () => {
    for (const mobilia of ['ponte', 'degrausParaOCanal'] as const) {
      expect(andar(cena(heroiEm(300, 460), lago(), [ponte({ mobilia })]), OUTRO_LADO), `${mobilia} na Baixa`).toEqual(passa(OUTRO_LADO))
      expect(andar(cena(heroiEm(300, 460), lago({ nivel: 'alta' }), [ponte({ mobilia })]), OUTRO_LADO), `${mobilia} na Alta`).toEqual(PAREDE_DE_AGUA)
    }
    // Uma água na Alta não fecha a ponte da outra, na Baixa, que fica ao lado.
    const vizinha: Agua = { id: 'outra', tipo: 'lago', pontos: rect(600, 400, 680, 520), cor: '#2f7f8f', barra: true }
    const duas = { ...cena(heroiEm(580, 460), lago({ nivel: 'alta' }), [ponte({ x: 640, width: 120 })]), aguas: [lago({ nivel: 'alta' }), vizinha] }
    expect(andar(duas, { x: 700, y: 460 }), 'ponte da vizinha na Baixa').toEqual(passa({ x: 700, y: 460 }))
  })

  it('quem estava na ponte quando a água subiu sai; a água que não barra não barra nem na Alta', () => {
    // De pé na ponte, a água sobe: a ficha está dentro da água e sai para qualquer lado.
    expect(andar(cena(heroiEm(500, 460), lago({ nivel: 'alta' }), [ponte()]), { x: 500, y: 600 }), 'sai pelo lado').toEqual(passa({ x: 500, y: 600 }))
    expect(andar(cena(heroiEm(500, 460), lago({ nivel: 'alta' }), [ponte()]), OUTRO_LADO), 'sai pela ponta').toEqual(passa(OUTRO_LADO))
    // Na Baixa, de pé na ponte, sair pelo lado molha e barra (a regra da ponte de sempre).
    expect(andar(cena(heroiEm(500, 460), lago(), [ponte()]), { x: 500, y: 600 }), 'Baixa: pelo lado').toEqual(PAREDE_DE_AGUA)
    // Sem "Barra a passagem", a Alta só cobre a ponte no desenho: a ficha entra na água como sempre.
    expect(andar(cena(heroiEm(300, 500), lago({ nivel: 'alta', barra: undefined }), [ponte()]), { x: 700, y: 500 }), 'sem barra').toEqual(passa({ x: 700, y: 500 }))
  })
})
