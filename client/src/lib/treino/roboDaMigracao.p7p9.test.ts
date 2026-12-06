// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P7 a P9), o balanceador com fichas inventadas: a luta
 * automática (o motor de verdade e o robô) com as técnicas montadas pelas peças novas.
 * - P7: o golpe corpo a corpo sem a raça: na dona da raça que soma +20 no corpo a corpo, o golpe sai com o dano dele só.
 * - P8: a técnica mantida que dá carga: o robô a mantém e cada vez mantida soma Concentração.
 * - P9: o dreno no fim da vez: no fim da vez do alvo com o selo, ele perde SP e a dona ganha SP e perde parte do HP máximo
 *   (o motor acha a regra pelo cartão montado da ficha de quem pôs o selo, R2).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 24

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 1) }))

/** O registro de `PASSOS` passos da luta da dona (lado a) contra o Boneco (com SP para perder). */
function registro(dono: Personagem): string[] {
  const alvo = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 100, escudo: 0 }, {})
  const boneco = { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
  const lutadores = lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: boneco, lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto)
}

const comTecnica = (base: Personagem, cartao: CartaoDaFicha): Personagem => ({ ...base, abas: { ...base.abas, habilidades: [cartao] } })

describe('migração das habilidades, P7 a P9, no balanceador', () => {
  it('P7: na dona Ogro, o golpe corpo a corpo sem a raça sai com 30 (sem o +20)', () => {
    const base = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})
    const ogra = { ...base, escolhas: { ...base.escolhas, raca: 'Ogro' } }
    const chute = tecnica('Chute Inventado', ogra, (g): MecanicaV1 => ({ ...g, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 30), alvo: { ...g.alvo, corpoACorpo: true, corpoACorpoSemRaca: true } }))
    const usou = registro(comTecnica(ogra, chute)).find((texto) => texto.includes('usa Chute Inventado')) ?? null
    expect(usou === null ? null : /: (\d+) /u.exec(usou)?.[1]).toBe('30')
  })

  it('P8: o robô mantém a técnica que dá carga e a Concentração sobe; P9: no fim da vez do Boneco com o selo, ele perde SP e a dona ganha SP e perde 2% do HP', () => {
    const base = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})
    const campo = tecnica('Campo Inventado', base, (g): MecanicaV1 => ({ ...g, teste: { tipo: 'naoErra' }, dano: comDano(g, 40), custos: [{ recurso: 'sp', quanto: { fixo: 4 }, quando: 'porTurno', cargaPorVez: true }] }))
    const brasa = tecnica('Brasa Inventada', base, (g): MecanicaV1 => ({
      ...g,
      teste: { tipo: 'naoErra' },
      dano: comDano(g, 10),
      custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }],
      efeitos: [{ tipo: 'selo', nome: 'Brasa Inventada', duracao: 'ateTirar', natureza: 'debuff', drenoNoFimDaVez: { alvoSp: 12, donoSp: 8, donoHpPorcento: 2 } }],
    }))
    const comCampo = registro(comTecnica(base, campo))
    const comBrasa = registro(comTecnica(base, brasa))
    expect([comCampo.some((texto) => texto.includes('(paga 4 SP; Concentração 2)')), comBrasa.find((texto) => texto.startsWith('Fim da vez: Brasa Inventada em Boneco')) ?? null]).toEqual([true, 'Fim da vez: Brasa Inventada em Boneco: -12 SP; Inventada +8 SP, -10 HP'])
  })
})
