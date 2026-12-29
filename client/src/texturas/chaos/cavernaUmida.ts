/**
 * CAVERNA ÚMIDA (29/12/2026, `docs/planos/subsolo/LISTA.md`): a pedra da caverna lisa onde a água escorre. Como lê a 25% de zoom: pedra
 * escura com manchas molhadas de beira macia; na forma com musgo, almofadas verdes que nascem em volta delas.
 *
 * Molhar escurece a pedra e puxa a cor dela para o frio; a lâmina de água parada no fundo da mancha é lisa e devolve um claro fino do lado
 * de lá, longe da luz. O musgo são montinhos apertados, claros em cima à esquerda, nas beiras da água, e ralos no seco.
 */
import { empacotar, fbm, hash, luz, misturar, passoSuave, rgb, vizinhos, type Rgb } from '../ruido'
import { ESVERDEADA, lisa, VIDA_DA_PEDRA, type Pedra } from './cavernaLisa'
import { formaDaPeca, type CorDoChao } from './_pisosGastos'

const PEDRA_MOLHADA: Rgb = rgb('#3f4a4c')
const LAMINA: Rgb = rgb('#4d5f64')
const REFLEXO: Rgb = rgb('#93a7a9')
const MUSGO_FUNDO: Rgb = rgb('#3f4d30')
const MUSGO: Rgb = rgb('#596b3f')
const MUSGO_CLARO: Rgb = rgb('#7d8c55')
/** Os montinhos de musgo por lado do ladrilho. */
const MONTINHOS = 150

/** O quanto o chão está molhado no ponto: sobe devagar na beira e passa de 0,5 onde a água empoça. */
const agua = (u: number, v: number, semente: number): number => passoSuave(0.02, 0.4, fbm(u, v, 4, 3, semente))

/** O montinho de musgo que cobre o ponto, com a luz dele. */
function montinho(u: number, v: number, semente: number): Rgb {
  let perto = Infinity
  let [qual, lx, ly] = [0, 0, 0]
  vizinhos(u, v, MONTINHOS, semente, 0.4, ({ dx, dy, ix, iy }) => {
    const longe = Math.hypot(dx, dy)
    if (longe >= perto) return
    perto = longe
    qual = hash(ix, iy, semente + 2)
    lx = dx
    ly = dy
  })
  const tom = qual < 0.5 ? misturar(MUSGO_FUNDO, MUSGO, qual * 2) : misturar(MUSGO, MUSGO_CLARO, (qual - 0.5) * 1.3)
  return luz(tom, -(lx + ly) * 0.22 - passoSuave(0.45, 0.8, perto) * 0.2)
}

function umida(pedra: Pedra, comMusgo: boolean): CorDoChao {
  const chao = lisa(pedra)
  const semente = pedra.semente + 70
  return (u, v) => {
    const cor = chao(u, v)
    const molhado = agua(u, v, semente)
    let c: Rgb = [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
    c = misturar(c, PEDRA_MOLHADA, passoSuave(0.02, 0.5, molhado) * 0.62)
    const empocada = passoSuave(0.6, 0.74, molhado)
    if (empocada > 0) {
      // O claro da água é da beira de baixo à direita: ali a mancha acaba quando se anda para longe da luz.
      const acaba = molhado - agua(u + 0.006, v + 0.006, semente)
      c = misturar(c, LAMINA, empocada * 0.8)
      c = misturar(c, REFLEXO, passoSuave(0.02, 0.12, acaba) * empocada * 0.55)
    }
    if (!comMusgo) return empacotar(c)
    // O musgo gosta da beira: nem dentro da água, nem longe dela.
    const naBeira = passoSuave(0.02, 0.24, molhado) * passoSuave(0.72, 0.5, molhado)
    const tufos = fbm(u, v, 14, 3, semente + 30) + fbm(u, v, 60, 2, semente + 40) * 0.5
    const verde = passoSuave(0.14, 0.3, tufos + naBeira * 0.34 - 0.06)
    if (verde <= 0) return empacotar(c)
    // A sombra do tapete no chão, na beira dele, e o tapete por cima.
    return empacotar(misturar(luz(c, -verde * (1 - verde) * 0.9), montinho(u, v, semente + 50), passoSuave(0.3, 0.7, verde) * 0.86))
  }
}

const NOME = 'Caverna úmida'
const GRUPO = 'caverna-umida'
const PEDRA: Pedra = { ...ESVERDEADA, semente: 7704, trincada: 0.04 }
const VIDA = { ...VIDA_DA_PEDRA, tom: [-2, 2, 1], meio: PEDRA.base } as const

export const textura = formaDaPeca(GRUPO, NOME, 'caverna-umida', 'Molhada', umida(PEDRA, false), VIDA)
export const comMusgo = formaDaPeca(GRUPO, NOME, 'caverna-umida-musgo', 'Com musgo', umida(PEDRA, true), VIDA)
