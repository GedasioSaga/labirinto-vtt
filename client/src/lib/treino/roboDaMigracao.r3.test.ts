// @vitest-environment node
/**
 * Migração das habilidades, rodada 3 (docs/design/migracao-habilidades/PLANO.md), o balanceador com fichas inventadas: a luta
 * automática (o motor de verdade e o robô) com a passiva da Marca que dura até ser usada. Com prazo de 1 turno a marca vence
 * antes do próximo golpe da dona; até ser usada, o próximo golpe dela no marcado dá o dobro ("marca ×2").
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import type { PecaMarca } from '../batalha/mecanica/pecas'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 24

const BASE = ficha('Inventada', { forca: 10, agilidade: 10, percepcao: 4 }, { hp: 500, sp: 200, escudo: 0 }, {})

const cutucada = (dono: Personagem): CartaoDaFicha => tecnica('Cutucada', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, 7) }))

function boneco(): Personagem {
  const alvo = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 100, escudo: 0 }, {})
  return { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
}

/** O registro de `PASSOS` passos da dona da passiva (lado a) contra o Boneco. */
function registro(marca: PecaMarca): string[] {
  const olho = tecnica('Olho Pintor', BASE, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [marca] }))
  const dona: Personagem = { ...BASE, abas: { ...BASE.abas, habilidades: [olho, cutucada(BASE)] } }
  const lutadores = lutadoresDe([{ ficha: dona, lado: 'a' }, { ficha: boneco(), lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto)
}

describe('rodada 3 no balanceador: a Marca que dura até ser usada', () => {
  it('a dona marca o Boneco pagando o SP e o próximo golpe dela no marcado dá o dobro (com 1 turno de prazo, a marca já teria vencido)', () => {
    const linhas = registro({ tipo: 'marca', quando: 'pergunta', paga: 25, teste: '', nome: 'Pintado', vezes: 2, quem: 'dono', some: true, turnos: 1, ateUsada: true })
    expect([linhas.some((texto) => texto.includes('marcou Boneco')), linhas.some((texto) => texto.includes('marca ×2'))]).toEqual([true, true])
  })
})
