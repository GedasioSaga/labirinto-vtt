/**
 * Os setters do PRÉDIO (Cidade viva, A0; dado em `types/mapa/predios.ts`). Puros, no molde dos vizinhos desta pasta:
 * o mesmo estado devolve o mesmo `map`, para o Ctrl+Z não gravar passo vazio (quem empilha o desfazer é a store).
 */

import type { MapData, RoomMeta } from '../../types/map'
import type { EfeitosDosPredios, PredioDaSala } from '../../types/mapa/predios'

function mesmoPredio(a: PredioDaSala, b: PredioDaSala): boolean {
  return a.andares === b.andares && a.jeito === b.jeito && a.material === b.material && a.corDaParede === b.corDaParede && a.alturaDoAndar === b.alturaDoAndar && a.placa === b.placa
}

/** O prédio só com os campos que têm valor (o opcional ausente não vira chave com `undefined`). */
function predioLimpo(p: PredioDaSala): PredioDaSala {
  return {
    andares: p.andares,
    jeito: p.jeito,
    ...(p.material === undefined ? {} : { material: p.material }),
    ...(p.corDaParede === undefined ? {} : { corDaParede: p.corDaParede }),
    ...(p.alturaDoAndar === undefined ? {} : { alturaDoAndar: p.alturaDoAndar }),
    ...(p.placa === undefined ? {} : { placa: p.placa }),
  }
}

/**
 * O PRÉDIO DA SALA (`RoomMeta.predio`). Ligar o prédio liga o teto junto (decisão 1 da PARTE-1) e, como o
 * `setRoomRoof`, desliga o Cômodo (os dois nunca ficam juntos). `null` tira o prédio e deixa o teto como está.
 * Região comum ou id que não existe devolvem o mesmo `map`.
 */
export function definirPredioDaSala(map: MapData, id: string, predio: PredioDaSala | null): MapData {
  const region = map.regions.find((r) => r.id === id)
  if (region?.room === undefined) return map
  const { predio: antes, ...semPredio } = region.room
  let room: RoomMeta
  if (predio === null) {
    if (antes === undefined) return map
    room = semPredio
  } else {
    if (antes !== undefined && mesmoPredio(antes, predio) && region.room.roof === true) return map
    const semComodo = semPredio.comodo !== undefined ? { comodo: false } : {}
    room = { ...semPredio, roof: true, ...semComodo, predio: predioLimpo(predio) }
  }
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room } : r)) }
}

/**
 * OS EFEITOS DOS PRÉDIOS da cena (`MapData.predios`, página Cena). `null` ou sem nenhum efeito TIRA a chave (ausente =
 * os padrões de `EFEITOS_DOS_PREDIOS_PADRAO`); os mesmos efeitos devolvem o mesmo `map`.
 */
export function definirEfeitosDosPredios(map: MapData, efeitos: EfeitosDosPredios | null): MapData {
  const { predios: antes, ...semEfeitos } = map
  if (efeitos === null || Object.keys(efeitos).length === 0) return antes === undefined ? map : semEfeitos
  if (antes !== undefined && JSON.stringify(antes) === JSON.stringify(efeitos)) return map
  return { ...map, predios: efeitos }
}
