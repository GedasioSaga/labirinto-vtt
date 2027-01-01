/**
 * A MESMA CURVA NOS DOIS LADOS: a rua do mapa e a do Construtor passam pelos mesmos pontos, mas cada uma faz a curva de um jeito, e no
 * meio de um trecho comprido elas se afastam quase uma casa. Aqui entram os pontos que faltam para uma seguir a outra: sem eles a casa
 * encostada na rua ficaria em cima dela. Puro.
 */
import { comprimento, pontoMaisPerto, type Ponto } from '../cidade/contas'
import { pontoCurto } from './indice'

/** Até quanto as duas podem se afastar, em casas: menos do que o olho vê. */
const TOLERANCIA = 0.08
const VEZES = 4
/** As duas curvas passam pelos pontos dados: a diferença é só a do arredondamento. */
const NO_PONTO = 0.05

/** Os pontos `p` e mais os que faltam para `desenhar` dar a linha `alvo`, que passa por todos eles na mesma ordem. */
export function pontosQueSeguem(p: readonly Ponto[], alvo: readonly Ponto[], desenhar: (p: readonly Ponto[]) => readonly Ponto[]): readonly Ponto[] {
  let pontos = p
  for (let vez = 0; vez < VEZES; vez += 1) {
    const linha = desenhar(pontos)
    const novos: Ponto[] = [pontos[0]]
    let daqui = 0
    for (let i = 1; i < pontos.length; i += 1) {
      const ate = i === pontos.length - 1 ? alvo.length - 1 : indiceDoPonto(alvo, pontos[i], daqui + 1)
      let pior: { readonly d: number; readonly k: number } = { d: TOLERANCIA, k: -1 }
      for (let k = daqui + 1; k < ate; k += 1) {
        const { d } = pontoMaisPerto(linha, alvo[k][0], alvo[k][1])
        if (d > pior.d) pior = { d, k }
      }
      if (pior.k >= 0) novos.push(pontoCurto(alvo[pior.k]))
      novos.push(pontos[i])
      daqui = ate
    }
    if (novos.length === pontos.length) return pontos
    pontos = novos
  }
  return pontos
}

/** O primeiro lugar da linha, de `k` em diante, que está em cima do ponto; nenhum está: o mais perto. */
function indiceDoPonto(linha: readonly Ponto[], [x, y]: Ponto, k: number): number {
  let melhor = { d: Infinity, k: Math.min(k, linha.length - 1) }
  for (let i = k; i < linha.length; i += 1) {
    const d = comprimento(linha[i][0] - x, linha[i][1] - y)
    if (d < NO_PONTO) return i
    if (d < melhor.d) melhor = { d, k: i }
  }
  return melhor.k
}
