/** AS PLANTAS DAS MEGAESTRUTURAS, cada uma no estado e na hora pedidos. Puras: a mesma semente faz sempre a mesma. */
import type { TipoDeMega } from '../../types/mapa/megaestruturas'
import { plantaDaBarragem } from './barragem'
import { plantaDoCastelo } from './casteloGigante'
import { plantaDoConves } from './conves'
import { noEstado } from './estado'
import type { FazerAPlanta, PedidoDaMega, PlantaDaMega } from './obra'
import { plantaDaTorre } from './torreFabrica'

const PLANTAS: Readonly<Record<TipoDeMega, FazerAPlanta>> = {
  torreFabrica: plantaDaTorre,
  barragem: plantaDaBarragem,
  casteloGigante: plantaDoCastelo,
  cidadeQueAnda: plantaDoConves,
}

export const plantaDaMega = (pedido: PedidoDaMega): PlantaDaMega => noEstado(PLANTAS[pedido.tipo](pedido), pedido)
