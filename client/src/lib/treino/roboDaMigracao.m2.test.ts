// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M2), o balanceador com fichas inventadas:
 * a luta automática (o motor de verdade e o robô) com a passiva montada pela peça Liga à mão.
 * - (a) a vida abaixo de 50% lembra; o robô ativa, aplica o "a cada vez" no começo de cada vez dela e a Força soma num selo
 *   só, passando das 8 vezes (um selo novo por vez parava no teto de selos da ficha);
 * - (b) a rodada 3 lembra; o robô ativa num oponente e o selo fica nele até desligar, de natureza passiva.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaLigada } from '../batalha/mecanica/pecas'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 120

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 1) }))

/** Um boneco do lado b, com vida para não cair. */
function boneco(nome: string): Personagem {
  const alvo = ficha(nome, { forca: 1, agilidade: 1 }, { hp: 5000, sp: 100, escudo: 0 }, {})
  return { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
}

/** A cena depois de `PASSOS` passos da luta da dona (lado a) contra um boneco. */
function lutar(dono: Personagem): ReturnType<ReturnType<typeof comecarLuta>['cena']> {
  const lutadores = lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: boneco('Boneco'), lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena()
}

const BASE = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 200, escudo: 0 }, {})

/** A passiva montada que liga à mão, com o alvo dado e sem custo além do que a carta pede. */
function passiva(nome: string, dono: Personagem, quem: 'si' | 'inimigos', peca: PecaLigada, custoSp = 0): CartaoDaFicha {
  return tecnica(nome, dono, (g): MecanicaV1 => ({
    ...g,
    uso: 'passiva',
    acao: 'livre',
    custos: custoSp === 0 ? [] : [{ recurso: 'sp', quanto: { fixo: custoSp }, quando: 'aoUsar' }],
    limite: { usosPorBatalha: 1 },
    dano: undefined,
    alvo: { quem, forma: { tipo: 'um' } },
    teste: { tipo: 'naoErra' },
    efeitos: [],
    pecas: [peca],
  }))
}

describe('migração das habilidades, M2, no balanceador', () => {
  it('(a) a Muralha (vida abaixo de 50%, +30 HP e Força +10 a cada vez): um selo só, com a Força somada mais de 8 vezes', () => {
    const ferida = { ...BASE, recursos: { ...BASE.recursos, hp: 100 } }
    const muralha = passiva('Muralha', ferida, 'si', { tipo: 'ligada', lembra: { quando: 'vidaAbaixo', n: 50 }, aCadaVez: { hp: 30, sp: 0, mods: [{ atributo: 'forca', valor: 10 }] } })
    const cena = lutar({ ...ferida, abas: { ...ferida.abas, habilidades: [muralha] } })
    const selos = (cena.turnos.selos ?? []).filter((selo) => selo.nome === 'Muralha')
    const forca = selos[0]?.mods?.find((mod) => mod.alvo === 'forca')?.delta ?? 0
    const aplicacoes = cena.registro.filter((linha) => linha.texto.includes('Muralha (a cada turno)')).length
    expect([selos.length, selos[0]?.turnos, selos[0]?.natureza, aplicacoes > 8, forca]).toEqual([1, null, 'passiva', true, 10 * aplicacoes])
  })

  it('(b) a Canção (rodada 3, num oponente, 15 SP): o robô ativa na rodada 3 e o selo fica no boneco até desligar', () => {
    const cancao = passiva('Canção', BASE, 'inimigos', { tipo: 'ligada', lembra: { quando: 'rodada', n: 3 } }, 15)
    const cena = lutar({ ...BASE, abas: { ...BASE.abas, habilidades: [cancao] } })
    const selo = (cena.turnos.selos ?? []).find((candidato) => candidato.nome === 'Canção')
    const ativou = cena.registro.map((linha) => linha.texto).find((texto) => texto.includes('ativou Canção')) ?? ''
    expect([selo?.turnos, selo?.natureza, ativou]).toEqual([null, 'passiva', expect.stringContaining('em Boneco (15 SP)')])
  })
})
