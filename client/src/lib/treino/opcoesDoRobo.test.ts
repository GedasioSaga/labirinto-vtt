// @vitest-environment node
/**
 * O ROBÔ DE HOJE NO SITE (balanceador completo, docs/design/balanceador-completo/PLANO.md, B3, teste 3): com
 * `OPCOES_DE_HOJE` às claras, o duelo do site (`lobby-site/dados/roboDoDuelo.ts`) e a luta v4 (`luta.ts`, o robô no
 * lugar do Judge) dão o MESMO registro de antes da B3, letra por letra. Os números foram gravados em 29/11/2026 com o
 * robô da main em efc3d3c7 (robo.ts, luta.ts, lutaAutomatica.ts e roboDoDuelo.ts como em fb3f4e30), antes de a B3 mexer
 * nele. Se a regra do motor mudar de propósito, regrave os números: o teste existe para o robô do site não mudar sem
 * querer (risco 1 do plano).
 */
import { describe, expect, it } from 'vitest'
import { passoDoRobo, type GolpesDaVez } from '../../lobby-site/dados/roboDoDuelo'
import { hashEstavel } from '../itens/conversao/comum'
import { criarDuelo, VOLTA_DO_AUSENTE_MS, type DueloGravado, type JogadaDoDuelo, type MotorDoDuelo } from './duelo'
import { MARINHEIRO, SISTEMA_DO_TESTE, VINCENT, ze } from './fichasDeTreino.testkit'
import { ajustesPadraoDoJuiz } from './juiz'
import { aplicarJogadaNaLuta, criarLuta, marcarAusenteNaLuta, tirarAusentes, type EstadoDaLuta, type InscricaoNaLuta } from './luta'
import { OPCOES_DE_HOJE } from './opcoesDoRobo'
import { jogadaDoRobo } from './robo'
import { criarSorteio } from './sorteio'

/** Teto de passos de cada luta do teste: as duas acabam bem antes (o duelo e a luta v4 também têm os tetos deles). */
const PASSOS_MAX = 600

function motorDaSemente(semente: number): MotorDoDuelo {
  const sorteio = criarSorteio(semente)
  return { sistema: SISTEMA_DO_TESTE, rolarD20: () => sorteio.d20() }
}

/** O registro inteiro em um número: o hash estável (FNV-1a, o da conversão dos itens) do texto das linhas, da mais velha à mais nova. */
function hashDoRegistro(linhas: readonly { texto: string }[]): string {
  return hashEstavel(JSON.stringify(linhas.map((linha) => linha.texto)))
}

/** O Vincent (a marca) contra o Marinheiro, os dois lados jogados pelo robô do site até o fim. */
function dueloDoRobo(semente: number): DueloGravado {
  const motor = motorDaSemente(semente)
  const criado = criarDuelo({ id: 'duelo_b3', a: { contaId: 'conta_ana', nome: 'Ana', fichas: [{ ...VINCENT, dono: 'conta_ana' }] }, b: { contaId: 'conta_bia', nome: 'Bia', fichas: [{ ...MARINHEIRO, dono: 'conta_bia' }] } }, motor)
  if (!criado.ok) throw new Error(`duelo recusado: ${criado.motivo}`)
  let duelo = criado.duelo
  let golpesDaVez: GolpesDaVez | null = null
  for (let passo = 0; passo < PASSOS_MAX && duelo.fim === null; passo += 1) {
    const feito = passoDoRobo(duelo, motor, golpesDaVez, () => true)
    if (feito === null) break
    duelo = feito.duelo
    golpesDaVez = feito.golpesDaVez
  }
  return duelo
}

/** A conta dona da vaga do token. */
function contaDoToken(luta: EstadoDaLuta, tokenId: string): string | null {
  return luta.lutadores.vagas.find((vaga) => vaga.tokenId === tokenId)?.contaId ?? null
}

/**
 * A luta v4 com o mestre como Judge (o Vincent no lado dele) contra a Ana (o Zé): o mestre some, o robô assume as
 * fichas dele (`jogarPeloRobo`, o caminho de `luta.ts`) e a Ana joga pelo robô de fora, até o fim.
 */
function lutaV4DoRobo(semente: number): EstadoDaLuta {
  const motor = motorDaSemente(semente)
  const mestre: InscricaoNaLuta = { contaId: 'conta_mestre', nome: 'Mestre', papel: 'juiz', lado: 'b', fichas: [{ ...VINCENT, dono: 'conta_mestre' }], juiz: { ajustes: ajustesPadraoDoJuiz(), base: null } }
  const ana: InscricaoNaLuta = { contaId: 'conta_ana', nome: 'Ana', papel: 'jogador', lado: 'a', fichas: [{ ...ze(60), dono: 'conta_ana' }] }
  const criada = criarLuta({ id: 'luta_b3', modo: 'times', inscricoes: [ana, mestre] }, motor)
  if (!criada.ok) throw new Error(`luta recusada: ${criada.motivo}`)
  let luta = tirarAusentes(marcarAusenteNaLuta(criada.luta, 'conta_mestre', 0), motor, VOLTA_DO_AUSENTE_MS)
  for (let passo = 0; passo < PASSOS_MAX && luta.fim === null; passo += 1) {
    const { turnos, regras } = luta.cena
    const jogada = jogadaDoRobo({ turnos, regras, vagas: luta.lutadores.vagas, personagens: luta.lutadores.personagens, sistema: SISTEMA_DO_TESTE, golpesNaVez: 0 }, OPCOES_DE_HOJE)
    if (jogada === null) break
    const contaId = contaDoToken(luta, jogada.tipo === 'reagir' ? jogada.pedido.tokenId : jogada.tokenId)
    if (contaId !== 'conta_ana') break
    const { seq } = luta
    const tentativas: JogadaDoDuelo[] =
      jogada.tipo === 'reagir'
        ? [{ tipo: 'reagir', seq, pedido: jogada.pedido }]
        : [...jogada.golpes.map((pedido): JogadaDoDuelo => ({ tipo: 'agir', seq, vez: jogada.esperado, pedido })), { tipo: 'passar', seq, vez: jogada.esperado }]
    // Uma tentativa por vez, parando na 1ª aceita: a recusada não rola dado, a aceita rola, e a seguinte não pode rolar.
    const aceita = primeiraAceita(luta, motor, contaId, tentativas)
    if (aceita === null) break
    luta = aceita
  }
  return luta
}

/** A luta depois da 1ª tentativa que a regra aceita, ou `null` se recusou todas. */
function primeiraAceita(luta: EstadoDaLuta, motor: MotorDoDuelo, contaId: string, tentativas: readonly JogadaDoDuelo[]): EstadoDaLuta | null {
  for (const tentativa of tentativas) {
    const feito = aplicarJogadaNaLuta(luta, motor, contaId, tentativa)
    if (feito.ok) return feito.luta
  }
  return null
}

describe('o robô do site com OPCOES_DE_HOJE (B3)', () => {
  it('o duelo do Vincent contra o Marinheiro dá o registro de antes, letra por letra', () => {
    const duelo = dueloDoRobo(7)
    expect(duelo.fim).not.toBeNull()
    expect({ linhas: duelo.cena.registro.length, hash: hashDoRegistro(duelo.cena.registro) }).toEqual({ linhas: 39, hash: 'b32a1dca176b2084' })
  })

  it('a luta v4 com o robô no lugar do Judge dá o registro de antes, letra por letra', () => {
    const luta = lutaV4DoRobo(7)
    expect(luta.fim).not.toBeNull()
    expect({ linhas: luta.cena.registro.length, hash: hashDoRegistro(luta.cena.registro) }).toEqual({ linhas: 71, hash: 'c43ae1301a2823c4' })
  })
})
