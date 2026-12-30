/**
 * O QUE VAI NO CASCO DO DIRIGÍVEL (30/12/2026): os canhões de bordo, que viram com ele e, do ar, passam por cima dos muros; o guindaste, que leva o
 * objeto e o devolve igual; e quanto a queda tira de quem pula.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { comVoo } from '../../lib/vehicle'
import { avisoDaCarga, avisoDoQueSobe } from '../../lib/veiculo/avisoDoPouso'
import type { MapData, Prop, RegionPoint, Token, Wall } from '../../types/map'
import { bocaDoCanhao, canhaoDaPeca, frenteDaPeca, mirar, soltarTiro } from '../canhao'
import { paredesDoTiro } from '../paradaDoTiro'
import { canhoesDeBordo } from './canhoesDeBordo'
import { objetoViraVeiculo, porQueNaoVolta } from './conversao'
import { temCorpo, type FichaComCorpo } from './corpo'
import { comCargaSolta, comObjetoNoGuindaste, ganchoDe, oQueOGanchoErgue, porQueNaoLevanta } from './guindaste'
import { comNivel, type NivelDoVoo } from './noAr'
import { danoDaQueda } from './queda'

const G = 50
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number, w: number, h: number): Prop => ({ id, src: '', x: x * G, y: y * G, width: w * G, height: h * G, linkedMapPath: null, mobilia })
/** Uma parede de fora a fora na linha `y`. */
const muro = (id: string, y: number): Wall => ({ id, x1: 0, y1: y * G, x2: 60 * G, y2: y * G, blocksMove: true, blocksLight: true, door: null })

/** A nave no meio de um campo de 60 por 44, olhando para a direita. */
function campo(mobilia: Prop['mobilia'], nivel: NivelDoVoo, extra: Partial<MapData> = {}): MapData {
  const base: MapData = { ...createEmptyMap('m', 'Campo', 60, 44, G), offFloor: 'free', ...extra }
  return comNivel(objetoViraVeiculo({ ...base, props: [objeto('d', mobilia, 30, 20, 14, 7), ...base.props] }, 'd', 'v'), 'v', nivel)
}
const nave = (map: MapData): Token & FichaComCorpo => {
  const v = map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('esperava a nave')
  return v
}
const comNave = (map: MapData, muda: Partial<Token>): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'v' ? { ...t, ...muda } : t)) })

describe('o que vai no casco do dirigível', () => {
  it('o canhão vira com o casco e alcança mais do alto; do ar ele passa por cima do muro longe e para no que está colado ao alvo', () => {
    const ladosDe = (map: MapData): RegionPoint[][] => ['e', 'd'].map((lado) => canhoesDeBordo(nave(map), G).filter((p) => p.id.includes(`~canhao-${lado}`)))
    const parado = campo('dirigivelDeGuerra', 'pousado')
    const [esquerda, direita] = ladosDe(parado)
    expect([esquerda?.length, direita?.length]).toEqual([6, 6])
    expect([esquerda?.every((p) => p.y < 20 * G), direita?.every((p) => p.y > 20 * G)], 'olhando para a direita, um lado em cima e o outro embaixo').toEqual([true, true])
    const [, deCostas] = ladosDe(comNave(parado, { rotation: 270 }))
    expect(deCostas?.every((p) => p.y < 20 * G), 'de costas, o lado direito passa para cima').toBe(true)

    /** A linha em que cai o tiro do lado direito em (x do canhão, 33), e até onde ele alcança. */
    const tiro = (nivel: NivelDoVoo, walls: Wall[]): { linha: number; alcance: number } => {
      const map = campo('dirigivelDeGuerra', nivel, { walls })
      const peca = canhoesDeBordo(nave(map), G).find((p) => p.id.includes('~canhao-d'))
      if (peca?.canhao === undefined) throw new Error('esperava o canhão')
      const canhao = canhaoDaPeca({ canhao: peca.canhao, alturaDoTiro: peca.alturaDoTiro })
      const boca = bocaDoCanhao(peca)
      const mira = mirar(canhao, boca, frenteDaPeca(peca), { x: peca.x, y: 33 * G }, G)
      expect(mira.recusa).toBeNull()
      const queda = soltarTiro(canhao, boca, mira, 1, () => 0.5, G, paredesDoTiro(map, peca)).quedas[0]
      return { linha: (queda?.y ?? 0) / G, alcance: canhao.max }
    }
    const longe = muro('longe', 26)
    const colado = muro('colado', 32)
    expect(tiro('pousado', [longe]).linha, 'no chão, o primeiro muro segura').toBeLessThan(26)
    expect(tiro('alto', [longe]).linha, 'do alto, passa por cima').toBeCloseTo(33, 1)
    const noColado = tiro('alto', [longe, colado]).linha
    expect([noColado > 31, noColado < 32], 'e para no muro colado ao alvo').toEqual([true, true])
    expect((['pousado', 'baixo', 'alto'] as const).map((nivel) => tiro(nivel, []).alcance)).toEqual([17, 20, 25])
  })

  it('o guindaste ergue o que cabe no peso e ninguém usa, vira a carga com o casco e a devolve com o mesmo id', () => {
    const sala = { id: 'sala', points: [], tag: '', fillColor: '#777777', fillPattern: 'solid' as const, data: { alvo: 'preso' } }
    const map = campo('dirigivelDeCarga', 'baixo', { regions: [sala], props: [objeto('leve', 'caixa', 23, 22, 2, 2), objeto('pesado', 'caixa', 23, 25, 4, 3), objeto('preso', 'caixa', 25, 22, 1, 1), objeto('longe', 'caixa', 40, 22, 1, 1)] })
    const naoErgue = (id: string): string | null | undefined => map.props.filter((p) => p.id === id).map((p) => porQueNaoLevanta(map, nave(map), p))[0]
    expect(['leve', 'pesado', 'preso', 'longe'].map(naoErgue)).toEqual([null, 'Pesa 12 casas, e o guindaste ergue até 9', 'Outra coisa deste mapa está ligada a ele', 'Está a mais de 3 casas do gancho'])
    expect(oQueOGanchoErgue(comNivel(map, 'v', 'alto'), nave(comNivel(map, 'v', 'alto'))), 'no Alto o gancho não chega').toBeNull()
    const alvo = oQueOGanchoErgue(map, nave(map))
    const erguido = comObjetoNoGuindaste(map, 'v', alvo?.id ?? '')
    expect(erguido.props.map((p) => p.id), 'saiu do mapa').toEqual(['pesado', 'preso', 'longe'])
    expect(porQueNaoVolta(comNivel(erguido, 'v', 'pousado'), 'v')).toContain('Solte a carga antes')
    const virada = comNave(erguido, { x: 36 * G, y: 24 * G, rotation: 180 })
    const { x, y } = ganchoDe(nave(virada), G)
    expect([x / G, y / G].map((n) => Math.round(n * 10) / 10), 'olhando para baixo, a popa fica em cima e a direita, à esquerda').toEqual([34.3, 17.2])
    const solto = comCargaSolta(virada, 'v')
    expect(solto.props[0]).toEqual({ ...map.props[0], x, y, rotation: 90 })
    expect(nave(solto).corpo.carga).toBeUndefined()
    const tomado = comCargaSolta({ ...virada, props: [...virada.props, objeto('leve', 'caixa', 5, 5, 1, 1)] }, 'v')
    expect(tomado.props.map((p) => p.id), 'o id que outro tomou é refeito').toEqual(['leve-2', 'pesado', 'preso', 'longe', 'leve'])

    // Quem dirige ergue pelo que a tela dela tem; o resto fica no lugar, e só o mestre lê.
    const vaso: Prop = { ...objeto('vaso', 'caixa', 23, 22, 1, 1), emCima: true, playerLabel: 'Vaso' }
    const cheio: MapData = { ...map, props: [...map.props, vaso], regions: [...map.regions, { ...sala, id: 'cofre', secret: true, points: [[20, 20], [26, 20], [26, 24], [20, 24]].map(([cx = 0, cy = 0]) => ({ x: cx * G, y: cy * G })), data: { alvo: 'leve' } }] }
    const [leve] = cheio.props
    if (leve === undefined) throw new Error('esperava o objeto')
    expect([porQueNaoLevanta(cheio, nave(cheio), leve), porQueNaoLevanta(cheio, nave(cheio), leve, map), porQueNaoLevanta(cheio, nave(cheio), vaso)]).toEqual(['Há coisas em cima dele', null, 'Fica em cima de outro objeto'])
    expect(comObjetoNoGuindaste(cheio, 'v', 'leve'), 'o mestre não ergue').toBe(cheio)
    const dela = comObjetoNoGuindaste(cheio, 'v', 'leve', true)
    expect(dela.props.map((p) => p.id), 'e o vaso ficou').toEqual(['pesado', 'preso', 'longe', 'vaso'])
    expect([avisoDoQueSobe(cheio, leve), avisoDoQueSobe(map, leve), avisoDaCarga(dela, nave(dela)), avisoDaCarga(erguido, nave(erguido))]).toEqual([
      'O que estava em cima ficou no lugar: Vaso. Outra coisa deste mapa está ligada a ele, e espera ele voltar ao chão',
      null,
      'Embaixo fica uma sala secreta',
      null,
    ])
  })

  it('a queda tira a altura vezes o valor do veículo; desligada ou no chão, nada', () => {
    const com = (nivel: NivelDoVoo, queda?: { porCasa: number; desligado?: true }): number => danoDaQueda(nave(comVoo(campo('dirigivelPequeno', nivel), 'v', { queda })))
    expect([com('alto'), com('alto', { porCasa: 5 }), com('baixo', { porCasa: 5 }), com('pousado', { porCasa: 5 }), com('alto', { porCasa: 5, desligado: true })]).toEqual([0, 40, 15, 0, 0])
    const map = campo('dirigivelPequeno', 'alto')
    expect(comVoo(map, 'v', { queda: { porCasa: 5, desligado: true } }), 'a de fábrica não ocupa lugar no arquivo').toBe(map)
  })
})
