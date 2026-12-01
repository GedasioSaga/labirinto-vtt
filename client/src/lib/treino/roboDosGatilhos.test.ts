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
import { brakka, comAs, kael, kaelDePedra, mira, morvath, passivaComGatilho, presa, rosa, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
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

/** L5c: a Pele de Pedra (o "Liga a forma" antes do dano) e o "só a técnica X" de Invocação que chama sozinha. */
const LUTAS_DA_L5C = 5
const PELE_LIGOU = 'Pele de Pedra: Pedra ligou'
const CHAMOU_O_ESQUELETO = 'chama 1 Esqueleto com Erguer Esqueleto'

/** Em quantas das lutas cada um apareceu no registro. */
function lutasComAPeleEOChamado(): { pele: number; chamado: number } {
  const chamado = passivaComGatilho('Chamado dos Ossos', morvath.ficha, { quando: 'aoReceber', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'Erguer Esqueleto' }, deGraca: true }] })
  const lutadores = lutadoresDe([
    { ficha: kaelDePedra.ficha, lado: 'a' },
    { ficha: comAs(morvath.ficha, [chamado]), lado: 'a' },
    { ficha: brakka.ficha, lado: 'b' },
    { ficha: rosa.ficha, lado: 'b' },
  ])
  const vistos = { pele: 0, chamado: 0 }
  // Sem as Transformações do robô: a Pedra é Livre, e o robô a ligaria na vez do Kael antes de ele apanhar (medido no 1º verde:
  // "Kael de Pedra ativa Pedra (sem gastar ação)" em 2 de 5 lutas). Aqui quem liga é só a Pele de Pedra.
  const opcoes = { ...OPCOES_DO_BALANCEADOR, formas: false }
  for (let n = 0; n < LUTAS_DA_L5C; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes })
    // O registro tem teto: as linhas velhas saem; olha a cada passo.
    let pele = false
    let chamou = false
    while (luta.passo() !== null) {
      const textos = luta.cena().registro.map((linha) => linha.texto)
      pele ||= textos.some((texto) => texto.includes(PELE_LIGOU))
      chamou ||= textos.some((texto) => texto.includes(CHAMOU_O_ESQUELETO))
    }
    if (pele) vistos.pele += 1
    if (chamou) vistos.chamado += 1
  }
  return vistos
}

/** L5e (L5a (b)): o "só a técnica X" sem alvo (o Grito de Guerra, em si) que o gatilho lança na hora, na linha logo abaixo. */
const LUTAS_DA_L5E = 5
const GRITO_AO_APANHAR = 'Grito ao Apanhar'

/** Em quantas das lutas a linha logo abaixo do gatilho do Brakka foi o Grito de Guerra saindo (e não a ação guardada no menu). */
function lutasComOGritoNaHora(): number {
  const grito = tecnica('Grito de Guerra', brakka.ficha, (buff) => ({ ...buff, custos: [], alvo: { quem: 'si', forma: { tipo: 'um' } } }), 'buff')
  const gatilho = passivaComGatilho(GRITO_AO_APANHAR, brakka.ficha, { quando: 'aoReceber', efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'Grito de Guerra' }, deGraca: true }] })
  const lutadores = lutadoresDe([
    { ficha: comAs(brakka.ficha, [gatilho, grito]), lado: 'a' },
    { ficha: kael.ficha, lado: 'b' },
    { ficha: rosa.ficha, lado: 'b' },
  ])
  let lutas = 0
  for (let n = 0; n < LUTAS_DA_L5E; n += 1) {
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE + n, opcoes: OPCOES_DO_BALANCEADOR })
    let naHora = false
    while (luta.passo() !== null) {
      const textos = luta.cena().registro.map((linha) => linha.texto)
      naHora ||= textos.some((texto, i) => texto.includes(GRITO_AO_APANHAR) && (textos[i + 1] ?? '').includes('usa Grito de Guerra'))
    }
    if (naHora) lutas += 1
  }
  return lutas
}

describe('L5 (GAT): o robô e os gatilhos novos', () => {
  it(
    'L5e: em 5 lutas o "só o Grito de Guerra" (sem alvo) do gatilho sai na hora, na linha logo abaixo do gatilho',
    () => {
      expect(lutasComOGritoNaHora(), 'lutas com o Grito de Guerra saindo na hora pelo gatilho').toBeGreaterThanOrEqual(3)
    },
    TEMPO_DAS_LUTAS_MS,
  )

  it(
    'L5c: em 5 lutas a Pele de Pedra liga a Pedra antes do dano e o "só Erguer Esqueleto" do gatilho chama o Esqueleto sozinho',
    () => {
      const vistos = lutasComAPeleEOChamado()
      // L5d ("Ficou da L5c" (i)): as duas contadas separadas. Sem o Esqueleto, a Pele também cai (de 3+ para 2), e a 1ª
      // asserção dura escondia a 2ª: com o soft, o vermelho da invocação aponta a linha dela.
      expect.soft(vistos.pele, 'lutas com a Pele de Pedra ligando a Pedra').toBeGreaterThanOrEqual(3)
      expect.soft(vistos.chamado, 'lutas com o Esqueleto chamado pelo gatilho').toBeGreaterThanOrEqual(3)
    },
    TEMPO_DAS_LUTAS_MS,
  )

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
