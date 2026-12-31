/** AS SEIS PLANTAS DO FROSTPUNK (31/12/2026), cada uma no estado, na hora, com a neve e o calor pedidos. Puras: a mesma semente faz sempre a mesma. */
import type { TipoDoFrostpunk } from '../../types/mapa/lugares'
import type { PlantaDoLugar } from '../lugares/planta'
import { plantaDasCaldeiras } from './caldeiras'
import { comOFrio } from './estado'
import { plantaDaEstufa } from './estufa'
import { plantaDaMina } from './mina'
import type { Frio, PedidoDoFrio } from './obra'
import { plantaDoPortao } from './portao'
import { plantaDoPosto } from './posto'
import { plantaDaPraca } from './praca'

const PLANTAS: Readonly<Record<TipoDoFrostpunk, Frio>> = {
  pracaDoGerador: plantaDaPraca,
  minaDeCarvao: plantaDaMina,
  estufaERefeitorio: plantaDaEstufa,
  casaDasCaldeiras: plantaDasCaldeiras,
  postoNaNevasca: plantaDoPosto,
  portaoDaCidade: plantaDoPortao,
}

export const plantaDoFrio = (pedido: PedidoDoFrio): PlantaDoLugar => comOFrio(PLANTAS[pedido.tipo](pedido), pedido)
