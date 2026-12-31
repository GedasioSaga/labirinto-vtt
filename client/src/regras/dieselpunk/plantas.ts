/** AS SEIS PLANTAS DO DIESELPUNK (31/12/2026), cada uma no estado e na hora pedidos. Puras: a mesma semente faz sempre a mesma. */
import type { TipoDoDieselpunk } from '../../types/mapa/lugares'
import type { PlantaDoLugar } from '../lugares/planta'
import { plantaDoArranhaCeu } from './arranhaCeu'
import { plantaDoBunker } from './bunker'
import { plantaDaEstacao } from './estacao'
import { comOEstado } from './estado'
import { plantaDaFabrica } from './fabrica'
import type { Industria, PedidoDaIndustria } from './obra'
import { plantaDaRefinaria } from './refinaria'
import { plantaDaUsina } from './usina'

const PLANTAS: Readonly<Record<TipoDoDieselpunk, Industria>> = {
  fabricaDeMotores: plantaDaFabrica,
  usina: plantaDaUsina,
  refinaria: plantaDaRefinaria,
  estacaoDeManobra: plantaDaEstacao,
  arranhaCeu: plantaDoArranhaCeu,
  bunker: plantaDoBunker,
}

export const plantaDaIndustria = (pedido: PedidoDaIndustria): PlantaDoLugar => comOEstado(PLANTAS[pedido.tipo](pedido), pedido)
