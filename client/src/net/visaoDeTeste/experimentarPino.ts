/** EXPERIMENTAR UMA FRASE DO PINO com a sala fechada: abre a Visão de jogador com uma ficha e, com ela dentro, roda a frase pela ponte de teste. */
import type { ControladorDaVisao } from './visaoDeTeste'

type Visao = Pick<ControladorDaVisao, 'estado' | 'assinar' | 'abrir' | 'mostrar' | 'ponte'>

/** `tokenId` só vale com a janela fechada: aberta, segue a ficha que o mestre escolheu nela. */
export function experimentarPino(visao: Visao, pinId: string, frase: string, tokenId: string): void {
  let pronto = false
  const conferir = (): void => {
    const { aberta, jogadores } = visao.estado()
    if (pronto || (aberta && jogadores.length === 0)) return
    pronto = true
    // Fora do aviso da ponte: ela ainda está mandando a entrada do jogador.
    setTimeout(() => {
      parar()
      if (aberta) visao.ponte()?.mandarNoPino(pinId, frase)
    }, 0)
  }
  const parar = visao.assinar(conferir)
  if (visao.estado().aberta) visao.mostrar()
  else visao.abrir(tokenId)
  conferir()
}
