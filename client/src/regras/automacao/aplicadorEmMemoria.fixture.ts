/**
 * Um APLICADOR DE TESTE, em memória: o mundo é um valor por alvo ("coletorB" → "alta") e um registro de cada passo
 * ("ida:nivel:coletorB"). Serve para provar a ordem, a volta e as marcas sem o mapa de verdade (o das fatias b e c).
 * Só para teste.
 */
import type { EfeitoDaAutomacao } from '../../types/map'
import type { AplicadorDeEfeitos } from './aplicador'
import type { PassoDoPlano } from './plano'

export interface MundoEmMemoria {
  valores: ReadonlyMap<string, string>
  registro: readonly string[]
}

export function mundoEmMemoria(valores: Readonly<Record<string, string>>): MundoEmMemoria {
  return { valores: new Map(Object.entries(valores)), registro: [] }
}

const PORTA_DEPOIS = { abrir: 'aberta', fechar: 'fechada', trancar: 'trancada', destrancar: 'fechada' } satisfies Record<string, string>

/** O que a ida põe no alvo, dado o valor de agora. */
function valorDaIda(efeito: EfeitoDaAutomacao, atual: string): string {
  switch (efeito.tipo) {
    case 'nivel':
      return efeito.valor !== 'inverter' ? efeito.valor : atual === 'alta' ? 'baixa' : 'alta'
    case 'relogio':
      return efeito.valor === 'somar' ? String(Number(atual) + (efeito.segundos ?? 0)) : efeito.valor
    case 'porta':
      return PORTA_DEPOIS[efeito.valor]
    case 'luz':
      return efeito.valor === 'acender' ? 'acesa' : 'apagada'
    case 'comporta':
    case 'passagem':
      return efeito.valor === 'abrir' ? 'aberta' : 'fechada'
    case 'vulcao':
      return efeito.valor === 'soltar' ? 'erupcao' : 'dormindo'
    case 'avisar':
    case 'esteira':
      return atual
    default:
      return efeito.valor
  }
}

/** O contrário do valor: só o relógio que somou tem (tira o que somou). */
function contrario(efeito: EfeitoDaAutomacao, atual: string): string {
  return efeito.tipo === 'relogio' && efeito.valor === 'somar' ? String(Number(atual) - (efeito.segundos ?? 0)) : atual
}

export const aplicadorEmMemoria: AplicadorDeEfeitos<MundoEmMemoria> = {
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo === 'avisar') return ''
    return mundo.valores.get(efeito.alvo) ?? null
  },
  aplicar(passo: PassoDoPlano, mundo) {
    const registro = [...mundo.registro, `${passo.sentido}:${passo.efeito.tipo}:${passo.efeito.alvo}`]
    const atual = mundo.valores.get(passo.efeito.alvo)
    if (atual === undefined) return { ...mundo, registro }
    const novo = passo.sentido === 'ida' ? valorDaIda(passo.efeito, atual) : passo.como === 'antes' ? passo.antes : contrario(passo.efeito, atual)
    return { valores: new Map(mundo.valores).set(passo.efeito.alvo, novo), registro }
  },
}
