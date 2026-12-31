/**
 * O ESTADO DE UM LUGAR DO DIESELPUNK, posto por cima da planta pronta: parada desliga os efeitos e as luzes de cada peça; em ruína troca cada
 * máquina pela versão quebrada; de dia o letreiro, os faróis e o holofote nascem apagados. A planta embaixo é a mesma. Puro.
 */
import { efeitosDaVersao, NOMES_DOS_EFEITOS } from '../../lib/mobilia/efeitosDaPeca'
import type { TipoMobilia } from '../../types/map'
import type { NomeDoEfeito } from '../../types/mapa/objetos'
import type { AndarDaPlanta, ObjetoDaPlanta, PlantaDoLugar } from '../lugares/planta'
import type { PedidoDaIndustria } from './obra'

const QUEBRADA: Readonly<Partial<Record<TipoMobilia, string>>> = {
  chamineDeFabrica: 'quebrada', turbogerador: 'queimado', motorADiesel: 'partido', esteiraDeCarga: 'parada', prensaHidraulica: 'travada', fornoDeFundicao: 'apagado', ponteRolante: 'parada',
  letreiroDeco: 'apagado', sirene: 'quebrada', relogioDePonto: 'parado', bombaDePetroleo: 'parada', bombaDeGasolina: 'quebrada', caminhaoAntigo: 'queimado', meiaLagarta: 'queimada', tanqueDeGuerra: 'queimado',
  aviaoAHelice: 'caido', torreDeResfriamento: 'rachada', tanqueDeCombustivel: 'estourado', caldeiraAVapor: 'rachada', caldeiraColossal: 'rachada', dinamoGigante: 'queimado', quadroDeDisjuntores: 'queimado',
  mesaDeComando: 'quebrada', holofoteDeVigia: 'quebrado', tubulao: 'rompido', gaveteiroDeArquivo: 'arrombado', sofaModerno: 'rasgado', painelDeValvulas: 'estourado', radarDeParede: 'quebrado', caixaDeForca: 'queimada',
  consoleDeControle: 'desligado', bancadaDeRadio: 'desligada', capelaDeExaustao: 'derramada', estanteDeReagentes: 'revirada', guaritaDePedra: 'gasta', luminariaDeLatao: 'tombada', geradorDeFora: 'enferrujado',
}
/** O que só faz sentido aceso de noite. */
const DE_NOITE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['letreiroDeco', 'holofoteDeVigia', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'bombaDeGasolina'])

function semOsEfeitos(objeto: ObjetoDaPlanta, quais: (nome: NomeDoEfeito) => boolean): ObjetoDaPlanta {
  const tem = efeitosDaVersao(objeto.tipo, objeto.versao)
  const nomes = tem === null ? [] : NOMES_DOS_EFEITOS.filter((nome) => tem[nome] !== undefined && tem[nome]?.nasceDesligado !== true && quais(nome))
  if (nomes.length === 0) return objeto
  return { ...objeto, mais: { ...objeto.mais, efeitos: { ...objeto.mais?.efeitos, ...Object.fromEntries(nomes.map((nome) => [nome, { desligado: true as const }])) } } }
}

function noEstado(objeto: ObjetoDaPlanta, { estado, hora }: PedidoDaIndustria): ObjetoDaPlanta {
  const versao = estado === 'emRuina' ? (QUEBRADA[objeto.tipo] ?? objeto.versao) : objeto.versao
  const esta: ObjetoDaPlanta = versao === undefined ? objeto : { ...objeto, versao }
  if (estado === 'parada' || estado === 'emRuina') return semOsEfeitos(esta, () => true)
  return hora !== 'noite' && DE_NOITE.has(objeto.tipo) ? semOsEfeitos(esta, (nome) => nome === 'janela') : esta
}

/** Parada, só passa gente; em ruína, ninguém. */
const quemFica = (gente: AndarDaPlanta['gente'], estado: PedidoDaIndustria['estado']): AndarDaPlanta['gente'] => (estado === 'emRuina' ? [] : estado === 'parada' ? gente.filter((g) => g.fazer !== 'trabalha') : gente)

export function comOEstado(planta: PlantaDoLugar, pedido: PedidoDaIndustria): PlantaDoLugar {
  const muda = <T extends Pick<AndarDaPlanta, 'objetos' | 'gente'>>(andar: T): T => ({ ...andar, objetos: andar.objetos.map((objeto) => noEstado(objeto, pedido)), gente: quemFica(andar.gente, pedido.estado) })
  const { andares, elevadores, trem, ...resto } = muda(planta)
  const emRuina = pedido.estado === 'emRuina'
  // Em ruína o elevador não está mais lá, e sobra a escada; o trem só anda sozinho com o pátio funcionando.
  return {
    ...resto,
    ...(andares === undefined ? {} : { andares: andares.map(muda) }),
    ...(elevadores === undefined || emRuina ? {} : { elevadores }),
    ...(trem === undefined || emRuina ? {} : { trem: pedido.estado === 'parada' ? { trilho: trem.trilho, em: trem.em, vagoes: trem.vagoes } : trem }),
  }
}
