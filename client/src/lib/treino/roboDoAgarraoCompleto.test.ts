// @vitest-environment node
/**
 * PEDIDOS DO DONO DE 30/11/2026 na luta automática do balanceador (regra do dono: toda mecânica nova entra no robô). O
 * Juggernaut (Força 40) usa o Abraço Armado, que põe o Agarrado: "no começo de cada vez dele, perde vida igual à Força
 * de quem pôs" (`COBERTURA_DAS_CONTAS_DA_VEZ.atributo`) e "toma +10 de dano por golpe" (`COBERTURA_DAS_OPCOES_DO_DANO_CURA
 * .emNumero`). O Goblin agarrado perde 40 por vez, e o golpe seguinte do Juggernaut nele leva os +10.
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
  pecas: [
    { tipo: 'vez', quando: 'comeco', faz: 'tira', v: 1, conta: 'atributo', atr: 'forca', recurso: 'vida' },
    { tipo: 'danoCura', recV: 10, emNumero: { recV: true } },
  ],
  prazo: { modo: 'ateTirar', deNovo: 'renova' },
  saidas: [],
}

/** O Abraço bate mais que o Atacar dele: o robô o escolhe primeiro; na espera de 3, ataca. */
function juggernaut() {
  const base = ficha('Juggernaut', { forca: 40, agilidade: 60, resistencia: 40 }, { hp: 2000, sp: 300, escudo: 0 }, {})
  const agarra: Efeito = { tipo: 'selo', nome: 'Agarrado', duracao: 'ateTirar', propria: AGARRADO }
  const cartao = tecnica('Abraço Armado', base, (golpe) => ({
    ...golpe,
    acao: 'completa',
    custos: [{ recurso: 'sp', quanto: { fixo: 30 }, quando: 'aoUsar' }],
    limite: { recarga: 3 },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 200),
    efeitos: [agarra],
  }))
  return comAs(base, [{ ...cartao, campos: { ...cartao.campos, [CAMPO_DO_TEMPO]: '3' } }])
}

describe('o robô e o agarrão completo', () => {
  it('o Goblin agarrado perde a Força do Juggernaut (40) por vez, e o golpe seguinte nele leva os +10', () => {
    const goblin = ficha('Goblin', { forca: 10, agilidade: 10, resistencia: 10 }, { hp: 3000, sp: 200, escudo: 0 }, {})
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: juggernaut(), lado: 'a' }, { ficha: goblin, lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES })
    const textos = (): string[] => luta.cena().registro.map((linha) => linha.texto)
    const agarrou = (): number => textos().findIndex((texto) => texto.startsWith('Juggernaut usa Abraço Armado em Goblin'))
    // O Aplicar do começo da vez do Goblin (a luta automática aplica) e o golpe do Juggernaut nele com o Agarrado.
    const tirou = (texto: string): boolean => texto.startsWith('Goblin sofre com Agarrado: -40 HP')
    const maisDez = (texto: string): boolean => texto.startsWith('Juggernaut usa') && texto.includes('em Goblin') && texto.endsWith('Agarrado +10')
    for (let passo = 0; passo < PASSOS_MAX && luta.resumo() === null; passo += 1) {
      const depois = textos().slice(Math.max(0, agarrou()))
      if (agarrou() >= 0 && depois.some(tirou) && depois.some(maisDez)) break
      luta.passo()
    }
    const depois = textos().slice(Math.max(0, agarrou()))
    expect(agarrou(), textos().join('\n')).toBeGreaterThanOrEqual(0)
    expect(depois.some(tirou), depois.join('\n')).toBe(true)
    expect(depois.some(maisDez), depois.join('\n')).toBe(true)
  })
})
