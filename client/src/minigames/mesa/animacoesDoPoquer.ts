import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import type { VisaoPoquer } from '../../regras/cassino/poquer/visao'
import { EASE_OUT } from './comum'
import { pousar } from './movimentoDasCartas'
import { tocarSomDasCartas, type SomDasCartas } from './somDasCartas'

/**
 * O movimento da mesa de Pôquer, pelos `eventos` numerados: a ficha vai da placa para a frente, da frente para o pote e
 * do pote para quem ganhou; a carta da mesa vira. Um estado novo pode trazer o pagamento, a carta e o vencedor juntos: a
 * tela conta um depois do outro, e nada disso segura os botões. Quem reabre a janela vê tudo pronto. Com movimento
 * reduzido ninguém anda, e as cartas só aparecem.
 */

const VOO_MS = 240
const VIRAR_MS = 200
/** Entre uma carta e a próxima ao dar: com 9 pessoas são 18, e a última ainda pousa antes de 0,8 s. */
const ENTRE_CARTAS_MS = 30
const ENTRE_FICHAS_MS = 30
const ENTRE_VIRADAS_MS = 80
/** O pagamento chega antes de a carta seguinte virar. */
const DEPOIS_DAS_FICHAS_MS = 260
const DEPOIS_DE_ABRIR_MS = 420
const ESCALA_DA_CARTA_NO_MEIO = 0.7
const ESCALA_DA_FICHA_NA_PLACA = 0.8

/** As fichas que voam: uma por lugar, no máximo. */
export const VOOS_DE_FICHA = 9

export type GuardarPeca = (peca: string, el: HTMLElement | null) => void

/** O nome de cada peça da tela, para achar o lugar dela na hora de mover. */
export const pecaDaCarta = (lugar: number, qual: number): string => `carta-${lugar}-${qual}`
export const pecaDaPlaca = (lugar: number): string => `placa-${lugar}`
export const pecaDaAposta = (lugar: number): string => `aposta-${lugar}`
export const pecaDaMesa = (qual: number): string => `mesa-${qual}`
export const PECA_DO_POTE = 'pote'

export interface PecasDoPoquer {
  sala: RefObject<HTMLDivElement | null>
  pecas: RefObject<Map<string, HTMLElement>>
  voos: RefObject<(HTMLSpanElement | null)[]>
}

const DE_LADO = 'perspective(500px) rotateY(88deg)'
const DE_FRENTE = 'perspective(500px) rotateY(0deg)'

/** A carta que chega à mesa. Enquanto espera a vez dela não aparece: de lado, seria um risco no feltro. */
function virar(el: HTMLElement | undefined, atraso: number): void {
  if (el === undefined || typeof el.animate !== 'function') return
  const quadros: Keyframe[] = movimentoReduzido()
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [
        { opacity: 0, transform: DE_LADO },
        { opacity: 1, transform: DE_LADO, offset: 0.01 },
        { opacity: 1, transform: DE_FRENTE },
      ]
  el.animate(quadros, { duration: VIRAR_MS, delay: atraso, fill: 'backwards', easing: EASE_OUT })
}

/** A carta que já estava ali de costas: fica de costas até a vez dela, gira até ficar de lado e volta com a face. */
function abrir(el: HTMLElement | undefined, atraso: number): void {
  const verso = el?.querySelector('.pq-verso')
  if (el === undefined || !verso || typeof el.animate !== 'function') return
  const tempo: KeyframeAnimationOptions = { duration: VIRAR_MS, delay: atraso, fill: 'backwards', easing: EASE_OUT }
  if (movimentoReduzido()) {
    verso.animate([{ opacity: 1 }, { opacity: 0 }], tempo)
    return
  }
  verso.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], tempo)
  el.animate([{ transform: DE_FRENTE }, { transform: DE_LADO, offset: 0.5 }, { transform: DE_FRENTE }], tempo)
}

/** Uma ficha por viagem, cada uma um pouco depois da outra. */
function voarFichas({ sala, pecas, voos }: PecasDoPoquer, viagens: readonly (readonly [string, string])[], atraso: number): void {
  const base = sala.current?.getBoundingClientRect()
  if (base === undefined || movimentoReduzido()) return
  const ponto = (peca: string): string | null => {
    const r = pecas.current.get(peca)?.getBoundingClientRect()
    return r === undefined ? null : `translate(${r.left + r.width / 2 - base.left}px, ${r.top + r.height / 2 - base.top}px) translate(-50%, -50%)`
  }
  viagens.slice(0, VOOS_DE_FICHA).forEach(([de, para], i) => {
    const el = voos.current[i]
    const [a, b] = [ponto(de), ponto(para)]
    if (!el || a === null || b === null || typeof el.animate !== 'function') return
    el.animate(
      [
        { opacity: 1, transform: a },
        { opacity: 1, transform: b, offset: 0.85 },
        { opacity: 0, transform: b },
      ],
      { duration: VOO_MS, delay: atraso + i * ENTRE_FICHAS_MS, easing: EASE_OUT },
    )
  })
}

/** As cartas na ordem em que saem: uma para cada um a partir de quem está depois do botão, duas vezes. */
function ordemDeDar(visao: VisaoPoquer): string[] {
  const ordem = Array.from({ length: visao.lugares }, (_, i) => (visao.botao + 1 + i) % visao.lugares).filter((l) => visao.jogadores[l]?.temCartas === true)
  return [0, 1].flatMap((volta) => ordem.map((l) => pecaDaCarta(l, volta)))
}

export function useMovimentoDoPoquer(visao: VisaoPoquer, minhaVez: boolean, tela: PecasDoPoquer): void {
  const vistos = useRef(visao.eventos[visao.eventos.length - 1]?.n ?? 0)
  const antes = useRef(visao)
  const jogadaTocada = useRef(minhaVez ? visao.jogada : -1)
  const relogios = useRef(new Set<number>())

  useEffect(() => {
    const pendentes = relogios.current
    return () => pendentes.forEach((r) => window.clearTimeout(r))
  }, [])

  useLayoutEffect(() => {
    const novos = visao.eventos.filter((e) => e.n > vistos.current)
    vistos.current = novos[novos.length - 1]?.n ?? vistos.current
    const anterior = antes.current
    antes.current = visao

    const peca = (nome: string): HTMLElement | undefined => tela.pecas.current.get(nome)
    const som = (qual: SomDasCartas, atraso: number): void => {
      if (atraso === 0) {
        tocarSomDasCartas(qual)
        return
      }
      const r = window.setTimeout(() => {
        relogios.current.delete(r)
        tocarSomDasCartas(qual)
      }, atraso)
      relogios.current.add(r)
    }

    let em = 0
    if (novos.some((e) => e.tipo === 'mao')) {
      som('dar', 0)
      const meio = peca(PECA_DO_POTE)?.getBoundingClientRect()
      ordemDeDar(visao).forEach((nome, i) => {
        const el = peca(nome)
        if (el !== undefined && meio !== undefined) pousar(el, meio, ESCALA_DA_CARTA_NO_MEIO, i * ENTRE_CARTAS_MS)
      })
    } else {
      const apostaram = new Set<number>()
      for (const e of novos) {
        if (e.tipo === 'pagou' || e.tipo === 'apostou' || e.tipo === 'aumentou') {
          apostaram.add(e.lugar)
          som(e.tudo === true ? 'tudo' : 'ficha', 0)
          const placa = peca(pecaDaPlaca(e.lugar))
          const aposta = peca(pecaDaAposta(e.lugar))
          if (placa !== undefined && aposta !== undefined && (visao.jogadores[e.lugar]?.naRua ?? 0) > 0) pousar(aposta, placa.getBoundingClientRect(), ESCALA_DA_FICHA_NA_PLACA)
        } else if (e.tipo === 'passou') som('aceito', 0)
        else if (e.tipo === 'largou') som('comprar', 0)
      }

      const viraram = novos.flatMap((e) => (e.tipo === 'virou' ? (e.cartas ?? []) : []))
      const abriram = novos.flatMap((e) => (e.tipo === 'abriu' ? [e.lugar] : []))
      const ganharam = novos.flatMap((e) => (e.tipo === 'ganhou' ? [e.lugar] : []))
      if (viraram.length + abriram.length + ganharam.length > 0) {
        const recolher = visao.jogadores.flatMap((_, l) => ((anterior.jogadores[l]?.naRua ?? 0) > 0 || apostaram.has(l) ? [[pecaDaAposta(l), PECA_DO_POTE] as const] : []))
        voarFichas(tela, recolher, 0)
        if (recolher.length > 0) em += DEPOIS_DAS_FICHAS_MS
      }
      if (viraram.length > 0) {
        som('virar', em)
        const primeira = visao.mesa.length - viraram.length
        viraram.forEach((_, i) => virar(peca(pecaDaMesa(primeira + i)), em + i * ENTRE_VIRADAS_MS))
        em += viraram.length * ENTRE_VIRADAS_MS
      }
      if (abriram.length > 0) {
        som('virar', em)
        // As minhas já estavam abertas para mim.
        abriram.filter((l) => l !== visao.meuLugar).forEach((l) => [0, 1].forEach((i) => abrir(peca(pecaDaCarta(l, i)), em + i * ENTRE_VIRADAS_MS)))
        em += DEPOIS_DE_ABRIR_MS
      }
      if (ganharam.length > 0) {
        voarFichas(tela, ganharam.map((l) => [PECA_DO_POTE, pecaDaPlaca(l)] as const), em)
        som('pote', em)
        if (visao.meuLugar !== null && ganharam.includes(visao.meuLugar)) som('bateu', em + DEPOIS_DAS_FICHAS_MS)
      }
    }

    if (minhaVez && jogadaTocada.current !== visao.jogada) {
      jogadaTocada.current = visao.jogada
      if (novos.length > 0) som('suaVez', em)
    }
  }, [visao, minhaVez, tela])
}
