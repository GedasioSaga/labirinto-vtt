/**
 * MOITA EM LEQUE DE FOLHAS (22/12/2026): a moita baixa de folhas em dedo que abrem de um a três centros, vista de cima. Vai na
 * mata, no jardim e na beira do caminho, entre a moita fechada e o capim. Como lê a 25% de zoom: uma, duas ou três estrelas
 * verdes tortas, com um leque claro em cima à esquerda de cada uma.
 *
 * São quatro andares de folha: a estrela funda, de folha comprida e desigual, duas rodas no meio e um leque claro só do
 * lado da luz. Cada andar escorrega um pouco para a luz, e a beira é a ponta das próprias folhas, com o chão entre elas.
 *
 * O que não serviu: quatro rodas inteiras de folhas iguais (lia como margarida) e a estrela sem miolo escuro por baixo (o
 * chão aparecia no meio da moita, entre os pés das folhas).
 *
 * O trio tem lado certo, e por isso é carimbo próprio: os oito desenhos dele são os oito rumos.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { discosNoLugar, folhasDaRoda, formaDoPerfil, perfil, porPerfil, quarto, type Centro, type Disco, type Escada, type Roda } from './_moitas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.3

const VERDE: Escada = ['#34643a', '#427442', '#50844a', '#629150', '#749e5d', '#87ad6b', '#a0c07e'].map(rgb)
const GARRAFA: Escada = ['#164231', '#194c38', '#215a42', '#2d6a4d', '#3c7a5a', '#508a69', '#679a7a'].map(rgb)
const AZULADA: Escada = ['#1f4f4d', '#28605c', '#35746d', '#47877f', '#5e998f', '#78aba1', '#94bdb3'].map(rgb)
const SECA: Escada = ['#4c3d30', '#5e4b38', '#715b42', '#876d4c', '#9c815b', '#b1976d', '#c4ae85'].map(rgb)

/** Fina no pé, mais larga perto da ponta, e a ponta redonda. */
const DEDO = perfil((t) => (t < 0.62 ? 0.3 + 0.7 * quarto(t / 0.62) : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))))

/** A estrela de baixo, as duas do meio e o leque claro de cima. */
const RODAS: readonly Roda[] = [
  { folhas: 11, comprimento: [0.4, 0.7], largura: 0.46, pe: 0.28, torta: 1.1, vira: 0.7, curva: 0.22, tom: 0.9 },
  { folhas: 9, comprimento: [0.4, 0.62], largura: 0.46, pe: 0.16, torta: 1.1, vira: 0.8, curva: 0.22, tom: 2.2 },
  { folhas: 6, comprimento: [0.36, 0.5], largura: 0.48, pe: 0.1, torta: 1, vira: 0.9, curva: 0.22, tom: 3.4 },
  { folhas: 5, comprimento: [0.3, 0.44], largura: 0.5, pe: 0.02, torta: 0.9, vira: 0.5, curva: 0.2, tom: 4.6, leque: 3.7 },
]
/** Quanto cada andar escorrega para a luz, em frações do raio. */
const ESCORREGA = [0, 0.04, 0.1, 0.12]

/** Os centros de cada desenho: de um, de dois e de três. */
const CENTROS: readonly (readonly Disco[])[] = [
  [[0.02, 0.02, 0.92]],
  [[-0.32, -0.16, 0.64], [0.34, 0.2, 0.6]],
  [[-0.46, 0.14, 0.48], [0.02, -0.12, 0.54], [0.48, 0.12, 0.48]],
  [[0, 0, 0.94]],
  [[-0.34, 0.14, 0.62], [0.32, -0.16, 0.62]],
  [[-0.4, -0.2, 0.52], [0.24, -0.26, 0.5], [0.02, 0.34, 0.56]],
  [[0.02, 0, 0.92]],
  [[-0.36, -0.06, 0.6], [0.32, 0.1, 0.64]],
]
/** O trio em mancha alongada, para a beira do caminho: três desenhos, cada um com a maior num lugar. */
const TRIOS: readonly (readonly Disco[])[] = [
  [[-0.58, 0.06, 0.4], [0, -0.06, 0.46], [0.56, 0.08, 0.4]],
  [[-0.54, -0.04, 0.45], [0.06, 0.1, 0.4], [0.58, -0.02, 0.38]],
  [[-0.6, 0.1, 0.37], [-0.08, 0, 0.42], [0.52, -0.06, 0.46]],
]

function porRoseta(c: ContextoDoCarimbo, cena: Cena, escada: Escada, centro: Centro, numero: number): void {
  cena.partes.push(c.peca(elipse(centro.x, centro.y, centro.raio * 0.36, centro.raio * 0.36), { classe: 'folha', rgb: escada[0] }, { bisel: 0, contorno: 0, suave: 2, semente: 7 + numero }))
  const sorte = sorteioDaPeca(c.semente, 7800 + numero)
  RODAS.forEach((roda, r) => {
    const puxa = ESCORREGA[r] * centro.raio
    const doAndar: Centro = { x: centro.x + LUZ_X * puxa, y: centro.y + LUZ_Y * puxa, raio: centro.raio }
    for (const { folha, tom, virada, semente } of folhasDaRoda(c.semente, 7900 + numero * 100 + r * 20, doAndar, roda, DEDO, c.giro + sorte(r, 1) * VOLTA)) {
      const k = tom + virada * 0.8
      if (r === 0) cena.sombras.push({ forma: formaDoPerfil(folha), z: 4, suave: 1.5, forca: 0.24 })
      porPerfil(c, cena, folha, tomDaEscada(escada, k), {
        dobra: 0.07,
        arco: 0.14,
        pe: r === 0 ? 0.4 : 0.32,
        atePe: 0.6,
        nervura: misturar(tomDaEscada(escada, k + 1.5), escada[6], 0.25),
        grossa: 0.6,
      }, { bisel: 1.4, contorno: 0.11, semente, projeta: { dist: 3 - r * 0.4, forca: 0.34, suave: 2 } })
    }
  })
}

function moita(id: string, nome: string, casas: number, escada: Escada, desenhos: readonly (readonly Disco[])[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura: 0.3,
    sombra: 'deitada',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      discosNoLugar(desenhos[c.semente % desenhos.length], c.giro, (casas * PX) / 2).forEach((centro, i) => porRoseta(c, cena, escada, centro, i))
    },
  })
}

export const carimbo = moita('moita-em-roseta', 'Moita em leque de folhas', CASAS, VERDE, CENTROS)
export const trio = moita('moita-em-roseta-trio', 'Moita em leque comprida', 2, VERDE, TRIOS)
export const garrafa = moita('moita-em-roseta-garrafa', 'Moita em leque verde-garrafa', CASAS, GARRAFA, CENTROS)
export const azulada = moita('moita-em-roseta-azulada', 'Moita em leque azulada', CASAS, AZULADA, CENTROS)
export const seca = moita('moita-em-roseta-seca', 'Moita em leque seca', CASAS, SECA, CENTROS)

export const paleta: readonly Rgb[] = [...VERDE, ...GARRAFA, ...AZULADA, ...SECA]
