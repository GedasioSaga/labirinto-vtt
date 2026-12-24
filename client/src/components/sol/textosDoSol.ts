import type { ModoDoSol, SombrasDoMapa } from '../../types/mapa/sombras'

/** Os três jeitos do sol, como a janela os mostra e o resumo os chama. */
export const MODOS_NA_TELA: readonly { valor: ModoDoSol; nome: string; sobre: string }[] = [
  { valor: 'hora', nome: 'Pela hora', sobre: 'De manhã a sombra cai para um lado; à tarde, para o outro, mais comprida; à noite fica curta e fraca. Com o calendário ligado, ela anda com o relógio.' },
  { valor: 'fixo', nome: 'Parado', sobre: 'A sombra fica sempre igual, em qualquer hora.' },
  { valor: 'nenhum', nome: 'Sem sol', sobre: 'Para cripta, caverna e porão: fica só o escuro no pé de cada coisa.' },
]

/** O sol da cena numa linha: "Pela hora, força 30%". */
export function resumoDoSol(sombras: SombrasDoMapa | undefined): string {
  if (sombras?.ligado !== true) return 'Sombra desligada nesta cena'
  const { modo, forca } = sombras.sol
  const nome = MODOS_NA_TELA.find((m) => m.valor === modo)?.nome ?? ''
  return modo === 'nenhum' ? nome : `${nome}, força ${Math.round(forca * 100)}%`
}
