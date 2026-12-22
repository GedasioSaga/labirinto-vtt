import type { AlvoDaNevoa, EscopoDaNevoa, ResultadoDoReinicio } from '../../regras/nevoaDoGrupo'

export interface NevoaDaMesaProps {
  readonly quemFaltouRecebe: boolean
  readonly onQuemFaltouRecebe: (recebe: boolean) => void
  /** `null` = sala fechada. */
  readonly onReiniciar: (alvo: AlvoDaNevoa, escopo: EscopoDaNevoa) => ResultadoDoReinicio | null
}

/** Quem faltou e o reiniciar para todos, no pé do Grupo (22/12/2026, item 25). VAZIO até a frente E1 encher. */
export function NevoaDaMesa(_props: NevoaDaMesaProps) {
  return null
}
