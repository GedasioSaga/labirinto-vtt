import type { CondicoesDoDePe, DadoDoDePe, PecaDePe } from '../pecas'
import { temCondicao } from '../pecas'
import { primeiraMaiuscula, turnosNaFrase } from './numerosNaFrase'

/**
 * As frases da peça "De pé": a mesma conta na carta da habilidade, no editor e na pergunta "Você caiu". Puro.
 */

type NomeDoAtributo = (atributoId: string) => string

function fraseDoDado(dado: DadoDoDePe, nomeDe: NomeDoAtributo): string {
  const sobe = dado.sobe ?? 0
  const soma = dado.soma === undefined ? '' : ` + ${nomeDe(dado.soma)}`
  return `tirar ${dado.passa} ou mais no d${dado.lados}${soma}${sobe === 0 ? '' : ` (sobe ${sobe} a cada turno)`}`
}

/** As condições de um lado da peça ("pagar 10 SP e tirar 12 ou mais no d20"); nenhuma = ''. `naVez` = de quem é a vez, para quem lê ("na sua vez"). */
export function fraseDasCondicoes(condicoes: CondicoesDoDePe, nomeDe: NomeDoAtributo, naVez = 'na própria vez'): string {
  const partes = [
    condicoes.sp === undefined ? '' : `pagar ${condicoes.sp} SP`,
    condicoes.dado === undefined ? '' : fraseDoDado(condicoes.dado, nomeDe),
    condicoes.perde === undefined ? '' : `perder ${condicoes.perde.n} de ${nomeDe(condicoes.perde.atributo)}`,
    condicoes.derrubar === true ? `derrubar alguém ${naVez}` : '',
  ].filter((parte) => parte !== '')
  if (partes.length <= 1) return partes[0] ?? ''
  return `${partes.slice(0, -1).join(', ')} ${condicoes.jeito === 'uma' ? 'ou' : 'e'} ${partes[partes.length - 1] ?? ''}`
}

/** "3 turnos de pé, com 1 de vida". */
export function fraseDosTurnosDePe(peca: Pick<PecaDePe, 'turnos' | 'vida'>): string {
  return `${turnosNaFrase(peca.turnos)} de pé, com ${peca.vida} de vida`
}

/** Como termina: "no fim, cai" ou "aguentou até o fim, fica com 20 de vida". */
export function fraseDoFimDoDePe(peca: Pick<PecaDePe, 'aoAcabar'>): string {
  return peca.aoAcabar === 0 ? 'no fim dos turnos, cai' : `aguentou até o fim, fica com ${peca.aoAcabar} de vida`
}

/** A frase da peça na carta da habilidade. `semCansaco`: a Overload que não cansa diz isso; nas outras não há o que dizer. */
export function fraseDoDePe(peca: PecaDePe, nomeDe: NomeDoAtributo, semCansaco: boolean): string {
  const frases = [
    `Quem usa fica ${turnosNaFrase(peca.turnos)} de pé quando a vida chega a 0, com ${peca.vida} de vida`,
    temCondicao(peca.entrada) ? `para ativar: ${fraseDasCondicoes(peca.entrada, nomeDe)}` : '',
    temCondicao(peca.cadaTurno) ? `a cada turno: ${fraseDasCondicoes(peca.cadaTurno, nomeDe)}; se falhar, cai` : '',
    fraseDoFimDoDePe(peca),
    peca.curado ? 'se receber cura antes, para de pagar e segue de pé' : '',
    semCansaco ? 'não cansa como os outros Overload' : '',
  ].filter((frase) => frase !== '')
  return `${frases.map(primeiraMaiuscula).join('. ')}.`
}
