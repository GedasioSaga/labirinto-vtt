import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cabeNaMao, duplaNoBuraco, podeBater, type DuplaDoBuraco, type LanceBuraco, type VisaoBuraco } from '../../lib/jogosDeMesa/buraco'
import { canastraDe, lerJogo, lixoFechado } from '../../lib/jogosDeMesa/jogosDoBuraco'
import { classes } from '../../lib/primitivosDaTela'
import { useMovimentoDoBuraco, type PecasDoBuraco } from './animacoesDoBuraco'
import { CostasDaCarta } from './cartaDoUno'
import { CartaFrancesa, nomeDaCartaFrancesa } from './cartaFrancesa'
import { CartaoDoFim, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { MaoDoBuraco } from './MaoDoBuraco'
import { acharNaLista, lancesParaBaixar, maoNaOrdem, moverNaMao, type LanceNaFila, type OrdemDaMao } from './arrumarAMaoDoBuraco'
import { VOOS } from './movimentoDasCartas'
import { canastrasDaConta, dicaDoBuraco, linhasDaConta, lugaresDaDuplaDoBuraco, nomeDoJogoNaMesa, oQueFaltaParaBater, pontosNaTela, relatoDaMesaDeBuraco, rotuloDoLado, textoDaMao, trincaNaMesa } from './relatoDoBuraco'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import { useTravaDoClique } from './travaDoClique'
import './uno.css'
import './buraco.css'

/**
 * A mesa de Buraco: os jogos das duas duplas lado a lado, em colunas em pé, a nossa à esquerda; embaixo deles o monte,
 * os mortos e o lixo; e a minha mão. Marca-se com um clique, e o mesmo conjunto vai para a mesa de três jeitos: clicando
 * no jogo aceso, no botão, ou arrastando. A conta de "cabe?" é a do motor, então o que acende é o que o host aceita.
 *
 * Baixar várias cartas são vários lances pequenos (`fila`): cada um sai quando chega o estado do anterior.
 */

export interface PropsDaMesaDeBuraco extends PropsDoJogoDeMesa<VisaoBuraco, LanceBuraco> {
  conectados?: readonly boolean[]
  /** A mão de cada lugar, só para o mestre que assiste e ligou "Ver as mãos". */
  maosAbertas?: readonly (readonly string[])[]
}

const EVENTOS_NO_RELATO = 2
/** Acima disto, levar o lixo pede uma confirmação: é a jogada que não tem volta. */
const LIXO_GRANDE = 12
const DUPLAS: readonly DuplaDoBuraco[] = [0, 1]

const semNada: ReadonlySet<string> = new Set()

export function MesaDeBuraco({ visao, lances, nomes, lugar, encerrada, onLance, onFechar, conectados, maosAbertas }: PropsDaMesaDeBuraco) {
  const [ordem, setOrdem] = useState<OrdemDaMao>('naipe')
  const [minhaOrdem, setMinhaOrdem] = useState<readonly string[]>([])
  const [marcou, setMarcou] = useState<ReadonlySet<string>>(semNada)
  const [fila, setFila] = useState<readonly LanceNaFila[]>([])
  const [arrastando, setArrastando] = useState<{ alvo: string | null; levadas: readonly string[] } | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [recusa, setRecusa] = useState('')
  const enviadoEm = useRef(-1)
  const trava = useTravaDoClique()

  const pecas = usePecas()
  const { guardarNaMesa, guardarLugar } = pecas
  useMovimentoDoBuraco(visao, pecas.refs)

  const emBaixo = lugar !== null && visao.minhaMao !== null
  const minhaDupla = duplaNoBuraco(lugar ?? 0)
  const possiveis = encerrada === true ? [] : lances
  const podeJogar = possiveis.length > 0 && visao.fimDaMao === null
  const comprando = podeJogar && visao.fase === 'comprar'
  const jogando = podeJogar && visao.fase === 'jogar'
  const mao = useMemo(() => maoNaOrdem(visao.minhaMao ?? [], ordem, minhaOrdem), [visao.minhaMao, ordem, minhaOrdem])
  const marcadas = useMemo(() => mao.filter((c) => marcou.has(c)), [mao, marcou])
  const novas = useMemo(() => (jogando ? new Set(visao.novas) : semNada), [jogando, visao.novas])
  const comTrinca = trincaNaMesa(visao)
  const meusJogos = visao.jogos[minhaDupla]
  const temMorto = !visao.pegouMorto[minhaDupla] && visao.mortos > 0
  const topo = visao.lixo[visao.lixo.length - 1]

  /** O que estas cartas fazem no jogo `onde` (ou num novo): a fila de lances, ou por que não dá. */
  const planoDe = (cartas: readonly string[], onde: number | null): { fila: LanceNaFila[] } | { porque: string } => {
    const passos = lancesParaBaixar(cartas, meusJogos, onde, comTrinca)
    if (passos === null) return { porque: onde === null ? 'Estas cartas não formam um jogo.' : 'Estas cartas não entram neste jogo.' }
    const depois = onde === null ? [...meusJogos, cartas] : meusJogos.map((j, i) => (i === onde ? [...j, ...cartas] : j))
    const restam = mao.filter((c) => !cartas.includes(c))
    return cabeNaMao({ opcoes: visao.opcoes, temMorto, jogos: depois }, restam) ? { fila: passos } : { porque: `Guarde duas cartas na mão: ${oQueFaltaParaBater(visao)}.` }
  }
  const cabe = (cartas: readonly string[], onde: number | null): boolean => jogando && cartas.length > 0 && 'fila' in planoDe(cartas, onde)
  const lanceDoLixo = (onde: number | null, com: readonly string[]): number =>
    possiveis.findIndex((l) => l.tipo === 'lixo' && (onde !== null ? l.jogo === onde : l.com !== undefined && l.com.length === com.length && l.com.every((c) => com.some((d) => caraIgual(c, d)))))

  const naMao = arrastando?.levadas ?? marcadas
  /** O jogo aceso: o que aceita o que está marcado (ou no ponteiro) e, na hora de comprar com o lixo fechado, o que aceita a de cima. */
  const aceso = (onde: number): boolean => (comprando ? marcadas.length === 0 && lixoFechado(visao.opcoes) && lanceDoLixo(onde, []) >= 0 : cabe(naMao, onde))
  const formaJogo = cabe(naMao, null)
  const descarte = (cartas: readonly string[]): number => (jogando && cartas.length === 1 ? possiveis.findIndex((l) => l.tipo === 'descartar' && l.carta === cartas[0]) : -1)

  const lixoAberto = comprando && !lixoFechado(visao.opcoes) ? possiveis.findIndex((l) => l.tipo === 'lixo') : -1
  const lixoComDuas = comprando && lixoFechado(visao.opcoes) && marcadas.length === 2 ? lanceDoLixo(null, marcadas) : -1
  const levarOLixo = lixoAberto >= 0 ? lixoAberto : lixoComDuas

  // Mão nova ou vez de outro: o que estava pela metade se desfaz.
  useEffect(() => {
    setConfirmando(false)
    setRecusa('')
    if (!podeJogar) setFila([])
  }, [visao.fase, visao.vez, podeJogar])

  useEffect(() => {
    const [passo, ...resto] = fila
    if (passo === undefined || enviadoEm.current === visao.lancesFeitos) return
    const indice = acharNaLista(lances, passo)
    enviadoEm.current = visao.lancesFeitos
    setFila(indice < 0 ? [] : resto)
    if (indice >= 0) onLance(indice)
  }, [fila, lances, visao.lancesFeitos, onLance])

  const lembrarDeOnde = (cartas: readonly string[], de?: ReadonlyMap<string, DOMRect>): void => {
    const lugares = new Map(cartas.flatMap((c) => {
      const caixa = de?.get(c) ?? pecas.refs.cartas.current.get(c)?.getBoundingClientRect()
      return caixa === undefined ? [] : [[c, caixa] as const]
    }))
    pecas.refs.sairamDe.current = lugares
  }
  const mandar = (indice: number): void => {
    trava.jogou()
    setMarcou(semNada)
    setFila([])
    setRecusa('')
    setConfirmando(false)
    onLance(indice)
  }
  const baixar = (cartas: readonly string[], onde: number | null, de?: ReadonlyMap<string, DOMRect>): boolean => {
    const plano = planoDe(cartas, onde)
    if ('porque' in plano) {
      setRecusa(plano.porque)
      return false
    }
    lembrarDeOnde(cartas, de)
    trava.jogou()
    setMarcou(semNada)
    setRecusa('')
    enviadoEm.current = -1
    setFila(plano.fila)
    return true
  }
  const descartar = (cartas: readonly string[], de?: ReadonlyMap<string, DOMRect>): boolean => {
    const indice = descarte(cartas)
    if (indice < 0) {
      const [carta] = cartas
      setRecusa(cartas.length !== 1 ? 'Descarte uma carta só.' : carta !== undefined && carta === visao.naoDescarta ? 'Esta é a carta que você acabou de tirar do lixo: descarte outra.' : `Esta é a sua última carta: ${oQueFaltaParaBater(visao)}.`)
      return false
    }
    lembrarDeOnde(cartas, de)
    mandar(indice)
    return true
  }
  const pegarOLixo = (): void => {
    if (levarOLixo < 0) return
    if (visao.noLixo > LIXO_GRANDE && !confirmando) {
      trava.jogou()
      setConfirmando(true)
      return
    }
    mandar(levarOLixo)
  }
  const comClique = (fazer: () => void) => (ev: { detail: number }): void => {
    if (trava.livre(ev.detail)) fazer()
  }
  const clicarNoJogo = (onde: number): void => {
    if (comprando) {
      const indice = lanceDoLixo(onde, [])
      if (indice >= 0) mandar(indice)
    } else if (jogando) {
      if (marcadas.length === 0) setRecusa('Marque na mão as cartas que entram neste jogo.')
      else baixar(marcadas, onde)
    }
  }
  const largar = (alvo: string, levadas: readonly string[], de: ReadonlyMap<string, DOMRect>): boolean => {
    if (!jogando) {
      if (podeJogar) setRecusa('Compre primeiro: do monte ou do lixo.')
      return false
    }
    if (alvo === 'lixo') return descartar(levadas, de)
    if (alvo === 'novo') return baixar(levadas, null, de)
    const onde = Number(alvo.replace('jogo:', ''))
    return Number.isInteger(onde) && baixar(levadas, onde, de)
  }
  const marcar = (carta: string): void => {
    setRecusa('')
    setMarcou((antes) => {
      const depois = new Set([...antes].filter((c) => mao.includes(c)))
      if (!depois.delete(carta)) depois.add(carta)
      return depois
    })
  }
  const arrumar = (qual: OrdemDaMao): void => {
    setOrdem(qual)
    setMinhaOrdem([])
  }

  const continuar = possiveis.findIndex((l) => l.tipo === 'continuar')
  const comprar = possiveis.findIndex((l) => l.tipo === 'comprar')
  const dica = recusa !== '' ? recusa : encerrada === true ? '' : jogando && marcadas.length > 0 ? dicaDasMarcadas(marcadas, formaJogo, meusJogos.some((_, i) => aceso(i)), descarte(marcadas) >= 0) : dicaDoBuraco(visao, nomes, possiveis.some((l) => l.tipo === 'lixo'))
  const madeira = madeiraDaMoldura()
  const feltro = feltroDoDomino()
  const base = lugar ?? 0
  const outros = Array.from({ length: visao.lugares }, (_, i) => (base + i) % visao.lugares).filter((l) => l !== lugar)
  const lados: readonly DuplaDoBuraco[] = lugar === null ? DUPLAS : [minhaDupla, minhaDupla === 0 ? 1 : 0]

  return (
    <div className={classes('un-mesa bu-mesa', !emBaixo && 'bu-mesa--sem-mao', maosAbertas !== undefined && 'bu-mesa--abertas')} ref={pecas.refs.mesa} style={madeira === null ? undefined : { backgroundImage: madeira }}>
      <div className="un-feltro" style={feltro === null ? undefined : { backgroundImage: feltro }}>
        <div className="bu-alto">
          <p className="bu-qual-mao">{textoDaMao(visao)}</p>
          <ol className="un-lugares bu-lugares" aria-label="Quem está na mesa">
            {outros.map((l) => (
              <Placa key={l} visao={visao} lugar={l} nome={nomeDoLugar(nomes, l)} caiu={conectados?.[l] === false} acabou={encerrada === true || visao.fim !== null} guardar={guardarLugar} />
            ))}
          </ol>
        </div>
        <div className="bu-lados">
          {lados.map((dupla) => {
            const meu = emBaixo && dupla === minhaDupla
            return (
              <section
                key={dupla}
                className={classes('bu-lado', meu && jogando && arrastando !== null && formaJogo && 'bu-lado--aceita', meu && arrastando?.alvo === 'novo' && formaJogo && 'bu-lado--alvo')}
                aria-label={`Jogos: ${rotuloDoLado(visao, nomes, dupla)}`}
                data-alvo={meu ? 'novo' : undefined}
              >
                <Cabecalho visao={visao} nomes={nomes} dupla={dupla} />
                <div className="bu-jogos">
                  {visao.jogos[dupla].length === 0 && <p className="bu-vazio">{meu ? 'Os jogos que vocês baixarem ficam aqui.' : 'Nenhum jogo na mesa.'}</p>}
                  {visao.jogos[dupla].map((cartas, i) => (
                    <Jogo
                      key={i}
                      cartas={cartas}
                      comTrinca={comTrinca}
                      aceso={meu && aceso(i)}
                      naMira={meu && arrastando?.alvo === `jogo:${i}` && aceso(i)}
                      alvo={meu ? `jogo:${i}` : undefined}
                      onClicar={meu && podeJogar ? comClique(() => clicarNoJogo(i)) : undefined}
                      guardar={guardarNaMesa}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
        <div className="bu-baixo">
          <button type="button" className={classes('bu-monte', comprando && 'bu-monte--pode')} disabled={!comprando} aria-label={`Comprar do monte (${plural(visao.monte, 'carta', 'cartas')})`} onClick={comClique(() => comprar >= 0 && mandar(comprar))}>
            <span className="bu-monte-cartas" ref={pecas.refs.monte}>
              <CostasDaCarta />
            </span>
            <span className="bu-legenda">
              <strong>Monte</strong>
              {plural(visao.monte, 'carta', 'cartas')}
            </span>
          </button>
          <div className="bu-mortos" role="group" aria-label={visao.mortos === 0 ? 'Nenhum morto na mesa' : plural(visao.mortos, 'morto na mesa', 'mortos na mesa')}>
            <span className="bu-mortos-cartas" ref={pecas.refs.mortos}>
              {Array.from({ length: visao.mortos }, (_, i) => (
                <span key={i}>
                  <CostasDaCarta />
                </span>
              ))}
            </span>
            <span className="bu-legenda">
              <strong>{visao.mortos === 1 ? 'Morto' : 'Mortos'}</strong>
              {visao.mortos === 0 ? 'nenhum' : `${visao.mortos} de 11`}
            </span>
          </div>
          <div className={classes('bu-lixo', descarte(naMao) >= 0 && 'bu-lixo--aceita', arrastando?.alvo === 'lixo' && descarte(naMao) >= 0 && 'bu-lixo--alvo')} data-alvo={emBaixo ? 'lixo' : undefined} role="group" aria-label={`Lixo: ${plural(visao.noLixo, 'carta', 'cartas')}${topo === undefined ? '' : `, em cima ${nomeDaCartaFrancesa(topo)}`}`}>
            <span className="bu-legenda">
              <strong>Lixo</strong>
              {visao.noLixo === 0 ? 'vazio' : plural(visao.noLixo, 'carta', 'cartas')}
            </span>
            <span className="bu-lixo-cartas" ref={pecas.refs.lixo}>
              {lixoFechado(visao.opcoes) && visao.noLixo > 1 && (
                <span className="bu-mini bu-mini--costas">
                  <CostasDaCarta />
                </span>
              )}
              {visao.lixo.map((c) => (
                <span key={c} className="bu-mini" role="img" aria-label={nomeDaCartaFrancesa(c)} ref={(el) => guardarNaMesa(c, el)}>
                  <CartaFrancesa carta={c} />
                </span>
              ))}
            </span>
          </div>
        </div>
        {visao.fimDaMao !== null && visao.fim === null && <Contas visao={visao} nomes={nomes} lados={lados} onContinuar={continuar < 0 ? undefined : comClique(() => mandar(continuar))} />}
      </div>

      <p className="un-relato" role="status" aria-live="polite">
        {relatoDaMesaDeBuraco(visao, nomes, EVENTOS_NO_RELATO)}
      </p>

      {emBaixo && (
        <>
          <div className={classes('un-eu bu-barra', podeJogar && 'un-eu--vez')}>
            <span className="un-eu-vez">{encerrada === true || visao.fim !== null ? 'Partida encerrada' : visao.fimDaMao !== null ? 'Fim da mão' : podeJogar ? 'Sua vez' : 'Aguarde'}</span>
            <span className="bu-ordens" role="group" aria-label="Arrumar a mão">
              <button type="button" className="jm-btn jm-btn--quieto" aria-pressed={ordem === 'naipe'} onClick={() => arrumar('naipe')}>
                Por naipe
              </button>
              <button type="button" className="jm-btn jm-btn--quieto" aria-pressed={ordem === 'sequencia'} onClick={() => arrumar('sequencia')}>
                Por sequência
              </button>
            </span>
            <span className={classes('un-eu-dica', recusa !== '' && 'bu-recusa')} role="status" aria-live="polite">
              {confirmando ? '' : dica}
            </span>
            {confirmando ? (
              <span className="tr-correr" role="alertdialog" aria-label="Levar o lixo">
                <span>Levar as {visao.noLixo} cartas do lixo para a mão?</span>
                <button type="button" className="jm-btn jm-btn--primario" onClick={comClique(pegarOLixo)}>
                  Sim, levar
                </button>
                <button
                  type="button"
                  className="jm-btn"
                  autoFocus
                  onClick={comClique(() => {
                    // "Comprar" volta para este lugar: o segundo clique do par compraria.
                    trava.jogou()
                    setConfirmando(false)
                  })}
                >
                  Voltar
                </button>
              </span>
            ) : comprando ? (
              <>
                <button type="button" className="jm-btn bu-acao" disabled={levarOLixo < 0} onClick={comClique(pegarOLixo)}>
                  Levar o lixo
                </button>
                <button type="button" className="jm-btn jm-btn--primario bu-acao" disabled={comprar < 0} onClick={comClique(() => mandar(comprar))}>
                  Comprar
                </button>
              </>
            ) : (
              visao.fimDaMao === null &&
              visao.fim === null &&
              encerrada !== true && (
                <>
                  <button type="button" className="jm-btn bu-acao" disabled={!cabe(marcadas, null)} onClick={comClique(() => baixar(marcadas, null))}>
                    Baixar jogo
                  </button>
                  <button type="button" className="jm-btn jm-btn--primario bu-acao" disabled={descarte(marcadas) < 0} onClick={comClique(() => descartar(marcadas))}>
                    Descartar
                  </button>
                </>
              )
            )}
          </div>
          <MaoDoBuraco
            mao={mao}
            marcadas={marcou}
            novas={novas}
            minhaVez={podeJogar}
            caixa={pecas.refs.mao}
            cartas={pecas.refs.cartas}
            trava={trava}
            onMarcar={marcar}
            onDesmarcar={() => setMarcou(semNada)}
            onAlvo={(alvo, levadas) => setArrastando(alvo === null ? null : { alvo, levadas })}
            onLargar={largar}
            onMover={(levadas, onde) => {
              setMinhaOrdem(moverNaMao(mao, levadas, onde))
              setOrdem('minha')
            }}
          />
        </>
      )}
      {maosAbertas !== undefined && (
        <div className="un-abertas bu-abertas" role="group" aria-label="Mãos abertas">
          {maosAbertas.map((aberta, l) => (
            <div key={l} className="un-aberta">
              <span className="un-aberta-nome">{nomeDoLugar(nomes, l)}</span>
              <span className="un-aberta-cartas">
                {maoNaOrdem(aberta, 'naipe', []).map((c) => (
                  <span key={c} role="img" aria-label={nomeDaCartaFrancesa(c)} className="un-mini">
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
            pecas.refs.voos.current[i] = el
          }}
        >
          <CostasDaCarta />
        </div>
      ))}
      {visao.fim !== null && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} dosPontos="" textoDosPontos={(pontos) => `${pontosNaTela(pontos)} pontos`} />}
    </div>
  )
}

const caraIgual = (a: string, b: string): boolean => a.split('.')[0] === b.split('.')[0]

function dicaDasMarcadas(marcadas: readonly string[], formaJogo: boolean, entraEmAlgum: boolean, descarta: boolean): string {
  const entra = marcadas.length === 1 ? 'Clique no jogo aceso para completar' : 'Clique no jogo aceso para pôr as marcadas'
  if (entraEmAlgum) return `${entra}${formaJogo ? ', ou em Baixar jogo' : descarta ? ', ou em Descartar' : ''}.`
  if (formaJogo) return 'Estas cartas formam um jogo: clique em Baixar jogo.'
  if (marcadas.length === 1) return descarta ? 'Descarte esta, ou marque mais cartas para baixar.' : ''
  return marcadas.length === 2 ? 'Um jogo começa com três cartas.' : 'Estas cartas não formam um jogo.'
}

/** As peças que o movimento procura na tela, numa caixa só que não muda. */
function usePecas(): { refs: PecasDoBuraco; guardarNaMesa: (carta: string, el: HTMLElement | null) => void; guardarLugar: (lugar: number, el: HTMLElement | null) => void } {
  const [caixa] = useState(() => {
    const refs: PecasDoBuraco = {
      mesa: { current: null },
      voos: { current: [] },
      monte: { current: null },
      mortos: { current: null },
      lixo: { current: null },
      mao: { current: null },
      lugares: { current: new Map() },
      cartas: { current: new Map() },
      naMesa: { current: new Map() },
      sairamDe: { current: new Map() },
    }
    return {
      refs,
      guardarNaMesa: (carta: string, el: HTMLElement | null) => {
        if (el === null) refs.naMesa.current.delete(carta)
        else refs.naMesa.current.set(carta, el)
      },
      guardarLugar: (lugar: number, el: HTMLElement | null) => {
        if (el === null) refs.lugares.current.delete(lugar)
        else refs.lugares.current.set(lugar, el)
      },
    }
  })
  return caixa
}

function Placa({ visao, lugar, nome, caiu, acabou, guardar }: { visao: VisaoBuraco; lugar: number; nome: string; caiu: boolean; acabou: boolean; guardar: (lugar: number, el: HTMLElement | null) => void }) {
  const cartas = visao.quantidadeNaMao[lugar] ?? 0
  const daVez = !acabou && visao.fimDaMao === null && visao.vez === lugar
  const parceiro = visao.lugar !== null && duplaNoBuraco(lugar) === duplaNoBuraco(visao.lugar)
  const agora = caiu ? 'caiu' : daVez ? (visao.fase === 'comprar' ? 'vai comprar' : 'joga agora') : ''
  const situacao = [...(parceiro ? ['sua dupla'] : []), ...(agora === '' ? [] : [agora])].join(', ')
  return (
    <li className={classes('un-placa bu-placa', daVez && 'un-placa--vez')} ref={(el) => guardar(lugar, el)} aria-label={`${nome}: ${plural(cartas, 'carta', 'cartas')}${situacao === '' ? '' : `, ${situacao}`}`}>
      <span className="un-placa-nome" title={nome}>
        {nome}
      </span>
      <span className="bu-placa-cartas" aria-hidden="true">
        <span className="un-placa-costas" />
        <strong>{cartas}</strong>
      </span>
      <span className="un-placa-situacao">{situacao}</span>
    </li>
  )
}

function Cabecalho({ visao, nomes, dupla }: { visao: VisaoBuraco; nomes: readonly string[]; dupla: DuplaDoBuraco }) {
  const quem = lugaresDaDuplaDoBuraco(visao, dupla).map((l) => nomeDoLugar(nomes, l)).join(' e ')
  const pronta = podeBater(visao.jogos[dupla], visao.opcoes)
  const semMorto = !visao.pegouMorto[dupla]
  return (
    <header className="bu-cabecalho">
      <h3 title={quem}>{rotuloDoLado(visao, nomes, dupla)}</h3>
      <strong className="bu-pontos" aria-label={`${pontosNaTela(visao.placar[dupla])} pontos`}>
        {pontosNaTela(visao.placar[dupla])}
      </strong>
      <span className="bu-marcas">
        <span className={classes('bu-marca', !semMorto && 'bu-marca--sim')}>{semMorto ? 'falta o morto' : 'pegou o morto'}</span>
        <span className={classes('bu-marca', pronta && 'bu-marca--sim')}>{pronta ? 'já pode bater' : visao.opcoes.bater === 1 ? 'falta canastra' : 'falta canastra limpa'}</span>
      </span>
    </header>
  )
}

interface PropsDoJogo {
  cartas: readonly string[]
  comTrinca: boolean
  aceso: boolean
  naMira: boolean
  alvo: string | undefined
  onClicar: ((ev: { detail: number }) => void) | undefined
  guardar: (carta: string, el: HTMLElement | null) => void
}

/** Um jogo em pé, carta sobre carta. A canastra vira maço: a primeira e a última à vista, o tamanho e o selo. */
function Jogo({ cartas, comTrinca, aceso, naMira, alvo, onClicar, guardar }: PropsDoJogo) {
  const jogo = lerJogo(cartas, comTrinca)
  const canastra = jogo === null ? null : canastraDe(jogo)
  const nome = nomeDoJogoNaMesa(cartas, comTrinca)
  const ultima = cartas[cartas.length - 1]
  const visiveis = canastra === null || ultima === undefined ? cartas : [...cartas.slice(0, 1), ultima]
  const desenho: ReactNode = (
    <>
      {visiveis.map((c, i) => (
        <span key={c} className={classes('bu-mini', canastra !== null && i === 1 && 'bu-mini--maco')} ref={(el) => guardar(c, el)}>
          <CartaFrancesa carta={c} />
        </span>
      ))}
      {canastra !== null && (
        <span className={classes('bu-selo', `bu-selo--${canastra}`)}>
          <span className="bu-selo-nome">
            <IconeDaCanastra limpa={canastra === 'limpa'} />
            <span>{canastra === 'limpa' ? 'Limpa' : 'Suja'}</span>
          </span>
          <strong>{cartas.length}</strong>
        </span>
      )}
    </>
  )
  const classe = classes('bu-jogo', visiveis.length > 4 && 'bu-jogo--longo', aceso && 'bu-jogo--aceso', naMira && 'bu-jogo--alvo')
  if (onClicar === undefined) {
    return (
      <div className={classe} role="img" aria-label={nome} data-alvo={alvo}>
        {desenho}
      </div>
    )
  }
  return (
    <button type="button" className={classe} aria-label={aceso ? `${nome}: pôr aqui` : nome} data-alvo={alvo} onClick={onClicar}>
      {desenho}
    </button>
  )
}

/** A limpa é uma estrela cheia; a suja, um losango vazado: dá para distinguir sem cor. */
function IconeDaCanastra({ limpa }: { limpa: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      {limpa ? <path fill="currentColor" d="M8 1.4l1.9 4.2 4.6.5-3.4 3.1.9 4.5L8 11.4l-4 2.3.9-4.5L1.5 6.1l4.6-.5z" /> : <path fill="none" stroke="currentColor" strokeWidth="1.8" d="M8 2.2 13.8 8 8 13.8 2.2 8z" />}
    </svg>
  )
}

function Contas({ visao, nomes, lados, onContinuar }: { visao: VisaoBuraco; nomes: readonly string[]; lados: readonly DuplaDoBuraco[]; onContinuar: ((ev: { detail: number }) => void) | undefined }) {
  const fim = visao.fimDaMao
  if (fim === null) return null
  const canastras = canastrasDaConta(fim.contas)
  const naOrdem = <T,>(par: readonly [T, T]): T[] => lados.map((d) => par[d])
  return (
    <div className="un-fim-rodada bu-contas" role="dialog" aria-label={`Contas da mão ${visao.mao}`}>
      <h3>{fim.bateu === null ? 'As cartas acabaram' : fim.bateu === visao.lugar ? 'Você bateu' : `${nomeDoLugar(nomes, fim.bateu)} bateu`}</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">Mão {visao.mao}</th>
            {lados.map((d) => (
              <th key={d} scope="col">
                {rotuloDoLado(visao, nomes, d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhasDaConta(fim.contas).map((l) => (
            <tr key={l.nome}>
              <td>{l.nome}</td>
              {naOrdem(l.pontos).map((p, i) => (
                <td key={i}>
                  {l.nome === 'Canastras' && <small>{naOrdem(canastras)[i]} </small>}
                  {pontosNaTela(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Nesta mão</td>
            {lados.map((d) => (
              <td key={d}>{pontosNaTela(fim.contas[d].total)}</td>
            ))}
          </tr>
          <tr className="jm-venceu">
            <td>Placar</td>
            {lados.map((d) => (
              <td key={d}>{pontosNaTela(visao.placar[d])}</td>
            ))}
          </tr>
        </tfoot>
      </table>
      {onContinuar === undefined ? (
        <p>Esperando alguém da mesa dar as cartas.</p>
      ) : (
        <button type="button" className="jm-btn jm-btn--primario" autoFocus onClick={onContinuar}>
          Dar as cartas
        </button>
      )}
    </div>
  )
}
