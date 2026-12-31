/**
 * "LIGAR A UM EVENTO" (automação dos acionáveis, fatia d1, 19/12/2026; plano §4, passos 2 a 4): o botão da ficha arma
 * o próximo clique no mapa (a mesma escolha do "Falo com aquele ali", `stores/escolhaNoMapaStore.ts`). O clique acha o
 * alvo no piso em edição, com o teste de clique da seleção do editor (`lib/selectionHitTest.ts`), e abre junto dele o
 * menu das frases prontas (`stores/menuDoAlvoStore.ts`). Sem alvo ali, avisa e continua armado.
 */
import { aguaNoPonto } from '../../lib/agua/forma'
import { comportaFechada, ehComporta } from '../../lib/agua/comporta'
import { mapaDoPiso } from '../../lib/pisos'
import { roomsAt } from '../../lib/roomNesting'
import { findDoorAt, findLightAt, findSelectableAt } from '../../lib/selectionHitTest'
import { propostasDoAlvo, type AlvoDoClique, type NomeNaFrase } from '../../regras/automacao/frases'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { gasEm } from '../../regras/gas'
import { passagemFechada } from '../../regras/abreEFecha/estado'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import { ehRalo } from '../../regras/ralo'
import { vulcaoNoPonto } from '../../regras/erupcao'
import { alvoDoVulcao } from '../../regras/automacao/efeitos/vulcao'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import { useMenuDoAlvoStore } from '../../stores/menuDoAlvoStore'
import { useToastStore } from '../../stores/toastStore'
import type { EfeitoDaAutomacao, MapData } from '../../types/map'
import { NADA_ALI } from './rotulosDoAoAcionar'

/** Quem armou a escolha: o aviso no mapa só mostra a sua. */
export const DONO_DA_LIGACAO = 'aoAcionar:ligar'

type Ponto = { x: number; y: number }

/** Os efeitos de um alvo só servem para achar o nome dele (o primeiro proposto já diz de quem é). */
function nomeDe(map: MapData, proposta: EfeitoDaAutomacao | undefined): NomeNaFrase | null {
  return proposta === undefined ? null : nomeDoAlvo(map, proposta)
}

/**
 * O ALVO SOB O CLIQUE, na ordem do que está por cima: a comporta, a porta, a luz, o gás, a cratera do vulcão, a água e, por último, a sala
 * (vapor, fumaça, esteira). O próprio acionável e os outros objetos não são alvo: o clique passa por eles.
 */
export function alvoNoPonto(map: MapData, ponto: Ponto, piso: number, acionavel: AcionavelDoMapa): AlvoDoClique | null {
  const doPiso = mapaDoPiso(map, piso)
  const pego = findSelectableAt(doPiso, ponto)
  if (pego?.kind === 'prop' && pego.id !== acionavel.id) {
    const prop = doPiso.props.find((p) => p.id === pego.id)
    if (prop !== undefined && ehComporta(prop)) return { tipo: 'comporta', id: prop.id, fechada: comportaFechada(prop) }
    // O RALO QUE SUGA (21/12/2026): a peça vem antes do gás, então o clique no ralo pega o ralo, não o gás embaixo.
    if (prop !== undefined && ehRalo(prop)) return { tipo: 'ralo', id: prop.id, sugando: prop.ralo?.sugando === true }
    if (prop !== undefined && pecaQueAbre(prop.mobilia) !== undefined) return { tipo: 'passagem', id: prop.id, fechada: passagemFechada(prop) }
  }
  const porta = findDoorAt(doPiso, ponto)
  if (porta?.door != null) return { tipo: 'porta', id: porta.id, aberta: porta.door.open, trancada: porta.door.locked }
  const luz = findLightAt(doPiso.lights, ponto)
  if (luz !== null) return { tipo: 'luz', id: luz.id, apagada: luz.apagada === true }
  const gas = gasEm(map.gas, ponto, piso)
  if (gas !== null) return { tipo: 'gas', id: gas.id }
  // A cratera antes da água: o lago de lava dentro dela é o vulcão.
  const vulcao = vulcaoNoPonto(map, piso, ponto)
  if (vulcao !== null) return { tipo: 'vulcao', id: alvoDoVulcao(piso, vulcao) }
  const agua = aguaNoPonto(doPiso.aguas ?? [], map.grid, ponto.x, ponto.y)
  if (agua !== null) return { tipo: 'agua', id: agua.id, alta: agua.nivel === 'alta', enche: agua.enchente !== undefined }
  const sala = roomsAt(doPiso.regions, ponto)[0]
  if (sala === undefined) return null
  const perigo = (map.hazards ?? []).find((h) => h.roomIds.includes(sala.id) && (h.kind === 'vapor' || h.kind === 'fumaca'))?.kind
  return { tipo: 'sala', id: sala.id, perigo: perigo === 'vapor' || perigo === 'fumaca' ? perigo : null, esteira: (map.conveyors ?? []).some((c) => c.roomId === sala.id) }
}

/** O ponto do mundo na janela, para o menu abrir junto do alvo. Sem o canvas (teste), o meio da tela. */
function naJanela(ponto: Ponto): Ponto {
  const canvas = document.querySelector<HTMLCanvasElement>('.lb-editor__canvas canvas')
  if (canvas === null) return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
  const caixa = canvas.getBoundingClientRect()
  const { x, y, scale } = useMapStore.getState().camera
  return { x: caixa.left + ponto.x * scale + x, y: caixa.top + ponto.y * scale + y }
}

/** Arma o próximo clique no mapa para o acionável da ficha. */
export function armarLigacao(acionavel: AcionavelDoMapa): void {
  useMenuDoAlvoStore.getState().fechar()
  useEscolhaNoMapaStore.getState().armar({
    dono: DONO_DA_LIGACAO,
    aoEscolher: (ponto) => {
      const { map, pisoAtivo } = useMapStore.getState()
      const alvo = alvoNoPonto(map, ponto, pisoAtivo, acionavel)
      const propostas = alvo === null ? [] : propostasDoAlvo(alvo)
      const nome = nomeDe(map, propostas[0])
      if (alvo === null || nome === null) {
        useToastStore.getState().push('info', NADA_ALI)
        return
      }
      useEscolhaNoMapaStore.getState().desarmar()
      useMenuDoAlvoStore.getState().abrir({ acionavel, nome, propostas, tela: naJanela(ponto) })
    },
  })
}

/** Desarma (Esc, Cancelar), se a escolha armada for a da ligação. */
export function desarmarLigacao(): void {
  if (useEscolhaNoMapaStore.getState().escolha?.dono === DONO_DA_LIGACAO) useEscolhaNoMapaStore.getState().desarmar()
}
