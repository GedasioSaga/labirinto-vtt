// @vitest-environment node
/**
 * L10b do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Ficou da L10" (a); FRM): a forma inteira na
 * luta de teste do balanceador. O robô liga a forma pela opção `formas` (`formasNoMenu`) e o motor faz o resto.
 *
 * (a) O Urso do Kael (Escudo da forma 150, acaba quando zera): o robô liga o Urso, o Escudo soma, e os golpes do Alvo zeram
 *     o Escudo e acabam a forma. Sem o mapa, o Rugido do "ao ligar" não pega ninguém (sem casas, ninguém entra).
 * (b) O Manto de Chamas da Lyra (dura 5 vezes; ao acabar, 40 de dano em todos a até 1 casa), com o mapa: o robô anda até o
 *     Alvo para bater, e o Manto explode nele quando acaba.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { PecaTransformacao } from '../batalha/mecanica/pecas'
import { comAs, formaMontada, PARTES_DO_URSO, passivaComGatilho, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const SEM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: false, formas: true }
const COM_MAPA: OpcoesDoRobo = { ...SEM_MAPA, mapa: true }
const SEMENTE = 7
const PASSOS_MAX = 600

function lutador(nome: string, hp: number, forca = 20): Personagem {
  return ficha(nome, { forca, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
}

/** A ficha com a forma montada (`formaMontada`, como o Salvar do editor a grava) na aba Transformações. */
function comAForma(dono: Personagem, nome: string, partes: Partial<PecaTransformacao>): { ficha: Personagem } {
  return { ficha: { ...dono, abas: { ...dono.abas, transformacoes: [formaMontada(nome, dono, partes)] } } }
}

/** Anda a luta até `ate` valer (ou acabar); devolve o que viu de cada passo pelo caminho. */
function andarAte(luta: LutaEmAndamento, ate: () => boolean): void {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && !ate(); passos++) {
    if (luta.passo() === null) break
  }
}

const textos = (luta: LutaEmAndamento): string[] => luta.cena().registro.map((linha) => linha.texto)
const escudoDe = (luta: LutaEmAndamento, nome: string): number => numeroDaFicha(luta.mesa().personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'escudo')

describe('L10b (FRM): a forma inteira na luta de teste', () => {
  it('(a) o robô liga o Urso (Escudo 150), e o Escudo que zera acaba a forma', () => {
    const { ficha: kael } = comAForma(lutador('Kael', 900), 'Urso', PARTES_DO_URSO)
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: lutador('Alvo', 2000, 60), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => escudoDe(luta, 'Kael') > 0)
    expect([escudoDe(luta, 'Kael'), textos(luta).some((texto) => texto.includes('Urso (ao ligar): ninguém a até 2 casas'))]).toEqual([150, true])
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('acabou (o Escudo da forma zerou)')))
    expect(textos(luta).filter((texto) => texto.includes('Urso de Kael acabou (o Escudo da forma zerou)'))).toHaveLength(1)
  })

  it('(b) com o mapa, o Manto de Chamas da Lyra explode no Alvo colado quando acaba', () => {
    const { ficha: lyra } = comAForma(lutador('Lyra', 900), 'Manto de Chamas', { dura: 5, aoAcabar: { casas: 1, quem: 'todos', dano: 40 } })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: lyra, lado: 'a' }, { ficha: lutador('Alvo', 2000), lado: 'b' }]), semente: SEMENTE, opcoes: COM_MAPA })
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('Manto de Chamas (ao acabar)')))
    expect(textos(luta).find((texto) => texto.includes('Manto de Chamas (ao acabar)'))).toContain('Manto de Chamas (ao acabar): 40 de dano em Alvo')
  })

  it('(c) L10e: a Pele do Urso liga o Urso quando o Alvo bate, e o "ao ligar" pega o Alvo colado (o robô não liga a forma)', () => {
    const { ficha: kael } = comAForma(lutador('Kael', 900), 'Urso', PARTES_DO_URSO)
    const pele = passivaComGatilho('Pele do Urso', kael, { quando: 'aoSerAtingido', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'Urso' }, deGraca: true }] })
    // Sem a opção `formas`, só o gatilho (o motor) liga o Urso: o caso prova a forma do gatilho, não a do menu.
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAs(kael, [pele]), lado: 'a' }, { ficha: lutador('Alvo', 2000, 60), lado: 'b' }]), semente: SEMENTE, opcoes: { ...COM_MAPA, formas: false } })
    andarAte(luta, () => textos(luta).some((texto) => texto.includes('Urso (ao ligar)')))
    expect([textos(luta).find((texto) => texto.includes('Urso (ao ligar)')), escudoDe(luta, 'Kael') > 0]).toEqual([expect.stringContaining('Urso (ao ligar): Amedrontado em Alvo'), true])
  })
})
