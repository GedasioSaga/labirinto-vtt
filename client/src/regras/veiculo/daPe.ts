import { abismoNoPonto } from '../../lib/abismo'
import { aguaNoPiso, aguaQueBarraNoPonto, porCimaDaAguaDoPiso } from '../../lib/agua/regra'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { noVazioDoCeu } from '../ceu/beirada'
import { atravessaAAgua, atravessaOBuraco, jeitoDe } from '../movimento/jeito'
import type { EscondidosDoVeiculo } from './naAgua'

type OndeSePisa = Pick<MapData, 'aguas' | 'abismos' | 'grid' | 'props'> & Partial<Pick<MapData, 'ladoDeFora' | 'areiaDoFundo' | 'floor' | 'regions' | 'drawings' | 'texturas' | 'width' | 'height'>>

/**
 * ONDE A FICHA DÁ PÉ no piso `piso` (26/12/2026): fora da água e da lava que barram e fora do abismo. Quem nada não liga para a
 * água, e quem voa, para nada. No céu, entre as plataformas, ninguém dá pé (30/12/2026). A água rasa, a que deixa passar, dá pé. `escondidos`: o que não conta, na resposta a quem joga.
 */
export function ondeDaPe(map: OndeSePisa, piso: number, ficha: Pick<Token, 'movimento'>, escondidos: EscondidosDoVeiculo = {}): (p: RegionPoint) => boolean {
  const noVazio = map.floor === undefined || atravessaOBuraco(ficha) ? null : noVazioDoCeu({ ...map, floor: map.floor }, piso, { terreno: escondidos.terreno, objeto: escondidos.ponte })
  const aguaEm = aguaQueBarraNoPonto(map, piso, escondidos.agua, escondidos.ponte)
  const abismos = map.abismos?.filter((abismo) => escondidos.abismo?.(abismo) !== true)
  return (p) => {
    const agua = aguaEm(p)
    if (agua !== null && !atravessaAAgua(ficha, agua)) return false
    if (noVazio?.(p) === true) return false
    return atravessaOBuraco(ficha) || abismoNoPonto(abismos, piso, p) === null
  }
}

/**
 * ONDE É TERRA FIRME (F1, 26/12/2026): onde ela dá pé e nenhuma água está desenhada, com ou sem "Barra a passagem"; a ponte (o píer e o cais da cidade também) conta
 * como terra. Quem sai do veículo procura primeiro aqui, e só sem terra por perto fica na água rasa (`ondeDaPe`): pela porta
 * (`saida.ts`) e descendo dele (`disembarkSpot`, `lib/gatherParty.ts`). Para quem nada ou voa, a água é um lugar como outro.
 */
export function ondeETerra(map: OndeSePisa, piso: number, ficha: Pick<Token, 'movimento'>, escondidos: EscondidosDoVeiculo = {}): (p: RegionPoint) => boolean {
  const daPe = ondeDaPe(map, piso, ficha, escondidos)
  const naAgua = jeitoDe(ficha) === 'nadar' || jeitoDe(ficha) === 'voar' ? null : aguaNoPiso(map, piso, escondidos.agua)
  if (naAgua === null) return daPe
  const porCima = porCimaDaAguaDoPiso(map, piso, escondidos.ponte)
  return (p) => daPe(p) && (!naAgua(p) || porCima(p))
}
