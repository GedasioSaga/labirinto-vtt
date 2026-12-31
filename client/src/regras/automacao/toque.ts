/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): RODAR um toque sobre o `MundoDaAutomacao`. O plano (`plano.ts`) diz os passos;
 * aqui eles rodam pelo aplicador que junta as fatias (b) e (c) (`efeitos/indice.ts`), e as marcas da regra (`puxada`,
 * `antes`, `usado`) voltam para a lista do acionável DENTRO do mapa do mundo: quem grava o mapa grava as marcas junto,
 * e o "puxar de novo" acha o `antes` no próprio acionável.
 *
 * Puro. Os passos com atraso não esperam aqui: saem em `depois`, e quem roda o mundo (o app do mestre) agenda cada um e
 * o roda com `rodarPassoAtrasado` sobre o mundo DAQUELA hora.
 */
import type { AutomacaoDoAcionavel, MapData, Pin } from '../../types/map'
import { comecarPlano, rodarPasso, rodarPassos, type AplicadorDeEfeitos } from './aplicador'
import { aplicadorDaAutomacao } from './efeitos/indice'
import { comMapa, type MundoDaAutomacao } from './mundo'
import { passosDaVolta, type PassoDoPlano, type PlanoDoToque } from './plano'

/** O acionável no mapa: um objeto (alavanca, válvula, roda, painel, disjuntor) ou o pino Alavanca. */
export interface AcionavelNoMapa {
  tipo: 'objeto' | 'pino'
  id: string
  /** Uma das frases do pino novo (`Pin.regra.frases`), pelo id: a lista é a dela. Ausente = a lista do pino Alavanca. */
  frase?: string
}

/** A lista do acionável no mapa; ausente = sem lista (ou o acionável sumiu). */
export function automacaoNoMapa(mapa: MapData, acionavel: AcionavelNoMapa): AutomacaoDoAcionavel | undefined {
  if (acionavel.frase !== undefined) return mapa.pins.find((p) => p.id === acionavel.id)?.regra?.frases?.find(({ id }) => id === acionavel.frase)?.lista
  if (acionavel.tipo === 'pino') return mapa.pins.find((p) => p.id === acionavel.id && p.kind === 'alavanca')?.automacao
  return mapa.props.find((p) => p.id === acionavel.id)?.automacao
}

function comListaDaFrase(pin: Pin, frase: string | undefined, lista: AutomacaoDoAcionavel): Pin {
  const { regra } = pin
  return regra?.frases === undefined ? pin : { ...pin, regra: { ...regra, frases: regra.frases.map((f) => (f.id === frase ? { ...f, lista } : f)) } }
}

/** O mapa com a lista do acionável trocada; o resto do objeto (a versão que um efeito girou) fica como está. */
export function comAutomacaoNoMapa(mapa: MapData, acionavel: AcionavelNoMapa, automacao: AutomacaoDoAcionavel): MapData {
  if (automacaoNoMapa(mapa, acionavel) === automacao) return mapa
  if (acionavel.frase !== undefined) return { ...mapa, pins: mapa.pins.map((p) => (p.id === acionavel.id ? comListaDaFrase(p, acionavel.frase, automacao) : p)) }
  if (acionavel.tipo === 'pino') return { ...mapa, pins: mapa.pins.map((p) => (p.id === acionavel.id && p.automacao !== undefined ? { ...p, automacao } : p)) }
  return { ...mapa, props: mapa.props.map((p) => (p.id === acionavel.id && p.automacao !== undefined ? { ...p, automacao } : p)) }
}

export interface ToqueRodado {
  /** O mundo depois dos passos de agora, com as marcas já gravadas na lista do acionável. */
  mundo: MundoDaAutomacao
  /** Os passos com atraso, na ordem do plano: cada um roda depois, sobre o mundo daquela hora. */
  depois: PassoDoPlano[]
}

/** Começa o plano e roda os passos de agora (atraso 0). `aplicador` é outro só na placa "enquanto há peso" (`placa/seguram.ts`). */
export function rodarToque(
  acionavel: AcionavelNoMapa,
  automacao: AutomacaoDoAcionavel,
  plano: PlanoDoToque,
  mundo: MundoDaAutomacao,
  aplicador: AplicadorDeEfeitos<MundoDaAutomacao> = aplicadorDaAutomacao,
): ToqueRodado {
  const feito = rodarPassos(comecarPlano(automacao, plano), plano.passos.filter((p) => p.atrasoS === 0), mundo, aplicador)
  return {
    mundo: comMapa(feito.mundo, comAutomacaoNoMapa(feito.mundo.mapa, acionavel, feito.acionavel)),
    depois: plano.passos.filter((p) => p.atrasoS > 0),
  }
}

/**
 * Um passo com atraso, sobre o mundo de agora. A lista é a do mapa de agora: o efeito que o mestre trocou ou tirou
 * nesse meio não roda (`rodarPasso`); o acionável que sumiu não faz nada.
 */
export function rodarPassoAtrasado(
  acionavel: AcionavelNoMapa,
  passo: PassoDoPlano,
  mundo: MundoDaAutomacao,
  aplicador: AplicadorDeEfeitos<MundoDaAutomacao> = aplicadorDaAutomacao,
): MundoDaAutomacao {
  const automacao = automacaoNoMapa(mundo.mapa, acionavel)
  if (automacao === undefined) return mundo
  const feito = rodarPasso(automacao, passo, mundo, aplicador)
  return comMapa(feito.mundo, comAutomacaoNoMapa(feito.mundo.mapa, acionavel, feito.acionavel))
}

/**
 * O DESFAZER: a volta de tudo o que a última ida fez (o que tem `antes`), de baixo para cima e na hora (o atraso da
 * volta não vale aqui: o mestre desfaz de uma vez). `null` = nada a desfazer.
 */
export function planoDoDesfazer(automacao: AutomacaoDoAcionavel): PlanoDoToque | null {
  const passos = passosDaVolta(automacao).map((passo) => ({ ...passo, atrasoS: 0 }))
  return passos.length === 0 ? null : { sentido: 'volta', aprovar: false, passos }
}
