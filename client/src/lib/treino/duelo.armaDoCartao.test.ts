// @vitest-environment node
/**
 * W1 do bloco 13 (pendência da B10d-Worker-duelo, docs/design/balanceador-completo/PLANO.md): a campanha publicada antes de
 * 26/11 e não publicada de novo guarda na nuvem a ficha com a arma só no cartão da aba Armas, sem a mochila. O app converte
 * ao abrir o mapa (`stores/conversaoDosItens.ts`); o Worker não abre mapa, então converte na leitura (`fichaDaLuta`,
 * lobby/nuvem/src/fichaDaLuta.ts) antes do duelo e da luta. Sem isso, o Atacar dessa ficha volta "A arma não está equipada".
 */
import { describe, expect, it } from 'vitest'
import { fichaDaLuta } from '../../../../lobby/nuvem/src/fichaDaLuta'
import { armasDe } from '../batalha/leituraDaFicha'
import type { PedidoDeAcao } from '../batalha/combate'
import { cartaDaVez } from '../batalha/turnos'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { aplicarJogada, criarDuelo, type DueloGravado, type MotorDoDuelo, type ResultadoDaJogada } from './duelo'
import { MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'

const CONTA_A = 'conta_a'
const CONTA_B = 'conta_b'
const MOTOR: MotorDoDuelo = { sistema: SISTEMA_DO_TESTE, rolarD20: () => 10 }

/** A ficha como a nuvem a guarda desde antes de 26/11: o cartão da Espada na aba Armas e nenhuma mochila. */
function publicadaAntes(ficha: Personagem, contaId: string): Personagem {
  const { mochila: _semMochila, ...resto } = ficha
  return { ...resto, dono: contaId }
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

/** A vida de agora pela vaga do token (a cópia da ficha no duelo tem o id da vaga). */
function vidaDe(duelo: DueloGravado, tokenId: string): number | null {
  const recurso = recursoDeVida(SISTEMA_DO_TESTE)
  const vaga = duelo.lutadores.vagas.find((candidata) => candidata.tokenId === tokenId)
  const copia = duelo.lutadores.personagens.find((personagem) => personagem.id === vaga?.personagemId)
  return recurso === null || copia === undefined ? null : (vidaDoPersonagem(copia, recurso)?.atual ?? null)
}

describe('W1: o duelo do site com a ficha publicada antes da conversão dos itens', () => {
  it('a Espada só no cartão vira a arma equipada na leitura, e o Atacar do Zé tira 80 do Marinheiro', () => {
    const doZe = fichaDaLuta(publicadaAntes(ze(60), CONTA_A))
    expect(armasDe(doZe).map((arma) => arma.nome)).toEqual(['Espada'])
    const criado = criarDuelo({ id: 'duelo_w1', a: { contaId: CONTA_A, nome: 'Ana', fichas: [doZe] }, b: { contaId: CONTA_B, nome: 'Bia', fichas: [fichaDaLuta(publicadaAntes(MARINHEIRO, CONTA_B))] } }, MOTOR)
    if (!criado.ok) throw new Error(`duelo recusado: ${JSON.stringify(criado)}`)
    let duelo = criado.duelo
    const tokenDoZe = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'a')?.tokenId
    const tokenDoMarinheiro = duelo.lutadores.vagas.find((vaga) => vaga.lado === 'b')?.tokenId
    if (tokenDoZe === undefined || tokenDoMarinheiro === undefined) throw new Error('sem as vagas do duelo')
    if (cartaDaVez(duelo.cena.turnos)?.tokenId === tokenDoMarinheiro) duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_B, { tipo: 'passar', seq: duelo.seq, vez: vezDe(duelo) }), 'a Bia passar a vez')
    const [espada] = armasDe(doZe)
    if (espada === undefined) throw new Error('o Zé sem a Espada')
    const pedido: PedidoDeAcao = { tipo: 'atacar', armaId: espada.id, alvos: [{ tokenId: tokenDoMarinheiro, dano: null }], surpresa: false, perfurante: false }
    duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_A, { tipo: 'agir', seq: duelo.seq, vez: vezDe(duelo), pedido }), 'o Atacar do Zé')
    const golpe = duelo.cena.turnos.golpes?.[0]
    if (golpe !== undefined) duelo = aceita(aplicarJogada(duelo, MOTOR, CONTA_B, { tipo: 'reagir', seq: duelo.seq, pedido: { tipo: 'naoReagir', golpeId: golpe.id, tokenId: tokenDoMarinheiro } }), 'a Bia não reagir')
    expect(vidaDe(duelo, tokenDoMarinheiro)).toBe(520)
  })
})
