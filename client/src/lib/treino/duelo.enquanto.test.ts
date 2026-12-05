// @vitest-environment node
/**
 * Bloco 18 (linhas 9 e 9b do laboratório, o (e) da 9b-SOS: o Muda atributo da passiva fora das contas que leem
 * `bonusDaBatalha` sem as passivas, `lib/treino/duelo.ts`): no duelo do site, o dano da técnica que o duelo recalcula
 * (`tecnicaRecalculada`, a técnica antiga: a montada a regra refaz pelas peças) leva o bônus das passivas com o "Enquanto"
 * que vale agora, com a ordem da batalha, como o motor (`bonusDeQuemAge`). A Força da Fúria do Brakka (+20 de Força
 * enquanto a Fúria estiver ligada) muda o Golpe Antigo da Força ("Força + 25") de 85 para 105. Pela regra que o Worker
 * chama (`criarDuelo` e `aplicarJogada`). 1 teste.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../batalha/combate'
import { cartaDaVez } from '../batalha/turnos'
import { bastiao, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { aplicarJogada, criarDuelo, type DueloGravado, type MotorDoDuelo, type ResultadoDaJogada } from './duelo'
import { brakkaDaFuriaComOGolpeAntigo, DANO_DA_FORCA, FORCA_DA_FURIA, GOLPE_ANTIGO } from './enquantoLigada.testkit'

const CONTA_A = 'conta_ana'
const CONTA_B = 'conta_bia'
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

/** O dano que o duelo põe no Golpe Antigo da Força do Brakka da Ana no Bastião da Bia. */
function danoDoGolpeAntigo(ligada: boolean): number | null | undefined {
  const brakka = daConta(brakkaDaFuriaComOGolpeAntigo(ligada), CONTA_A)
  const criado = criarDuelo({ id: 'duelo_enquanto', a: { contaId: CONTA_A, nome: 'Ana', fichas: [brakka] }, b: { contaId: CONTA_B, nome: 'Bia', fichas: [daConta(bastiao.ficha, CONTA_B)] } }, MOTOR)
  if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
  let duelo = criado.duelo
  const bastiaoTok = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'b')?.tokenId
  if (bastiaoTok === undefined) throw new Error('sem a vaga do Bastião')
  // A ordem sai do sorteio: se a vez é do Bastião, a Bia passa.
  if (cartaDaVez(duelo.cena.turnos)?.tokenId === bastiaoTok) duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_B, { tipo: 'passar', seq: duelo.seq, vez: vezDe(duelo) }), 'a Bia passar a vez')
  // O cliente não manda número (o duelo recalcula); o dano vai vazio.
  const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: GOLPE_ANTIGO.id, armaId: null, alvos: [{ tokenId: bastiaoTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
  duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_A, { tipo: 'agir', seq: duelo.seq, vez: vezDe(duelo), pedido }), 'o Golpe Antigo')
  return duelo.cena.turnos.golpes?.find((golpe) => golpe.nome === GOLPE_ANTIGO.nome)?.alvos[0]?.dano
}

describe('bloco 18: o duelo do site com o "Enquanto a técnica ligada" da passiva', () => {
  it('a Força da Fúria soma no Golpe Antigo da Força só com a Fúria ligada (105 e 85)', () => {
    expect([danoDoGolpeAntigo(true), danoDoGolpeAntigo(false)]).toEqual([DANO_DA_FORCA + FORCA_DA_FURIA, DANO_DA_FORCA])
  })
})
