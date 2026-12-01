// @vitest-environment node
/**
 * O ESTRESSE DO LABORATÓRIO DE MECÂNICAS (docs/design/laboratorio-de-mecanicas/PLANO.md §2, nasce na L1; projeto
 * 'lento', 1 vez no fim de cada etapa): as personas (`personas.testkit.ts`) em todos os pares, 10 lutas cada, pelo
 * motor do balanceador (`comecarLuta` com `OPCOES_DO_TREINO`, o robô do balanceador e das 100 lutas: o de hoje mais a
 * invocação) com semente fixa. Reprova com exceção, vez passada sem motivo (sem agir, de pé e sem condição nenhuma),
 * vida que não é número ou passa do máximo, luta com mais de 40 rodadas, a mesma semente com resultado diferente, ou
 * técnica de persona que nunca sai: a falta de personalização (ou o bug) que o dono pediu para caçar. Imprime "persona
 * x técnica: usos" com toda técnica (a que nunca saiu, com 0) e o que mais saiu (o Atacar, o golpe do bando).
 *
 * Sobras da L1 (29/11/2026): antes, 11 técnicas ficavam com 0 e ninguém via (a tabela só listava o que saía). O robô
 * bate com o golpe mais forte; o Golpe livre de 40 das personas ganhava de 7 técnicas, o Atacar do Brakka (Força 60)
 * ganhava do Golpe Sangrento, as 2 invocações ficavam de fora (o estresse jogava com `OPCOES_DE_HOJE`) e o Lamaçal é
 * zona, que a luta de teste não exercita (`foraDoTreino`).
 */
import { describe, expect, it } from 'vitest'
import { selosDoToken } from '../batalha/selos'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { COBERTURA_DOS_EFEITOS } from '../treino/coberturaDoRobo'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { comecarLuta, type ResumoDaLuta } from '../treino/lutaAutomatica'
import { OPCOES_DO_TREINO } from '../treino/opcoesDoRobo'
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

/**
 * As técnicas que a luta de teste não exercita, com o motivo do registro de cobertura do robô (`coberturaDoRobo.ts`,
 * um lugar só). A linha que virar "robô" tira a técnica daqui sozinha, e o estresse passa a cobrar o uso dela.
 */
function foraDoTreino(): ReadonlyMap<string, string> {
  const fora = new Map<string, string>()
  const zona = COBERTURA_DOS_EFEITOS.zona
  if (zona.como === 'pula') fora.set('Geomante x Lamaçal', zona.motivo)
  // B7: a zona vale com o mapa (`pelaOpcao('mapa')` na cobertura); o estresse joga com o robô das 100 lutas, sem o mapa.
  else if (!OPCOES_DO_TREINO.mapa) fora.set('Geomante x Lamaçal', 'zona no chão: vale com o mapa (B7), e o estresse joga com o robô das 100 lutas, sem o mapa')
  // L3: a reação com técnica (o Revide do Brakka). O estresse joga com o robô das 100 lutas, sem as reações do balanceador
  // (B6); o robô do balanceador a usa (roboDaReacao.test.ts, "L3 do laboratório").
  if (!OPCOES_DO_TREINO.reacoes) fora.set('Brakka x Revide', 'reação com técnica: o estresse joga com o robô das 100 lutas, sem as reações do balanceador')
  // L3 (FORA): o "Comando: Ataque!" da Mira dá a ação à Presa, que não entra no 1 contra 1 do estresse; o robô do balanceador
  // o usa (lib/treino/roboForaDaVez.test.ts).
  if (!OPCOES_DO_TREINO.contraAtaque) fora.set('Mira x Comando: Ataque!', 'age fora da vez: o estresse joga 1 contra 1 com o robô das 100 lutas, sem a Presa e sem o contra-ataque do balanceador')
  // L3 (GUA): a Guarda do Bastião põe o "Guardado" num colega (nunca nele), e o 1 contra 1 do estresse não tem colega; o robô
  // do balanceador a usa com a Clériga (lib/treino/roboDaGuarda.test.ts).
  fora.set('Bastião x Guarda', 'guarda: o estresse joga 1 contra 1, sem um colega para guardar')
  return fora
}

function lutar(a: PersonaDoLaboratorio, b: PersonaDoLaboratorio, semente: number): LutaContada {
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: a.ficha, lado: 'a' }, { ficha: b.ficha, lado: 'b' }]), semente, tetos: TETOS, opcoes: OPCOES_DO_TREINO })
  const usos = new Map<string, number>()
  const semMotivo: string[] = []
  const agiram = new Set<string>()
  const idDaVida = recursoDeVida(SISTEMA_DO_LABORATORIO)?.id ?? 'hp'
  /** Mais um uso na linha "persona x técnica" de quem tem a carta do token. */
  const contar = (tokenId: string, tecnica: (dona: PersonaDoLaboratorio) => string): void => {
    const nome = luta.cena().turnos.cartas.find((candidata) => candidata.tokenId === tokenId)?.nome
    const dona = [a, b].find((persona) => persona.ficha.nome === nome) ?? a
    const chave = `${nome ?? '?'} x ${tecnica(dona)}`
    usos.set(chave, (usos.get(chave) ?? 0) + 1)
  }
  while (luta.fim() === null) {
    const passo = luta.passo()
    if (passo === null) break
    if (passo.tipo === 'agir') {
      agiram.add(passo.tokenId)
      const { pedido } = passo
      contar(passo.tokenId, (dona) => (pedido.tipo === 'habilidade' ? nomeDaTecnica(dona, pedido.cartaoId) : pedido.tipo))
    }
    if (passo.tipo === 'invocar') {
      agiram.add(passo.tokenId)
      const { cartaoId } = passo.pedido
      contar(passo.tokenId, (dona) => nomeDaTecnica(dona, cartaoId))
    }
    if (passo.tipo === 'bando') contar(passo.donoTokenId, () => 'golpe do bando')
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
  it('todos os pares, 10 lutas cada, sem exceção, sem vez perdida, vida legível, até 40 rodadas, a mesma semente dá o mesmo fim e toda técnica sai', { timeout: TETO_DO_TESTE_MS }, () => {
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
    // Toda técnica de toda persona entra na tabela, a que nunca saiu com 0; a que nunca saiu reprova, menos a de fora do treino.
    const fora = foraDoTreino()
    for (const persona of PERSONAS) {
      for (const cartao of persona.ficha.abas[ABA_DAS_TECNICAS] ?? []) {
        const chave = `${persona.ficha.nome} x ${cartao.nome}`
        if ((usos.get(chave) ?? 0) > 0) continue
        usos.set(chave, 0)
        if (!fora.has(chave)) problemas.push(`${chave}: nunca saiu em ${lutas} lutas`)
      }
    }
    const motivo = (chave: string): string => {
      const porque = fora.get(chave)
      return porque === undefined ? '' : ` (fora do treino: ${porque})`
    }
    const linhas = [...usos.entries()].sort(([x], [y]) => x.localeCompare(y, 'pt-BR')).map(([chave, quantos]) => `  ${chave}: ${quantos}${motivo(chave)}`)
    console.log(`Estresse do laboratório: ${lutas} lutas em ${ms} ms\npersona x técnica: usos\n${linhas.join('\n')}`)
    expect(problemas).toEqual([])
  })
})
