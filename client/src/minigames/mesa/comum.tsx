import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { IdDoJogo, Resultado } from '../../lib/jogosDeMesa/index'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'

/**
 * Peças comuns dos tabuleiros de jogo de mesa: textos, cartão de jogador,
 * cartão de fim e o movimento (WAAPI, no máximo 200 ms, só opacidade com
 * `prefers-reduced-motion`).
 */

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const DURACAO_LANCE_MS = 180
export const DURACAO_CADEIA_MS = 200
export const DURACAO_ENTRAR_MS = 160
const DURACAO_FIM_MS = 200

/** O que todo tabuleiro recebe: a visão de UM lugar, os lances dele e onde devolver o índice. */
export interface PropsDoJogoDeMesa<Visao, Lance> {
  /** `visaoDoLugar(estado, lugar)` do motor; nunca o estado inteiro. */
  visao: Visao
  /** `lancesValidos` do lugar da vez; vazio para quem não joga agora (ou assiste). */
  lances: readonly Lance[]
  /** Nome de cada lugar, na ordem dos lugares. */
  nomes: readonly string[]
  /** O lugar desta tela; `null` = quem assiste. */
  lugar: number | null
  /** Posição do lance escolhido em `lances` (a rede manda só o índice). */
  onLance: (indice: number) => void
  /** Botão "Fechar" do cartão de fim; sem ele o cartão só tem "Ver a mesa". */
  onFechar?: () => void
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`
}

export function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function nomeDoLugar(nomes: readonly string[], lugar: number): string {
  return nomes[lugar] ?? `Lugar ${lugar + 1}`
}

export function juntarNomes(lista: readonly string[]): string {
  if (lista.length <= 1) return lista.join('')
  return `${lista.slice(0, -1).join(', ')} e ${lista[lista.length - 1]}`
}

export const NOME_DO_JOGO: Record<IdDoJogo, string> = { xadrez: 'Xadrez', damas: 'Damas', domino: 'Dominó' }

const LADOS_DO_JOGO: Partial<Record<IdDoJogo, readonly [string, string]>> = { xadrez: ['brancas', 'pretas'], damas: ['claras', 'escuras'] }

/** Quem joga, na ordem dos lugares: lados no xadrez e nas damas, duplas no dominó a 4. */
export function textoDoConfronto(jogo: IdDoJogo, nomes: readonly string[]): string {
  const nome = (l: number): string => nomeDoLugar(nomes, l)
  const lados = LADOS_DO_JOGO[jogo]
  if (lados !== undefined && nomes.length === 2) return `${nome(0)} de ${lados[0]} contra ${nome(1)} de ${lados[1]}`
  if (jogo === 'domino' && nomes.length === 4) return `${nome(0)} e ${nome(2)} contra ${nome(1)} e ${nome(3)}`
  return juntarNomes(nomes)
}

export function tituloDoResultado(r: Resultado, nomes: readonly string[], lugar: number | null): string {
  if (r.empate) return 'Empate'
  if (lugar !== null && r.vencedores.includes(lugar)) return r.vencedores.length > 1 ? 'Sua dupla venceu' : 'Você venceu'
  const quem = r.vencedores.map((l) => nomeDoLugar(nomes, l))
  return juntarNomes(quem) + (quem.length > 1 ? ' venceram' : ' venceu')
}

/** Anima com WAAPI quando existe (o jsdom não tem `animate`). */
export function animar(el: Element | null | undefined, quadros: Keyframe[], duracao: number): Animation | null {
  if (!el || typeof el.animate !== 'function') return null
  return el.animate(quadros, { duration: duracao, easing: EASE_OUT })
}

/** Quadros de entrada: escala curta, ou só opacidade com movimento reduzido. */
export function quadrosDeEntrar(escala: number): Keyframe[] {
  return movimentoReduzido()
    ? [{ opacity: 0 }, { opacity: 1 }]
    : [{ opacity: 0, transform: `scale(${escala})` }, { opacity: 1, transform: 'scale(1)' }]
}

export function CartaoDoJogador(props: { nome: string; lado: string; chip: string; daVez: boolean; voce: boolean; children?: ReactNode }) {
  const { nome, lado, chip, daVez, voce, children } = props
  return (
    <div className={classes('jm-jogador', daVez && 'jm-jogador--vez')}>
      <span className={`jm-chip jm-chip--${chip}`} aria-hidden="true" />
      <div className="jm-jogador-texto">
        <div className="jm-jogador-nome">
          {nome}
          {voce && <span className="jm-voce"> (você)</span>}
        </div>
        <div className="jm-jogador-lado">{lado}</div>
      </div>
      <span className="jm-jogador-estado">{daVez ? 'joga agora' : ''}</span>
      {children !== undefined && <div className="jm-jogador-extra">{children}</div>}
    </div>
  )
}

/** "Sua vez" / "Vez de Fulano" / "Partida encerrada", o primeiro bloco da lateral. */
export function BlocoDaVez({ vez, nomes, lugar }: { vez: number | null; nomes: readonly string[]; lugar: number | null }) {
  const texto = vez === null ? 'Partida encerrada' : vez === lugar ? 'Sua vez' : `Vez de ${nomeDoLugar(nomes, vez)}`
  return (
    <div className={classes('jm-vez', vez !== null && vez === lugar && 'jm-vez--minha')} aria-live="polite">
      {vez !== null && <span className="jm-vez-ponto" aria-hidden="true" />}
      {texto}
    </div>
  )
}

/**
 * Cartão de fim sobre o tabuleiro: quem venceu, o motivo do motor e, no
 * dominó, os pontos de cada mão. "Ver a mesa" some com o cartão só nesta tela.
 */
export function CartaoDoFim(props: { resultado: Resultado; nomes: readonly string[]; lugar: number | null; onFechar?: () => void }) {
  const { resultado, nomes, lugar, onFechar } = props
  const [dispensado, setDispensado] = useState(false)
  const camada = useRef<HTMLDivElement>(null)
  const cartao = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (dispensado) return
    animar(camada.current, [{ opacity: 0 }, { opacity: 1 }], DURACAO_FIM_MS)
    if (!movimentoReduzido()) animar(cartao.current, [{ transform: 'scale(0.96)' }, { transform: 'scale(1)' }], DURACAO_FIM_MS)
    cartao.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [dispensado])

  if (dispensado) return null
  return (
    <div className="jm-fim" ref={camada}>
      <div className="jm-fim-cartao" ref={cartao} role="dialog" aria-labelledby="jm-fim-titulo">
        <h2 className="jm-fim-titulo" id="jm-fim-titulo">
          {tituloDoResultado(resultado, nomes, lugar)}
        </h2>
        <p className="jm-fim-motivo">{maiuscula(resultado.motivo)}.</p>
        {resultado.pontos !== undefined && (
          <table className="jm-fim-pontos">
            <tbody>
              {resultado.pontos.map((pontos, l) => (
                <tr key={l} className={classes(resultado.vencedores.includes(l) && 'jm-venceu')}>
                  <td>{nomeDoLugar(nomes, l)}</td>
                  <td>{plural(pontos, 'ponto', 'pontos')} na mão</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="jm-fim-acoes">
          {onFechar !== undefined && (
            <button type="button" className="jm-btn jm-btn--primario" onClick={onFechar}>
              Fechar
            </button>
          )}
          <button type="button" className="jm-btn jm-btn--quieto" onClick={() => setDispensado(true)}>
            Ver a mesa
          </button>
        </div>
      </div>
    </div>
  )
}
