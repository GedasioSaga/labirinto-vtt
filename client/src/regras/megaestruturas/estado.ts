/**
 * O ESTADO DE UMA MEGAESTRUTURA, posto por cima da planta pronta: parada, nada se mexe nem acende; em ruína, cada máquina na versão quebrada; de dia,
 * o que só faz sentido aceso de noite nasce apagado. O que se mexe obedece a uma chave só, com a força e a velocidade. Puro.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { comEfeitos, efeitosDaVersao, faixaDoEfeito, NOMES_DOS_EFEITOS } from '../../lib/mobilia/efeitosDaPeca'
import type { Prop, TipoMobilia } from '../../types/map'
import type { EscolhasDaMega, EstadoDaMega } from '../../types/mapa/megaestruturas'
import type { NomeDoEfeito } from '../../types/mapa/objetos'
import { comOEstado } from '../dieselpunk/estado'
import type { AndarDaPlanta, ObjetoDaPlanta } from '../lugares/planta'
import type { PecaDaPlanta, PedidoDaMega, PlantaDaMega } from './obra'

/** As máquinas a vapor e as peças do colosso, que a tabela da indústria não tem. */
const QUEBRADA: Readonly<Partial<Record<TipoMobilia, string>>> = {
  chamineIndustrial: 'apagada', motorAVapor: 'quebrado', pistoesEmFila: 'travados', ventiladorDeChao: 'quebrado', ventiladorGigante: 'parado', geradorDeCobre: 'queimado', compressorDeAr: 'furado',
  guindasteDeCorrente: 'quebrado', condensador: 'seco', dirigivelPequeno: 'avariado', torreDeAtracar: 'gasta', circuloDePouso: 'gasta', antenaMastro: 'torta', tanqueDeVapor: 'furado',
  bobinaDeCobre: 'queimada', geiserDeVapor: 'parado', telegrafoDeOrdens: 'quebrado', holofoteGiratorio: 'quebrado', elevadorDeGrade: 'caido', canosDeParede: 'vazando',
  ponteDeTrelica: 'gasta', barragemReta: 'gasta', barragemTorre: 'gasta', paramentoDaBarragem: 'gasto', canhaoDeBarragem: 'quebrado', rostoDoColosso: 'gasto', maoDoColosso: 'partida',
}
const APAGADA: Readonly<Partial<Record<TipoMobilia, string>>> = { chamineIndustrial: 'apagada', geiserDeVapor: 'parado', relogioDeEngrenagens: 'parado' }
/** Estas não têm jeito de apagar: fora de funcionamento, o lugar fica sem elas. */
const SO_ACESA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['salamandra', 'candelabroDeChao', 'fogueira'])
export const emPedacos = (estado: EstadoDaMega): boolean => estado === 'emRuina' || estado === 'destruida'

/** A peça noutra versão, nunca maior que a de antes: o chão que ela tem foi medido para aquela. */
function naVersao(objeto: ObjetoDaPlanta, versao: string | undefined): ObjetoDaPlanta {
  if (versao === undefined || versao === objeto.versao) return objeto
  const [era, fica] = [objeto.versao, versao].map((v) => pegadaDeFabrica(objeto.tipo, v, 1, 'frente', 'retangular'))
  return { ...objeto, versao, vezes: objeto.vezes * Math.min(1, era.width / fica.width, era.height / fica.height) }
}

const versaoDe = (tipo: TipoMobilia, estado: EstadoDaMega): string | undefined => (emPedacos(estado) ? QUEBRADA[tipo] : estado === 'parada' ? APAGADA[tipo] : undefined)

export function noEstado(planta: PlantaDaMega, { estado, hora, semente }: PedidoDaMega): PlantaDaMega {
  const doAndar = <T extends Pick<AndarDaPlanta, 'objetos'>>(andar: T): T => ({ ...andar, objetos: andar.objetos.filter((o) => estado === 'funcionando' || !SO_ACESA.has(o.tipo)).map((o) => naVersao(o, versaoDe(o.tipo, estado))) })
  const trocada = { ...doAndar(planta), ...(planta.andares === undefined ? {} : { andares: planta.andares.map(doAndar) }) }
  // Sem hora escolhida, a cena é que diz: as luzes nascem prontas para a noite.
  const pronta = comOEstado(trocada, { tipo: 'usina', tamanho: 'medio', semente, estado: emPedacos(estado) ? 'emRuina' : estado === 'parada' ? 'parada' : 'funcionando', hora: hora === 'dia' ? 'dia' : 'noite' })
  const pecas = planta.pecas.map((p): PecaDaPlanta => ({ ...p, ...(p.versao === undefined ? versaoDe(p.tipo, estado) === undefined ? {} : { versao: versaoDe(p.tipo, estado) } : {}) }))
  return { ...pronta, abismos: planta.abismos, rios: planta.rios, pecas, faltou: planta.faltou }
}

/** O que só clareia não é o que se mexe: a chave não apaga janela. */
const SE_MEXE = (nome: NomeDoEfeito): boolean => nome !== 'janela'

/** O que o rosto do castelo-gigante faz com cada uma das duas opções dele: as duas nascem desligadas. */
const DO_ROSTO: Readonly<Partial<Record<NomeDoEfeito, 'respira' | 'acordado'>>> = { giro: 'respira', vapor: 'respira', janela: 'acordado', tremor: 'acordado' }

/** A peça com a chave, a força e a velocidade da megaestrutura. Parada ou em ruína, ela não acorda por aqui. */
export function comOQueSeMexe(prop: Prop, escolhas: Pick<EscolhasDaMega, 'mexe' | 'estado' | 'respira' | 'acordado'>): Prop {
  const { mexe: { ligado, forca, velocidade }, estado } = escolhas
  const daVersao = efeitosDaVersao(prop.mobilia, prop.mobiliaVersao)
  if (daVersao === null || estado !== 'funcionando') return prop
  const efeitos: Record<string, object> = { ...prop.efeitos }
  for (const nome of NOMES_DOS_EFEITOS) {
    const deste = daVersao[nome]
    const opcao = prop.mobilia === 'rostoDoColosso' ? DO_ROSTO[nome] : undefined
    if (deste === undefined || (deste.nasceDesligado === true && opcao === undefined)) continue
    const { minimo, maximo, padrao } = faixaDoEfeito(nome)
    const valor = Math.min(maximo, Math.max(minimo, (deste.forca ?? padrao) * (nome === 'giro' ? velocidade : forca)))
    efeitos[nome] = { ...prop.efeitos?.[nome], valor, ...(opcao !== undefined ? { desligado: escolhas[opcao] !== true || (SE_MEXE(nome) && !ligado) } : SE_MEXE(nome) ? { desligado: !ligado } : {}) }
  }
  return comEfeitos(prop, efeitos)
}
