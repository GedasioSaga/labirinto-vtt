// @vitest-environment node
/**
 * L6 do laboratório (PRO e ACO, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6), o caso do robô (regra do dono: toda
 * mecânica nova entra no balanceador; linhas `soMiraQuemPos`, `naoQuemPos` e `acoes` em `coberturaDoRobo.ts`):
 *  1. o Bastião Provocador provoca a Rosa: enquanto o Provocado (forte) dura, a vez da Rosa nunca tira vida da Clériga ferida
 *     (o alvo de sempre, a mais ferida) e bate no Bastião; com o leve, a Rosa ainda mira a Clériga, com desvantagem.
 *  2. a Inspirar Pressa da Clériga: quem começa a vez com a Pressa gasta 2 Simples nela.
 */
import { describe, expect, it } from 'vitest'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { cartaDaVez } from '../batalha/turnos'
import { bastiaoProvocador, cleriga, comAs, inspirarPressa, provocar, PROVOCADO_LEVE, rosa, SISTEMA_DO_LABORATORIO, brakka } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3012
const LUTAS = 5

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

/** A vez de agora é de `nome`, e ele começa o passo com um selo que começa com `selo`? */
function vezDeComSelo(luta: LutaEmAndamento, nome: string | null, selo: string): { nome: string; vezId: string } | null {
  const { turnos } = luta.cena()
  const vez = cartaDaVez(turnos)
  const dono = vez === null ? undefined : luta.mesa().personagens().find((personagem) => personagem.id === vez.personagemId)
  if (vez === null || dono === undefined || (nome !== null && dono.nome !== nome)) return null
  return (turnos.selos ?? []).some((umSelo) => umSelo.tokenId === vez.tokenId && umSelo.nome.startsWith(selo)) ? { nome: dono.nome, vezId: vez.id } : null
}

/** A Clériga ferida (250 de 500): a mais ferida, o alvo que a Rosa escolheria sem o Provocar. */
const clerigaFerida: Personagem = { ...cleriga.ficha, recursos: { ...cleriga.ficha.recursos, hp: 250 } }

describe('L6 do laboratório: o robô e o controle', () => {
  it('PRO: provocada pelo Bastião, a Rosa não tira vida da Clériga e bate nele; com o leve, mira a Clériga com desvantagem', () => {
    let vezesProvocada = 0
    let tirouDaCleriga = 0
    let tirouDoBastiao = 0
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: bastiaoProvocador.ficha, lado: 'a' }, { ficha: clerigaFerida, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      while (luta.resumo() === null) {
        const provocada = vezDeComSelo(luta, 'Rosa', 'Provocado') !== null
        const antes = { cleriga: hpDe(luta, 'Clériga'), bastiao: hpDe(luta, 'Bastião Provocador') }
        luta.passo()
        if (!provocada) continue
        vezesProvocada++
        tirouDaCleriga += Math.max(0, antes.cleriga - hpDe(luta, 'Clériga'))
        tirouDoBastiao += Math.max(0, antes.bastiao - hpDe(luta, 'Bastião Provocador'))
      }
    }
    expect(vezesProvocada).toBeGreaterThan(0)
    expect(tirouDaCleriga).toBe(0)
    expect(tirouDoBastiao).toBeGreaterThan(0)

    // O leve: a Rosa segue no alvo de sempre (a Clériga), e a reação dela sai com vantagem ("ataca com desvantagem").
    const bastiaoLeve: Personagem = { ...bastiaoProvocador.ficha, abas: { ...bastiaoProvocador.ficha.abas, [ABA_DAS_TECNICAS]: [provocar(bastiaoProvocador.ficha, PROVOCADO_LEVE)] } }
    let comDesvantagem = false
    for (let n = 0; n < LUTAS && !comDesvantagem; n++) {
      const lutadores = lutadoresDe([{ ficha: bastiaoLeve, lado: 'a' }, { ficha: clerigaFerida, lado: 'a' }, { ficha: rosa.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      while (luta.resumo() === null && !comDesvantagem) {
        luta.passo()
        comDesvantagem = luta.cena().registro.some((linha) => linha.texto.includes('Provocado (leve): ataca com desvantagem'))
      }
    }
    expect(comDesvantagem).toBe(true)
  }, 120_000)

  it('ACO: quem começa a vez com a Pressa da Inspirar Pressa gasta 2 Simples nela', () => {
    const clerigaComPressa = comAs(cleriga.ficha, [inspirarPressa(cleriga.ficha)])
    let vezesComPressa = 0
    let maisSimples = 0
    for (let n = 0; n < LUTAS; n++) {
      const lutadores = lutadoresDe([{ ficha: clerigaComPressa, lado: 'a' }, { ficha: rosa.ficha, lado: 'a' }, { ficha: brakka.ficha, lado: 'b' }])
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
      // As vezes que começaram com a Pressa (rodada e carta) e as Simples que cada uma gastou.
      const gastasNaVez = new Map<string, number>()
      while (luta.resumo() === null) {
        const { turnos } = luta.cena()
        const vez = cartaDaVez(turnos)
        const chave = vez === null ? null : `${turnos.rodada}:${vez.id}`
        if (chave !== null && vezDeComSelo(luta, null, 'Pressa') !== null && !gastasNaVez.has(chave)) gastasNaVez.set(chave, 0)
        luta.passo()
        if (vez === null || chave === null || !gastasNaVez.has(chave)) continue
        gastasNaVez.set(chave, Math.max(gastasNaVez.get(chave) ?? 0, luta.cena().turnos.gastos[vez.id]?.simples ?? 0))
      }
      vezesComPressa += gastasNaVez.size
      maisSimples += [...gastasNaVez.values()].filter((simples) => simples >= 2).length
    }
    expect(vezesComPressa).toBeGreaterThan(0)
    expect(maisSimples).toBeGreaterThan(0)
  }, 120_000)
})
