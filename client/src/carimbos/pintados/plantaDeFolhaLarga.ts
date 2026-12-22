/**
 * PLANTA DE FOLHA LARGA (22/12/2026): a roseta de folhas grandes vista de cima, para encostar em pedra, tronco, parede e
 * margem, sozinha ou em três. Como lê a 25% de zoom: uma estrela torta de folhas largas, de miolo escuro, com as folhas
 * novas, menores e claras, por cima.
 *
 * Aqui o olho conta as folhas, e cada uma tem de ser uma folha: nervura clara no meio, risquinhos para os lados, uma metade
 * mais clara, o pé no escuro e a ponta caída (a que cai para a luz clareia, a outra escurece).
 *
 * O que não serviu: folha em losango (lia como estrela de papel) e as três rodas no mesmo centro (liam como flor). As de
 * dentro escorregam para a luz, e a mostarda é uma planta secando, de folha estreita e enrolada: com a folha larga e
 * certinha das verdes, ela lia como a flor vermelha do Natal pintada de amarelo.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { discosNoLugar, folhasDaRoda, formaDoPerfil, perfil, porPerfil, quarto, type Centro, type Disco, type Escada, type Perfil, type PinturaDoPerfil, type Roda } from './_moitas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.2
/** A altura (casas) que a sombra do sol usa. Com a da planta grande, o broto de meia casa parecia solto no ar. */
const ALTURA = 0.4
const ALTURA_DO_BROTO = 0.15

const VERDE: Escada = ['#355f43', '#3f6e4a', '#4d8052', '#5f9259', '#72a061', '#88ab70', '#9ab685'].map(rgb)
const PETROLEO: Escada = ['#174840', '#205c50', '#2e7060', '#3f8270', '#559481', '#70a894', '#8dbdab'].map(rgb)
const MOSTARDA: Escada = ['#6a5235', '#7d613c', '#907042', '#9a7946', '#9f8151', '#a58d68', '#ad9b7b'].map(rgb)

/** O pé curto, a base larga, a beira cheia até perto do fim e uma pontinha de goteira. */
const LANCA = perfil((t) => {
  if (t < 0.4) return t < 0.05 ? 0.1 : 0.1 + 0.9 * quarto((t - 0.05) / 0.35) ** 0.75
  const q = (t - 0.4) / 0.6
  return (1 - q ** 2.2) ** 0.62 * (1 - 0.55 * passoSuave(0.55, 0.95, q))
})
/** Comprida e estreita, da mesma largura até a metade. */
const ESPADA = perfil((t) => (t < 0.35 ? 0.62 + 0.38 * quarto(t / 0.35) : 1 - ((t - 0.35) / 0.65) ** 1.9))
/** Cinco dedos de cada lado, cortados até perto da nervura. */
const LOBOS_POR_LADO = 5
const RECORTADA = perfil((t) => {
  const envelope = t < 0.42 ? 0.3 + 0.7 * quarto(t / 0.42) : Math.max(0, Math.cos((((t - 0.42) / 0.58) * Math.PI) / 2)) ** 0.8
  const entre = t * LOBOS_POR_LADO - Math.floor(t * LOBOS_POR_LADO)
  const dedo = 1 - Math.abs(2 * entre - 1) ** 3
  return t < 0.06 ? 0.1 : envelope * (0.3 + 0.7 * dedo)
}, 0.75)

interface Jeito {
  readonly perfil: Perfil
  readonly rodas: readonly Roda[]
  readonly pintura: Pick<PinturaDoPerfil, 'grossa' | 'deLado'>
}

const DE_LANCA: Jeito = {
  perfil: LANCA,
  rodas: [
    { folhas: 7, comprimento: [0.66, 0.97], largura: 0.6, pe: 0.05, torta: 0.8, vira: 0.45, curva: 0.22, tom: 1.7 },
    { folhas: 4, comprimento: [0.46, 0.64], largura: 0.62, pe: 0.05, torta: 0.9, vira: 0.7, curva: 0.22, tom: 3.1 },
    { folhas: 3, comprimento: [0.26, 0.4], largura: 0.62, pe: 0.02, torta: 0.8, vira: 0.7, curva: 0.2, tom: 4.3 },
  ],
  pintura: { grossa: 0.95, deLado: { quantas: 7, corre: 0.8, forca: 0.1 } },
}
/** A que está secando: a mesma planta, de folha estreita, cada uma enrolada para um lado. */
const SECANDO: Jeito = { ...DE_LANCA, rodas: DE_LANCA.rodas.map((r) => ({ ...r, largura: r.largura * 0.76, curva: 0.46, vira: r.vira + 0.45 })) }
const DE_LOBOS: Jeito = {
  perfil: RECORTADA,
  rodas: [
    { folhas: 6, comprimento: [0.78, 0.94], largura: 0.62, pe: 0.06, torta: 0.5, vira: 0.3, curva: 0.12, tom: 1.5 },
    { folhas: 4, comprimento: [0.54, 0.68], largura: 0.64, pe: 0.05, torta: 0.5, vira: 0.5, curva: 0.12, tom: 3 },
    { folhas: 2, comprimento: [0.34, 0.42], largura: 0.6, pe: 0.02, torta: 0.5, vira: 0.6, curva: 0.1, tom: 4.4 },
  ],
  pintura: { grossa: 0.7, deLado: { quantas: LOBOS_POR_LADO, corre: 0.75, forca: 0.05 } },
}
const DE_ESPADA: Jeito = {
  perfil: ESPADA,
  rodas: [
    { folhas: 8, comprimento: [0.74, 0.97], largura: 0.23, pe: 0.05, torta: 0.8, vira: 0.35, curva: 0.3, tom: 1.7 },
    { folhas: 6, comprimento: [0.54, 0.74], largura: 0.26, pe: 0.05, torta: 0.8, vira: 0.5, curva: 0.28, tom: 3.1 },
    { folhas: 3, comprimento: [0.32, 0.46], largura: 0.3, pe: 0.02, torta: 0.7, vira: 0.6, curva: 0.2, tom: 4.4 },
  ],
  pintura: { grossa: 0.95 },
}
/** O broto: só as cinco de fora, ainda curtas, e duas novas. */
const BROTO: Jeito = {
  ...DE_LANCA,
  rodas: [
    { ...DE_LANCA.rodas[1], folhas: 5, comprimento: [0.66, 0.96], tom: 2.4 },
    { ...DE_LANCA.rodas[2], folhas: 2, comprimento: [0.4, 0.5] },
  ],
}

/** Quanto cada roda escorrega para a luz, em frações do raio. */
const ESCORREGA = [0, 0.05, 0.1]

function porPlanta(c: ContextoDoCarimbo, cena: Cena, escada: Escada, jeito: Jeito, centro: Centro, numero: number): void {
  const sorte = sorteioDaPeca(c.semente, 7600 + numero)
  jeito.rodas.forEach((roda, r) => {
    const puxa = ESCORREGA[r] * centro.raio
    const daRoda: Centro = { x: centro.x + LUZ_X * puxa, y: centro.y + LUZ_Y * puxa, raio: centro.raio }
    for (const { folha, tom, virada, semente } of folhasDaRoda(c.semente, 7700 + numero * 100 + r * 20, daRoda, roda, jeito.perfil, c.giro + sorte(r, 1) * VOLTA)) {
      const k = tom + virada * 0.8
      if (r === 0) cena.sombras.push({ forma: formaDoPerfil(folha), z: 5, suave: 1.6, forca: 0.24 })
      porPerfil(c, cena, folha, tomDaEscada(escada, k), {
        ...jeito.pintura,
        dobra: 0.13,
        arco: 0.2,
        pe: r === 0 ? 0.38 : 0.3,
        atePe: r === 0 ? 0.62 : 0.5,
        nervura: misturar(tomDaEscada(escada, k + 1.6), escada[6], 0.3),
      }, { bisel: 1.5, contorno: 0.12, semente, projeta: { dist: 3.4 - r * 0.5, forca: 0.36, suave: 2.4 } })
    }
  })
}

function planta(id: string, nome: string, casas: number, escada: Escada, jeito: Jeito, desenho: readonly Disco[], altura = ALTURA): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      discosNoLugar(desenho, c.giro, (casas * PX) / 2).forEach((centro, i) => porPlanta(c, cena, escada, jeito, centro, i))
    },
  })
}

const SOZINHA: readonly Disco[] = [[0, 0, 0.97]]
/** O grupo: a grande atrás e as duas menores na frente. */
const TRES: readonly Disco[] = [[-0.26, -0.24, 0.62], [0.44, -0.04, 0.5], [-0.08, 0.5, 0.44]]

export const carimbo = planta('planta-de-folha-larga', 'Planta de folha larga', CASAS, VERDE, DE_LANCA, SOZINHA)
export const recortada = planta('planta-de-folha-larga-recortada', 'Planta de folha recortada', CASAS, VERDE, DE_LOBOS, SOZINHA)
export const espada = planta('planta-de-folha-larga-espada', 'Planta de folha em espada', CASAS, VERDE, DE_ESPADA, SOZINHA)
export const broto = planta('planta-de-folha-larga-broto', 'Broto de folha larga', 0.5, VERDE, BROTO, SOZINHA, ALTURA_DO_BROTO)
export const trio = planta('planta-de-folha-larga-trio', 'Três plantas de folha larga', 1.9, VERDE, DE_LANCA, TRES)
export const petroleo = planta('planta-de-folha-larga-petroleo', 'Planta de folha larga na sombra', CASAS, PETROLEO, DE_LANCA, SOZINHA)
export const mostarda = planta('planta-de-folha-larga-mostarda', 'Planta de folha larga secando', CASAS, MOSTARDA, SECANDO, SOZINHA)

export const paleta: readonly Rgb[] = [...VERDE, ...PETROLEO, ...MOSTARDA]
