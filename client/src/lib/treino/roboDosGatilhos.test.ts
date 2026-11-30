// @vitest-environment node
/**
 * L5 do laboratório de mecânicas (GAT, docs/design/laboratorio-de-mecanicas/PLANO.md §6), o caso do robô (regra do dono:
 * toda mecânica nova entra no balanceador): os gatilhos novos (`COBERTURA_DOS_GATILHOS_NOVOS`). Em 20 lutas automáticas
 * (Brakka com a Sede de Sangue e a Mira com a Fúria e a Presa, contra o Kael com o Instinto e a Rosa), o "ao derrubar", o
 * "ao esquivar" e o "de quem: minhas criaturas" disparam, e a ação fora da vez que a Sede de Sangue dá é usada pelo robô
 * como o contra-ataque. 1 teste.
 */
import { describe, expect, it } from 'vitest'
import type { ModoDoCompanion } from '../caracteristicas/tipos'
import { brakka, comAs, kael, mira, passivaComGatilho, presa, rosa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { comecarLuta } from './lutaAutomatica'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

/** A semente e as lutas dos casos do laboratório no balanceador (`roboDoSoSe.test.ts`). */
const SEMENTE = 3012
const LUTAS = 20
/** 20 lutas de 5 fichas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 120_000
/** A luta do treino dá ids novos às fichas (`lutadoresDe`): a Presa, 3ª do lado a, vira `treino_a3`. */
const ID_DA_PRESA_NO_TREINO = 'treino_a3'
const MODO_NA_LUTA: ModoDoCompanion = 'luta'

const SEDE = 'Sede de Sangue (Ao derrubar)'
const INSTINTO = 'Instinto (Ao esquivar)'
const FURIA = 'Fúria (Ao cair (das minhas criaturas))'

/** O que as 20 lutas viram: os gatilhos que dispararam e se a ação fora da vez da Sede foi gasta com a luta andando. */
function oQueAsLutasViram(): { disparos: string[]; usouAAcao: boolean } {
  const sede = passivaComGatilho('Sede de Sangue', brakka.ficha, { quando: 'aoDerrubar', efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 30, turnos: 1 }, { tipo: 'foraDaVez', acao: 'qualquer', deGraca: false }] })
  const furia = passivaComGatilho('Fúria', mira.ficha, { quando: 'aoCair', deQuem: { tipo: 'criaturas' }, efeitos: [{ tipo: 'atributo', atributo: 'forca', valor: 20, turnos: 3 }] })
  const instinto = passivaComGatilho('Instinto', kael.ficha, { quando: 'aoEsquivar', efeitos: [{ tipo: 'condSi', condicao: { nome: 'Fortalecido', turnos: 1 } }] })
  const caracteristicas = (mira.ficha.caracteristicas ?? []).map((caracteristica) => (caracteristica.tipo === 'companion' ? { ...caracteristica, ligados: [{ personagemId: ID_DA_PRESA_NO_TREINO, modo: MODO_NA_LUTA }] } : caracteristica))
  const lutadores = lutadoresDe([
    { ficha: comAs(brakka.ficha, [sede]), lado: 'a' },
    { ficha: { ...comAs(mira.ficha, [furia]), caracteristicas }, lado: 'a' },
    { ficha: presa.ficha, lado: 'a' },
    { ficha: comAs(kael.ficha, [instinto]), lado: 'b' },
    { ficha: rosa.ficha, lado: 'b' },
  ])
  const disparos = new Set<string>()
  let usouAAcao = false
  for (let n = 0; n < LUTAS; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    let guardada = false
    while (luta.passo() !== null) {
      const { turnos, registro } = luta.cena()
      for (const linha of registro) for (const gatilho of [SEDE, INSTINTO, FURIA]) if (linha.texto.includes(gatilho)) disparos.add(gatilho)
      const temAgora = (turnos.contras ?? []).some((contra) => contra.origem === 'Sede de Sangue')
      if (guardada && !temAgora) usouAAcao = true
      guardada = temAgora
    }
  }
  return { disparos: [...disparos].sort(), usouAAcao }
}

/** R0 (auditor do bloco 6): o "de quem: um aliado a até N casas" nas lutas do robô (sem mapa, o aliado vale a qualquer distância). */
const LUTAS_DO_ALIADO = 5
const FURIA_DO_ALIADO = 'Fúria (Ao receber dano (de um aliado a até 2 casas))'

/** Em quantas das lutas a Fúria da Mira disparou quando o Brakka, aliado dela, apanhou. */
function lutasEmQueOAliadoDisparou(): number {
  const furia = passivaComGatilho('Fúria', mira.ficha, { quando: 'aoReceber', deQuem: { tipo: 'aliado', casas: 2 }, efeitos: [{ tipo: 'atributo', atributo: 'forca', valor: 20, turnos: 3 }] })
  const lutadores = lutadoresDe([
    { ficha: brakka.ficha, lado: 'a' },
    { ficha: comAs(mira.ficha, [furia]), lado: 'a' },
    { ficha: kael.ficha, lado: 'b' },
    { ficha: rosa.ficha, lado: 'b' },
  ])
  let lutas = 0
  for (let n = 0; n < LUTAS_DO_ALIADO; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    let disparou = false
    while (luta.passo() !== null) disparou ||= luta.cena().registro.some((linha) => linha.texto.includes(FURIA_DO_ALIADO))
    if (disparou) lutas += 1
  }
  return lutas
}

describe('L5 (GAT): o robô e os gatilhos novos', () => {
  it(
    'em 20 lutas o "ao derrubar", o "ao esquivar" e o "de quem: minhas criaturas" disparam, e o robô usa a ação fora da vez',
    () => {
      expect(oQueAsLutasViram()).toEqual({ disparos: [FURIA, INSTINTO, SEDE].sort(), usouAAcao: true })
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it(
    'em 5 lutas o "de quem: um aliado a até 2 casas" dispara quando o aliado apanha (o treino não tem mapa: vale)',
    () => {
      expect(lutasEmQueOAliadoDisparou()).toBeGreaterThanOrEqual(3)
    },
    TEMPO_DAS_LUTAS_MS,
  )
})
