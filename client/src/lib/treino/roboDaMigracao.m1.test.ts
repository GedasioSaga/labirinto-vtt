// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M1), o balanceador com fichas inventadas: a
 * luta automática (o motor de verdade e o robô) com as técnicas montadas pelas peças novas.
 * - (a) o dano dividido com as somas inteiras: na dona da raça que soma +20 no corpo a corpo, 40 em 2 alvos = 20 + 20 em cada;
 * - (b) o selo com o nome inteiro de uma do catálogo: o golpe põe o selo com o nome todo;
 * - (c) a CD da Marca na passiva: o robô tenta o teste primeiro e a batalha rola contra a CD da peça.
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

/** Um boneco do lado b, com vida para não cair. */
function boneco(nome: string): Personagem {
  const alvo = ficha(nome, { forca: 1, agilidade: 1 }, { hp: 5000, sp: 100, escudo: 0 }, {})
  return { ...alvo, abas: { ...alvo.abas, habilidades: [cutucada(alvo)] } }
}

/** A cena depois de `PASSOS` passos da luta da dona (lado a) contra os bonecos. */
function lutar(dono: Personagem, bonecos: readonly string[] = ['Boneco']): ReturnType<ReturnType<typeof comecarLuta>['cena']> {
  const lutadores = lutadoresDe([{ ficha: dono, lado: 'a' }, ...bonecos.map((nome) => ({ ficha: boneco(nome), lado: 'b' as const }))])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena()
}

const registro = (dono: Personagem, bonecos?: readonly string[]): string[] => lutar(dono, bonecos).registro.map((linha) => linha.texto)

const comTecnica = (base: Personagem, cartao: CartaoDaFicha): Personagem => ({ ...base, abas: { ...base.abas, habilidades: [cartao] } })
const BASE = ficha('Inventada', { forca: 10, agilidade: 10, percepcao: 4 }, { hp: 500, sp: 200, escudo: 0 }, {})

describe('migração das habilidades, M1, no balanceador', () => {
  it('(a) na dona Ogro, o golpe que divide com as somas inteiras dá 40 em cada um dos 2 bonecos (20 da base + 20 da raça)', () => {
    const ogra = { ...BASE, escolhas: { ...BASE.escolhas, raca: 'Ogro' } }
    const lua = tecnica('Lua Inventada', ogra, (g): MecanicaV1 => ({
      ...g,
      custos: [],
      teste: { tipo: 'naoErra' },
      dano: comDano(g, 40),
      alvo: { ...g.alvo, corpoACorpo: true, forma: { tipo: 'varios', max: 3, dividirDano: true, somaInteira: true } },
    }))
    const usou = registro(comTecnica(ogra, lua), ['Boneco A', 'Boneco B']).find((texto) => texto.includes('usa Lua Inventada')) ?? ''
    expect([...usou.matchAll(/Boneco [AB] (\d+) /gu)].map((achado) => achado[1])).toEqual(['40', '40'])
  })

  it('(b) o golpe põe o selo com o nome inteiro da condição do catálogo', () => {
    const campo = tecnica('Campo Inventado', BASE, (g): MecanicaV1 => ({ ...g, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 10), efeitos: [{ tipo: 'selo', nome: 'Preso no Campo de Contenção', duracao: 'ateTirar', natureza: 'debuff' }] }))
    const cena = lutar(comTecnica(BASE, campo))
    expect([cena.registro.some((linha) => linha.texto.includes('usa Campo Inventado')), (cena.turnos.selos ?? []).map((selo) => selo.nome)]).toEqual([true, expect.arrayContaining(['Preso no Campo de Contenção'])])
  })

  it('(c) a passiva com a Marca e a CD: o robô faz o teste e a batalha rola Percepção contra a CD 15', () => {
    const marca = { tipo: 'marca' as const, quando: 'pergunta' as const, paga: 30, teste: 'percepcao', cd: 15, como: 'ou' as const, nome: 'Marcado', vezes: 2, quem: 'todos' as const, some: true, turnos: 3 }
    const olho = tecnica('Olho Inventado', BASE, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [marca] }))
    expect(registro(comTecnica(BASE, olho)).find((texto) => texto.includes('(Olho Inventado')) ?? null).toMatch(/Percepção d20 \d+[+-]\d+ = \d+ contra CD 15/u)
  })
})
