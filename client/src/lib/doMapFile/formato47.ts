/**
 * O FORMATO 47 DO MAPA (30/12/2026): os dirigíveis. A escolha dos gomos, das hélices, da escada e do emblema (`Prop.mobiliaForma`, no objeto e
 * no corpo do veículo), as cores a mais das peças do céu, a luz das lanternas, o ajuste dos canhões de bordo,
 * a carga do guindaste e o que o veículo guarda de voo (`TokenVehicle.voo`). O app de antes leria o mapa e o
 * gravaria por cima sem nada disso, sem aviso. Com o 47 ele abre só para leitura e avisa. O 46 é de um recurso que entra por outro ramo.
 */
import type { MapData, Prop } from '../../types/map'
import { ehDoCeu } from '../mobilia/doMovelDaArteNova/ids'

export type MapaDoFormato47 = Pick<MapData, 'props' | 'tokens'>

const doCeuMudado = (prop: Prop): boolean =>
  ehDoCeu(prop.mobilia) && (prop.mobiliaForma !== undefined || prop.mobiliaImagem !== undefined || prop.mobiliaCorDoCobertor !== undefined || prop.mobiliaCorDoTravesseiro !== undefined || prop.efeitos !== undefined || prop.luz !== undefined || prop.canhao !== undefined)

export const usaCampoDoFormato47 = ({ props, tokens }: MapaDoFormato47): boolean =>
  props.some(doCeuMudado) || tokens.some(({ veiculo, corpo }) => veiculo?.voo !== undefined || corpo?.carga !== undefined || (corpo !== undefined && doCeuMudado(corpo.objeto)))
