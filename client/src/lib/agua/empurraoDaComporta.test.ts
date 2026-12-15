/**
 * A ÁGUA QUE VOLTA EMPURRA (14/12/2026): quem NÃO sai do lugar. Grade 40, o rio deitado de (40, 400) a (840, 400),
 * 2 casas de largura, correndo para a direita; a comporta em (440, 400). Rio abaixo é x > 440.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Prop, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { comFichasEmpurradas } from './empurraoDaComporta'
import { pontoNaAgua } from './forma'

const GRADE = 40
const RIO: Agua = { id: 'rio', tipo: 'rio', pontos: [{ x: 40, y: 400 }, { x: 440, y: 400 }, { x: 840, y: 400 }], cor: '#2f7f8f', largura: 2, barra: true }
const fechada: Prop = { id: 'comporta', src: '', x: 440, y: 400, width: 40, height: 80, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 } }
const aberta: Prop = { ...fechada, mobiliaVersao: 'aberta' }
const ponte: Prop = { id: 'ponte', src: '', x: 700, y: 400, width: 80, height: 120, linkedMapPath: null, mobilia: 'ponte' }
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const mapa = (props: Prop[], tokens: Token[], aguas: Agua[] = [RIO]): MapData => ({ ...createEmptyMap('m', 'M', 25, 25, GRADE), aguas, props, tokens })

describe('comporta: quem a água que volta não empurra', () => {
  it('na ponte, em outro piso, num rio secreto e na Alta sobre a ponte: só a última sai, e sai da água', () => {
    const fichas = [ficha('ponte', 700, 400), ficha('piso1', 600, 400, { piso: 1 }), ficha('meio', 600, 400)]
    const depois = comFichasEmpurradas(mapa([fechada, ponte], fichas), mapa([aberta, ponte], fichas))
    expect(depois.tokens.find((t) => t.id === 'ponte')).toMatchObject({ x: 700, y: 400 })
    expect(depois.tokens.find((t) => t.id === 'piso1')).toMatchObject({ x: 600, y: 400 })
    const meio = depois.tokens.find((t) => t.id === 'meio')
    if (meio === undefined) throw new Error('a ficha sumiu')
    expect(meio.x).toBe(600)
    expect(Math.abs(meio.y - 400)).toBe(60)
    expect(pontoNaAgua(RIO, GRADE, meio.x, meio.y)).toBe(false)

    const secreto = { ...RIO, secret: true }
    const igual = mapa([aberta], fichas, [secreto])
    expect(comFichasEmpurradas(mapa([fechada], fichas, [secreto]), igual)).toBe(igual)

    const alta = { ...RIO, nivel: 'alta' as const }
    const naAlta = comFichasEmpurradas(mapa([fechada, ponte], fichas, [alta]), mapa([aberta, ponte], fichas, [alta]))
    expect(naAlta.tokens.find((t) => t.id === 'ponte')?.y).not.toBe(400)
  })
})
