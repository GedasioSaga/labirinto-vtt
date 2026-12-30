/**
 * A PONTE DA CAVERNA QUE SAIU POR OUTRA FERRAMENTA: a conta é pura (`comAsPontesSeguidas`, em `regras/caverna/noMapa.ts`); aqui mora só o
 * aviso, dado uma vez, no passo que a tirou. No gesto da Caverna e no do Relevo quem diz é o cartão deles.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import { avisoDasCaidas } from '../../regras/caverna/noMapa'
import type { MapData } from '../../types/map'
import { useToastStore } from '../toastStore'

const ligacoesDe = (map: MapData) => (map.cavernas ?? []).flatMap((c) => (c.ligacoes ?? []).map((l) => ({ que: l.que, qual: `${pisoDe(c)}:${l.id}` })))

/** `pedido`: o mapa como o passo o deixou. `feito`: o mesmo, depois dos acertos. */
export function avisarPontesQueSairam(pedido: MapData, feito: MapData): void {
  if (pedido.cavernas === feito.cavernas) return
  const ficaram = new Set(ligacoesDe(feito).map((l) => l.qual))
  const aviso = avisoDasCaidas(ligacoesDe(pedido).filter((l) => !ficaram.has(l.qual)))
  if (aviso !== null) useToastStore.getState().push('info', aviso)
}
