/**
 * O ESTADO DE UM LUGAR DO DIESELPUNK, posto por cima da planta pronta: parada desliga os efeitos e todas as luzes; em ruína troca cada máquina
 * pela versão quebrada; de dia o letreiro, os postes, os faróis e o holofote nascem apagados. A planta embaixo é a mesma. Puro.
 */
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { efeitosDaVersao, NOMES_DOS_EFEITOS } from '../../lib/mobilia/efeitosDaPeca'
import { versaoAcesa } from '../../lib/mobilia/luminosos'
import type { TipoMobilia } from '../../types/map'
import type { NomeDoEfeito } from '../../types/mapa/objetos'
import type { AndarDaPlanta, ObjetoDaPlanta, PlantaDoLugar } from '../lugares/planta'
import type { EscolhasDoLugar } from '../../types/mapa/lugares'

type PedidoDoEstado = Pick<EscolhasDoLugar, 'estado' | 'hora'>

/** O que cada tema troca: a versão quebrada e a apagada de cada peça, e o que só acende de noite. */
export interface TrocasDoEstado {
  readonly quebrada: Readonly<Partial<Record<TipoMobilia, string>>>
  readonly apagada: Readonly<Partial<Record<TipoMobilia, string>>>
  readonly deNoite: ReadonlySet<TipoMobilia>
}

const QUEBRADA: Readonly<Partial<Record<TipoMobilia, string>>> = {
  chamineDeFabrica: 'quebrada', turbogerador: 'queimado', motorADiesel: 'partido', esteiraDeCarga: 'parada', prensaHidraulica: 'travada', fornoDeFundicao: 'apagado', ponteRolante: 'parada',
  letreiroDeco: 'apagado', sirene: 'quebrada', relogioDePonto: 'parado', bombaDePetroleo: 'parada', bombaDeGasolina: 'quebrada', caminhaoAntigo: 'queimado', meiaLagarta: 'queimada', tanqueDeGuerra: 'queimado',
  aviaoAHelice: 'caido', torreDeResfriamento: 'rachada', tanqueDeCombustivel: 'estourado', caldeiraAVapor: 'rachada', caldeiraColossal: 'rachada', dinamoGigante: 'queimado', quadroDeDisjuntores: 'queimado',
  mesaDeComando: 'quebrada', holofoteDeVigia: 'quebrado', tubulao: 'rompido', gaveteiroDeArquivo: 'arrombado', sofaModerno: 'rasgado', painelDeValvulas: 'estourado', radarDeParede: 'quebrado', caixaDeForca: 'queimada',
  consoleDeControle: 'desligado', bancadaDeRadio: 'desligada', capelaDeExaustao: 'derramada', estanteDeReagentes: 'revirada', guaritaDePedra: 'gasta', luminariaDeLatao: 'tombada', geradorDeFora: 'enferrujado',
  gerador: 'queimado', armarioDeFerro: 'arrombado', arameFarpado: 'cortado', ouricoAntitanque: 'partido', cadinhoDeFundicao: 'rachado', guindasteDeTorre: 'enferrujado',
}
/** A versão sem luz do que não tem chave na ficha. A que tem chave fica com a versão dela, desligada. */
const APAGADA: Readonly<Partial<Record<TipoMobilia, string>>> = {
  lampiao: 'posteApagado', cadinhoDeFundicao: 'vazio', dinamoGigante: 'parado', colunaDeDescarga: 'apagada', caldeiraAVapor: 'fria', caldeiraColossal: 'fria',
}
/** O que só faz sentido aceso de noite. */
const DE_NOITE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['letreiroDeco', 'holofoteDeVigia', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'bombaDeGasolina'])

function semOsEfeitos(objeto: ObjetoDaPlanta, quais: (nome: NomeDoEfeito) => boolean): ObjetoDaPlanta {
  const tem = efeitosDaVersao(objeto.tipo, objeto.versao)
  const nomes = tem === null ? [] : NOMES_DOS_EFEITOS.filter((nome) => tem[nome] !== undefined && tem[nome]?.nasceDesligado !== true && quais(nome))
  if (nomes.length === 0) return objeto
  return { ...objeto, mais: { ...objeto.mais, efeitos: { ...objeto.mais?.efeitos, ...Object.fromEntries(nomes.map((nome) => [nome, { desligado: true as const }])) } } }
}

/** A peça noutra versão, nunca maior que a de antes: o chão que ela tem foi medido para aquela. */
function naVersao(objeto: ObjetoDaPlanta, versao: string | undefined): ObjetoDaPlanta {
  if (versao === undefined || versao === objeto.versao) return objeto
  const [era, fica] = [objeto.versao, versao].map((v) => pegadaDeFabrica(objeto.tipo, v, 1, 'frente', 'retangular'))
  return { ...objeto, versao, vezes: objeto.vezes * Math.min(1, era.width / fica.width, era.height / fica.height) }
}

/** O dieselpunk; o frostpunk soma as dele a estas (`regras/frostpunk/estado.ts`). */
export const TROCAS_DA_INDUSTRIA: TrocasDoEstado = { quebrada: QUEBRADA, apagada: APAGADA, deNoite: DE_NOITE }

const semALampada = (objeto: ObjetoDaPlanta): ObjetoDaPlanta =>
  versaoAcesa(objeto.tipo, objeto.versao) ? { ...objeto, mais: { ...objeto.mais, luminoso: { ...objeto.mais?.luminoso, desligado: true } } } : objeto

function noEstado(objeto: ObjetoDaPlanta, { estado, hora }: PedidoDoEstado, { quebrada, apagada, deNoite }: TrocasDoEstado): ObjetoDaPlanta {
  const { tipo } = objeto
  if (estado === 'parada' || estado === 'emRuina') return semALampada(semOsEfeitos(naVersao(objeto, (estado === 'emRuina' ? quebrada[tipo] : undefined) ?? apagada[tipo]), () => true))
  if (hora === 'noite') return objeto
  if (tipo === 'lampiao') return naVersao(objeto, apagada.lampiao)
  return deNoite.has(tipo) ? semOsEfeitos(objeto, (nome) => nome === 'janela') : objeto
}

/** Parada, só passa gente; em ruína, ninguém. */
const quemFica = (gente: AndarDaPlanta['gente'], estado: PedidoDoEstado['estado']): AndarDaPlanta['gente'] => (estado === 'emRuina' ? [] : estado === 'parada' ? gente.filter((g) => g.fazer !== 'trabalha') : gente)

export function comOEstado(planta: PlantaDoLugar, pedido: PedidoDoEstado, trocas = TROCAS_DA_INDUSTRIA): PlantaDoLugar {
  const muda = <T extends Pick<AndarDaPlanta, 'objetos' | 'gente'>>(andar: T): T => ({ ...andar, objetos: andar.objetos.map((objeto) => noEstado(objeto, pedido, trocas)), gente: quemFica(andar.gente, pedido.estado) })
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
