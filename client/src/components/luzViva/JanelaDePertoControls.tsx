export interface JanelaDePertoControlsProps {
  /** `Wall.janelaDePerto`, em casas; `undefined` = vê de qualquer distância. */
  casas: number | undefined
  /** `arrastando`: veio do deslizante (o arrasto inteiro é um Ctrl+Z). */
  onChange: (casas: number | undefined, arrastando: boolean) => void
}

/** "Só de perto": até quantas casas a janela deixa ver (22/12/2026, item 13). VAZIO até a frente A2 encher. */
export function JanelaDePertoControls(_props: JanelaDePertoControlsProps) {
  return null
}
