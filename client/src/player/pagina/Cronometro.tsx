/**
 * CRONÔMETRO na tela do jogador (plano das mecânicas novas, seção 5): a
 * contagem que o mestre mandou, no alto e ao centro, fora do mapa (não passa
 * pelo `vista/montarCena.ts`). Conta sozinha a partir da chegada da lista
 * (`state.cronometros.recebidoEm`); o mestre reenvia a cada 10 s e corrige a deriva.
 *
 * Movimento (skills do Emil): o número só mexe nos últimos 10 s, um tique de
 * 180 ms (`transform` e `opacity`, ease-out forte) por segundo; no zero, o pulso
 * vermelho (anel por `transform`/`opacity`, 3 vezes) se o mestre ligou; com a
 * frase e o tremor, o mapa treme uma vez junto da frase (`onTremor`). A
 * ampulheta escoa por `transform: scaleY` linear. Movimento reduzido: só a cor.
 * Um render por segundo; nada roda com tudo pausado.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { formatarTempo, restanteDesde, TIQUE_DOS_ULTIMOS_MS } from '../../regras/cronometro'
import { fatorSoDoCanal, useSomStore } from '../../stores/somStore'
import { montarTique } from './somDoTique'
import { CRONOMETRO_SEM_NOTICIA_MS, type CronometroNoFio } from '../../net/protocoloDoCronometro'
import './cronometro.css'

export interface CronometrosDaMesaProps {
  cronometros: { lista: CronometroNoFio[]; recebidoEm: number } | undefined
  /** O zero chegou com a frase e o tremor (`treme`): a página treme o mapa, uma vez. */
  onTremor?: () => void
}

/** O que falta na tela: quem conta anda desde a chegada da lista. */
function restanteLocal(cronometro: CronometroNoFio, recebidoEm: number, agora: number): number {
  return restanteDesde(cronometro.restanteMs, cronometro.rodando ? recebidoEm : null, agora)
}

/** Quando a tela precisa mudar de novo: a próxima virada de segundo de quem conta, ou o fim da notícia. */
function proximaMudanca(lista: readonly CronometroNoFio[], recebidoEm: number, agora: number): number {
  let espera = recebidoEm + CRONOMETRO_SEM_NOTICIA_MS - agora
  for (const cronometro of lista) {
    const falta = restanteLocal(cronometro, recebidoEm, agora)
    if (!cronometro.rodando || falta <= 0) continue
    // Mostra o segundo arredondado para cima: a virada é quando o resto passa por um múltiplo de 1000.
    const ateVirar = falta % 1000 === 0 ? 1000 : falta % 1000
    espera = Math.min(espera, ateVirar)
  }
  return Math.max(16, espera)
}

let audio: AudioContext | null = null
/** O estalo do tique, no volume do mestre vezes os efeitos sonoros dela. Sem áudio no navegador (ou bloqueado), fica só na tela. */
function tocarTique(volumeDoMestre: number): void {
  const volume = volumeDoMestre * fatorSoDoCanal(useSomStore.getState(), 'efeitos')
  if (!(volume > 0)) return
  try {
    audio ??= new AudioContext()
    montarTique(audio, audio.currentTime, volume)
  } catch {
    // Sem Web Audio: o número continua contando.
  }
}

function Ampulheta({ fracao, rodando }: { fracao: number; rodando: boolean }) {
  const cima = Math.min(1, Math.max(0, fracao))
  return (
    <svg className="crono-ampulheta" viewBox="0 0 24 32" aria-hidden="true" data-rodando={rodando || undefined}>
      <path className="crono-ampulheta__vidro" d="M4 2h16M4 30h16M6 2c0 8 5 10 6 14-1 4-6 6-6 14M18 2c0 8-5 10-6 14 1 4 6 6 6 14" />
      <clipPath id="crono-cima">
        <path d="M6.6 3.5h10.8c-.6 6-4.2 8.6-5.4 11.6-1.2-3-4.8-5.6-5.4-11.6z" />
      </clipPath>
      <clipPath id="crono-baixo">
        <path d="M12 17c1 3 4.8 5.6 5.4 11.5H6.6C7.2 22.6 11 20 12 17z" />
      </clipPath>
      <g clipPath="url(#crono-cima)">
        <rect className="crono-ampulheta__areia" x="4" y="3.5" width="16" height="11.6" style={{ transform: `scaleY(${cima})` }} />
      </g>
      <g clipPath="url(#crono-baixo)">
        <rect className="crono-ampulheta__areia" x="4" y="17" width="16" height="11.5" style={{ transform: `scaleY(${1 - cima})` }} />
      </g>
    </svg>
  )
}

/**
 * Treme uma vez quando o `treme` chega (o zero com a frase). O reenvio não muda o valor e não treme
 * de novo; quem já chega com ele (entrou depois do zero) começa do valor de agora e não treme.
 */
function useTremorDoZero(treme: boolean, onTremor: (() => void) | undefined): void {
  const antes = useRef(treme)
  useEffect(() => {
    if (treme && !antes.current) onTremor?.()
    antes.current = treme
  }, [treme, onTremor])
}

function UmCronometro({ cronometro, recebidoEm, agora, onTremor }: { cronometro: CronometroNoFio; recebidoEm: number; agora: number; onTremor: (() => void) | undefined }) {
  const restante = restanteLocal(cronometro, recebidoEm, agora)
  const zerou = cronometro.zerado === true || restante <= 0
  const urgente = !zerou && cronometro.rodando && restante <= TIQUE_DOS_ULTIMOS_MS
  const texto = formatarTempo(restante)
  const segundo = Math.ceil(restante / 1000)

  useEffect(() => {
    if (urgente && cronometro.tique !== undefined) tocarTique(cronometro.tique)
  }, [urgente, segundo, cronometro.tique])
  useTremorDoZero(cronometro.treme === true, onTremor)

  const nome = cronometro.rotulo.trim().length > 0 ? cronometro.rotulo : 'Cronômetro'
  return (
    <div
      className="crono"
      role="timer"
      aria-label={`${nome}: ${zerou ? 'acabou o tempo' : texto}${cronometro.rodando || zerou ? '' : ', parado'}`}
      data-estado={zerou ? 'zerou' : urgente ? 'urgente' : cronometro.rodando ? 'contando' : 'parado'}
      data-pulso={zerou && cronometro.pulso === true ? '' : undefined}
    >
      {cronometro.rotulo.trim().length > 0 && <span className="crono__rotulo">{cronometro.rotulo}</span>}
      <span className="crono__linha">
        {cronometro.estilo === 'ampulheta' && <Ampulheta fracao={cronometro.totalMs > 0 ? restante / cronometro.totalMs : 0} rodando={cronometro.rodando && !zerou} />}
        {/* `key` no segundo: nos últimos 10 s cada segundo remonta o número e o tique anima uma vez. */}
        <span key={urgente ? segundo : 'fixo'} className="crono__numero" aria-hidden="true">
          {texto}
        </span>
        {!cronometro.rodando && !zerou && <span className="crono__parado">parado</span>}
      </span>
      {zerou && cronometro.frase !== undefined && (
        <p className="crono__frase" role="alert">
          {cronometro.frase}
        </p>
      )}
    </div>
  )
}

/** O pé da pilha (px do alto da janela): o recado do mestre abre abaixo dela (`cronometro.css`, conselho, volta 2). */
export const FUNDO_DA_PILHA_VAR = '--pp-crono-fundo'
/** O pulso vermelho do zero, preso no alto, passa do pé da placa em até 20% da altura (`crono-pulso`): 22,5% cobre com sobra. */
const FOLGA_DO_PULSO = 0.225
const MARGEM_DO_RECADO_PX = 8

/** A pilha no alto da tela, que publica o próprio pé em `--pp-crono-fundo` enquanto está montada. */
function PilhaDosCronometros({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    const pilha = ref.current
    if (pilha === null) return
    const raiz = document.documentElement
    const aplicar = () => {
      // Medida de layout (offset*), não a caixa na tela: a entrada desliza 8 px e não pode encolher o espaço.
      const ultima = pilha.lastElementChild
      const altoDaUltima = ultima instanceof HTMLElement ? ultima.offsetHeight : pilha.offsetHeight
      const daPilha = pilha.offsetHeight + Math.ceil(altoDaUltima * FOLGA_DO_PULSO) + MARGEM_DO_RECADO_PX
      // O alto é o do CSS, não a medida de agora: a faixa da ordem cresce sem a pilha mudar de tamanho, e o pé desce junto.
      raiz.style.setProperty(FUNDO_DA_PILHA_VAR, `calc(var(--pp-crono-topo) + ${daPilha}px)`)
    }
    aplicar()
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(aplicar)
    observador?.observe(pilha)
    window.addEventListener('resize', aplicar)
    return () => {
      observador?.disconnect()
      window.removeEventListener('resize', aplicar)
      raiz.style.removeProperty(FUNDO_DA_PILHA_VAR)
    }
  }, [])
  return (
    <div ref={ref} className="crono-pilha">
      {children}
    </div>
  )
}

/** Os cronômetros que o mestre mostra a este jogador (até 3), empilhados no alto. */
export function CronometrosDaMesa({ cronometros, onTremor }: CronometrosDaMesaProps) {
  const [agora, setAgora] = useState(() => performance.now())

  useEffect(() => {
    if (cronometros === undefined) return
    // A próxima mudança conta do MESMO instante que desenhou a tela (o `visto` do render), não de um `performance.now()` novo:
    // o prazo dispara até ~1 ms antes da virada; desenhado o segundo velho e medido já depois da virada, o efeito
    // agendava a virada seguinte e um segundo inteiro sumia da tela (o 00:01 pulava para o zero).
    const desenhado = Math.max(agora, cronometros.recebidoEm)
    const espera = proximaMudanca(cronometros.lista, cronometros.recebidoEm, desenhado) - (performance.now() - desenhado)
    const prazo = window.setTimeout(() => setAgora(performance.now()), Math.max(0, espera))
    return () => window.clearTimeout(prazo)
  }, [cronometros, agora])

  if (cronometros === undefined || cronometros.lista.length === 0) return null
  const visto = Math.max(agora, cronometros.recebidoEm)
  if (visto - cronometros.recebidoEm > CRONOMETRO_SEM_NOTICIA_MS) return null
  return (
    <PilhaDosCronometros>
      {cronometros.lista.map((cronometro) => (
        <UmCronometro key={cronometro.id} cronometro={cronometro} recebidoEm={cronometros.recebidoEm} agora={visto} onTremor={onTremor} />
      ))}
    </PilhaDosCronometros>
  )
}
