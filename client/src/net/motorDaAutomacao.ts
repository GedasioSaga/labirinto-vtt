/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: o MOTOR, um só para os dois donos do mundo (20/12/2026). Roda a lista "Ao acionar" sobre
 * o mundo de agora e leva cada parte do `MundoDaAutomacao` ao dono (plano `docs/design/mecanicas/automacao-dos-acionaveis/
 * PLANO.md` §3): o `mapa` à cena do acionável (com as marcas `puxada`, `antes` e `usado` junto), o evento `estado` ao
 * dono (as outras cenas e o resto fora do mapa do acionável), os `cronometros` à mesa, a `esteira` pelo relógio do dono
 * (a primeira volta na hora, depois uma a cada `cadaS`) e o `avisar` a quem roda a sala (`aoRodar`).
 *
 * Os donos (`DonoDoMundo`):
 * - o app do mestre (`doApp/automacaoNoApp.ts`): grava nas stores do editor;
 * - a Visão de jogador (`visaoDeTeste/automacaoDeTeste.ts`): grava só na camada de teste, nunca no jogo de verdade.
 *
 * A regra pura mora em `regras/automacao/`; aqui só a ordem das entregas e os relógios. O relógio vem do dono
 * (`esperar`): por isso o motor mora em `net/` e não em `regras/`. Não importa store, `doApp/` nem tela.
 *
 * Os passos com atraso rodam depois, um por um, sobre o mundo DAQUELA hora; o Desfazer cancela os que ainda não
 * rodaram e roda a volta de tudo o que a ida fez.
 */
import { avisoUsadoNoMapa, comUsoDoAviso } from '../regras/avisoDeUso'
import { ecoDaPeca } from '../regras/ecoDoMecanismo'
import { advanceRoomConveyor } from '../lib/conveyors'
import { ROTULO_MOBILIA } from '../lib/doMobilia/catalogo'
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import { mapaDoPiso } from '../lib/pisos'
import { roomsAt } from '../lib/roomNesting'
import {
  automacaoNoMapa,
  novoMundo,
  planoDoDesfazer,
  passosDaIda,
  planoDoToque,
  rodarPassoAtrasado,
  rodarToque,
  type AcionavelNoMapa,
  type AplicadorDeEfeitos,
  type MundoDaAutomacao,
  type PassoDoPlano,
  type PlanoDoToque,
} from '../regras/automacao'
import type { Cronometro } from '../regras/cronometro'
import type { MapData } from '../types/map'
import type { ToqueDaAutomacao } from './hostSession'
import type { AutomacaoFeita, AvisoDaAutomacao, PreviaDaAutomacao, RodadaDaAutomacao, SomDoAviso } from './ponte/automacaoNaPonte'
import type { PedidoDeEco } from './ponte/ecoNaPonte'
import { semQuemVaiNoTunel } from '../regras/ferrovia/naCena'
import { ehPlaca, modoDaPlaca } from '../regras/placa/estado'
import { aplicadorDaPlaca, outraPlacaSegura } from '../regras/placa/seguram'

/** Onde o acionável está: a cena aberta (`sceneId` ausente) ou uma de fundo já carregada. */
export interface OndeAcionar {
  acionavel: AcionavelNoMapa
  sceneId?: string
}

/** Quem roda: o jogador (fora do Ctrl+Z) ou o mestre (o passo de agora é um passo do Ctrl+Z, onde o dono tem um). */
export type ModoDoMapa = 'jogador' | 'mestre'

/** Cada rodada (a de agora, um passo com atraso, uma volta da esteira) chama isto depois de gravar. */
export type AoRodar = (rodada: RodadaDaAutomacao) => void

/** O dono do mundo: de onde o motor lê e para onde ele grava. */
export interface DonoDoMundo {
  /** O mapa da cena (`sceneId` ausente = a aberta) como o dono o tem agora; `null` = fora do mundo. */
  mapaDaCena(sceneId: string | undefined): MapData | null
  /**
   * Grava a conta na cena. `transform` recebe o mapa do dono: o mesmo de `mapaDaCena` devolve o resultado já feito, e
   * outro (a repetição do registro do jogador, o mundo do teste reaplicado) refaz a conta sobre ele.
   */
  gravarMapa(sceneId: string | undefined, transform: (map: MapData) => MapData, modo: ModoDoMapa): void
  /** Os estados da aventura como o dono os vê; vazio sem aventura. */
  estados(): readonly EstadoDoMundo[]
  /** O evento `estado` da lista: o que mora fora do mapa do acionável (as outras cenas, a rotina do NPC). */
  trocarEstado(estadoId: string, valor: string, fixas: ReadonlySet<string>): void
  cronometros(): readonly Cronometro[]
  /** Os cronômetros que a lista mexeu (`depois`, na ordem de `antes`). */
  gravarCronometros(antes: readonly Cronometro[], depois: readonly Cronometro[]): void
  /** O som do Avisar pelo id da biblioteca; `undefined` = sem som (ou o som saiu da biblioteca). */
  somDoAviso(id: string): SomDoAviso | undefined
  /** O instante de agora (ms, relógio de parede). */
  agora(): number
  /** Roda `rodar` daqui a `ms`; devolve o cancelar. */
  esperar(ms: number, rodar: () => void): () => void
}

export interface MotorDaAutomacao {
  /** O que o mestre lê antes do Deixar; `null` = nada a rodar. */
  previa(onde: OndeAcionar): PreviaDaAutomacao | null
  /** Roda a lista do acionável e devolve o que o aviso mostra, com o Desfazer. `null` = nada a rodar. */
  rodar(onde: OndeAcionar, modo: ModoDoMapa, fixas: ReadonlySet<string>, aoRodar: AoRodar): AutomacaoFeita | null
  /** A PLACA DE PRESSÃO "enquanto há peso": a ida, mesmo com a marca de uma ida antiga. `null` = nada a rodar. */
  apertar(onde: OndeAcionar, fixas: ReadonlySet<string>, aoRodar: AoRodar): AutomacaoFeita | null
  /** O peso saiu: o que ainda não rodou não roda mais, e o que rodou volta na hora, com o eco. Devolve quantas coisas voltaram. */
  soltar(onde: OndeAcionar, fixas: ReadonlySet<string>, aoRodar: AoRodar): number
}

const MS_POR_S = 1000

/** O toque que a sessão deixou seguir, como o motor o lê. */
export const ondeDoToque = (toque: ToqueDaAutomacao): OndeAcionar => ({ acionavel: toque.origem, ...(toque.sceneId === undefined ? {} : { sceneId: toque.sceneId }) })

/** Como o mestre chama o acionável no aviso. */
function nomeDoAcionavel(map: MapData, acionavel: AcionavelNoMapa): string {
  if (acionavel.tipo === 'pino') {
    if (acionavel.frase !== undefined) return map.pins.find((p) => p.id === acionavel.id)?.nome?.trim() || 'um pino'
    const nome = map.pins.find((p) => p.id === acionavel.id)?.description.trim() ?? ''
    return nome === '' ? 'a alavanca' : nome
  }
  const mobilia = map.props.find((p) => p.id === acionavel.id)?.mobilia
  return mobilia === undefined ? 'o objeto' : ROTULO_MOBILIA[mobilia].toLowerCase()
}

/** As fichas cujo centro está na sala (no piso de cada uma). Quem passa por baixo dela, no túnel do trem, não está. */
function fichasNaSala(map: MapData, salaId: string): string[] {
  return semQuemVaiNoTunel(map).tokens.filter((t) => roomsAt(mapaDoPiso(map, t.piso ?? 0).regions, { x: t.x, y: t.y }).some((r) => r.id === salaId)).map((t) => t.id)
}

/** Os relógios desta lista no ar (os passos com atraso e as voltas da esteira): o Desfazer os cancela. */
function relogiosDaLista(esperar: DonoDoMundo['esperar']) {
  const paradas = new Set<() => void>()
  return {
    depois(ms: number, rodar: () => void): void {
      const parar = esperar(ms, () => {
        paradas.delete(parar)
        rodar()
      })
      paradas.add(parar)
    },
    cancelar(): void {
      for (const parar of paradas) parar()
      paradas.clear()
    },
  }
}

interface Entrega {
  onde: OndeAcionar
  fixas: ReadonlySet<string>
  aoRodar: AoRodar
  relogios: ReturnType<typeof relogiosDaLista>
  /** O Desfazer: a porta que volta ao que era não ecoa, nem nos passos com atraso dela. */
  semEco?: true
  /** O peso saiu da placa: o que outra placa ainda segura fica como está. O Desfazer do mestre desfaz assim mesmo. */
  soltando?: true
}

/** Quem mexe no mundo por esta lista: na placa "enquanto há peso", olhando também o que as outras placas seguram. */
function aplicadorDa({ onde: { acionavel }, soltando }: Entrega, map: MapData, sentido: PlanoDoToque['sentido']): AplicadorDeEfeitos<MundoDaAutomacao> | undefined {
  if (acionavel.tipo !== 'objeto' || (sentido === 'volta' && soltando !== true)) return undefined
  const placa = map.props.find((p) => p.id === acionavel.id)
  return placa !== undefined && ehPlaca(placa) && modoDaPlaca(placa) === 'enquanto' ? aplicadorDaPlaca(placa.id) : undefined
}

export function criarMotorDaAutomacao(dono: DonoDoMundo): MotorDaAutomacao {
  /** O mundo de agora, na cena do acionável. */
  const mundoDeAgora = (map: MapData): MundoDaAutomacao => novoMundo(map, dono.agora(), { estados: dono.estados(), cronometros: dono.cronometros() })

  /** Uma volta da esteira: só a da sala, fora do Ctrl+Z (é o relógio que anda, não o mestre). */
  const andarAEsteira = (entrega: Entrega, salaId: string) => {
    if (dono.mapaDaCena(entrega.onde.sceneId) === null) return
    dono.gravarMapa(entrega.onde.sceneId, (m) => advanceRoomConveyor(m, salaId), 'jogador')
    entrega.aoRodar({ avisos: [] })
  }

  /** Os avisos do Avisar desta rodada, com o som achado na biblioteca do dono. */
  const avisosDaRodada = (depois: MundoDaAutomacao): AvisoDaAutomacao[] =>
    depois.eventos.flatMap((evento): AvisoDaAutomacao[] => {
      if (evento.tipo !== 'avisar') return []
      const som = evento.som === undefined ? undefined : dono.somDoAviso(evento.som)
      if (evento.frase === '' && som === undefined) return []
      const comSom = som === undefined ? {} : { som }
      if (evento.para === 'quemTocou') return [{ para: 'quemTocou', frase: evento.frase, ...comSom }]
      return evento.salaId === undefined ? [] : [{ para: 'fichas', fichas: fichasNaSala(depois.mapa, evento.salaId), frase: evento.frase, ...comSom }]
    })

  /** O que a frase do pino novo pediu ao pino, com o som da biblioteca já achado: quem o executa é a sala (`ponte/pinosNaPonte.ts`). */
  const pinosDaRodada = (depois: MundoDaAutomacao): Pick<RodadaDaAutomacao, 'pinos'> => {
    const pinos = depois.eventos.flatMap((evento) => {
      if (evento.tipo !== 'pino') return []
      const { efeito } = evento
      const som = efeito.tipo === 'som' && efeito.daBiblioteca === true ? dono.somDoAviso(efeito.valor) : undefined
      return [{ efeito, ...(som === undefined ? {} : { som }) }]
    })
    return pinos.length === 0 ? {} : { pinos }
  }

  /** O eco da peça, com o mapa de antes desta rodada; `undefined` = desligado, ou a rodada não mexeu no mapa. */
  const ecoDaRodada = ({ onde, semEco }: Entrega, antes: MapData, depois: MapData): PedidoDeEco | undefined => {
    const eco = semEco === true || antes === depois ? null : ecoDaPeca(antes, onde.acionavel)
    return eco === null ? undefined : { antes, eco, ...(onde.sceneId === undefined ? {} : { sceneId: onde.sceneId }) }
  }

  /** Leva cada parte do mundo depois da rodada ao dono. `refazer` é a mesma conta sobre outro mapa. */
  const entregarRodada = (entrega: Entrega, antes: MundoDaAutomacao, depois: MundoDaAutomacao, refazer: (map: MapData) => MapData, modoDoMapa: ModoDoMapa) => {
    const { onde, fixas, relogios } = entrega
    // 1. O estado no que mora fora do mapa do acionável (a troca do dono também o põe na cena do acionável)...
    for (const evento of depois.eventos) if (evento.tipo === 'estado') dono.trocarEstado(evento.estadoId, evento.valor, fixas)
    // 2. ...e o mapa do acionável por cima, com a lista na ordem e as marcas: o estado nunca desfaz a porta que veio depois.
    if (depois.mapa !== antes.mapa) {
      const base = dono.mapaDaCena(onde.sceneId)
      dono.gravarMapa(onde.sceneId, (m) => (m === base ? depois.mapa : refazer(m)), modoDoMapa)
    }
    // 3. Os relógios da mesa.
    dono.gravarCronometros(antes.cronometros, depois.cronometros)
    // O eco lê a luz da última tela: com esteira na lista, ele sai antes dela, que já difunde.
    const eco = ecoDaRodada(entrega, antes.mapa, depois.mapa)
    const ecoAntesDaEsteira = eco !== undefined && depois.eventos.some(({ tipo }) => tipo === 'esteira')
    if (ecoAntesDaEsteira) entrega.aoRodar({ avisos: [], eco })
    // 4. A esteira: a primeira volta agora, as outras pelo relógio do dono.
    for (const evento of depois.eventos) {
      if (evento.tipo !== 'esteira') continue
      andarAEsteira(entrega, evento.salaId)
      for (let volta = 1; volta < evento.rodadas; volta += 1) relogios.depois(volta * evento.cadaS * MS_POR_S, () => andarAEsteira(entrega, evento.salaId))
    }
    // 5. Os avisos a quem roda a sala (a ponte difunde a tela nova e manda as frases e os sons).
    entrega.aoRodar({ avisos: avisosDaRodada(depois), ...pinosDaRodada(depois), ...(eco === undefined || ecoAntesDaEsteira ? {} : { eco }) })
  }

  /** Um passo com atraso, sobre o mundo da hora em que roda. */
  const rodarDepois = (entrega: Entrega, passo: PassoDoPlano) => {
    const map = dono.mapaDaCena(entrega.onde.sceneId)
    if (map === null) return
    const antes = mundoDeAgora(map)
    const aplicador = aplicadorDa(entrega, map, passo.sentido)
    const depois = rodarPassoAtrasado(entrega.onde.acionavel, passo, antes, aplicador)
    const refazer = (m: MapData) => rodarPassoAtrasado(entrega.onde.acionavel, passo, { ...antes, mapa: m }, aplicador).mapa
    entregarRodada(entrega, antes, depois, refazer, 'jogador')
  }

  /** Roda um plano: os passos de agora já, os com atraso pelo relógio. */
  const rodarPlano = (entrega: Entrega, plano: PlanoDoToque, modoDoMapa: ModoDoMapa): boolean => {
    const map = dono.mapaDaCena(entrega.onde.sceneId)
    if (map === null) return false
    const automacao = automacaoNoMapa(map, entrega.onde.acionavel)
    if (automacao === undefined) return false
    const antes = mundoDeAgora(map)
    const aplicador = aplicadorDa(entrega, map, plano.sentido)
    const feito = rodarToque(entrega.onde.acionavel, automacao, plano, antes, aplicador)
    const refazer = (m: MapData) => {
      const lista = automacaoNoMapa(m, entrega.onde.acionavel)
      return lista === undefined ? m : rodarToque(entrega.onde.acionavel, lista, plano, { ...antes, mapa: m }, aplicador).mundo.mapa
    }
    entregarRodada(entrega, antes, feito.mundo, refazer, modoDoMapa)
    for (const passo of feito.depois) entrega.relogios.depois(passo.atrasoS * MS_POR_S, () => rodarDepois(entrega, passo))
    return true
  }

  /**
   * O plano de quem já passou pelas conferências: o mestre força (quem aciona, perto, trava e emperrada não contam). O
   * toque do jogador chega aqui DEPOIS da sessão conferir tudo isso; o "eu aprovo" recalcula com o mundo da hora do Deixar.
   */
  const planoDeAgora = (onde: OndeAcionar): { plano: PlanoDoToque; nome: string } | null => {
    const map = dono.mapaDaCena(onde.sceneId)
    if (map === null) return null
    const automacao = automacaoNoMapa(map, onde.acionavel)
    if (automacao === undefined) return null
    const plano = planoDoToque(automacao, { origem: 'mestre', estados: dono.estados(), mochila: [], perto: true, agoraMs: dono.agora() })
    return 'recusa' in plano ? null : { plano, nome: nomeDoAcionavel(map, onde.acionavel) }
  }

  /** AVISO DE QUE DÁ PARA USAR (23/12/2026, `regras/avisoDeUso.ts`): o que some depois de usado. Sem aviso, nada é gravado. */
  const usado = (onde: OndeAcionar): boolean => {
    const map = dono.mapaDaCena(onde.sceneId)
    return map !== null && avisoUsadoNoMapa(map, onde.acionavel)
  }
  const marcarUso = (onde: OndeAcionar, usado: boolean): void => {
    const map = dono.mapaDaCena(onde.sceneId)
    if (map !== null && comUsoDoAviso(map, onde.acionavel, usado) !== map) dono.gravarMapa(onde.sceneId, (m) => comUsoDoAviso(m, onde.acionavel, usado), 'jogador')
  }

  /** Os relógios do que a placa segura agora: quem sai antes da hora os cancela. */
  const seguros = new Map<string, Entrega['relogios']>()
  const chaveDo = (map: MapData, { acionavel }: OndeAcionar): string => `${map.id}|${acionavel.tipo}|${acionavel.id}`

  /** O Desfazer do aviso: cancela o que falta e roda a volta de tudo o que a ida fez. É do jogador, fora do Ctrl+Z; o do mestre é o próprio Ctrl+Z. */
  const desfazerDe = (entrega: Entrega): void => {
    const { onde } = entrega
    entrega.relogios.cancelar()
    const map = dono.mapaDaCena(onde.sceneId)
    const automacao = map === null ? undefined : automacaoNoMapa(map, onde.acionavel)
    const volta = automacao === undefined ? null : planoDoDesfazer(automacao)
    if (volta !== null) rodarPlano({ ...entrega, relogios: relogiosDaLista(dono.esperar), semEco: true }, volta, 'jogador')
  }

  return {
    apertar(onde, fixas, aoRodar) {
      const map = dono.mapaDaCena(onde.sceneId)
      const automacao = map === null ? undefined : automacaoNoMapa(map, onde.acionavel)
      if (map === null || automacao === undefined) return null
      const passos = passosDaIda(automacao, dono.estados())
      if (passos.length === 0) return null
      const entrega: Entrega = { onde, fixas, aoRodar, relogios: relogiosDaLista(dono.esperar) }
      seguros.get(chaveDo(map, onde))?.cancelar()
      seguros.set(chaveDo(map, onde), entrega.relogios)
      if (!rodarPlano(entrega, { sentido: 'ida', aprovar: false, passos }, 'jogador')) return null
      return { nome: nomeDoAcionavel(map, onde.acionavel), quantas: passos.length, desfazer: () => desfazerDe(entrega) }
    },
    soltar(onde, fixas, aoRodar) {
      const map = dono.mapaDaCena(onde.sceneId)
      if (map === null) return 0
      seguros.get(chaveDo(map, onde))?.cancelar()
      seguros.delete(chaveDo(map, onde))
      const automacao = automacaoNoMapa(map, onde.acionavel)
      // Desfeita pelo mestre, ou nunca rodada: não há o que voltar.
      if (automacao?.puxada !== true) return 0
      // Sem nada que volte, o plano vazio só tira a marca.
      const volta = planoDoDesfazer(automacao) ?? { sentido: 'volta' as const, aprovar: false, passos: [] }
      if (!rodarPlano({ onde, fixas, aoRodar, relogios: relogiosDaLista(dono.esperar), soltando: true }, volta, 'jogador')) return 0
      return volta.passos.filter(({ efeito }) => !outraPlacaSegura(map, onde.acionavel.id, efeito)).length
    },
    previa(onde) {
      const agora = planoDeAgora(onde)
      return agora === null ? null : { nome: agora.nome, quantas: agora.plano.passos.length }
    },
    rodar(onde, modo, fixas, aoRodar) {
      const agora = planoDeAgora(onde)
      if (agora === null) return null
      const entrega: Entrega = { onde, fixas, aoRodar, relogios: relogiosDaLista(dono.esperar) }
      const jaUsado = usado(onde)
      // Antes da lista, para a tela que a rodada difunde já ir sem o aviso. O "Acionar agora" do mestre não é um uso.
      if (modo === 'jogador') marcarUso(onde, true)
      if (!rodarPlano(entrega, agora.plano, modo)) return null
      const desfazer = () => {
        if (modo === 'jogador') marcarUso(onde, jaUsado)
        desfazerDe(entrega)
      }
      return { nome: agora.nome, quantas: agora.plano.passos.length, desfazer }
    },
  }
}
