/**
 * PEDRISCO RALO (22/12/2026): um punhado de pedrinhas pousadas no chão, com o chão aparecendo entre elas. Como lê a 25%
 * de zoom: uma salpicada que some para um lado. Vai em pé de rocha e de parede, em beira de copa, em margem de estrada
 * e no vão de piso liso.
 *
 * Cada grão é um caco de cinco ou seis lados com três coisas só: o corpo num tom, a quina de luz em cima à esquerda e a
 * sombra curta embaixo à direita. O chanfro é raso: com o chanfro do tamanho do grão ele virava miçanga. Os tons são os
 * da `pedra-media`, para o punhado parecer lasca dela, e sem grão: o veio da ardósia nesse tamanho virava pedra azul. É
 * rente ao chão: a sombra é pintada aqui, o programa não faz outra.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, MaterialDaPeca } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA } from './_folha'
import { espalharPunhado } from './_punhado'
import { formaDaRocha } from './_rocha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.3
const RAIO = (CASAS * 56) / 2

/** Quantos grãos tem cada um dos oito, em quantos ninhos, até onde rolam (px) e quanto o leque abre. */
const PUNHADOS: readonly { readonly quantos: number; readonly ninhos: number; readonly alcance: number; readonly abre: number }[] = [
  { quantos: 40, ninhos: 5, alcance: 15, abre: 0.62 },
  { quantos: 20, ninhos: 3, alcance: 14, abre: 0.5 },
  { quantos: 34, ninhos: 4, alcance: 13, abre: 0.35 },
  { quantos: 8, ninhos: 3, alcance: 9, abre: 0.6 },
  { quantos: 46, ninhos: 6, alcance: 15, abre: 0.7 },
  { quantos: 16, ninhos: 3, alcance: 12, abre: 0.4 },
  { quantos: 30, ninhos: 4, alcance: 15, abre: 0.55 },
  { quantos: 11, ninhos: 3, alcance: 11, abre: 0.7 },
]

function pedrisco(id: string, nome: string, tons: readonly Rgb[], fundo: Rgb): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = fundo
    const sorte = sorteioDaPeca(c.semente, 6700)
    const { quantos, ninhos, alcance, abre } = PUNHADOS[c.semente % PUNHADOS.length]
    const co = Math.cos(c.giro)
    const si = Math.sin(c.giro)
    const graos = espalharPunhado({
      quantos,
      ninhos,
      alcance,
      semente: 6710 + c.semente,
      raioMenor: 1.05,
      raioMaior: 4.2,
      vao: 0.7,
      limite: RAIO * 0.98,
      // O lado cheio fica à esquerda do punhado e o leque abre para a direita; o giro leva os dois.
      lugar: (a, b): Ponto => {
        const u = (-0.5 + 1.1 * a) * RAIO
        const v = (b * 2 - 1) * RAIO * abre * (0.5 + 0.5 * a)
        return [u * co - v * si, u * si + v * co]
      },
    })
    for (const { x, y, raio, numero } of graos) {
      const lados = raio < 1.6 ? 4 : 5 + Math.floor(sorte(numero, 1) * 2)
      const defasagem = sorte(numero, 2) * VOLTA
      // Um lado mais comprido que o outro: caco, não bolinha.
      const comprido = 0.08 + 0.2 * sorte(numero, 3)
      const eixo = sorte(numero, 4) * VOLTA
      const forma = formaDaRocha({
        x,
        y,
        alto: 0,
        pende: [0, 0],
        lascas: [],
        canto: raio * 0.32,
        lados: Array.from({ length: lados }, (_, i) => {
          const rumo = defasagem + ((i + (sorte(numero * 9 + i, 5) - 0.5) * 0.55) / lados) * VOLTA
          return { rumo, beira: raio * (1 + comprido * Math.cos(2 * (rumo - eixo))) * 0.88, queda: 1 }
        }),
      })
      const material: MaterialDaPeca = { classe: 'liso', rgb: tons[Math.floor(sorte(numero, 6) * tons.length)] }
      cena.sombras.push({ forma, z: 1 + raio * 0.9, suave: 0.8 + raio * 0.12, forca: 0.3 })
      cena.partes.push(c.peca(forma, material, { bisel: Math.min(1.5, raio * 0.42), contorno: 0.16, tom: 0.92 + 0.16 * sorte(numero, 7), semente: numero + 1 }))
    }
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

const CINZA: readonly Rgb[] = ['#6e6a62', '#807d76', '#77756f', '#96928a', '#a5a196'].map(rgb)
const TORRAO: readonly Rgb[] = ['#6b5040', '#7c5f4a', '#8d6d54', '#a08064'].map(rgb)
const CREME: readonly Rgb[] = ['#a08b68', '#b19b75', '#bfab86', '#c9b797'].map(rgb)

export const carimbo = pedrisco('pedrisco-ralo', 'Pedrisco espalhado', CINZA, [0x45, 0x43, 0x40])
/** O mesmo punhado em torrão de terra e em pedrinha de praia. */
export const terra = pedrisco('pedrisco-ralo-terra', 'Torrões espalhados', TORRAO, [0x5a, 0x40, 0x34])
export const areia = pedrisco('pedrisco-ralo-areia', 'Pedrisco de areia', CREME, [0x6e, 0x5e, 0x44])

export const paleta: readonly Rgb[] = [...CINZA, ...TORRAO, ...CREME]
