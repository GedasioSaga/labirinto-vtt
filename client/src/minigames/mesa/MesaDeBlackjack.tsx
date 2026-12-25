import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { APOSTA_MAX, APOSTA_PASSO, FICHAS_DA_PILHA, type LanceBlackjack, type MaoBlackjack, type VisaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import { classes } from '../../lib/primitivosDaTela'
import { useAteOnde, useMovimentoDoBlackjack, VIRADA, type PecasDoBlackjack } from './animacoesDoBlackjack'
import { CartaFrancesa, nomeDaCartaFrancesa } from './cartaFrancesa'
import { CostasDaCarta } from './cartaDoUno'
import { CartaoDoFim, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { Ficha, PilhaDeFichas, VALORES_DAS_FICHAS } from './ficha'
import { comSinal, dicaDoBlackjack, fichas, fichasAntesDePagar, notaCurta, relatoDaMesaDeBlackjack, textoDoResultado, textoDosPontos } from './relatoDoBlackjack'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import { useTravaDoClique } from './travaDoClique'
import './uno.css'
import './blackjack.css'

/**
 * A mesa de Blackjack: a banca no alto, com a carta virada e o monte ao lado; a
 * regra da casa impressa no feltro, em arco, como na mesa de verdade; os outros
 * jogadores no meio; e, embaixo, as minhas mãos com a aposta na frente. O que se
 * faz agora fica sempre na barra de baixo, com Pedir e Parar presos no canto
 * direito: eles não mudam de lugar quando Dobrar e Dividir somem.
 *
 * O host resolve a banca do programa de uma vez; a tela conta uma carta por vez
 * (`useAteOnde`), e até lá nem os números nem os textos adiantam o fim.
 */

export interface PropsDaMesaDeBlackjack extends PropsDoJogoDeMesa<VisaoBlackjack, LanceBlackjack> {
  /** Quem caiu da mesa online fica marcado na placa. */
  conectados?: readonly boolean[]
}

const EVENTOS_NO_RELATO = 2
const PAGA_21 = ['3 por 2', '6 por 5', '1 por 1'] as const
const NO_17 = ['A banca para no 17', 'A banca pede com ás e 6', 'O mestre decide o 17 com ás'] as const

type Guardar = (carta: string, el: HTMLElement | null) => void

export function MesaDeBlackjack({ visao, lances, nomes, lugar, encerrada, onLance, onFechar, conectados }: PropsDaMesaDeBlackjack) {
  const [montada, setMontada] = useState(0)
  const trava = useTravaDoClique()
  const monte = useRef<HTMLDivElement>(null)
  const cartas = useRef(new Map<string, HTMLElement>())
  const pecas = useMemo<PecasDoBlackjack>(() => ({ monte, cartas }), [])
  const guardar = useMemo<Guardar>(
    () => (carta, el) => {
      if (el === null) cartas.current.delete(carta)
      else cartas.current.set(carta, el)
    },
    [],
  )

  const ate = useAteOnde(visao)
  const porVir = visao.eventos.filter((e) => e.n > ate)
  const faltaVirar = porVir.some((e) => e.tipo === 'virou')
  const faltaPagar = porVir.some((e) => e.tipo === 'pagou')
  const pilhas = new Map(porVir.flatMap((e) => (e.tipo === 'pilha' ? [[e.lugar, e.valor ?? 0] as const] : [])))
  const daBanca = visao.banca.slice(0, visao.banca.length - porVir.filter((e) => e.tipo === 'bancaPediu').length).map((c, i) => (i === 1 && faltaVirar ? null : c))
  // Enquanto a banca joga, ninguém aposta de novo: a rodada na tela ainda é a que está acabando.
  const possiveis = faltaPagar || encerrada === true ? [] : lances
  useMovimentoDoBlackjack(visao, ate, possiveis.length > 0, pecas)

  const souBanca = lugar !== null && lugar === visao.lugarDaBanca
  const eu = lugar === null || souBanca ? undefined : visao.jogadores[lugar]
  const apostando = visao.fase === 'apostas' && !faltaPagar && visao.fim === null
  const podeApostar = possiveis.some((l) => l.tipo === 'apostar')
  const rodada = faltaPagar && visao.fim === null ? visao.rodada - 1 : visao.rodada
  const base = lugar ?? 0
  const ordem = Array.from({ length: visao.lugares }, (_, i) => (base + i) % visao.lugares).filter((l) => l !== visao.lugarDaBanca && (l !== lugar || souBanca))

  // Rodada nova, aposta nova.
  useEffect(() => setMontada(0), [visao.rodada])

  const jogar = (qual: (l: LanceBlackjack) => boolean, cliques: number): void => {
    const indice = lances.findIndex(qual)
    if (indice < 0 || !trava.livre(cliques)) return
    trava.jogou()
    onLance(indice)
  }
  const botao = (qual: (l: LanceBlackjack) => boolean, texto: string, classe = ''): ReactNode =>
    possiveis.some(qual) && (
      <button key={texto} type="button" className={classes('jm-btn', classe)} onClick={(ev) => jogar(qual, ev.detail)}>
        {texto}
      </button>
    )
  const deTipo = (tipo: LanceBlackjack['tipo']) => (l: LanceBlackjack): boolean => l.tipo === tipo

  const fichasDe = (l: number): number => {
    const j = visao.jogadores[l]
    if (j === undefined) return 0
    return faltaPagar ? fichasAntesDePagar(j, visao.banca, pilhas.get(l) ?? 0) : j.fichas
  }
  const minhasFichas = lugar === null ? 0 : fichasDe(lugar)
  const teto = Math.min(APOSTA_MAX, minhasFichas)
  // As apostas vão de 10 em 10, e um blackjack deixa a pilha em 5: arredonda para baixo.
  const repetir = eu === undefined ? 0 : Math.floor(Math.min(eu.ultimaAposta, teto) / APOSTA_PASSO) * APOSTA_PASSO
  // A aposta na mesa ainda é minha: o saldo só muda quando a banca paga ou recolhe.
  const emJogo = eu === undefined ? 0 : apostando ? (eu.aposta ?? 0) : eu.maos.reduce((soma, m) => soma + m.aposta, eu.seguro ?? 0)
  const saldo = eu === undefined ? 0 : minhasFichas + (visao.fim !== null && !faltaPagar ? 0 : emJogo) - (eu.pilhas - (pilhas.has(base) ? 1 : 0)) * FICHAS_DA_PILHA
  const minhaVez = possiveis.length > 0
  const naFrente = eu === undefined ? 0 : (eu.aposta ?? montada)
  const circulo = apostando && eu !== undefined && (
    <div className={classes('bj-circulo', naFrente === 0 && 'bj-circulo--vazio')} role="group" aria-label={naFrente === 0 ? 'Sua aposta: nenhuma ficha ainda' : `Sua aposta: ${naFrente}`}>
      {naFrente > 0 ? <PilhaDeFichas valor={naFrente} /> : <span>Sua aposta</span>}
      {naFrente > 0 && <strong>{naFrente}</strong>}
    </div>
  )
  const madeira = madeiraDaMoldura()
  const feltro = feltroDoDomino()

  return (
    <div className={classes('un-mesa bj-mesa', eu === undefined && 'bj-mesa--sem-mao')} style={madeira === null ? undefined : { backgroundImage: madeira }}>
      <div className="un-feltro" style={feltro === null ? undefined : { backgroundImage: feltro }}>
        <div className="bj-alto">
          <p className="bj-rodada">
            Rodada <strong>{rodada}</strong> de {visao.rodadas}
          </p>
          <Banca visao={visao} cartas={daBanca} nome={visao.lugarDaBanca === null ? 'A banca' : souBanca ? 'Você é a banca' : `A banca: ${nomeDoLugar(nomes, visao.lugarDaBanca)}`} daVez={visao.fase === 'banca' && visao.lugarDaBanca !== null} pago={!faltaPagar} guardar={guardar} />
          <div className="bj-monte">
            <div className="bj-monte-cartas" ref={monte}>
              <CostasDaCarta />
            </div>
            <span>{plural(visao.noMonte, 'carta', 'cartas')}</span>
          </div>
        </div>
        <RegraNoFeltro opcoes={visao.opcoes} />
        {ordem.length > 0 && (
          <ol className="un-lugares bj-lugares" aria-label="Quem joga contra a banca">
            {ordem.map((l) => (
              <Lugar
                key={l}
                visao={visao}
                lugar={l}
                nome={nomeDoLugar(nomes, l)}
                fichas={fichasDe(l)}
                caiu={conectados?.[l] === false}
                apostando={apostando}
                pago={!faltaPagar}
                guardar={guardar}
              />
            ))}
          </ol>
        )}
        {eu !== undefined && lugar !== null && (
          <div className="bj-eu">
            <div className="bj-caixa" role="group" aria-label={`Você tem ${fichas(minhasFichas)}, saldo ${comSinal(saldo)}`}>
              <span>Suas fichas</span>
              <strong>{minhasFichas}</strong>
              <span className="bj-saldo">Saldo {comSinal(saldo)}</span>
            </div>
            <div className="bj-maos">
              {/* Na primeira rodada não há mão: a aposta fica no meio da mesa. */}
              {eu.maos.length === 0 && circulo}
              {eu.maos.map((m, i) => (
                <Mao key={i} mao={m} dono="Sua mão" daVez={visao.vez?.lugar === lugar && visao.vez.mao === i && eu.maos.length > 1} pago={!faltaPagar} guardar={guardar} />
              ))}
            </div>
            {eu.maos.length > 0 && circulo}
          </div>
        )}
      </div>

      <p className="un-relato" role="status" aria-live="polite">
        {relatoDaMesaDeBlackjack(visao, nomes, ate, EVENTOS_NO_RELATO)}
      </p>

      {lugar !== null && (
        <div className={classes('un-eu bj-barra', minhaVez && 'un-eu--vez')}>
          <span className="un-eu-vez">{encerrada === true || visao.fim !== null ? 'Partida encerrada' : faltaPagar ? 'A banca joga' : minhaVez ? (podeApostar ? 'Aposte' : 'Sua vez') : souBanca ? 'Banca' : 'Aguarde'}</span>
          {podeApostar ? (
            <span className="bj-bandeja" role="group" aria-label="Fichas para somar na aposta">
              {[...VALORES_DAS_FICHAS].reverse().map((v) => (
                <button key={v} type="button" className="bj-btn-ficha" aria-label={`Somar ${v}`} disabled={montada + v > teto} onClick={() => setMontada((atual) => (atual + v > teto ? atual : atual + v))}>
                  <Ficha valor={v} />
                </button>
              ))}
              {montada > 0 && (
                <button
                  type="button"
                  className="jm-btn jm-btn--quieto"
                  onClick={() => {
                    // Limpar some, e "Repetir" fica ao lado: o segundo clique do par não aposta.
                    trava.jogou()
                    setMontada(0)
                  }}
                >
                  Limpar
                </button>
              )}
            </span>
          ) : (
            <span className="un-eu-dica">{encerrada === true ? '' : faltaPagar ? 'As cartas dela viram uma por vez.' : dicaDoBlackjack(visao, possiveis, nomes)}</span>
          )}
          {podeApostar && (
            <button type="button" className="jm-btn jm-btn--primario bj-apostar" onClick={(ev) => jogar((l) => l.tipo === 'apostar' && l.valor === (montada > 0 ? montada : repetir), ev.detail)}>
              {montada > 0 ? `Apostar ${montada}` : `Repetir ${repetir}`}
            </button>
          )}
          {botao((l) => l.tipo === 'seguro' && l.faz, `Fazer seguro (${(eu?.aposta ?? 0) / 2})`)}
          {botao((l) => l.tipo === 'seguro' && !l.faz, 'Sem seguro', 'jm-btn--primario')}
          {botao(deTipo('render'), 'Largar')}
          {botao(deTipo('dividir'), 'Dividir')}
          {botao(deTipo('dobrar'), 'Dobrar')}
          {botao(deTipo('parar'), 'Parar', 'bj-fixo')}
          {botao(deTipo('pedir'), 'Pedir', 'jm-btn--primario bj-fixo')}
          {botao(deTipo('virar'), 'Virar a carta', 'jm-btn--primario')}
          {botao(deTipo('pagar'), 'Pagar a mesa')}
          {botao(deTipo('comprar'), 'Comprar', 'jm-btn--primario')}
        </div>
      )}
      {visao.fim !== null && !faltaPagar && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} textoDosPontos={(pontos) => `${comSinal(pontos)} ${Math.abs(pontos) === 1 ? 'ficha' : 'fichas'}`} />}
    </div>
  )
}

/** Duas frases em arco no feltro: quanto vale o blackjack e onde a banca para. */
function RegraNoFeltro({ opcoes }: { opcoes: VisaoBlackjack['opcoes'] }) {
  const id = useId()
  const texto = `O blackjack paga ${PAGA_21[opcoes.paga21 ?? 0] ?? PAGA_21[0]}. ${opcoes.no17 === 2 && opcoes.banca !== 1 ? NO_17[0] : (NO_17[opcoes.no17 ?? 0] ?? NO_17[0])}.`
  return (
    <svg className="bj-regra" viewBox="0 0 640 44" role="img" aria-label={texto}>
      <path id={id} d="M40 10Q320 52 600 10" fill="none" />
      <text textAnchor="middle">
        <textPath href={`#${id}`} startOffset="50%">
          {texto}
        </textPath>
      </text>
    </svg>
  )
}

function Banca({ visao, cartas, nome, daVez, pago, guardar }: { visao: VisaoBlackjack; cartas: (string | null)[]; nome: string; daVez: boolean; pago: boolean; guardar: Guardar }) {
  const abertas = cartas.flatMap((c) => c ?? [])
  const pontos = abertas.length === 0 ? '' : textoDosPontos(abertas, false)
  const estourou = pago && Number(pontos) > 21
  const ditas = cartas.map((c) => (c === null ? 'uma carta virada' : nomeDaCartaFrancesa(c))).join(', ')
  return (
    <div className={classes('bj-banca', daVez && 'bj-banca--vez')} role="group" aria-label={`${nome}${ditas === '' ? '' : `: ${ditas}, ${pontos}`}`}>
      <div className="bj-cartas">
        {cartas.length === 0 && <span className="bj-vaga" />}
        {cartas.map((c, i) => (
          <span key={c ?? VIRADA} className="bj-carta" ref={(el) => guardar(c ?? VIRADA, el)} style={{ zIndex: i }}>
            {c === null ? <CostasDaCarta /> : <CartaFrancesa carta={c} />}
          </span>
        ))}
      </div>
      <p className="bj-banca-nome">
        {nome}
        {pontos !== '' && <strong className={classes('bj-pontos', estourou && 'bj-pontos--estourou')}>{pontos}</strong>}
        {estourou && visao.fase !== 'banca' && <span className="bj-estourou">estourou</span>}
      </p>
    </div>
  )
}

const ACABOU_BEM = new Set(['blackjack', 'venceu'])

/** As cartas de uma mão, os pontos, a aposta e, depois que a banca joga, o resultado. */
function Mao({ mao, dono, daVez, pago, curta = false, guardar }: { mao: MaoBlackjack; dono: string; daVez: boolean; pago: boolean; curta?: boolean; guardar: Guardar }) {
  const pontos = textoDosPontos(mao.cartas, mao.fim === null)
  const resultado = pago ? textoDoResultado(mao) : ''
  const tipo = resultado === '' ? undefined : mao.resultado?.tipo
  const nota = resultado !== '' ? resultado : mao.fim === 'estourou' ? 'Estourou' : mao.fim === 'rendeu' ? 'Largou' : ''
  return (
    <div
      className={classes('bj-mao', daVez && 'bj-mao--vez', tipo !== undefined && ACABOU_BEM.has(tipo) && 'bj-mao--ganhou', (mao.fim === 'estourou' || mao.fim === 'rendeu' || tipo === 'perdeu') && 'bj-mao--perdeu')}
      role="group"
      aria-label={`${dono}: ${mao.cartas.map(nomeDaCartaFrancesa).join(', ')}; ${pontos}; aposta de ${mao.aposta}${nota === '' ? '' : `; ${nota}`}`}
    >
      <div className="bj-cartas">
        {mao.cartas.map((c, i) => (
          <span key={c} className="bj-carta" ref={(el) => guardar(c, el)} style={{ zIndex: i }}>
            <CartaFrancesa carta={c} />
          </span>
        ))}
      </div>
      <p className="bj-mao-pe">
        <strong className="bj-pontos">{pontos}</strong>
        {nota !== '' ? (
          <span className="bj-nota">{curta ? notaCurta(mao, pago) : nota}</span>
        ) : (
          <span className="bj-aposta">
            <PilhaDeFichas valor={mao.aposta} />
            {mao.aposta}
          </span>
        )}
      </p>
    </div>
  )
}

interface PropsDoLugar {
  visao: VisaoBlackjack
  lugar: number
  nome: string
  fichas: number
  caiu: boolean
  apostando: boolean
  pago: boolean
  guardar: Guardar
}

function Lugar({ visao, lugar, nome, fichas: dele, caiu, apostando, pago, guardar }: PropsDoLugar) {
  const j = visao.jogadores[lugar]
  if (j === undefined) return null
  const daVez = visao.fase === 'jogando' && visao.vez?.lugar === lugar
  const nova = apostando && j.aposta !== null && j.aposta > 0 ? j.aposta : 0
  const situacao = j.saiu
    ? 'saiu'
    : caiu
      ? 'caiu'
      : apostando
        ? nova > 0
          ? `apostou ${nova}`
          : j.aposta === 0
            ? 'sem fichas'
            : 'escolhe a aposta'
        : visao.fase === 'seguro' && j.maos.length > 0 && j.seguro === null
          ? 'pensa no seguro'
          : daVez
            ? 'joga agora'
            : (j.seguro ?? 0) > 0 && !pago
              ? 'com seguro'
              : ''
  return (
    <li className={classes('un-placa bj-lugar', daVez && 'un-placa--vez', j.saiu && 'un-placa--saiu')} aria-label={`${nome}: ${fichas(dele)}${situacao === '' ? '' : `, ${situacao}`}`}>
      <span className="bj-lugar-topo">
        <span className="un-placa-nome" title={nome}>
          {nome}
        </span>
        <span className="bj-lugar-fichas">{dele}</span>
      </span>
      <div className={classes('bj-lugar-maos', j.maos.length > 1 && 'bj-lugar-maos--varias', j.maos.length > 2 && 'bj-lugar-maos--muitas')}>
        {j.maos.map((m, i) => (
          <Mao key={i} mao={m} dono={nome} daVez={daVez && j.maos.length > 1 && visao.vez?.mao === i} pago={pago} curta={j.maos.length > 1} guardar={guardar} />
        ))}
      </div>
      <span className="un-placa-situacao">
        {nova > 0 && <PilhaDeFichas valor={nova} />}
        {situacao}
      </span>
    </li>
  )
}
