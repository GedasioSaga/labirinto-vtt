/**
 * O GESTO DE CADA FORMA DO TRAÇO: o pincel e o à mão seguem o dedo, o retângulo e o círculo vão de canto a canto (o Shift iguala os lados) e o
 * polígono põe um canto por clique. Não sabe de qual ferramenta é nem desenha nada: recebe pontos em quadrados do mapa e devolve a área. A
 * ferramenta desenha a prévia (`previa`, `cantos`) e decide o que a área vira. O seletor é `components/formaDoTraco`.
 */
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { areaDoTraco, PONTOS_DO_POLIGONO, type AreaDoTraco, type FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'

/** De quanto em quanto, em quadrados, o traço guarda um ponto. */
const PASSO_DA_MAO = 0.2

export interface GestoDaForma {
  /** Há traço no dedo, ou polígono aberto? */
  aberto: () => boolean
  comecar: (p: Ponto) => void
  mover: (p: Ponto, iguala: boolean) => void
  /** Sem botão: a linha do polígono aberto acompanha o mouse. */
  pairar: (p: Ponto) => void
  /** A área que nasceu; `null` = o polígono continua aberto, ou o gesto foi pequeno demais (`aberto` diz qual). */
  soltar: () => AreaDoTraco | null
  /** O que nasceria se ele soltasse agora. */
  previa: () => AreaDoTraco | null
  /** O polígono aberto: os cantos já postos, com o do dedo por último. Vazio nas outras formas. */
  cantos: () => readonly Ponto[]
  /** Quantos cantos o polígono já tem. */
  quantosCantos: () => number
  tirarUltimo: () => void
  /** Enter, ou dois cliques: fecha o polígono. `null` = faltam cantos. */
  fechar: () => AreaDoTraco | null
  cancelar: () => void
}

/** `perto`: a que distância do primeiro canto, em quadrados, o clique fecha o polígono. */
export function criarGestoDaForma({ forma, tamanho, perto }: { readonly forma: () => FormaDoTraco; readonly tamanho: () => number; readonly perto: () => number }): GestoDaForma {
  let pontos: Ponto[] = []
  let quinas: Ponto[] = []
  let dedo: Ponto | null = null
  let iguala = false
  let qual: FormaDoTraco = 'pincel'

  function limpar(): void {
    pontos = []
    quinas = []
    dedo = null
    iguala = false
  }
  const area = (p: readonly Ponto[]): AreaDoTraco | null => areaDoTraco(qual, p, { tamanho: tamanho(), iguala })

  function fechar(): AreaDoTraco | null {
    const feita = area(quinas)
    limpar()
    return feita
  }

  return {
    aberto: () => pontos.length > 0 || quinas.length > 0,
    comecar(p) {
      // A forma vale do primeiro ponto até o fim: trocar no meio desiste do traço, e quem troca é a ferramenta.
      if (quinas.length === 0) qual = forma()
      dedo = p
      if (qual !== 'poligono') pontos = [p]
    },
    mover(p, igual) {
      iguala = igual
      dedo = p
      if (qual === 'poligono' || pontos.length === 0) return
      if (qual === 'retangulo' || qual === 'circulo') pontos = [pontos[0], p]
      else {
        const ultimo = pontos[pontos.length - 1]
        if (comprimento(p[0] - ultimo[0], p[1] - ultimo[1]) >= PASSO_DA_MAO) pontos.push(p)
      }
    },
    pairar(p) {
      if (quinas.length > 0) dedo = p
    },
    soltar() {
      if (qual !== 'poligono') {
        const feita = pontos.length === 0 ? null : area(pontos)
        limpar()
        return feita
      }
      if (dedo === null) return null
      const [x, y] = dedo
      const noPrimeiro = quinas.length >= PONTOS_DO_POLIGONO && comprimento(quinas[0][0] - x, quinas[0][1] - y) <= perto()
      if (noPrimeiro) return fechar()
      quinas = [...quinas, dedo]
      return null
    },
    previa: () => (qual === 'poligono' ? (quinas.length === 0 || dedo === null ? null : area([...quinas, dedo])) : pontos.length === 0 ? null : area(pontos)),
    cantos: () => (quinas.length === 0 || dedo === null ? quinas : [...quinas, dedo]),
    quantosCantos: () => quinas.length,
    tirarUltimo() {
      quinas = quinas.slice(0, -1)
    },
    fechar,
    cancelar: limpar,
  }
}
