import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { NAIPES } from '../../lib/jogosDeMesa/frances'
import { duplaDe, ehManilha, TENTOS_DA_PARTIDA, valorDaManilha, type Dupla, type JogadaVista, type LanceTruco, type VisaoTruco } from '../../lib/jogosDeMesa/truco'
import { classes } from '../../lib/primitivosDaTela'
import { useMovimentoDoTruco, type PecasDoTruco } from './animacoesDoTruco'
import { CartaFrancesa, nomeDaCartaFrancesa, nomeDoValor, SimboloDoNaipe } from './cartaFrancesa'
import { CostasDaCarta } from './cartaDoUno'
import { CartaoDoFim, juntarNomes, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { MaoEmLeque } from './MaoEmLeque'
import { VOOS } from './movimentoDasCartas'
import { useTravaDoClique } from './travaDoClique'
import { dicaDoTruco, lugaresDaDupla, nomesDaDupla, palavraDoPedido, relatoDaMesaDeTruco, rotuloDaDupla, tentos } from './relatoDoTruco'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import './uno.css'
import './truco.css'

/**
 * A mesa de Truco: os outros em placas no alto (o parceiro no meio), a vaza em
 * cruz no feltro, com cada carta do lado de quem a jogou, o placar à esquerda e
 * a vira com o valor da mão à direita. O que se responde (aceitar, correr,
 * aumentar, dar as cartas) fica sempre na barra acima da mão, e o que se
 * anuncia, na faixa do alto. Só apresentação: a visão é a de UM lugar.
 */

export interface PropsDaMesaDeTruco extends PropsDoJogoDeMesa<VisaoTruco, LanceTruco> {
  /** Quem caiu da mesa online fica marcado na placa. */
  conectados?: readonly boolean[]
  /** Só na tela do mestre que assiste com "Ver as mãos" ligado. */
  maosAbertas?: readonly (readonly string[])[]
}

const EVENTOS_NO_RELATO = 2
/** Daqui em diante, correr entrega tentos demais para um clique só. */
const CORRER_PERGUNTA_COM = 6
/** Da mais forte à mais fraca, como no motor (`truco.ts`). */
const MANILHAS_FIXAS = [['4', 'paus'], ['7', 'copas'], ['A', 'espadas'], ['7', 'ouros']] as const
const PONTAS = ['baixo', 'esquerda', 'cima', 'direita'] as const
const CADA_TENTO = Array.from({ length: TENTOS_DA_PARTIDA }, (_, i) => i)

export function MesaDeTruco({ visao, lances, nomes, lugar, encerrada, onLance, onFechar, conectados, maosAbertas }: PropsDaMesaDeTruco) {
  const [virada, setVirada] = useState(false)
  const [recusa, setRecusa] = useState(false)
  const [correndo, setCorrendo] = useState(false)
  const trava = useTravaDoClique()
  const mesa = useRef<HTMLDivElement>(null)
  const monte = useRef<HTMLDivElement>(null)
  const mao = useRef<HTMLDivElement>(null)
  const faixa = useRef<HTMLDivElement>(null)
  const lugares = useRef(new Map<number, HTMLElement>())
  const naMesa = useRef(new Map<number, HTMLElement>())
  const cartas = useRef(new Map<string, HTMLElement>())
  const voos = useRef<(HTMLDivElement | null)[]>([])
  const saiuDe = useRef<DOMRect | null>(null)
  const pecas = useMemo<PecasDoTruco>(() => ({ mesa, monte, mao, faixa, lugares, naMesa, cartas, voos, saiuDe }), [])
  useMovimentoDoTruco(visao, pecas)

  // A mesa mudou: o aviso e a carta virada eram do estado de antes.
  useEffect(() => {
    setRecusa(false)
    setVirada(false)
    setCorrendo(false)
  }, [visao.lancesFeitos])

  const indiceDe = (tipo: LanceTruco['tipo']): number => lances.findIndex((l) => l.tipo === tipo)
  const botao = (tipo: LanceTruco['tipo'], texto: (vale: number) => string, classe = ''): ReactNode => {
    const indice = indiceDe(tipo)
    const lance = lances[indice]
    if (lance === undefined) return null
    const vale = 'vale' in lance ? lance.vale : 0
    const jogar = (cliques: number): void => {
      if (!trava.livre(cliques)) return
      // Antes da pergunta também: "Sim, correr" nasce onde estava o "Correr".
      trava.jogou()
      if (tipo === 'correr' && correrPesa(vale)) {
        setCorrendo(true)
        return
      }
      onLance(indice)
    }
    return (
      <button type="button" className={classes('jm-btn', classe)} onClick={(ev) => jogar(ev.detail)}>
        {texto(vale)}
      </button>
    )
  }

  /** Correr daqui entrega 6 tentos ou mais, ou fecha a partida para o outro lado. */
  const doOutroLado = lugar === null ? 0 : visao.placar[duplaDe(lugar) === 0 ? 1 : 0]
  const correrPesa = (vale: number): boolean => vale >= CORRER_PERGUNTA_COM || doOutroLado + vale >= TENTOS_DA_PARTIDA
  const correr = lances.find((l) => l.tipo === 'correr')

  const minhaMao = visao.minhaMao ?? []
  /** Na mão de ferro a carta não tem cara: a chave é a posição. */
  const chaveDe = (carta: string | null, i: number): string => carta ?? `oculta-${i}`
  const chaves = minhaMao.map(chaveDe)
  const podeVirar = lances.some((l) => l.tipo === 'jogar' && l.coberta === true)
  const podeJogar = indiceDe('jogar') >= 0
  const jogar = (chave: string, de: DOMRect): void => {
    const posicao = chaves.indexOf(chave)
    const indice = lances.findIndex((l) => l.tipo === 'jogar' && l.posicao === posicao && (l.coberta === true) === (virada && podeVirar))
    setRecusa(indice < 0)
    if (indice < 0) return
    saiuDe.current = de
    onLance(indice)
  }

  const vez = encerrada === true || visao.fimDaMao !== null || visao.pedido !== null || visao.decide !== null ? null : visao.vez
  const minhaVez = lugar !== null && vez === lugar
  const meRespondem = lugar !== null && encerrada !== true && !minhaVez && lances.length > 0
  const base = lugar ?? 0
  const ordem = Array.from({ length: visao.lugares }, (_, i) => (base + 1 + i) % visao.lugares).filter((l) => l !== lugar)
  // A vaza que acabou fica à vista até alguém abrir a próxima.
  const ultima = visao.vazas[visao.vazas.length - 1]
  const cheia = visao.vaza.length === 0 ? ultima : undefined
  const vaza = cheia?.cartas ?? visao.vaza
  const numeroDaVaza = visao.vazas.length + (cheia === undefined ? 1 : 0)
  const madeira = madeiraDaMoldura()
  const feltro = feltroDoDomino()
  const dica = encerrada === true ? '' : recusa ? 'Espere a sua vez.' : virada && podeVirar ? 'A próxima carta vai virada para baixo e não vale nada.' : dicaDoTruco(visao, lances, nomes)
  const emBaixo = lugar !== null && visao.minhaMao !== null

  return (
    <div className={classes('un-mesa tr-mesa', maosAbertas !== undefined && 'un-mesa--abertas')} ref={mesa} style={madeira === null ? undefined : { backgroundImage: madeira }}>
      <div className="un-feltro" style={feltro === null ? undefined : { backgroundImage: feltro }}>
        <ol className="un-lugares" aria-label="Quem está na mesa">
          {ordem.map((l) => (
            <Placa
              key={l}
              nome={nomeDoLugar(nomes, l)}
              cartas={visao.quantidadeNaMao[l] ?? 0}
              situacao={situacaoDe(visao, l, vez === l, conectados?.[l] === false, lugar)}
              daVez={vez === l}
              guardar={(el) => {
                if (el === null) lugares.current.delete(l)
                else lugares.current.set(l, el)
              }}
            />
          ))}
        </ol>
        {encerrada !== true && visao.fim === null && <Faixa visao={visao} nomes={nomes} placas={ordem.length} caixa={faixa} />}

        <div className="tr-meio">
          <Placar visao={visao} nomes={nomes} />
          {visao.maoDoParceiro !== null && lugar !== null ? (
            <div className="tr-parceiro" role="group" aria-label="A mão da sua dupla">
              <p>A mão da sua dupla ({nomeDoLugar(nomes, (lugar + 2) % visao.lugares)})</p>
              <div>
                {visao.maoDoParceiro.map((c) => (
                  <span key={c} className={classes('tr-aberta', ehManilha(c, visao.vira) && 'tr-manilha')} role="img" aria-label={nomeNaMesa(c, visao.vira)}>
                    <CartaFrancesa carta={c} />
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className={classes('tr-vaza', visao.lugares === 2 && 'tr-vaza--dois')} role="group" aria-label={cheia === undefined ? 'Vaza na mesa' : 'A última vaza'}>
              {PONTAS.map((ponta, i) => {
                const l = visao.lugares === 4 ? (base + i) % 4 : i === 0 ? base : i === 2 ? (base + 1) % 2 : null
                if (l === null) return null
                const jogada = vaza.find((j) => j.lugar === l)
                return (
                  <div key={ponta} className={`tr-ponta tr-ponta--${ponta}`}>
                    {jogada !== undefined && (
                      <CartaNaMesa
                        key={`${visao.mao}-${numeroDaVaza}-${l}`}
                        jogada={jogada}
                        vira={visao.vira}
                        dono={l === lugar ? 'Você' : nomeDoLugar(nomes, l)}
                        levou={cheia?.quem === l}
                        apagada={cheia !== undefined && cheia.quem !== null && cheia.quem !== l}
                        guardar={(el) => {
                          if (el === null) naMesa.current.delete(l)
                          else naMesa.current.set(l, el)
                        }}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}
          <Vira visao={visao} monte={monte} />
        </div>
      </div>

      <p className="un-relato" role="status" aria-live="polite">
        {relatoDaMesaDeTruco(visao, nomes, EVENTOS_NO_RELATO)}
      </p>

      {emBaixo && (
        <>
          <div className={classes('un-eu tr-eu', (minhaVez || meRespondem) && 'un-eu--vez')}>
            <span className="un-eu-vez">{minhaVez ? 'Sua vez' : meRespondem ? (visao.fimDaMao === null ? 'Responda' : 'Fim da mão') : encerrada === true ? 'Partida encerrada' : 'Sua mão'}</span>
            <span className="un-eu-dica">{dica}</span>
            {podeVirar && (
              <button type="button" className="jm-btn tr-virar" aria-pressed={virada} onClick={() => setVirada(!virada)}>
                Virada
              </button>
            )}
            {encerrada !== true && correndo && correr !== undefined && (
              <span className="tr-correr" role="alertdialog" aria-label="Correr da mão">
                <span>
                  Correr dá {tentos(correr.vale)} ao outro lado{doOutroLado + correr.vale >= TENTOS_DA_PARTIDA ? ' e acaba a partida' : ''}.
                </span>
                <button
                  type="button"
                  className="jm-btn jm-btn--perigo-cheio"
                  onClick={(ev) => {
                    if (!trava.livre(ev.detail)) return
                    trava.jogou()
                    onLance(indiceDe('correr'))
                  }}
                >
                  Sim, correr
                </button>
                <button
                  type="button"
                  className="jm-btn"
                  autoFocus
                  onClick={(ev) => {
                    if (!trava.livre(ev.detail)) return
                    // Os botões da vez voltam para este lugar: o segundo clique do par pediria truco.
                    trava.jogou()
                    setCorrendo(false)
                  }}
                >
                  Voltar
                </button>
              </span>
            )}
            {encerrada !== true && !correndo && (
              <>
                {botao('continuar', () => 'Dar as cartas', 'jm-btn--primario')}
                {botao('pedir', (vale) => `${palavraDoPedido(vale)}!`, 'un-btn-grito')}
                {botao('aumentar', (vale) => `${palavraDoPedido(vale)}!`, 'un-btn-grito')}
                {botao('correr', (vale) => `Correr (dá ${vale})`)}
                {botao('aceitar', (vale) => (visao.decide === null ? `Aceitar (vale ${vale})` : `Jogar (vale ${vale})`), 'jm-btn--primario')}
              </>
            )}
          </div>
          <MaoEmLeque
            mao={minhaMao.map((c, i) => ({
              chave: chaveDe(c, i),
              nome: c === null ? `Carta ${i + 1}, sem ver` : nomeNaMesa(c, visao.vira),
              desenho: c === null || (virada && podeVirar) ? <CostasDaCarta /> : <CartaFrancesa carta={c} />,
              destaque: c !== null && ehManilha(c, visao.vira),
            }))}
            servem={new Set(podeJogar ? chaves : [])}
            minhaVez={minhaVez}
            caixa={mao}
            cartas={cartas}
            trava={trava}
            onJogar={jogar}
          />
        </>
      )}
      {maosAbertas !== undefined && (
        <div className="un-abertas" role="group" aria-label={`Mãos de ${juntarNomes(nomes)}`}>
          {maosAbertas.map((aberta, l) => (
            <div key={l} className="un-aberta">
              <span className="un-aberta-nome">{nomeDoLugar(nomes, l)}</span>
              <span className="un-aberta-cartas">
                {aberta.map((c) => (
                  <span key={c} role="img" aria-label={nomeNaMesa(c, visao.vira)} className="un-mini tr-mini">
                    <CartaFrancesa carta={c} />
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}

      {Array.from({ length: VOOS }, (_, i) => (
        <div
          key={i}
          className="un-voo"
          aria-hidden="true"
          ref={(el) => {
            voos.current[i] = el
          }}
        >
          <CostasDaCarta />
        </div>
      ))}
      {visao.fim !== null && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} dosPontos="" unidade={['tento', 'tentos']} />}
    </div>
  )
}

/** "Dama de paus, manilha". */
function nomeNaMesa(carta: string, vira: string | null): string {
  return `${nomeDaCartaFrancesa(carta)}${ehManilha(carta, vira) ? ', manilha' : ''}`
}

function situacaoDe(visao: VisaoTruco, l: number, daVez: boolean, caiu: boolean, eu: number | null): string {
  const agora = caiu ? 'caiu' : daVez ? 'joga agora' : visao.quemDeu === l ? 'embaralhou' : ''
  // O parceiro é sempre "sua dupla": a vez dele ou o embaralhar vêm depois, e não no lugar.
  const parceiro = eu !== null && l !== eu && duplaDe(l) === duplaDe(eu)
  return [...(parceiro ? ['sua dupla'] : []), ...(agora === '' ? [] : [agora])].join(', ')
}

function Placa({ nome, cartas, situacao, daVez, guardar }: { nome: string; cartas: number; situacao: string; daVez: boolean; guardar: (el: HTMLElement | null) => void }) {
  return (
    <li className={classes('un-placa', daVez && 'un-placa--vez')} ref={guardar} aria-label={`${nome}: ${plural(cartas, 'carta', 'cartas')}${situacao === '' ? '' : `, ${situacao}`}`}>
      <span className="un-placa-nome" title={nome}>
        {nome}
      </span>
      <span className="un-placa-mao tr-placa-mao" aria-hidden="true">
        {Array.from({ length: cartas }, (_, i) => (
          <span key={i} className="un-placa-costas" />
        ))}
      </span>
      <span className="un-placa-situacao">{situacao}</span>
    </li>
  )
}

interface PropsDaCartaNaMesa {
  jogada: JogadaVista
  vira: string | null
  dono: string
  levou: boolean
  apagada: boolean
  guardar: (el: HTMLElement | null) => void
}

function CartaNaMesa({ jogada, vira, dono, levou, apagada, guardar }: PropsDaCartaNaMesa) {
  const { carta } = jogada
  return (
    <div
      ref={guardar}
      role="img"
      aria-label={`${dono}: ${carta === null ? 'carta virada para baixo' : nomeNaMesa(carta, vira)}${levou ? ', levou a vaza' : ''}`}
      className={classes('tr-carta', levou && 'tr-carta--levou', apagada && 'tr-carta--apagada', carta !== null && ehManilha(carta, vira) && 'tr-manilha')}
    >
      {carta === null ? <CostasDaCarta /> : <CartaFrancesa carta={carta} />}
    </div>
  )
}

/** Os tentos de cada lado, em número e em marcas (de três em três), e quem levou cada vaza desta mão. */
function Placar({ visao, nomes }: { visao: VisaoTruco; nomes: readonly string[] }) {
  const minha: Dupla = visao.lugar === null ? 0 : duplaDe(visao.lugar)
  const lados: readonly Dupla[] = [minha, minha === 0 ? 1 : 0]
  return (
    <div className="tr-placar">
      {lados.map((d) => (
        <div key={d} className={classes('tr-lado', d === minha && visao.lugar !== null && 'tr-lado--meu')} role="group" aria-label={`${nomesDaDupla(visao, nomes, d)}: ${tentos(visao.placar[d])}`}>
          <span className="tr-lado-nome" title={nomesDaDupla(visao, nomes, d)}>
            {rotuloDaDupla(visao, nomes, d)}
          </span>
          <strong className="tr-lado-tentos">{visao.placar[d]}</strong>
          <span className="tr-marcas" aria-hidden="true">
            {CADA_TENTO.map((i) => (
              <i key={i} className={classes(i < visao.placar[d] && 'tr-feito')} />
            ))}
          </span>
        </div>
      ))}
      {visao.vazas.length > 0 && (
        <ol className="tr-vazas" aria-label="Vazas desta mão">
          {visao.vazas.map((v, i) => (
            <li key={i} className={classes(v.quem !== null && visao.lugar !== null && duplaDe(v.quem) === minha && 'tr-vaza-minha')}>
              <span className="tr-vaza-qual">{i + 1}ª</span> {v.quem === null ? 'Empate' : rotuloDaDupla(visao, nomes, duplaDe(v.quem))}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** A vira por baixo do monte, a manilha que ela manda e quanto vale a mão. */
function Vira({ visao, monte }: { visao: VisaoTruco; monte: Ref<HTMLDivElement> }) {
  const { vira } = visao
  return (
    <div className="tr-lado-direito">
      <div className="tr-monte" ref={monte} role="img" aria-label={vira === null ? 'Monte' : `Vira: ${nomeDaCartaFrancesa(vira)}`}>
        {vira !== null && (
          <span className="tr-vira">
            <CartaFrancesa carta={vira} />
          </span>
        )}
        <span className="tr-monte-cartas">
          <CostasDaCarta />
        </span>
      </div>
      <div className="tr-diz">
        {vira === null ? (
          <p className="tr-fixas">
            <span>Manilhas</span>
            <b>
              {MANILHAS_FIXAS.map(([valor, naipe]) => (
                <i key={naipe}>
                  {valor}
                  <SimboloDoNaipe naipe={naipe} />
                </i>
              ))}
            </b>
          </p>
        ) : (
          <p title="Da mais forte à mais fraca: paus, copas, espadas, ouros">
            <span>Manilha</span>
            <b>{nomeDoValor(valorDaManilha(vira))}</b>
            <span className="tr-forca" aria-label="Da mais forte à mais fraca: paus, copas, espadas, ouros">
              {[...NAIPES].reverse().map((n) => (
                <SimboloDoNaipe key={n} naipe={n} />
              ))}
            </span>
          </p>
        )}
        <p className={classes('tr-vale', visao.vale > 1 && 'tr-vale--alto')}>
          <span>A mão vale</span>
          <b>{visao.vale}</b>
        </p>
      </div>
    </div>
  )
}

/** O anúncio no alto da mesa: o pedido, a mão de onze, a de ferro e quem levou a mão. */
function Faixa({ visao, nomes, placas, caixa }: { visao: VisaoTruco; nomes: readonly string[]; placas: number; caixa: Ref<HTMLDivElement> }) {
  const { pedido, fimDaMao, decide } = visao
  const estilo: CSSProperties & Record<'--tr-placas', number> = { '--tr-placas': placas }
  const vestida = (tipo: string, titulo: string, texto: string): ReactNode => (
    <div className={`tr-faixa tr-faixa--${tipo}`} style={estilo} ref={caixa} role="group" aria-label={`${titulo} ${texto}`}>
      <strong>{titulo}</strong>
      <span>{texto}</span>
    </div>
  )
  if (pedido !== null) {
    const nome = pedido.lugar === visao.lugar ? 'Você pediu' : `${nomeDoLugar(nomes, pedido.lugar)} pediu`
    return vestida('pedido', `${palavraDoPedido(pedido.para)}!`, `${nome}: a mão passa a valer ${pedido.para}.`)
  }
  if (fimDaMao !== null) {
    if (fimDaMao.venceu === null) return vestida('fim', 'Ninguém ganhou a mão', 'As três vazas empataram.')
    const quem = nomesDaDupla(visao, nomes, fimDaMao.venceu)
    const levou = lugaresDaDupla(visao, fimDaMao.venceu).length > 1 ? 'levaram' : 'levou'
    return vestida('fim', `${quem} ${levou} a mão`, `Mais ${tentos(fimDaMao.ganhou)}.${fimDaMao.motivo === 'correu' ? ' O outro lado correu.' : ''}`)
  }
  if (decide !== null) {
    const meu = visao.lugar !== null && duplaDe(visao.lugar) === decide
    const dois = lugaresDaDupla(visao, decide).length > 1
    return vestida('onze', 'Mão de onze', meu ? 'Falta 1 tento. Jogar vale 3; correr dá 1 ao outro lado.' : `${nomesDaDupla(visao, nomes, decide)} ${dois ? 'decidem' : 'decide'} se ${dois ? 'jogam' : 'joga'}.`)
  }
  if (visao.ferro && visao.vazas.length === 0 && visao.vaza.length === 0) return vestida('onze', 'Mão de ferro', 'Onze a onze: ninguém vê as próprias cartas, e quem ganhar leva a partida.')
  return null
}
