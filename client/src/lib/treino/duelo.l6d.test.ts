// @vitest-environment node
/**
 * L6d DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6c" (i)): um duelo do site até o fim
 * com um encantado, pela regra que o Worker chama (`criarDuelo` e `aplicarJogada`, lobby/nuvem/src/duelo.ts), sem o
 * `wrangler dev`. A Ana (Yume com o Encantar) encanta a Rosa da Bia, a única de pé do outro lado: o duelo acaba na hora com
 * a vitória da Ana, porque a Rosa luta agora pelo lado dela (L6c (f), `fimDaMesaDaJogada` com o lado de agora).
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../batalha/combate'
import { cartaDaVez } from '../batalha/turnos'
import { comAs, encantar, rosa, SISTEMA_DO_LABORATORIO, yume } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { aplicarJogada, criarDuelo, type DueloGravado, type MotorDoDuelo, type ResultadoDaJogada } from './duelo'

const CONTA_A = 'conta_ana'
const CONTA_B = 'conta_bia'
const ENCANTAR = encantar(yume.ficha)
const MOTOR: MotorDoDuelo = { sistema: SISTEMA_DO_LABORATORIO, rolarD20: () => 10 }

function daConta(ficha: Personagem, contaId: string): Personagem {
  return { ...ficha, dono: contaId }
}

function aceita(resultado: ResultadoDaJogada, oQue: string): DueloGravado {
  if (!resultado.ok) throw new Error(`${oQue} recusada: ${resultado.motivo}`)
  return resultado.duelo
}

function vezDe(duelo: DueloGravado): { cartaId: string; rodada: number } {
  const { vez, rodada } = duelo.cena.turnos
  if (vez === null) throw new Error('duelo sem vez')
  return { cartaId: vez, rodada }
}

describe('L6d (i): o duelo do site com um encantado, pela regra do Worker', () => {
  it('a Ana encanta a Rosa da Bia (a única de pé do outro lado): o duelo acaba com a vitória da Ana', () => {
    const criado = criarDuelo({ id: 'duelo_l6d', a: { contaId: CONTA_A, nome: 'Ana', fichas: [daConta(comAs(yume.ficha, [ENCANTAR]), CONTA_A)] }, b: { contaId: CONTA_B, nome: 'Bia', fichas: [daConta(rosa.ficha, CONTA_B)] } }, MOTOR)
    if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
    let duelo = criado.duelo
    const rosaTok = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'b')?.tokenId
    if (rosaTok === undefined) throw new Error('sem a vaga da Rosa')
    // A ordem sai do sorteio: se a vez é da Rosa, a Bia passa.
    if (cartaDaVez(duelo.cena.turnos)?.tokenId === rosaTok) duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_B, { tipo: 'passar', seq: duelo.seq, vez: vezDe(duelo) }), 'a Bia passar a vez')
    const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: ENCANTAR.id, armaId: null, alvos: [{ tokenId: rosaTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
    duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_A, { tipo: 'agir', seq: duelo.seq, vez: vezDe(duelo), pedido }), 'o Encantar')
    // O Encantar espera a reação da Rosa; a Bia não reage, e o selo pega.
    const golpe = duelo.cena.turnos.golpes?.[0]
    if (golpe !== undefined) duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_B, { tipo: 'reagir', seq: duelo.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: rosaTok } }), 'a Bia não reagir')
    expect((duelo.cena.turnos.selos ?? []).filter((selo) => selo.tokenId === rosaTok).map((selo) => selo.nome)).toContain('Encantado')
    expect(duelo.fim).toEqual({ tipo: 'vitoria', vencedor: 'a' })
  })
})
