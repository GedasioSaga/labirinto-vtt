/**
 * O ESTADO DE UM LUGAR DO FROSTPUNK, por cima da planta pronta: 'parada' é apagado e congelado (a versão gelada de cada máquina, sem efeito, sem luz e
 * sem calor); em ruína é a versão destruída; de dia os postes e os faróis nascem apagados. A força do calor vai para a ficha de cada fonte. Puro.
 */
import { efeitosDaVersao } from '../../lib/mobilia/efeitosDaPeca'
import type { TipoMobilia } from '../../types/map'
import { comOEstado, TROCAS_DA_INDUSTRIA, type TrocasDoEstado } from '../dieselpunk/estado'
import type { AndarDaPlanta, ObjetoDaPlanta, PlantaDoLugar } from '../lugares/planta'
import type { PedidoDoFrio } from './obra'

const CONGELADA: Readonly<Partial<Record<TipoMobilia, string>>> = {
  geradorCentral: 'congelado', torreDeCalor: 'congelada', siloComFaixa: 'congelado', tuboGigante: 'comGelo', postoDeCarvao: 'soterrado', serrariaAVapor: 'congelada', trenoAVapor: 'congelado',
  casaDeLata: 'soterrada', panelaoDoRefeitorio: 'congelado', sinoDeTurno: 'congelado', automatoDeQuatroPatas: 'congelado', esteiraDeCarga: 'congelada', estufaDeVidro: 'congelada', lampiao: 'gasApagado',
  estatua: 'congelada', pilhaDeMinerio: 'carvaoComNeve', posteDeAltoFalantes: 'comGelo', arvoreSeca: 'comGelo', torreDeVigia: 'comNeve', lampiaoDeMesa: 'apagado', lampiaoDeMineiro: 'apagado',
  bancadaDeRadio: 'desligada', caldeiraDeFornalha: 'rachada', guinchoDeMina: 'parado', quadroDeDisjuntores: 'desligado',
}
const TROCAS: TrocasDoEstado = {
  apagada: { ...TROCAS_DA_INDUSTRIA.apagada, ...CONGELADA },
  quebrada: {
    ...TROCAS_DA_INDUSTRIA.quebrada,
    geradorCentral: 'destruido', siloComFaixa: 'estourado', tuboGigante: 'rompido', casaDeLata: 'destruida', portaoDeEngrenagem: 'arrombado', automatoDeQuatroPatas: 'destruido', balaoDeCesto: 'destruido',
    torreDeVigia: 'caida', estufaDeVidro: 'quebrada', geloPendurado: 'quebrado', treno: 'pequeno', panelaoDoRefeitorio: 'vazio', prateleiraDeLoja: 'revirada', bauDeViagem: 'aberto',
  },
  deNoite: new Set([...TROCAS_DA_INDUSTRIA.deNoite, 'trenoAVapor']),
}

export function comOFrio(planta: PlantaDoLugar, pedido: PedidoDoFrio): PlantaDoLugar {
  const noEstado = comOEstado(planta, pedido, TROCAS)
  const { calor } = pedido
  if (calor === undefined) return noEstado
  const comCalor = (objeto: ObjetoDaPlanta): ObjetoDaPlanta =>
    efeitosDaVersao(objeto.tipo, objeto.versao)?.calor === undefined ? objeto : { ...objeto, mais: { ...objeto.mais, efeitos: { ...objeto.mais?.efeitos, calor: { ...objeto.mais?.efeitos?.calor, valor: calor } } } }
  const muda = <T extends Pick<AndarDaPlanta, 'objetos'>>(andar: T): T => ({ ...andar, objetos: andar.objetos.map(comCalor) })
  return { ...muda(noEstado), ...(noEstado.andares === undefined ? {} : { andares: noEstado.andares.map(muda) }) }
}
