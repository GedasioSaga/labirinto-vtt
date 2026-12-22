import type { AlvoDaNevoa } from '../../regras/nevoaDoGrupo'
import type { NevoaDaMesaProps } from './NevoaDaMesa'

export interface ReiniciarNevoaProps {
  readonly alvo: AlvoDaNevoa
  readonly quem: string
  readonly onReiniciar: NevoaDaMesaProps['onReiniciar']
}

/** Reiniciar a névoa de um jogador, na aba Visão dele (22/12/2026, item 25). VAZIO até a frente E1 encher. */
export function ReiniciarNevoa(_props: ReiniciarNevoaProps) {
  return null
}
