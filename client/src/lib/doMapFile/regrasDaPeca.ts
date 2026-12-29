/** As regras da peça que mexe em jogo, lidas do disco: o "Abre e fecha" e a placa de pressão. Novas e opcionais: torta sai, e o resto fica. */
import { lerAbreEFechaDoArquivo } from '../../regras/abreEFecha/estado'
import { lerPlacaDoArquivo } from '../../regras/placa/estado'
import type { Prop } from '../../types/map'

export const lerRegrasDaPeca = (prop: Prop): Prop => lerPlacaDoArquivo(lerAbreEFechaDoArquivo(prop))
