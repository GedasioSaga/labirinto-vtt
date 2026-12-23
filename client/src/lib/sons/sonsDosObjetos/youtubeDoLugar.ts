import { youtubeDaVez, type CandidatoDoYoutube } from '../../../regras/umYoutubePorVez'
import type { SomDoObjeto } from '../../../types/map'
import { agoraDosRitmos } from '../../ritmoDaLuz'
import type { EventoDoMotor, MotivoDaRecusa } from '../aoVivo/motor'
import type { VideoDoYoutube } from '../biblioteca'
import { fonteDoLugar } from '../youtube/motorDoLugar'
import type { MotorDoYoutube } from '../youtube/motorDoYoutube'
import { videoDaFonte } from '../youtube/refDoYoutube'
import { esperarOToque } from './esperaDoToque'
import { proximoToque, type SomAOuvir } from './mistura'

/**
 * O YOUTUBE DOS LUGARES (pedido do dono, 23/12/2026): das salas e objetos com som do YouTube que se ouvem agora, toca um
 * só, o mais alto (`regras/umYoutubePorVez.ts`). O tocador (`tocador.ts`) manda a lista a cada passo e o volume do
 * controle "Efeitos de sala"; aqui o vídeo sobe, desce, dá a vez ao outro e volta.
 *
 *  - A troca nunca soa junta: o de agora desce até o silêncio, para, e só então o outro abre (no mesmo player).
 *  - O player só deixa mexer no volume: atrás da porta fica mais baixo, sem o abafado dos outros sons.
 *  - "Sem parar" entra no ponto da hora do mundo, como os arquivos: sair da sala e voltar não recomeça a música.
 *  - O vídeo que falha sai da conta (quem está perto ouve o próximo mais alto) e o motivo vai a quem lê.
 *  - Antes do primeiro toque na página nada do YouTube carrega: a faixinha espera (`esperaDoToque.ts`).
 */

/** De um volume a outro, em ms: a porta que fecha, a ficha que anda, a vez que passa. */
const RAMPA_MS = 450
/** Um degrau a cada tanto: o player recebe o volume por mensagem. */
const PASSO_DA_RAMPA_MS = 50
/** Sem resposta do YouTube (a internet caiu), quanto espera antes de tentar de novo. */
const TENTAR_DE_NOVO_MS = 30_000

export interface DependenciasDoYoutubeDoLugar {
  /** Abre o motor, só no primeiro vídeo; `aoGesto` avisa o toque na faixinha, dentro dele. */
  abrirMotor: (aoGesto: (ouvinte: () => void) => () => void) => MotorDoYoutube
  /** O primeiro toque na página já veio. */
  destravado: () => boolean
  aoFalhar: (video: VideoDoYoutube, motivo: MotivoDaRecusa) => void
  aoTocar: (video: VideoDoYoutube) => void
}

export interface YoutubeDoLugar {
  /** Os sons do YouTube que se ouvem agora, e o volume do controle (0 a 1). */
  atualizar: (lista: readonly SomAOuvir[], mesa: number) => void
  destruir: () => void
}

interface Candidato extends CandidatoDoYoutube {
  video: VideoDoYoutube
  som: SomDoObjeto
}

interface Voz {
  readonly chave: string
  readonly video: VideoDoYoutube
  readonly som: SomDoObjeto
  /** O toque de agora no motor; `null` = esperando o gesto, ou no silêncio entre dois "de vez em quando". */
  instancia: string | null
  soando: boolean
  volume: number
  alvo: number
  rampa: { de: number; desdeMs: number } | null
  /** Descendo para dar a vez. */
  saindo: boolean
  proximo: ReturnType<typeof setTimeout> | null
}

/** Pelo conteúdo, e não pelo lugar: de uma sala a outra com o mesmo vídeo, ele não recomeça. */
function chaveDoVideo(som: SomDoObjeto): string {
  return `${som.fonte}|${som.corte?.inicioS ?? ''}-${som.corte?.fimS ?? ''}|${som.aCada === undefined ? '' : `${som.aCada.min}-${som.aCada.max}`}`
}

function candidatosDe(lista: readonly SomAOuvir[]): Candidato[] {
  const porChave = new Map<string, Candidato>()
  for (const { som, ganho } of lista) {
    const video = videoDaFonte(som.fonte)
    if (video === null) continue
    const chave = chaveDoVideo(som)
    const igual = porChave.get(chave)
    if (igual === undefined || igual.volume < ganho) porChave.set(chave, { chave, video, som, volume: ganho })
  }
  return [...porChave.values()]
}

export function criarYoutubeDoLugar(deps: DependenciasDoYoutubeDoLugar): YoutubeDoLugar {
  const gestos = new Set<() => void>()
  /** Quem é este tocador na fila da faixinha. */
  const naEspera = {}
  /** Os vídeos que falharam e até quando ficam de fora (relógio do aparelho, ms). */
  const fora = new Map<VideoDoYoutube, number>()
  const relogios = new Set<ReturnType<typeof setTimeout>>()
  let motor: MotorDoYoutube | null = null
  let voz: Voz | null = null
  let candidatos: Candidato[] = []
  let mesa = 0
  let degraus: ReturnType<typeof setInterval> | null = null
  let toques = 0
  let destruido = false

  const esperar = (sim: boolean): void =>
    esperarOToque(
      naEspera,
      sim
        ? () => {
            for (const gesto of [...gestos]) gesto()
          }
        : null,
    )

  function motorAberto(): MotorDoYoutube {
    if (motor !== null) return motor
    motor = deps.abrirMotor((ouvinte) => {
      gestos.add(ouvinte)
      return () => {
        gestos.delete(ouvinte)
      }
    })
    motor.assinar(ouvirOMotor)
    return motor
  }

  function pararDegraus(): void {
    if (degraus !== null) clearInterval(degraus)
    degraus = null
  }

  function degrau(): void {
    if (voz === null || voz.rampa === null) {
      pararDegraus()
      return
    }
    // Pelo relógio, e não por conta de degraus: a aba em segundo plano só acorda de segundo em segundo.
    const quanto = Math.min(1, (performance.now() - voz.rampa.desdeMs) / RAMPA_MS)
    voz.volume = voz.rampa.de + (voz.alvo - voz.rampa.de) * quanto
    if (voz.instancia !== null) motor?.mudarVolume(voz.instancia, voz.volume)
    if (quanto < 1) return
    voz.rampa = null
    pararDegraus()
    if (!voz.saindo) return
    fechar()
    escolher()
  }

  function levar(daVez: Voz, alvo: number): void {
    daVez.alvo = alvo
    if (!daVez.soando) return
    daVez.rampa = { de: daVez.volume, desdeMs: performance.now() }
    degraus ??= setInterval(degrau, PASSO_DA_RAMPA_MS)
  }

  function fechar(): void {
    const velha = voz
    voz = null
    pararDegraus()
    esperar(false)
    if (velha === null) return
    if (velha.proximo !== null) clearTimeout(velha.proximo)
    if (velha.instancia !== null) motor?.parar(velha.instancia)
  }

  function tocar(daVez: Voz): void {
    toques += 1
    // Antes de pedir: o motor pode responder na mesma hora.
    daVez.instancia = `lugar-${toques}`
    const semParar = daVez.som.aCada === undefined
    // O "de vez em quando" já entra no volume dele (a subida comeria o começo do efeito); o "sem parar" sobe quando soa.
    daVez.volume = semParar ? 0 : daVez.alvo
    motorAberto().tocar(daVez.instancia, fonteDoLugar(daVez.video, daVez.som.corte), {
      loop: semParar,
      volumeDoEfeito: daVez.volume,
      deslocamentoS: semParar ? agoraDosRitmos() / 1000 : 0,
    })
  }

  function comecar(daVez: Voz): void {
    if (!deps.destravado()) {
      esperar(true)
      return
    }
    esperar(false)
    const { aCada } = daVez.som
    if (aCada === undefined) {
      tocar(daVez)
      return
    }
    const agoraS = agoraDosRitmos() / 1000
    daVez.proximo = setTimeout(() => {
      daVez.proximo = null
      if (voz === daVez) tocar(daVez)
    }, Math.max(0, (proximoToque(daVez.chave, aCada, agoraS) - agoraS) * 1000))
  }

  function falhou(daVez: Voz, motivo: MotivoDaRecusa): void {
    const semResposta = motivo === 'nao-carregou'
    fora.set(daVez.video, semResposta ? Date.now() + TENTAR_DE_NOVO_MS : Infinity)
    if (semResposta) {
      const relogio = setTimeout(() => {
        relogios.delete(relogio)
        escolher()
      }, TENTAR_DE_NOVO_MS)
      relogios.add(relogio)
    }
    fechar()
    deps.aoFalhar(daVez.video, motivo)
    escolher()
  }

  function ouvirOMotor(evento: EventoDoMotor): void {
    const daVez = voz
    if (daVez === null || evento.instancia !== daVez.instancia) return
    switch (evento.tipo) {
      case 'esperando':
        esperar(true)
        return
      case 'carregando':
        esperar(false)
        return
      case 'tocando':
        esperar(false)
        daVez.soando = true
        deps.aoTocar(daVez.video)
        if (evento.loop) levar(daVez, daVez.alvo)
        return
      case 'terminou':
        daVez.instancia = null
        daVez.soando = false
        if (daVez.saindo) {
          fechar()
          escolher()
        } else comecar(daVez)
        return
      case 'recusado':
        daVez.instancia = null
        daVez.soando = false
        if (evento.motivo !== 'sem-gesto') {
          falhou(daVez, evento.motivo)
          return
        }
        comecar(daVez)
        // O aparelho quer um toque só para o vídeo (iPhone): o próximo tenta de novo, e a faixinha chama o toque.
        esperar(true)
        return
    }
  }

  /** Quem deve soar agora: abre, muda o volume, ou começa a descer para dar a vez. */
  function escolher(): void {
    if (destruido) return
    const agora = Date.now()
    const vez = youtubeDaVez(
      candidatos.filter((c) => (fora.get(c.video) ?? 0) <= agora),
      voz?.chave ?? null,
    )
    if (voz !== null && voz.chave !== vez?.chave) {
      if (voz.soando) {
        if (!voz.saindo) {
          voz.saindo = true
          levar(voz, 0)
        }
        return
      }
      fechar()
    }
    if (vez === null) return
    const alvo = vez.volume * mesa
    if (voz === null) {
      voz = { chave: vez.chave, video: vez.video, som: vez.som, instancia: null, soando: false, volume: 0, alvo, rampa: null, saindo: false, proximo: null }
      comecar(voz)
      return
    }
    voz.saindo = false
    if (voz.alvo !== alvo) levar(voz, alvo)
    // O toque na página chegou depois da voz: agora ela começa.
    if (voz.instancia === null && voz.proximo === null) comecar(voz)
  }

  return {
    atualizar(lista, volumeDaMesa) {
      if (lista.length === 0 && voz === null && candidatos.length === 0) return
      candidatos = candidatosDe(lista)
      if (volumeDaMesa > 0) mesa = volumeDaMesa
      escolher()
    },
    destruir() {
      destruido = true
      fechar()
      for (const relogio of relogios) clearTimeout(relogio)
      relogios.clear()
      motor?.desmontar()
      motor = null
    },
  }
}
