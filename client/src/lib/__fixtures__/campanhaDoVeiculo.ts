/**
 * O VEÍCULO COM GENTE A BORDO E MAPA DE DENTRO (V1, 26/12/2026) no teste da campanha: um porto com o navio de 20 lugares, a
 * motorista e um passageiro por fora, um pino preso nele de antes, e a carroça de 2 lugares sem ninguém. O mapa de dentro não
 * vem pronto: é a store que o cria, como o botão. Todo valor foge do padrão.
 */
import type { MapData, Pin, Prop, Token } from '../../types/map'
import { ADVENTURE_VERSION, type Adventure } from '../adventure'
import { buildPin, createEmptyMap } from '../mapFactory'

const CASA = 64
const meio = (casa: number): number => casa * CASA + CASA / 2

/** O timão no convés da carroça-taberna: "Daqui se pilota" (V2). */
export const TIMAO: Prop = { id: 'o_timao', src: '', x: meio(5), y: meio(3), width: CASA, height: CASA, rotation: 0, linkedMapPath: null, mobilia: 'timao' }

/** O carro parado no cais, travado e torto: na V3 ele vira veículo, e o objeto inteiro vai guardado na ficha. */
export const CARRO_NO_CAIS: Prop = { id: 'o_carro', src: '', x: meio(24), y: meio(14), width: 224, height: 108.8, rotation: 30, linkedMapPath: null, mobilia: 'carroAntigo', locked: true, playerLabel: 'Calhambeque' }

export const PORTO_DO_NAVIO = 's_porto'
export const TABERNA_QUE_JA_EXISTE = 's_taberna'

const ficha = (id: string, name: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x: meio(x), y: meio(y), size: 1, image: null, ...extra })

export const PILOTO = ficha('t_piloto', 'Piloto', 8, 8, { playerCharacter: true })
export const GRUMETE = ficha('t_grumete', 'Grumete', 9, 8)
export const PASSAGEIRA = ficha('t_passageira', 'Passageira', 13, 9, { playerCharacter: true })
export const NAVIO = ficha('t_navio', 'Andorinha', 9, 9, { size: 6, veiculo: { lugares: 20, passageiros: [PILOTO.id, GRUMETE.id] } })
export const CARROCA = ficha('t_carroca', 'Carroça', 20, 4, { size: 2, veiculo: { lugares: 2 } })
/** O sino do navio: um pino de antes, preso nele. */
export const SINO: Pin = { ...buildPin('pin_sino', { x: meio(7), y: meio(7) }, 'exclamacao'), description: 'Sino de bordo', presoA: NAVIO.id }

export const AVENTURA_DO_NAVIO: Adventure = {
  version: ADVENTURE_VERSION,
  id: 'adv_navio',
  name: 'Porto da Andorinha',
  startSceneId: PORTO_DO_NAVIO,
  scenes: [
    { id: PORTO_DO_NAVIO, name: 'Porto', file: 'map.json' },
    { id: TABERNA_QUE_JA_EXISTE, name: 'Taberna sobre rodas', file: 'taberna.json' },
  ],
}

export function portoDoNavio(): MapData {
  return { ...createEmptyMap(PORTO_DO_NAVIO, 'Porto', 30 * CASA, 20 * CASA, CASA), tokens: [NAVIO, CARROCA, PILOTO, GRUMETE, PASSAGEIRA], props: [CARRO_NO_CAIS], pins: [SINO] }
}

export function tabernaSobreRodas(): MapData {
  return { ...createEmptyMap(TABERNA_QUE_JA_EXISTE, 'Taberna sobre rodas', 12 * CASA, 10 * CASA, CASA), props: [TIMAO] }
}
