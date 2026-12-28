import { describe, expect, it } from 'vitest'
import { chaveDoMovel } from '../../pixi/moveis/chaveDoMovel'
import { montarCena } from '../../texturas/meioTermo/moveis'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { perfilDoTresQuartos, subidaDoPontoNaTresQuartos } from '../../texturas/meioTermo/moveis/tresQuartos'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { usaCampoDoFormato8 } from '../doMapFile/formato8'
import { pegadaDeFabrica } from '../doMobilia/tamanhoDaVersao'
import { comAparenciaDoMovel, propMobiliaFromFile } from '../doMobilia/mudancasDoMovel'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap } from '../mapFactory'
import { criarMovel } from '../mobilia'
import { letreiroDoTipo, lugarDoLetreiro, lugarNaPeca, quebrarEmLinhas } from './letreiros'
import { versoesDoMovel } from './versoes'

const GRADE = 50
const placa = (campos: Partial<Prop> = {}): Prop => ({ ...criarMovel('placaDeRua', { x: 500, y: 500 }, GRADE, 'placa'), ...campos })
const rua = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Esquina', 1000, 1000, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 500, y: 650, size: 1, image: null }], props })
const dela = (mapa: MapData): MapData => filterMapForPlayer(mapa, 'p1', { p1: ['ana'] }, 700).map

describe('o nome na placa de rua e no letreiro luminoso (28/12/2026)', () => {
  it('é limpo em 32 letras, abre igual do disco e chega à jogadora; vazio tira o campo, e a placa Oculta não deixa o nome em lugar nenhum', () => {
    const escrita = comAparenciaDoMovel(placa(), { luminoso: { texto: 'Rua das\nPalmeiras' } })
    expect(escrita.luminoso).toEqual({ texto: 'Rua das Palmeiras' })
    expect(comAparenciaDoMovel(placa(), { luminoso: { texto: 'x'.repeat(90) } }).luminoso).toEqual({ texto: 'x'.repeat(32) })
    expect(propMobiliaFromFile(escrita), 'do disco').toBe(escrita)
    expect([placa(), escrita].map((prop) => usaCampoDoFormato8(rua([prop])))).toEqual([false, true])

    expect(dela(rua([escrita])).props[0]).toMatchObject({ mobilia: 'placaDeRua', luminoso: { texto: 'Rua das Palmeiras' } })
    expect(JSON.stringify(dela(rua([{ ...escrita, secret: true }])))).not.toContain('Palmeiras')

    for (const vazio of ['', '   ']) expect(comAparenciaDoMovel(escrita, { luminoso: { texto: vazio } }), 'apagado').not.toHaveProperty('luminoso')
    expect(comAparenciaDoMovel(criarMovel('letreiroLuminoso', { x: 0, y: 0 }, GRADE, 'l'), { luminoso: { texto: 'Farmácia' } }).luminoso).toEqual({ texto: 'Farmácia' })
  })

  it('em toda versão a letra cai em cima da chapa desenhada, sobe com ela na 3/4 em qualquer giro, e o nome comprido quebra em duas linhas', () => {
    for (const tipo of ['placaDeRua', 'letreiroLuminoso'] as const satisfies readonly TipoMobilia[]) {
      for (const [i, { id }] of (versoesDoMovel(tipo)?.opcoes ?? []).entries()) {
        const lugar = lugarDoLetreiro(tipo, i === 0 ? undefined : id)
        if (lugar === undefined) throw new Error(`${tipo}/${id} sem lugar para a letra`)
        const pegada = pegadaDeFabrica(tipo, i === 0 ? undefined : id, GRADE, 'frente', 'retangular')
        const chave = chaveDoMovel({ ...criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'p'), ...pegada, mobiliaVersao: i === 0 ? undefined : id }, 1, 1)
        if (chave === null) throw new Error(`${tipo}/${id} sem desenho`)
        const cena = montarCena({ ...chave.desenho, giro: 0 })
        const perfil = perfilDoTresQuartos(tipo, chave.desenho.lado)
        for (const [cx, cy] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
          const [u, v] = [cx * lugar.largura, cy * lugar.altura]
          const x = lugar.x + u * Math.cos(lugar.giro) - v * Math.sin(lugar.giro)
          const y = lugar.y + u * Math.sin(lugar.giro) + v * Math.cos(lugar.giro)
          expect(Math.abs(x) <= pegada.width / GRADE / 2 && Math.abs(y) <= pegada.height / GRADE / 2, `${tipo}/${id} na pegada`).toBe(true)
          expect(Math.abs(subidaDoPontoNaTresQuartos(cena, perfil, x * G, y * G) / G - lugar.alto), `${tipo}/${id}: a chapa em (${cx}, ${cy})`).toBeLessThan(0.06)
        }
        for (const giro of [0, 90, 180, 270]) {
          const [deitada, emPe] = [0, lugar.alto].map((alto) => lugarNaPeca([lugar.x, lugar.y, alto], GRADE, GRADE, giro))
          const a = (giro * Math.PI) / 180
          const [dx, dy] = [emPe.x - deitada.x, emPe.y - deitada.y]
          expect(dx * Math.cos(a) - dy * Math.sin(a), `${tipo}/${id} a ${giro}: não anda de lado`).toBeCloseTo(0)
          expect(dx * Math.sin(a) + dy * Math.cos(a), `${tipo}/${id} a ${giro}: só sobe`).toBeCloseTo(-lugar.alto * GRADE)
        }
      }
    }
    const { largura, altura } = lugarDoLetreiro('placaDeRua', undefined) ?? { largura: 1, altura: 1 }
    expect(quebrarEmLinhas('Rua das Palmeiras', largura / altura)).toBe('Rua das\nPalmeiras')
    expect(quebrarEmLinhas('Rua Um', largura / altura)).toBe('Rua Um')
    expect(letreiroDoTipo('letreiroDeNeon'), 'o néon do Cassino segue como era').toBeUndefined()
  })
})
