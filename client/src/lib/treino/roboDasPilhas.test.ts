// @vitest-environment node
/**
 * L5 do laboratório de mecânicas (PIL, docs/design/laboratorio-de-mecanicas/PLANO.md §6, teste 3): o gatilho da condição
 * "Ao chegar a N pilhas". A Toxina Cumulativa da Sombra é o Envenenado (soma pilha, teto 5) com "ao chegar a 5 pilhas:
 * Paralisado por 1 turno, e some". O caso do robô (regra do dono: toda mecânica nova entra no balanceador) é a linha
 * `pilhas` de `COBERTURA_DO_GATILHO_DA_CONDICAO`. 3 testes:
 *  - L5d com o mapa da B7: a pega com teste da zona que junta as pilhas estoura na hora, na linha da pega;
 *  - 5 acertos paralisam: o 5º acerto já estoura (a 5ª pilha nunca fica de pé entre um passo e outro), a Toxina some e o
 *    alvo fica Paralisado, com a linha no registro;
 *  - em 20 lutas automáticas (a Sombra contra o Bastião, com o teste de acerto de sempre), a Toxina estoura.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { bastiao, comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { lerCondicaoPropria } from '../condicoesProprias'
import type { CondicaoPropria } from '../../types/map'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const TOXINA = 'Toxina Cumulativa'
const PARALISADO = 'Paralisado'
const PILHAS_DO_ESTOURO = 5
/** O prazo longo e sem saída por teste: o Bastião (Resistência 60) não se livra da Toxina antes das 5 pilhas. */
const TURNOS_DA_TOXINA = 10
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas de 2 fichas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 120_000
const LINHA_DO_ESTOURO = `${TOXINA} estourou (${PILHAS_DO_ESTOURO} pilhas): ${PARALISADO} por 1 turno; ${TOXINA} saiu`

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

/** A Toxina Cumulativa: o Envenenado com o gatilho de pilhas, criada na técnica (como o mestre a montaria no editor). */
const TOXINA_CUMULATIVA: CondicaoNaHabilidade = {
  nome: TOXINA,
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [
    ...ENVENENADO.pecas,
    { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: PILHAS_DO_ESTOURO, pecas: [{ tipo: 'condicao', nome: PARALISADO, duracao: 1 }] } },
  ],
  prazo: { ...ENVENENADO.prazo, n: TURNOS_DA_TOXINA },
  saidas: [],
}

/** A Sombra com a Toxina Cumulativa no lugar do Envenenado de fábrica; `naoErra` = os acertos contados um a um. */
function sombraDaToxina(naoErra: boolean): Personagem {
  // A Sombra das personas (Agilidade 60, Força 40, 450 de vida) só com a Toxina: sem o Envenenado de fábrica ao lado.
  const base = ficha('Sombra', { forca: 40, agilidade: 60, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 450, sp: 200, escudo: 0 }, {})
  return comAs(base, [
    tecnica(TOXINA, base, (golpe) => ({
      ...golpe,
      custos: [],
      ...(naoErra ? { teste: { tipo: 'naoErra' as const } } : {}),
      dano: comDano(golpe, 45),
      efeitos: [{ tipo: 'selo', nome: TOXINA, duracao: TURNOS_DA_TOXINA, propria: TOXINA_CUMULATIVA }],
    })),
  ])
}

/** As pilhas da Toxina no Bastião agora (0 = sem ela) e se ele está Paralisado. */
function noBastiao(luta: LutaEmAndamento): { pilhas: number; paralisado: boolean } {
  const selos = luta.cena().turnos.selos ?? []
  const toxina = selos.find((selo) => selo.nome === TOXINA)
  return { pilhas: toxina === undefined ? 0 : (toxina.pilhas ?? 1), paralisado: selos.some((selo) => selo.nome === PARALISADO) }
}

/** Uma luta: os acertos da Toxina até o estouro, a maior pilha vista entre os passos e se a linha do estouro saiu. */
function umaLuta(naoErra: boolean, semente: number): { acertosAteOEstouro: number | null; maiorPilha: number; linha: boolean } {
  const lutadores = lutadoresDe([{ ficha: sombraDaToxina(naoErra), lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente, opcoes: OPCOES_DO_BALANCEADOR })
  let acertos = 0
  let acertosAteOEstouro: number | null = null
  let maiorPilha = 0
  while (luta.resumo() === null) {
    const antes = noBastiao(luta)
    if (luta.passo() === null) break
    const depois = noBastiao(luta)
    maiorPilha = Math.max(maiorPilha, depois.pilhas)
    const estourou = antes.pilhas === PILHAS_DO_ESTOURO - 1 && depois.pilhas === 0 && depois.paralisado
    if (depois.pilhas > antes.pilhas || estourou) acertos += 1
    if (estourou && acertosAteOEstouro === null) acertosAteOEstouro = acertos
  }
  return { acertosAteOEstouro, maiorPilha, linha: luta.cena().registro.some((linha) => linha.texto.includes(LINHA_DO_ESTOURO)) }
}

/**
 * L5d no robô (T0, achado 9 do auditor do bloco 8): a pega COM teste da zona que junta N pilhas estoura NA HORA
 * (`pegaTestada` → `estouroNaPega`, no núcleo). A zona só existe com o mapa (B7), então o caso liga o `mapa`. A Toxina da
 * nuvem estoura com 2 pilhas, e a pega já põe as 2.
 */
const NUVEM = 'Nuvem Tóxica'
const PILHAS_DA_NUVEM = 2
/** A CD da pega: acima de qualquer rolagem do laboratório, para o teste falhar sempre (a pega sempre pega). */
const CD_DA_NUVEM = 60
const LUTAS_DA_NUVEM = 10
const TOXINA_DA_NUVEM = lerCondicaoPropria({
  ...TOXINA_CUMULATIVA,
  id: 'lab_cond_toxina_nuvem',
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: PILHAS_DA_NUVEM, pecas: [{ tipo: 'condicao', nome: PARALISADO, duracao: 1 }] } }],
})
if (TOXINA_DA_NUVEM === null) throw new Error('a Toxina da nuvem não leu')
const CATALOGO_DA_NUVEM: readonly CondicaoPropria[] = [TOXINA_DA_NUVEM]

/** A Sombra com a Nuvem Tóxica: dano em volta dela e a zona no chão, que pega a Toxina por teste de Resistência. */
function sombraDaNuvem(): Personagem {
  const base = ficha('Sombra', { forca: 40, agilidade: 60, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp: 450, sp: 200, escudo: 0 }, {})
  return comAs(base, [
    tecnica(NUVEM, base, (golpe) => ({
      ...golpe,
      custos: [],
      alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2 } },
      teste: { tipo: 'naoErra' },
      dano: comDano(golpe, 45),
      efeitos: [{ tipo: 'zona', rodadas: 3, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: TOXINA, turnos: 3, pilhas: PILHAS_DA_NUVEM }, teste: { atributo: 'resistencia', cd: { fixo: CD_DA_NUVEM } } }] }],
    })),
  ])
}

/** As linhas do registro em que a pega da zona já veio com o estouro (a mesma linha: na hora, não no fim da vez). */
function estourosNaPega(semente: number): number {
  const lutadores = lutadoresDe([{ ficha: sombraDaNuvem(), lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: true }, catalogo: CATALOGO_DA_NUVEM })
  while (luta.resumo() === null) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.filter((linha) => linha.texto.includes(`na zona (${NUVEM})`) && linha.texto.includes(`${TOXINA} estourou (${PILHAS_DA_NUVEM} pilhas)`)).length
}

describe('L5 (PIL): o gatilho da condição ao chegar a N pilhas', () => {
  it(
    'L5d com o mapa da B7: em 10 lutas, a pega com teste da Nuvem Tóxica estoura a Toxina na hora, na linha da pega',
    () => {
      const comEstouro = Array.from({ length: LUTAS_DA_NUVEM }, (_, n) => estourosNaPega(SEMENTE + n)).filter((linhas) => linhas > 0).length
      expect(comEstouro, 'lutas com a Toxina estourada na pega da zona').toBeGreaterThanOrEqual(LUTAS_DA_NUVEM / 2)
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it('5 acertos da Toxina Cumulativa paralisam o Bastião na hora, e a Toxina some', () => {
    expect(umaLuta(true, SEMENTE)).toEqual({ acertosAteOEstouro: PILHAS_DO_ESTOURO, maiorPilha: PILHAS_DO_ESTOURO - 1, linha: true })
  })

  it(
    'em 20 lutas automáticas da Sombra contra o Bastião, a Toxina estoura',
    () => {
      const lutas = Array.from({ length: LUTAS }, (_, n) => umaLuta(false, SEMENTE + n))
      const estouradas = lutas.filter((luta) => luta.linha && luta.acertosAteOEstouro !== null).length
      expect(estouradas).toBeGreaterThanOrEqual(LUTAS / 2)
      expect(lutas.every((luta) => luta.maiorPilha < PILHAS_DO_ESTOURO)).toBe(true)
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
