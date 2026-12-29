import { describe, expect, it } from 'vitest'
import { criarLuzesQueAndam } from '../../pixi/luzesQueAndam'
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
import { letreiroDoTipo, lugarDoLetreiro, lugarEsticado, lugarNaPeca, quebrarEmLinhas, tamanhoDaLetra } from './letreiros'
import { versoesDoMovel } from './versoes'

const GRADE = 50
/** A menor letra que ainda se lê no mapa. */
const LETRA_QUE_SE_LE_PX = 9
const placa = (campos: Partial<Prop> = {}): Prop => ({ ...criarMovel('placaDeRua', { x: 500, y: 500 }, GRADE, 'placa'), ...campos })
const rua = (props: Prop[]): MapData => ({ ...createEmptyMap('m', 'Esquina', 1000, 1000, GRADE), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 500, y: 650, size: 1, image: null }], props })
/** Até onde vai a luz da peça de cada lado, em meias pegadas (1 = a beira). */
function pontasDaLuz(prop: Prop): number[] {
  const luzes = criarLuzesQueAndam(() => 0)
  const clarao = luzes.colocar(prop, 0, false)?.children[0]?.children ?? []
  const pontas = [Math.min(...clarao.map((luz) => luz.x - luz.width / 2)), Math.max(...clarao.map((luz) => luz.x + luz.width / 2))].map((x) => (2 * x) / prop.width)
  luzes.destruir()
  return pontas
}
const dela = (mapa: MapData): MapData => filterMapForPlayer(mapa, 'p1', { p1: ['ana'] }, 700).map

describe('o nome na placa de rua, no letreiro luminoso, no radar e no visor da bancada (28 e 29/12/2026)', () => {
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

  it('em toda versão a letra cai em cima da chapa desenhada, sobe com ela na 3/4 em qualquer giro, cresce com a peça esticada, e o nome comprido quebra em duas linhas', () => {
    for (const tipo of ['placaDeRua', 'letreiroLuminoso', 'radarDeParede', 'bancadaDeRadio'] as const satisfies readonly TipoMobilia[]) {
      for (const [i, { id }] of (versoesDoMovel(tipo)?.opcoes ?? []).entries()) {
        const lugar = lugarDoLetreiro(tipo, i === 0 ? undefined : id)
        if (lugar === undefined) throw new Error(`${tipo}/${id} sem lugar para a letra`)
        const deFabrica = pegadaDeFabrica(tipo, i === 0 ? undefined : id, GRADE, 'frente', 'retangular')
        // De fábrica, com o dobro do comprimento e com o dobro da altura.
        for (const [vezesX, vezesY] of [[1, 1], [2, 1], [1, 2]]) {
          const pegada = { width: deFabrica.width * vezesX, height: deFabrica.height * vezesY }
          const agora = lugarEsticado(lugar, ((vezesX - 1) * deFabrica.width) / GRADE / 2, ((vezesY - 1) * deFabrica.height) / GRADE / 2)
          const chave = chaveDoMovel({ ...criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'p'), ...pegada, mobiliaVersao: i === 0 ? undefined : id }, 1, 1)
          if (chave === null) throw new Error(`${tipo}/${id} sem desenho`)
          const cena = montarCena({ ...chave.desenho, giro: 0 })
          const perfil = perfilDoTresQuartos(tipo, chave.desenho.lado)
          for (const [cx, cy] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
            const [u, v] = [cx * agora.largura, cy * agora.altura]
            const x = agora.x + u * Math.cos(agora.giro) - v * Math.sin(agora.giro)
            const y = agora.y + u * Math.sin(agora.giro) + v * Math.cos(agora.giro)
            const onde = `${tipo}/${id} ${vezesX}x${vezesY}`
            expect(Math.abs(x) <= pegada.width / GRADE / 2 && Math.abs(y) <= pegada.height / GRADE / 2, `${onde} na pegada`).toBe(true)
            expect(Math.abs(subidaDoPontoNaTresQuartos(cena, perfil, x * G, y * G) / G - agora.alto), `${onde}: a chapa em (${cx}, ${cy})`).toBeLessThan(0.06)
          }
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
    // No zoom 100% o texto mais comprido que o campo do radar e o da bancada aceitam ainda se lê.
    for (const tipo of ['radarDeParede', 'bancadaDeRadio'] as const) {
      const { letras, lugares } = letreiroDoTipo(tipo) ?? { letras: 0, lugares: {} }
      for (const [versao, { largura, altura }] of Object.entries(lugares)) {
        expect(tamanhoDaLetra(['x'.repeat(letras)], largura / altura) * altura * GRADE, `${tipo}/${versao}: px da letra`).toBeGreaterThanOrEqual(LETRA_QUE_SE_LE_PX)
      }
    }
    // Esticados no comprimento, o letreiro e o freezer acendem de ponta a ponta, como de fábrica.
    for (const tipo of ['letreiroLuminoso', 'freezerHorizontal'] as const) {
      const deFabrica = criarMovel(tipo, { x: 0, y: 0 }, GRADE, 'l')
      const [antes, depois] = [deFabrica, { ...deFabrica, width: deFabrica.width * 2 }].map(pontasDaLuz)
      for (const [k, ponta] of antes.entries()) expect(depois[k], `${tipo}: a ponta ${k}`).toBeCloseTo(ponta)
    }
    const { largura, altura } = lugarDoLetreiro('placaDeRua', undefined) ?? { largura: 1, altura: 1 }
    expect(quebrarEmLinhas('Rua das Palmeiras', largura / altura)).toBe('Rua das\nPalmeiras')
    expect(quebrarEmLinhas('Rua Um', largura / altura)).toBe('Rua Um')
    expect(letreiroDoTipo('letreiroDeNeon'), 'o néon do Cassino segue como era').toBeUndefined()
  })
})
