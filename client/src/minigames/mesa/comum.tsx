import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { blackjack, OPCOES_DO_BLACKJACK } from '../../lib/jogosDeMesa/blackjack'
import { buraco, OPCOES_DO_BURACO } from '../../lib/jogosDeMesa/buraco'
import { domino } from '../../lib/jogosDeMesa/domino'
import type { IdDoJogo, OpcaoDoJogo, OpcoesDaPartida, Resultado } from '../../lib/jogosDeMesa/index'
import { OPCOES_DO_TRUCO, truco } from '../../lib/jogosDeMesa/truco'
import { OPCOES_DO_UNO } from '../../lib/jogosDeMesa/uno'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import type { RespostaAoConvite } from '../../net/protocoloDoJogoDeMesa'
import { OPCOES_DO_POQUER } from '../../regras/cassino/poquer/cegas'
import { soUmClique } from './travaDoClique'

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
  /** O host fechou a partida sem resultado (o mestre encerrou, a mesa saiu do mapa): a `visao` ainda aponta alguém na vez, e ninguém joga. */
  encerrada?: boolean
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

export const NOME_DO_JOGO: Record<IdDoJogo, string> = { xadrez: 'Xadrez', damas: 'Damas', domino: 'Dominó', uno: 'Uno', truco: 'Truco', blackjack: 'Blackjack', buraco: 'Buraco', poquer: 'Pôquer' }

/** As regras da casa que quem desafia liga e desliga; jogo fora daqui não tem nenhuma. */
export const OPCOES_DO_JOGO: Partial<Record<IdDoJogo, readonly OpcaoDoJogo[]>> = { uno: OPCOES_DO_UNO, truco: OPCOES_DO_TRUCO, blackjack: OPCOES_DO_BLACKJACK, buraco: OPCOES_DO_BURACO, poquer: OPCOES_DO_POQUER }

/** O jogo com muitas regras mostra as primeiras, e o resto fica em "Mais regras da casa"; no convite, só as principais e as que fogem do comum. */
export const REGRAS_PRINCIPAIS: Partial<Record<IdDoJogo, number>> = { blackjack: 2, buraco: 2, poquer: 2 }

/** Os jogos em que um robô completa a mesa. */
export const TEM_ROBO: ReadonlySet<IdDoJogo> = new Set<IdDoJogo>(['blackjack', 'buraco', 'poquer'])

/** Escolhido este jogo, os robôs já completam a mesa até aqui: com menos gente ele perde a graça. */
export const ROBOS_COMPLETAM_ATE: Partial<Record<IdDoJogo, number>> = { poquer: 6 }

const CABEM: Partial<Record<IdDoJogo, (lugares: number, opcoes: OpcoesDaPartida) => boolean>> = { blackjack: blackjack.cabem }

/** O número cabe com estas regras? O mestre na banca não conta entre os jogadores. */
export const cabemNoJogo = (jogo: IdDoJogo, lugares: number, opcoes: OpcoesDaPartida): boolean => CABEM[jogo]?.(lugares, opcoes) ?? true

const DUPLAS_COM: Partial<Record<IdDoJogo, readonly number[]>> = { domino: domino.duplasCom, truco: truco.duplasCom, buraco: buraco.duplasCom }

/** O jogo que pula um número entre o mínimo e o máximo (o Truco e o Buraco são de 2 ou de 4); fora daqui, todos valem. */
export const PESSOAS_POSSIVEIS: Partial<Record<IdDoJogo, readonly number[]>> = { truco: truco.lugaresPossiveis, buraco: buraco.lugaresPossiveis }

/** Com esse número de pessoas o jogo é de duplas (0 e 2 contra 1 e 3)? */
export function jogaEmDupla(jogo: IdDoJogo, pessoas: number): boolean {
  return DUPLAS_COM[jogo]?.includes(pessoas) === true
}

/** Quem senta onde, com os robôs: a mesma conta do host (`sentar`), para a tela dizer as duplas antes de desafiar. */
export function nomesNosLugares(jogo: IdDoJogo, pessoas: readonly string[], robos: number, opcoes: OpcoesDaPartida): string[] {
  const total = pessoas.length + robos
  const onde = jogo === 'buraco' ? buraco.ondeSentam?.(pessoas.length, total, opcoes) : undefined
  let postos = 0
  return Array.from({ length: total }, (_, l) => {
    const pessoa = pessoas[onde === undefined ? l : onde.indexOf(l)]
    if (pessoa !== undefined) return pessoa
    postos += 1
    return robos === 1 ? 'Robô' : `Robô ${postos}`
  })
}

/** As regras da partida em uma linha, para o convite; vazio quando o jogo não tem opção. */
export function textoDasRegras(jogo: IdDoJogo, opcoes: OpcoesDaPartida | undefined): string {
  const lista = OPCOES_DO_JOGO[jogo]
  if (lista === undefined || opcoes === undefined) return ''
  const principais = REGRAS_PRINCIPAIS[jogo]
  if (principais !== undefined) {
    return lista
      .flatMap((o, i) => {
        const valor = opcoes[o.id] ?? o.padrao
        if (i >= principais && valor === o.padrao) return []
        return [`${o.nome}: ${o.escolhas === undefined ? (valor === 1 ? 'sim' : 'não') : (o.escolhas[valor] ?? '')}`]
      })
      .join('; ')
  }
  const partida = lista.flatMap((o) => o.escolhas?.[opcoes[o.id] ?? o.padrao] ?? [])
  const ligadas = lista.filter((o) => o.escolhas === undefined && (opcoes[o.id] ?? o.padrao) === 1).map((o) => o.nome)
  return [...partida, ...ligadas].join('; ')
}

const LADOS_DO_JOGO: Partial<Record<IdDoJogo, readonly [string, string]>> = { xadrez: ['brancas', 'pretas'], damas: ['claras', 'escuras'] }

/** Quem joga, na ordem dos lugares: lados no xadrez e nas damas, duplas quando o jogo é de duplas. */
export function textoDoConfronto(jogo: IdDoJogo, nomes: readonly string[]): string {
  const nome = (l: number): string => nomeDoLugar(nomes, l)
  const lados = LADOS_DO_JOGO[jogo]
  if (lados !== undefined && nomes.length === 2) return `${nome(0)} de ${lados[0]} contra ${nome(1)} de ${lados[1]}`
  if (jogaEmDupla(jogo, nomes.length)) return `${nome(0)} e ${nome(2)} contra ${nome(1)} e ${nome(3)}`
  return juntarNomes(nomes)
}

/** O que cada convidado respondeu, em frases curtas: "Bia aceitou. Caio recusou. Davi caiu. Falta Eva responder." */
export function textoDasRespostas(nomes: readonly string[], respostas: readonly RespostaAoConvite[], cairam: readonly number[] = []): string {
  const quem = (r: RespostaAoConvite): string[] => nomes.filter((_, l) => l !== 0 && respostas[l] === r && !cairam.includes(l))
  const frase = (lista: readonly string[], um: string, varios: string): string[] => (lista.length === 0 ? [] : [`${juntarNomes(lista)} ${lista.length === 1 ? um : varios}.`])
  const faltam = quem('espera')
  return [
    ...frase(quem('aceitou'), 'aceitou', 'aceitaram'),
    ...frase(quem('recusou'), 'recusou', 'recusaram'),
    ...frase(nomes.filter((_, l) => cairam.includes(l)), 'caiu', 'caíram'),
    ...frase(quem('recarregar'), 'precisa recarregar a página para jogar', 'precisam recarregar a página para jogar'),
    ...(faltam.length === 0 ? [] : [`${faltam.length === 1 ? 'Falta' : 'Faltam'} ${juntarNomes(faltam)} responder.`]),
  ].join(' ')
}

export function tituloDoResultado(r: Resultado, nomes: readonly string[], lugar: number | null): string {
  if (r.empate) return 'Empate'
  if (lugar !== null && r.vencedores.includes(lugar)) return r.vencedores.length > 1 ? 'Sua dupla venceu' : 'Você venceu'
  if (r.vencedores.length === 0) return 'A banca venceu'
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
 * Cartão de fim sobre o tabuleiro: quem venceu, o motivo do motor e os pontos
 * de cada um (`dosPontos` diz do que são: no dominó, os que ficaram na mão; `emOrdem` põe o menor primeiro, quando
 * eles são a colocação). "Ver a mesa" some com o cartão só nesta tela.
 */
export function CartaoDoFim(props: { resultado: Resultado; nomes: readonly string[]; lugar: number | null; onFechar?: () => void; dosPontos?: string; unidade?: readonly [string, string]; textoDosPontos?: (pontos: number) => string; emOrdem?: boolean }) {
  const { resultado, nomes, lugar, onFechar, emOrdem = false, dosPontos = ' na mão', unidade: [um, varios] = ['ponto', 'pontos'], textoDosPontos = (pontos) => plural(pontos, um, varios) + dosPontos } = props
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
  const linhas = resultado.pontos?.map((pontos, l) => ({ l, pontos }))
  if (emOrdem) linhas?.sort((a, b) => a.pontos - b.pontos)
  return (
    <div className="jm-fim" ref={camada}>
      <div className="jm-fim-cartao" ref={cartao} role="dialog" aria-labelledby="jm-fim-titulo">
        <h2 className="jm-fim-titulo" id="jm-fim-titulo">
          {tituloDoResultado(resultado, nomes, lugar)}
        </h2>
        <p className="jm-fim-motivo">{maiuscula(resultado.motivo)}.</p>
        {linhas !== undefined && (
          <table className="jm-fim-pontos">
            <tbody>
              {linhas.map(({ l, pontos }) => (
                <tr key={l} className={classes(resultado.vencedores.includes(l) && 'jm-venceu')}>
                  <td>{nomeDoLugar(nomes, l)}</td>
                  <td>{textoDosPontos(pontos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="jm-fim-acoes">
          {onFechar !== undefined && (
            <button type="button" className="jm-btn jm-btn--primario" onClick={soUmClique(onFechar)}>
              Fechar
            </button>
          )}
          <button type="button" className="jm-btn jm-btn--quieto" onClick={soUmClique(() => setDispensado(true))}>
            Ver a mesa
          </button>
        </div>
      </div>
    </div>
  )
}
