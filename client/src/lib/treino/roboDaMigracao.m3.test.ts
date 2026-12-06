// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M3), o balanceador com fichas inventadas:
 * a luta automática (o motor de verdade e o robô) com a técnica montada pela peça Reage como sempre.
 * - (a) com "esquivar" marcada na peça, o robô reage com ela no golpe forte (a saída que anula, como a de texto que diz
 *   "esquiva" de hoje), pagando o SP;
 * - (b) sem a saída marcada (quem reage escolhe), o robô não a usa: fica no d20 de sempre (o "escolher" de hoje).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaDaMecanica } from '../batalha/mecanica/pecas'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 13
const PASSOS = 60
/** O golpe do boneco: 40% da vida da dona (o robô pede a técnica a partir de 25%). */
const DANO_DO_BONECO = 200

/** Um boneco do lado b, com vida para não cair e um golpe forte. */
function boneco(nome: string): Personagem {
  const alvo = ficha(nome, { forca: 1, agilidade: 1 }, { hp: 5000, sp: 100, escudo: 0 }, {})
  const pancada = tecnica('Pancada', alvo, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, DANO_DO_BONECO) }))
  return { ...alvo, abas: { ...alvo.abas, habilidades: [pancada] } }
}

const BASE = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})

/** A técnica na vez ou no lugar da reação, sem defesa própria: 4 SP, sem dano, um selo curto no alvo. */
function reflexo(peca: PecaDaMecanica): CartaoDaFicha {
  return tecnica('Reflexo', BASE, (g): MecanicaV1 => ({
    ...g,
    uso: 'ativaOuReacao',
    acao: 'simples',
    custos: [{ recurso: 'sp', quanto: { fixo: 4 }, quando: 'aoUsar' }],
    limite: {},
    dano: undefined,
    teste: { tipo: 'naoErra' },
    efeitos: [{ tipo: 'selo', nome: 'Tonto', duracao: 1, natureza: 'debuff' }],
    pecas: [peca],
  }))
}

/** As linhas do registro depois de `PASSOS` passos da luta da dona (lado a) contra o boneco. */
function lutar(cartao: CartaoDaFicha): string[] {
  const dona = { ...BASE, abas: { ...BASE.abas, habilidades: [cartao] } }
  const lutadores = lutadoresDe([{ ficha: dona, lado: 'a' }, { ficha: boneco('Boneco'), lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto)
}

describe('migração das habilidades, M3, no balanceador', () => {
  it('(a) "esquivar" marcada: o robô reage com o Reflexo no golpe forte e o golpe não pega', () => {
    const reacoes = lutar(reflexo({ tipo: 'reageComoSempre', sugerida: 'esquiva' })).filter((texto) => texto.includes('reage com Reflexo'))
    expect([reacoes.length > 0, reacoes[0]]).toEqual([true, expect.stringContaining('esquiv')])
  })

  it('(b) sem saída marcada: o robô não reage com o Reflexo (fica no d20 de sempre)', () => {
    const registro = lutar(reflexo({ tipo: 'reageComoSempre' }))
    expect([registro.some((texto) => texto.includes('Pancada')), registro.filter((texto) => texto.includes('reage com Reflexo'))]).toEqual([true, []])
  })
})
