import type { TelaPuxada } from './conexao/despachoDaMesaAoVivo'
import type { EspelhoDaCamera } from './espelhoDaCamera'
import type { FocarNoPonto } from './pagina/usarMenusNotasECaminho'

export interface AvisoDaPuxadaProps {
  puxada: TelaPuxada | undefined
  grid: number
  /** De onde sai a câmera de antes da puxada, para o "Voltar". */
  espelho: EspelhoDaCamera
  /** Andar de memória aberto: a puxada é do mapa ao vivo, então ele fecha. */
  floorTab: string | null
  onLargarAndar: () => void
  onIr: FocarNoPonto
}

/** "O mestre levou sua tela", com o Voltar (22/12/2026, item 36). VAZIO até a frente H1 encher. */
export function AvisoDaPuxada(_props: AvisoDaPuxadaProps) {
  return null
}
