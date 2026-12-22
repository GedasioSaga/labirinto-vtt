import type { AlvoDaAltura } from '../../stores/mapa/fatiaDasSombras'

export interface AlturaDaSombraProps {
  readonly alvo: AlvoDaAltura
  /** O campo da peça; `undefined` = a altura do tipo. */
  readonly valor: number | undefined
  /** A altura que o tipo dá, em casas (`regras/sombra/alturas.ts`). */
  readonly doTipo: number
  readonly travado?: boolean
}

/** A altura que estica a sombra do objeto, do carimbo ou da parede (22/12/2026, item 3). VAZIO até a frente A1 encher. */
export function AlturaDaSombra(_props: AlturaDaSombraProps) {
  return null
}
