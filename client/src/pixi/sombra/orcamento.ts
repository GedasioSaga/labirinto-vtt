/**
 * QUANTO DO QUADRO A SOMBRA PODE GASTAR (24/12/2026): uma parte dele, e não um tanto fixo de ms. Com a tela lisa dá no
 * mesmo (30% de 16,7 ms = 5 ms). Enquanto um mapa pesado abre, cada quadro leva de 50 a 90 ms por conta de outras coisas
 * (as texturas, as bordas), e com 5 ms em cada um a sombra era a última a chegar. O teto é baixo porque esses quadros já
 * estão no limite: a sombra não pode ser o que os transforma numa travada.
 */
const MINIMO_MS = 5
const MAXIMO_MS = 12
const PARTE_DO_QUADRO = 0.3

/** `pintar` recebe os ms deste quadro e devolve `true` se ficou coisa para o próximo; quem chama recebe o mesmo. */
export type GastoDaSombra = (pintar: (orcamentoMs: number) => boolean) => boolean

export function criarGastoDaSombra(agora: () => number = () => performance.now()): GastoDaSombra {
  /** O quadro de antes, só se a pintura vem dele: depois de uma pausa o intervalo não diz nada. */
  let doAnterior: number | null = null
  return (pintar) => {
    const inicio = agora()
    const quadro = doAnterior === null ? 0 : inicio - doAnterior
    const faltou = pintar(Math.min(MAXIMO_MS, Math.max(MINIMO_MS, quadro * PARTE_DO_QUADRO)))
    doAnterior = faltou ? inicio : null
    return faltou
  }
}
