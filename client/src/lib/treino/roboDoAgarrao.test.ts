// @vitest-environment node
/**
 * Bug do dono (30/11/2026, o Abraço Armado do Juggernaut) na luta automática do balanceador (regra do dono: toda mecânica
 * nova entra no robô). O Juggernaut robô usa o Abraço (Agarrado "até tirarem", sai pagando 25 SP ou em Força CD 12;
 * mantido a 20 SP por vez); o Goblin robô, preso, paga os 25 SP para sair (`COBERTURA_DAS_ESCOLHAS_DA_SAIDA.pagar`: sem
 * escolha, o motor paga quando tem); e na vez seguinte do Juggernaut o Abraço para sozinho, sem cobrar os 20 SP
 * (`COBERTURA_DA_MANTIDA.paraComACondicao`).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { CAMPO_DO_TEMPO } from '../batalha/leituraDaFicha'
import type { Efeito } from '../batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const OPCOES: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false }
const SEMENTE = 30
const PASSOS_MAX = 400

const ENRAIZADO = condicaoDaFabrica('enraizado')

const AGARRADO: CondicaoNaHabilidade = {
  nome: 'Agarrado',
  cor: ENRAIZADO?.cor ?? '#888888',
  simbolo: ENRAIZADO?.simbolo ?? 'x',
  tipo: 'negativa',
  pecas: ENRAIZADO?.pecas ?? [],
  prazo: { modo: 'ateTirar', deNovo: 'renova', umAlvo: true },
  saidas: [{ tipo: 'pagar', como: 'ou', paga: 'sp', v: 25, atr: 'forca', cd: 12 }],
}

/** O Abraço bate mais que o Atacar dele (Força 10): o robô o escolhe. */
function juggernaut() {
  const base = ficha('Juggernaut', { forca: 10, agilidade: 60, resistencia: 40 }, { hp: 2000, sp: 300, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const cartao = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }, { recurso: 'sp', quanto: { fixo: 20 }, quando: 'porTurno' }],
    limite: { recarga: 3 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 60),
    efeitos: [agarra],
  }))
  return comAs(base, [{ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

describe('o robô e o Agarrado do Abraço Armado', () => {
  it('o Goblin preso paga 25 SP e sai; na vez do Juggernaut o Abraço para sozinho, sem cobrar', () => {
    const goblin = ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 2000, sp: 200, escudo: 0 }, {})
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: juggernaut(), lado: 'a' }, { ficha: goblin, lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES })
    for (let passo = 0; passo < PASSOS_MAX && luta.resumo() === null; passo += 1) {
      if (luta.cena().registro.some((linha) => linha.texto.startsWith('Abraço Armado parou'))) break
      luta.passo()
    }
    const textos = luta.cena().registro.map((linha) => linha.texto)
    const pagou = textos.findIndex((texto) => texto.includes('tenta sair de Agarrado: paga 25 SP; Agarrado saiu'))
    const parou = textos.indexOf('Abraço Armado parou: Goblin saiu do Agarrado')
    expect(pagou).toBeGreaterThanOrEqual(0)
    expect(parou).toBeGreaterThan(pagou)
    // Entre a saída e a parada, ninguém manteve o Abraço (os 20 SP não saíram).
    expect(textos.slice(pagou, parou).some((texto) => texto.includes('mantém Abraço Armado'))).toBe(false)
  })
})
