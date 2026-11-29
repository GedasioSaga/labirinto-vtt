// @vitest-environment node
/**
 * O ESTRESSE DO LABORATÓRIO DE MECÂNICAS (docs/design/laboratorio-de-mecanicas/PLANO.md §2, nasce na L1; projeto
 * 'lento', 1 vez no fim de cada etapa): as personas (`personas.testkit.ts`) em todos os pares, 10 lutas cada, pelo
 * motor do balanceador (`comecarLuta`, o robô de hoje) com semente fixa. Reprova com exceção, vez passada sem motivo
 * (sem agir, de pé e sem condição nenhuma), vida que não é número ou passa do máximo, luta com mais de 40 rodadas, ou
 * a mesma semente com resultado diferente. Imprime "persona x técnica: usos": a técnica que nunca sai é a falta de
 * personalização (ou o bug) que o dono pediu para caçar.
 */
import { describe, expect, it } from 'vitest'
import { selosDoToken } from '../batalha/selos'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { comecarLuta, type ResumoDaLuta } from '../treino/lutaAutomatica'
import { recursoDeVida } from '../vidaDaFicha'
import { numeroDaFicha } from '../personagem'
import { PERSONAS, SISTEMA_DO_LABORATORIO, type PersonaDoLaboratorio } from './personas.testkit'

const LUTAS_POR_PAR = 10
const RODADAS_MAX = 40
/** Uma rodada a mais que o teto do plano: a luta que chega nela é a que reprova. */
const TETOS = { rodadas: RODADAS_MAX + 1, passos: 20_000 }
/** 29/11/2026, o dia do pedido. */
const SEMENTE = 2911
const TETO_DO_TESTE_MS = 300_000

interface LutaContada {
  resumo: ResumoDaLuta
  /** "Persona x técnica" → usos nesta luta. */
  usos: Map<string, number>
  /** Quem passou a vez sem agir, de pé e sem condição nenhuma. */
  semMotivo: string[]
}

function nomeDaTecnica(persona: PersonaDoLaboratorio, cartaoId: string): string {
  return (persona.ficha.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.id === cartaoId)?.nome ?? cartaoId
}

function lutar(a: PersonaDoLaboratorio, b: PersonaDoLaboratorio, semente: number): LutaContada {
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: a.ficha, lado: 'a' }, { ficha: b.ficha, lado: 'b' }]), semente, tetos: TETOS })
  const usos = new Map<string, number>()
  const semMotivo: string[] = []
  const agiram = new Set<string>()
  const idDaVida = recursoDeVida(SISTEMA_DO_LABORATORIO)?.id ?? 'hp'
  while (luta.fim() === null) {
    const passo = luta.passo()
    if (passo === null) break
    if (passo.tipo === 'agir') {
      agiram.add(passo.tokenId)
      const carta = luta.cena().turnos.cartas.find((candidata) => candidata.tokenId === passo.tokenId)
      const dona = [a, b].find((persona) => persona.ficha.nome === carta?.nome) ?? a
      const tecnica = passo.pedido.tipo === 'habilidade' ? nomeDaTecnica(dona, passo.pedido.cartaoId) : passo.pedido.tipo
      const chave = `${carta?.nome ?? '?'} x ${tecnica}`
      usos.set(chave, (usos.get(chave) ?? 0) + 1)
    }
    if (passo.tipo === 'passarVez' && passo.aceito) {
      const { turnos } = luta.cena()
      const carta = turnos.cartas.find((candidata) => candidata.tokenId === passo.tokenId)
      const ficha = luta.mesa().personagens().find((personagem) => personagem.id === carta?.personagemId)
      const dePe = ficha !== undefined && numeroDaFicha(ficha.recursos, idDaVida) > 0
      if (!agiram.has(passo.tokenId) && dePe && selosDoToken(turnos.selos, passo.tokenId).length === 0) semMotivo.push(`${carta?.nome ?? passo.tokenId} na rodada ${turnos.rodada}`)
      agiram.delete(passo.tokenId)
    }
  }
  return { resumo: luta.terminar(), usos, semMotivo }
}

describe('o estresse das personas (L1, primeira rodada)', () => {
  it('todos os pares, 10 lutas cada, sem exceção, sem vez perdida, vida legível, até 40 rodadas e a mesma semente dá o mesmo fim', { timeout: TETO_DO_TESTE_MS }, () => {
    const usos = new Map<string, number>()
    const problemas: string[] = []
    const inicio = performance.now()
    let lutas = 0
    for (let i = 0; i < PERSONAS.length; i += 1) {
      for (let j = i + 1; j < PERSONAS.length; j += 1) {
        const a = PERSONAS[i]
        const b = PERSONAS[j]
        if (a === undefined || b === undefined) continue
        const par = `${a.ficha.nome} x ${b.ficha.nome}`
        for (let n = 0; n < LUTAS_POR_PAR; n += 1) {
          const semente = SEMENTE + i * 1000 + j * 10 + n
          let contada: LutaContada
          try {
            contada = lutar(a, b, semente)
          } catch (erro) {
            problemas.push(`${par} (semente ${semente}): exceção ${erro instanceof Error ? erro.message : String(erro)}`)
            continue
          }
          lutas += 1
          const { resumo } = contada
          for (const [chave, quantos] of contada.usos) usos.set(chave, (usos.get(chave) ?? 0) + quantos)
          for (const quem of contada.semMotivo) problemas.push(`${par} (semente ${semente}): ${quem} passou a vez sem agir`)
          if (resumo.rodada > RODADAS_MAX) problemas.push(`${par} (semente ${semente}): ${resumo.rodada} rodadas`)
          for (const lutador of resumo.lutadores) {
            const vida = lutador.vida
            if (vida === null || !Number.isFinite(vida.atual) || !Number.isFinite(vida.maximo) || vida.atual > vida.maximo) problemas.push(`${par} (semente ${semente}): a vida de ${lutador.nome} é ${JSON.stringify(vida)}`)
          }
          // A mesma semente de novo: o mesmo resumo (a 1ª luta de cada par).
          if (n === 0 && JSON.stringify(lutar(a, b, semente).resumo) !== JSON.stringify(resumo)) problemas.push(`${par} (semente ${semente}): a mesma semente deu outro fim`)
        }
      }
    }
    const ms = Math.round(performance.now() - inicio)
    const linhas = [...usos.entries()].sort(([x], [y]) => x.localeCompare(y, 'pt-BR')).map(([chave, quantos]) => `  ${chave}: ${quantos}`)
    console.log(`Estresse do laboratório: ${lutas} lutas em ${ms} ms\npersona x técnica: usos\n${linhas.join('\n')}`)
    expect(problemas).toEqual([])
  })
})
