/** O QUE HÁ EMBAIXO DE QUEM POUSOU, DESCEU OU USOU O GANCHO (30/12/2026): quem pilota segue a tela dela, e o mestre lê o que ela não vê ali (`lib/veiculo/avisoDoPouso.ts`). */
import type { MapData } from '../types/map'
import { useToastStore } from './toastStore'

export function avisarOQueHaEmbaixo(map: MapData | null, tokenId: string, fez: 'pousou' | 'desceu' | 'ergueu um objeto' | 'soltou a carga', embaixo: string): void {
  const nome = map?.tokens.find((t) => t.id === tokenId)?.name.trim() ?? ''
  useToastStore.getState().push('info', `${nome === '' ? 'O veículo de um jogador' : nome} ${fez}. ${embaixo}. Só você lê este aviso.`)
}
