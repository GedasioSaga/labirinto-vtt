/**
 * ROCHA DE CAVERNA (29/12/2026, `docs/planos/subsolo/LISTA.md`): o bloco enrugado e baixo que se encosta um no outro para fazer a beira de
 * uma gruta, um monte ou o desmoronamento. Nas seis cores da rocha das peças do subsolo, para o carimbo e o objeto casarem.
 *
 * Como lê a 25% de zoom: um morro de pedra com dobras, claro no alto à esquerda e escuro embaixo à direita, e a pedrinha que caiu dele. É o
 * mesmo relevo das peças (`rochaEnrugada.ts`). Girar troca a pedra: são oito blocos, cada um com o contorno e as companheiras dele.
 */
import { rgb } from '../../texturas/ruido'
import { MATERIAIS } from '../../texturas/meioTermo/materiais'
import { sorteado } from '../../texturas/meioTermo/moveis/apoioDaLoja'
import { contornoDaPedra, morroDaRocha, pincelDaRocha, tonsDaPedra } from '../../texturas/meioTermo/moveis/apoioDoSubsolo'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { escuroDaRocha, girar } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 3
/** O raio do bloco grande, em px: com as companheiras, o monte enche as 3 casas. */
const GRANDE = 69

/** O material da peça de objeto que tem a mesma pedra. */
type Rocha = 'granito' | 'rochaParda' | 'rochaVulcanica' | 'gelo' | 'arenito' | 'rochaCristal'

const escadaDe = (rocha: Rocha): EscadaDaPedra => tonsDaPedra({ classe: 'pedra', rgb: rgb(MATERIAIS[rocha].tom) })

interface Morro {
  readonly forma: Forma
  readonly alto: number
  readonly saia: number
  readonly miudo: number
}

/** O bloco grande, uma ou duas pedras encostadas nele e as pedrinhas do pé, do fundo para a frente. */
function morrosDe({ giro, semente: s }: ContextoDoCarimbo): Morro[] {
  const sorte = (n: number): number => sorteado(s * 23 + n)
  const achatado = 0.74 + sorte(1) * 0.2
  const [rx, ry] = s % 3 === 2 ? [GRANDE * achatado, GRANDE] : [GRANDE, GRANDE * achatado]
  const forma = contornoDaPedra(0, 0, rx, ry, s * 11 + 1, 10, 3)
  /** O lugar encostado no bloco grande, no rumo `graus`, `fora` px para lá da beira dele. */
  const naBeira = (graus: number, fora: number): Ponto => {
    const [dx, dy] = girar(giro, [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)])
    let longe = 0
    while (longe < GRANDE && forma.d(dx * longe, dy * longe) < 0) longe += 1
    return [dx * (longe + fora), dy * (longe + fora)]
  }
  const pedra = (graus: number, fora: number, raio: number, n: number): Morro => {
    const [x, y] = naBeira(graus, fora)
    return { forma: contornoDaPedra(x, y, raio, raio * (0.78 + sorte(n) * 0.2), s * 11 + n, 8, raio * 0.07), alto: raio * 0.9, saia: raio * 0.8, miudo: Math.min(4, 30 / raio) }
  }
  const lado = 20 + sorte(3) * 50
  const companheiras = [pedra(lado, -5, 17 + sorte(4) * 6, 5), ...(s % 2 === 0 ? [pedra(lado + 150 + sorte(6) * 40, -4, 13 + sorte(7) * 5, 8)] : [])]
  const miudas = [0, 1, 2].map((i) => pedra(lado + 60 + i * 26 + sorte(10 + i) * 14, 4 + sorte(17 + i) * 6, 4 + sorte(14 + i) * 3, 20 + i))
  return [...miudas, { forma, alto: 62, saia: 46, miudo: 1.4 }, ...companheiras]
}

function rocha(id: string, nome: string, qual: Rocha): CarimboPintado {
  const escada = escadaDe(qual)
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    morrosDe(c).forEach(({ forma, alto, saia, miudo }, k) => {
      const pincel = pincelDaRocha(0, morroDaRocha(forma, alto, saia), { alto, escada, semente: c.semente * 9 + k, miudo })
      cena.sombras.push(contato(forma, 0.3))
      cena.partes.push(
        c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 0, contorno: 0.3, semente: 1 + k, textura: (_u, _v, x, y, _p, s) => pincel(x, y, s, 0, true), projeta: { dist: 5, forca: 0.24 } }),
      )
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1, sombra: 'deitada', montar })
}

export const carimbo = rocha('rocha-de-caverna', 'Rocha de caverna cinza', 'granito')
export const parda = rocha('rocha-de-caverna-parda', 'Rocha de caverna parda', 'rochaParda')
export const vulcanica = rocha('rocha-de-caverna-vulcanica', 'Rocha de caverna vulcânica', 'rochaVulcanica')
export const gelo = rocha('rocha-de-caverna-gelo', 'Rocha de caverna de gelo', 'gelo')
export const deserto = rocha('rocha-de-caverna-deserto', 'Rocha de caverna de deserto', 'arenito')
export const cristal = rocha('rocha-de-caverna-cristal', 'Rocha de caverna de cristal', 'rochaCristal')
