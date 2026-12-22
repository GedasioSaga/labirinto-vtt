export interface PuxarTelaProps {
  salaAberta: boolean
  /** `null` = a sala não está aberta. `emOutraCena`: os nomes de quem não foi puxado. */
  onPuxar: (x: number, y: number, casas?: number) => { puxados: number; emOutraCena: string[] } | null
}

/** Escolher o ponto para onde puxar a tela de todos (22/12/2026, item 36). VAZIO até a frente H1 encher. */
export function PuxarTela(_props: PuxarTelaProps) {
  return null
}
