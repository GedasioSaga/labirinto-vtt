/**
 * PASSAR PARA A LISTA (20/12/2026; decisão do dono, "faça o recomendado", a opção A do HANDOFF): a ligação antiga da
 * alavanca ("Muda o mundo", `mudaOMundo`) vira o primeiro passo de "Ao acionar" com um clique. A prova roda os DOIS
 * motores puros sobre o mesmo mapa: o antigo pela regra do mundo que muda (`proximaMudanca` e `gatilhoDepois`, a conta
 * do `net/motorDoMundoQueMuda.ts`) e o novo pela automação (`planoDoToque` e `rodarToque`, a conta do
 * `net/motorDaAutomacao.ts`). Depois de cada puxada, o estado, a porta amarrada a ele e o pedido ao mestre saem iguais.
 */
import { describe, expect, it } from 'vitest'
import { aplicarEstadoNoMapa, comValorAtual, type EstadoDoMundo } from '../lib/estadoDoMundo'
import { createEmptyMap } from '../lib/mapFactory'
import type { AutomacaoDoAcionavel, DoorState, EfeitoDaAutomacao, GatilhoDoMundo, MapData, Pin } from '../types/map'
import { automacaoNoMapa, EFEITOS_MAX, novoMundo, planoDoToque, rodarToque } from './automacao'
import { passagemParaALista } from './automacao/daAlavancaAntiga'
import { gatilhoDepois, proximaMudanca } from './mundoQueMuda'

const ENERGIA = 'estado_energia'
const VALORES = ['Ligada', 'Desligada', 'Emergência']
const ONDE = { tipo: 'pino' as const, id: 'chave' }
/** Meio segundo entre as puxadas: a mão rápida do jogador, dentro da trava de fábrica (2 s) da lista nova. */
const ENTRE_PUXADAS_MS = 500
const PUXADAS = 3

const porta: DoorState = {
  open: true,
  locked: false,
  kind: 'normal',
  porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'trancada' }, { valor: 'Emergência', efeito: 'fechada' }] },
}

const energia = (atual: string): EstadoDoMundo[] => [{ id: ENERGIA, nome: 'Energia', valores: VALORES, atual }]

/** A Chave geral: o pino de alavanca com a ligação antiga, a lista, ou os dois; a porta já obedece ao estado de agora. */
function mapaDaChave(atual: string, gatilho: GatilhoDoMundo | undefined, automacao?: AutomacaoDoAcionavel): MapData {
  const pino: Pin = {
    id: ONDE.id, x: 25, y: 25, kind: 'alavanca', description: 'Chave geral', image: null,
    ...(gatilho === undefined ? {} : { mudaOMundo: gatilho }),
    ...(automacao === undefined ? {} : { automacao }),
  }
  const base: MapData = { ...createEmptyMap('map_chave', 'Térreo', 1000, 1000, 50), walls: [{ id: 'porta_cozinha', x1: 0, y1: 0, x2: 50, y2: 0, blocksLight: true, blocksMove: true, door: porta }], pins: [pino] }
  return aplicarEstadoNoMapa(base, ENERGIA, atual)
}

interface Mesa {
  mapa: MapData
  estados: readonly EstadoDoMundo[]
  agoraMs: number
  /** O último toque que valeu (a sessão guarda, `automacaoNaSessao.ts`). */
  ultimoToqueMs?: number
}

/** O que a jogadora e o mestre veem depois de uma puxada. `perguntou` nulo = nada foi pedido nem mudou. */
interface DepoisDaPuxada {
  estado: string | undefined
  porta: string
  perguntou: boolean | null
}

function comoEstaAPorta(mapa: MapData): string {
  const door = mapa.walls.find((w) => w.id === 'porta_cozinha')?.door
  if (door === undefined || door === null) return 'sem porta'
  if (door.locked) return 'trancada'
  return door.open ? 'aberta' : 'fechada'
}

/** O antigo, como o motor do mundo que muda: a regra diz a mudança, o mestre deixa, o estado troca e a ligação guarda a marca. */
function puxarOAntigo(mesa: Mesa): { mesa: Mesa; perguntou: boolean | null } {
  const gatilho = mesa.mapa.pins.find((p) => p.id === ONDE.id)?.mudaOMundo
  if (gatilho === undefined) throw new Error('a alavanca antiga sumiu')
  const depois = mesa.agoraMs + ENTRE_PUXADAS_MS
  const proxima = proximaMudanca(gatilho, mesa.estados)
  if ('nada' in proxima) return { mesa: { ...mesa, agoraMs: depois }, perguntou: null }
  const estados = comValorAtual(mesa.estados, proxima.estadoId, proxima.valor)
  if (estados === null) throw new Error('o estado da mudança não existe')
  const marcado = gatilhoDepois(gatilho, proxima)
  const comMarca: MapData = { ...mesa.mapa, pins: mesa.mapa.pins.map((p) => (p.id === ONDE.id ? { ...p, mudaOMundo: marcado } : p)) }
  return { mesa: { mapa: aplicarEstadoNoMapa(comMarca, proxima.estadoId, proxima.valor), estados, agoraMs: depois }, perguntou: gatilho.perguntar }
}

/** A lista, como a sessão e o motor da automação: o plano do toque do jogador, o mestre deixa, o toque roda. */
function puxarALista(mesa: Mesa): { mesa: Mesa; perguntou: boolean | null } {
  const automacao = automacaoNoMapa(mesa.mapa, ONDE)
  if (automacao === undefined) throw new Error('a lista sumiu')
  const depois = mesa.agoraMs + ENTRE_PUXADAS_MS
  const plano = planoDoToque(automacao, {
    origem: 'jogador',
    estados: mesa.estados,
    mochila: [],
    perto: true,
    agoraMs: mesa.agoraMs,
    ...(mesa.ultimoToqueMs === undefined ? {} : { ultimoToqueMs: mesa.ultimoToqueMs }),
  })
  if ('recusa' in plano) return { mesa: { ...mesa, agoraMs: depois }, perguntou: null }
  const feito = rodarToque(ONDE, automacao, plano, novoMundo(mesa.mapa, mesa.agoraMs, { estados: mesa.estados }))
  return { mesa: { mapa: feito.mundo.mapa, estados: feito.mundo.estados, agoraMs: depois, ultimoToqueMs: mesa.agoraMs }, perguntou: plano.aprovar }
}

function jogar(inicio: Mesa, puxar: (mesa: Mesa) => { mesa: Mesa; perguntou: boolean | null }): DepoisDaPuxada[] {
  const vistas: DepoisDaPuxada[] = []
  let mesa = inicio
  for (let i = 0; i < PUXADAS; i++) {
    const feito = puxar(mesa)
    mesa = feito.mesa
    vistas.push({ estado: mesa.estados.find((e) => e.id === ENERGIA)?.atual, porta: comoEstaAPorta(mesa.mapa), perguntou: feito.perguntou })
  }
  return vistas
}

/** O mesmo mapa jogado pelo antigo e, depois do clique, pela lista. */
function antesEDepois(gatilho: GatilhoDoMundo, atual: string) {
  const estados = energia(atual)
  const passagem = passagemParaALista(gatilho, undefined, estados)
  if ('recusa' in passagem) throw new Error(`a passagem recusou: ${passagem.recusa}`)
  return {
    passagem,
    antigo: jogar({ mapa: mapaDaChave(atual, gatilho), estados, agoraMs: 0 }, puxarOAntigo),
    lista: jogar({ mapa: mapaDaChave(atual, undefined, passagem.automacao), estados, agoraMs: 0 }, puxarALista),
  }
}

const ESTADO_PARA_DESLIGADA: EfeitoDaAutomacao = { tipo: 'estado', ligado: true, alvo: ENERGIA, valor: 'Desligada' }

describe('passar para a lista: a mesma alavanca antes e depois do clique', () => {
  it('1, 2 e 3 puxadas dão o mesmo estado, a mesma porta e o mesmo pedido, com Perguntar antes ligado e desligado e Puxar de novo Volta e Não faz nada', () => {
    for (const perguntar of [true, false]) {
      for (const deNovo of ['volta', 'nada'] as const) {
        const caso = `perguntar ${perguntar}, puxar de novo ${deNovo}`
        const { passagem, antigo, lista } = antesEDepois({ estadoId: ENERGIA, valor: 'Desligada', perguntar, deNovo }, 'Ligada')
        expect(lista, caso).toEqual(antigo)
        expect(passagem.automacao.efeitos, `${caso}: o passo é o primeiro e o único`).toEqual([ESTADO_PARA_DESLIGADA])
        expect([passagem.automacao.quem, passagem.automacao.deNovo], caso).toEqual([perguntar ? 'aprova' : 'sozinho', deNovo])
      }
    }
    // A conta do antigo, à mão, para o teste não passar com os dois motores errados do mesmo jeito.
    const { antigo } = antesEDepois({ estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'volta' }, 'Ligada')
    expect(antigo.map((v) => `${v.estado}/${v.porta}`)).toEqual(['Desligada/trancada', 'Ligada/aberta', 'Desligada/trancada'])
  })

  it('a alavanca já puxada passa puxada: a próxima puxada volta ao valor de antes, e a de uma vez só já gasta continua gasta', () => {
    const casos: { nome: string; gatilho: GatilhoDoMundo; atual: string; esperado: string[] }[] = [
      { nome: 'puxada de Emergência', gatilho: { estadoId: ENERGIA, valor: 'Desligada', perguntar: false, deNovo: 'volta', antes: 'Emergência' }, atual: 'Desligada', esperado: ['Emergência', 'Desligada', 'Emergência'] },
      { nome: 'o mestre pôs no valor pelo painel', gatilho: { estadoId: ENERGIA, valor: 'Desligada', perguntar: false, deNovo: 'volta' }, atual: 'Desligada', esperado: ['Ligada', 'Desligada', 'Ligada'] },
      { nome: 'de uma vez só, já usada', gatilho: { estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'nada', antes: 'Ligada', usado: true }, atual: 'Desligada', esperado: ['Desligada', 'Desligada', 'Desligada'] },
    ]
    for (const { nome, gatilho, atual, esperado } of casos) {
      const { passagem, antigo, lista } = antesEDepois(gatilho, atual)
      expect(antigo.map((v) => v.estado), `${nome}: a conta do antigo`).toEqual(esperado)
      expect(lista, nome).toEqual(antigo)
      expect(passagem.automacao.puxada, `${nome}: passa puxada`).toBe(true)
    }
  })

  it('com uma lista já montada: o passo entra na frente e o resto fica; o mesmo estado e valor não se repete; o "Perguntar antes" nunca some; na lista cheia, recusa', () => {
    const aviso: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: 'Um estalo no quadro.' }
    const lista: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 3, efeitos: [aviso] }
    const estados = energia('Ligada')
    const perguntando: GatilhoDoMundo = { estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'volta' }

    const junta = passagemParaALista(perguntando, lista, estados)
    if ('recusa' in junta) throw new Error('a lista com 1 evento recusou')
    expect(junta.passoNovo).toBe(true)
    expect(junta.automacao.efeitos, 'o antigo rodava primeiro: o passo vem na frente').toEqual([ESTADO_PARA_DESLIGADA, aviso])
    expect([junta.automacao.quem, junta.automacao.travaS], 'o pedido de aprovação fica; a trava da lista também').toEqual(['aprova', 3])

    const jaTinha = passagemParaALista(perguntando, { ...lista, efeitos: [aviso, ESTADO_PARA_DESLIGADA] }, estados)
    if ('recusa' in jaTinha) throw new Error('a lista com o mesmo passo recusou')
    expect(jaTinha.passoNovo).toBe(false)
    expect(jaTinha.automacao.efeitos).toEqual([aviso, ESTADO_PARA_DESLIGADA])

    const soDoMestre = passagemParaALista({ ...perguntando, perguntar: false }, { ...lista, quem: 'mestre' }, estados)
    if ('recusa' in soDoMestre) throw new Error('a lista só do mestre recusou')
    expect(soDoMestre.automacao.quem, 'a lista só do mestre já barrava o antigo: continua só do mestre').toBe('mestre')

    const deUmaVez = passagemParaALista({ ...perguntando, deNovo: 'nada' }, lista, estados)
    if ('recusa' in deUmaVez) throw new Error('a lista recusou o de uma vez só')
    expect(deUmaVez.automacao.efeitos[0], 'o "não faz nada" do antigo vira "uma vez só" no passo, e a lista segue voltando').toEqual({ ...ESTADO_PARA_DESLIGADA, umaVezSo: true })
    expect(deUmaVez.automacao.deNovo).toBe('volta')

    const cheia = passagemParaALista(perguntando, { ...lista, efeitos: Array.from({ length: EFEITOS_MAX }, () => aviso) }, estados)
    expect(cheia).toEqual({ recusa: 'cheia' })
  })
})
