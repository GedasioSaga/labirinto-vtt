/**
 * A PONTE DA CAVERNA E O QUE É DO RELEVO QUE SAÍRAM POR OUTRA FERRAMENTA: as contas são puras (`comAsPontesSeguidas`, em
 * `regras/caverna/noMapa.ts`, e `comORelevoSeguido`, em `regras/relevo/noMapa.ts`); aqui mora só o aviso, dado uma vez, no passo que os
 * tirou. No gesto da Caverna e no do Relevo quem diz é o cartão deles.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import { avisoDasCaidas } from '../../regras/caverna/noMapa'
import { avisoDoQueSaiuDoRelevo } from '../../regras/relevo/noMapa'
import type { MapData } from '../../types/map'
import { useToastStore } from '../toastStore'

const ligacoesDe = (map: MapData) => (map.cavernas ?? []).flatMap((c) => (c.ligacoes ?? []).map((l) => ({ que: l.que, qual: `${pisoDe(c)}:${l.id}` })))

/** `pedido`: o mapa como o passo o deixou. `feito`: o mesmo, depois dos acertos. */
export function avisarPontesQueSairam(pedido: MapData, feito: MapData): void {
  const doRelevo = avisoDoQueSaiuDoRelevo(pedido, feito)
  if (doRelevo !== null) useToastStore.getState().push('info', doRelevo)
  if (pedido.cavernas === feito.cavernas) return
  const ficaram = new Set(ligacoesDe(feito).map((l) => l.qual))
  const aviso = avisoDasCaidas(ligacoesDe(pedido).filter((l) => !ficaram.has(l.qual)))
  if (aviso !== null) useToastStore.getState().push('info', aviso)
}
