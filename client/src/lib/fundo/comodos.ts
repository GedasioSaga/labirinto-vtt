/**
 * DE QUE CÔMODO É CADA QUARTO DE CASA (23/12/2026, item 27): dois quartos são do mesmo cômodo quando dá para ir de um ao outro
 * sem cruzar parede, porta nem janela. É o que faz o remendo de cada lado da parede copiar o piso do lado dele: a cor sozinha
 * não basta, porque perto de uma mesa escura a pedra passava por tábua. Pura.
 */
import type { Wall } from '../../types/map'
import type { GradeDeQuartos } from './quartosDeCasa'

type Reta = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** Em cada fileira de meios que a parede corta: o quarto logo antes do corte. `a` corre pelas fileiras, `b` atravessa. */
function paraCadaCorte(a1: number, b1: number, a2: number, b2: number, fileiras: number, ver: (fileira: number, antes: number) => void): void {
  if (a1 === a2) return
  const ultima = Math.min(fileiras - 1, Math.floor(Math.max(a1, a2) - 0.5))
  for (let fileira = Math.max(0, Math.ceil(Math.min(a1, a2) - 0.5)); fileira <= ultima; fileira += 1) {
    ver(fileira, Math.floor(b1 + ((b2 - b1) * (fileira + 0.5 - a1)) / (a2 - a1) - 0.5))
  }
}

/** O número do cômodo de cada quarto. */
export function comodosDosQuartos({ colunas, linhas, lado }: GradeDeQuartos, paredes: readonly Reta[]): Int32Array {
  const total = colunas * linhas
  /** 1 = há parede entre este quarto e o da direita, ou o de baixo. */
  const [aDireita, embaixo] = [new Uint8Array(total), new Uint8Array(total)]
  for (const parede of paredes) {
    const [x1, y1, x2, y2] = [parede.x1, parede.y1, parede.x2, parede.y2].map((v) => v / lado)
    paraCadaCorte(y1, x1, y2, x2, linhas, (linha, coluna) => {
      if (coluna >= 0 && coluna < colunas) aDireita[linha * colunas + coluna] = 1
    })
    paraCadaCorte(x1, y1, x2, y2, colunas, (coluna, linha) => {
      if (linha >= 0 && linha < linhas) embaixo[linha * colunas + coluna] = 1
    })
  }
  const comodos = new Int32Array(total).fill(-1)
  const frente: number[] = []
  let numero = 0
  const entrar = (quarto: number): void => {
    if (comodos[quarto] !== -1) return
    comodos[quarto] = numero
    frente.push(quarto)
  }
  for (let primeiro = 0; primeiro < total; primeiro += 1) {
    if (comodos[primeiro] !== -1) continue
    entrar(primeiro)
    for (let q = frente.pop(); q !== undefined; q = frente.pop()) {
      const coluna = q % colunas
      if (coluna > 0 && aDireita[q - 1] === 0) entrar(q - 1)
      if (coluna < colunas - 1 && aDireita[q] === 0) entrar(q + 1)
      if (q >= colunas && embaixo[q - colunas] === 0) entrar(q - colunas)
      if (q + colunas < total && embaixo[q] === 0) entrar(q + colunas)
    }
    numero += 1
  }
  return comodos
}
