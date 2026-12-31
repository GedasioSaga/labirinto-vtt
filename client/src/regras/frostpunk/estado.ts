/**
 * O ESTADO DE UM LUGAR DO FROSTPUNK, por cima da planta pronta: 'parada' é apagado e congelado (a versão gelada de cada máquina, sem efeito, sem luz e
 * sem calor, e o chão que o calor aquecia frio); em ruína é a versão destruída; de dia os postes e os faróis nascem apagados. "Quanta neve: Nenhuma"
 * troca pela versão limpa a peça que é desenhada com neve. A força do calor vai para a ficha de cada fonte. Puro.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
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

/** O chão que só existe quente, e o que ele vira sem o fogo. */
const CHAO_FRIO: Readonly<Record<string, string>> = { 'chapa-aquecida': 'chapa-aquecida-fria', 'grelha-com-gelo': 'grelha-com-gelo-apagada' }
const CHAO_SEM_NEVE: Readonly<Record<string, string>> = { 'gelo-rachado-com-neve': 'gelo-rachado' }

type OutraPeca = readonly [tipo: TipoMobilia, versao: string]
/** A peça desenhada com neve, e a de sempre no lugar dela. */
const SEM_NEVE: Readonly<Partial<Record<TipoMobilia, Readonly<Record<string, OutraPeca>>>>> = {
  caixoteNevado: { caixote: ['caixa', ''], barril: ['barril', 'fechado'], trio: ['pilhaTortaDeCaixotes', 'comBarris'] },
  pilhaDeMinerio: { carvaoComNeve: ['pilhaDeMinerio', 'carvao'] },
  arvoreSeca: { comGelo: ['arvoreSeca', 'seca'] },
  cerca: { comNeve: ['cerca', 'tabuas'] },
  pedraDesabada: { neve: ['pedraDesabada', 'rocha'] },
  tendaMilitar: { comNeve: ['tendaMilitar', 'deCampanha'], enfermaria: ['tendaMilitar', 'deCampanha'] },
  torreDeVigia: { comNeve: ['torreDeVigia', 'dePe'] },
  tuboGigante: { comGelo: ['tuboGigante', 'inteiro'] },
  lampiao: { gasComNeve: ['lampiao', 'posteAGas'] },
}
/** Congelado sem neve: o gelo fica, e a peça soterrada volta a aparecer. O que não está aqui é desenhado só com gelo. */
const CONGELADA_SEM_NEVE: Readonly<Partial<Record<TipoMobilia, string>>> = {
  ...CONGELADA, casaDeLata: 'gasta', postoDeCarvao: 'vazio', pilhaDeMinerio: undefined, torreDeVigia: undefined, lampiao: 'posteApagado',
}
const TROCAS_SEM_NEVE: TrocasDoEstado = { ...TROCAS, apagada: { ...TROCAS.apagada, ...CONGELADA_SEM_NEVE } }

/** Outra peça no mesmo lugar, nunca maior que a de antes: o chão que ela tem foi medido para aquela. */
function trocada(objeto: ObjetoDaPlanta, [tipo, versao]: OutraPeca): ObjetoDaPlanta {
  const [era, fica] = [pegadaDeFabrica(objeto.tipo, objeto.versao, 1, 'frente', 'retangular'), pegadaDeFabrica(tipo, versao === '' ? undefined : versao, 1, 'frente', 'retangular')]
  const { versao: _antes, ...resto } = objeto
  return { ...resto, tipo, ...(versao === '' ? {} : { versao }), vezes: objeto.vezes * Math.min(1, era.width / fica.width, era.height / fica.height) }
}

type DoAndar = Pick<AndarDaPlanta, 'objetos' | 'chaos' | 'salas'>
const emTodoAndar = (planta: PlantaDoLugar, muda: <T extends DoAndar>(andar: T) => T): PlantaDoLugar => ({ ...muda(planta), ...(planta.andares === undefined ? {} : { andares: planta.andares.map(muda) }) })

export function comOFrio(planta: PlantaDoLugar, pedido: PedidoDoFrio): PlantaDoLugar {
  const { calor, estado, neve } = pedido
  const semNeve = neve === 'nenhuma'
  const apagado = estado === 'parada' || estado === 'emRuina'
  const deOutroJeito = (objeto: ObjetoDaPlanta): ObjetoDaPlanta => {
    const outra: OutraPeca | undefined = apagado && objeto.tipo === 'fogueira' ? ['fogueiraApagada', 'roda'] : semNeve ? SEM_NEVE[objeto.tipo]?.[objeto.versao ?? ''] : undefined
    return outra === undefined ? objeto : trocada(objeto, outra)
  }
  const chaoCerto = (material: string): string => (apagado ? CHAO_FRIO[material] : undefined) ?? (semNeve ? CHAO_SEM_NEVE[material] : undefined) ?? material
  const vestida = !apagado && !semNeve ? planta : emTodoAndar(planta, (andar) => ({
    ...andar, objetos: andar.objetos.map(deOutroJeito), chaos: andar.chaos.map((c) => ({ ...c, material: chaoCerto(c.material) })), salas: andar.salas.map((s) => ({ ...s, chao: chaoCerto(s.chao) })),
  }))
  const noEstado = comOEstado(vestida, pedido, semNeve ? TROCAS_SEM_NEVE : TROCAS)
  if (calor === undefined) return noEstado
  const comCalor = (objeto: ObjetoDaPlanta): ObjetoDaPlanta =>
    efeitosDaVersao(objeto.tipo, objeto.versao)?.calor === undefined ? objeto : { ...objeto, mais: { ...objeto.mais, efeitos: { ...objeto.mais?.efeitos, calor: { ...objeto.mais?.efeitos?.calor, valor: calor } } } }
  return emTodoAndar(noEstado, (andar) => ({ ...andar, objetos: andar.objetos.map(comCalor) }))
}
