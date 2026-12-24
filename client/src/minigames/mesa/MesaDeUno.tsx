import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { CORES_DO_UNO, type CorDoUno, type LanceUno, type VisaoUno } from '../../lib/jogosDeMesa/uno'
import { classes } from '../../lib/primitivosDaTela'
import { useMovimentoDoUno, type PecasDaMesa } from './animacoesDoUno'
import { CartaDoUno, COR_NA_TELA, CostasDaCarta, nomeDaCarta, SimboloDaCor } from './cartaDoUno'
import { CartaoDoFim, juntarNomes, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { maoArrumada } from './leque'
import { VOOS } from './movimentoDasCartas'
import { useTravaDoClique } from './travaDoClique'
import { MaoEmLeque } from './MaoEmLeque'
import { dicaDaVez, relatoDaMesa } from './relatoDoUno'
import { feltroDoDomino, madeiraDaMoldura } from './texturas'
import './uno.css'

/**
 * A mesa de Uno: os outros em placas de latão no alto, na ordem em que a vez
 * anda; monte, descarte e a cor da vez no meio do feltro; a mão desta tela em
 * leque embaixo. Só apresentação: a visão é a de UM lugar e os lances vêm do
 * motor, devolvidos pelo índice.
 */

export interface PropsDaMesaDeUno extends PropsDoJogoDeMesa<VisaoUno, LanceUno> {
  /** Quem caiu da mesa online fica marcado na placa. */
  conectados?: readonly boolean[]
  /** Só na tela do mestre que assiste com "Ver as mãos" ligado. */
  maosAbertas?: readonly (readonly string[])[]
}

/** Costas desenhadas na placa de cada um; o número ao lado diz o total. */
const COSTAS_NA_PLACA = 5
const EVENTOS_NO_RELATO = 2
const AVISO_NAO_SERVE = 'Essa carta não serve agora.'

type Escolha = { tipo: 'cor' | 'pessoa'; carta: string }

export function MesaDeUno({ visao, lances, nomes, lugar, encerrada, onLance, onFechar, conectados, maosAbertas }: PropsDaMesaDeUno) {
  const [escolha, setEscolha] = useState<Escolha | null>(null)
  const [recusa, setRecusa] = useState(false)
  const mesa = useRef<HTMLDivElement>(null)
  const monte = useRef<HTMLButtonElement>(null)
  const topo = useRef<HTMLDivElement>(null)
  const mao = useRef<HTMLDivElement>(null)
  const lugares = useRef(new Map<number, HTMLElement>())
  const cartas = useRef(new Map<string, HTMLElement>())
  const voos = useRef<(HTMLDivElement | null)[]>([])
  const saiuDe = useRef<DOMRect | null>(null)
  const pecas = useMemo<PecasDaMesa>(() => ({ mesa, monte, topo, mao, lugares, cartas, voos, saiuDe }), [])
  useMovimentoDoUno(visao, pecas)

  // A mesa mudou: o aviso era do estado de antes.
  useEffect(() => setRecusa(false), [visao.lancesFeitos])

  const servem = useMemo(() => new Set(lances.flatMap((l) => (l.tipo === 'jogar' ? [l.carta] : []))), [lances])
  // A pergunta (cor, pessoa) dura enquanto a carta servir: o grito e a acusação dos outros mudam a mesa e não a fecham.
  useEffect(() => setEscolha((aberta) => (aberta !== null && servem.has(aberta.carta) ? aberta : null)), [servem])
  const trava = useTravaDoClique()
  const indiceDe = (tipo: LanceUno['tipo']): number => lances.findIndex((l) => l.tipo === tipo)
  /** Todo botão da mesa passa por aqui: o segundo clique do par morre, e o que apareceu no lugar dele não é apertado. */
  const enviar = (indice: number, cliques: number): void => {
    if (indice < 0 || !trava.livre(cliques)) return
    // Gritar não gasta a vez: a carta que ela joga logo em seguida vale.
    if (lances[indice]?.tipo !== 'gritar') trava.jogou()
    onLance(indice)
  }

  const jogar = (carta: string, de: DOMRect): void => {
    const jeitos = lances.flatMap((l, i) => (l.tipo === 'jogar' && l.carta === carta ? [{ lance: l, i }] : []))
    const [unico] = jeitos
    setRecusa(unico === undefined)
    if (unico === undefined) return
    saiuDe.current = de
    // A mão já passou pela trava.
    if (jeitos.length === 1) onLance(unico.i)
    else setEscolha({ tipo: unico.lance.cor === undefined ? 'pessoa' : 'cor', carta })
  }
  const escolherCor = (cor: CorDoUno, cliques: number): void =>
    enviar(lances.findIndex((l) => (l.tipo === 'cor' && l.cor === cor) || (l.tipo === 'jogar' && l.cor === cor && l.carta === escolha?.carta)), cliques)
  const escolherPessoa = (com: number, cliques: number): void => enviar(lances.findIndex((l) => l.tipo === 'jogar' && l.com === com && l.carta === escolha?.carta), cliques)
  const voltarDaEscolha = (cliques: number): void => {
    if (!trava.livre(cliques)) return
    // A pergunta sai de cima do monte: o segundo clique do par compraria.
    trava.jogou()
    setEscolha(null)
  }

  const fimDaRodada = visao.fimDaRodada
  const vez = encerrada === true || fimDaRodada !== null ? null : visao.vez
  const minhaVez = lugar !== null && vez === lugar
  // O próximo a jogar fica à esquerda: com o sentido normal, a vez anda da esquerda para a direita.
  const ordem = Array.from({ length: visao.lugares }, (_, i) => (lugar === null ? i : (lugar + 1 + i) % visao.lugares)).filter((l) => l !== lugar)
  const comprar = indiceDe('comprar')
  const passar = indiceDe('passar')
  const gritar = indiceDe('gritar')
  const continuar = indiceDe('continuar')
  const acusar = (quem: number): number => lances.findIndex((l) => l.tipo === 'acusar' && l.lugar === quem)
  const abreComCor = indiceDe('cor') >= 0
  const carta = visao.pilha[visao.pilha.length - 1]
  const cor = visao.cor === null ? null : COR_NA_TELA[visao.cor]
  const madeira = madeiraDaMoldura()
  const feltro = feltroDoDomino()
  const dica = encerrada === true ? '' : recusa ? AVISO_NAO_SERVE : dicaDaVez(visao, lances)

  return (
    <div className={classes('un-mesa', maosAbertas !== undefined && 'un-mesa--abertas')} ref={mesa} style={madeira === null ? undefined : { backgroundImage: madeira }}>
      <div className="un-feltro" style={feltro === null ? undefined : { backgroundImage: feltro }}>
        <ol className={classes('un-lugares', visao.sentido === -1 && 'un-lugares--volta')} aria-label="Quem está na mesa">
          {ordem.map((l) => (
            <Placa
              key={l}
              nome={nomeDoLugar(nomes, l)}
              cartas={visao.quantidadeNaMao[l] ?? 0}
              pontos={visao.placar[l] ?? 0}
              daVez={vez === l}
              gritou={visao.gritou[l] === true}
              saiu={visao.sairam[l] === true}
              caiu={conectados?.[l] === false}
              onAcusar={acusar(l) >= 0 ? (cliques) => enviar(acusar(l), cliques) : undefined}
              guardar={(el) => {
                if (el === null) lugares.current.delete(l)
                else lugares.current.set(l, el)
              }}
            />
          ))}
        </ol>

        <div className="un-meio">
          <p className="un-rodada">
            Rodada {visao.rodada}
            <span>{visao.opcoes.ate === 1 ? 'Uma rodada só' : 'Até 500 pontos'}</span>
          </p>
          <button
            type="button"
            ref={monte}
            className={classes('un-monte', comprar >= 0 && 'un-monte--pode')}
            disabled={comprar < 0}
            aria-label={`${visao.aPagar > 0 && comprar >= 0 ? `Comprar ${visao.aPagar}` : 'Comprar'}. ${plural(visao.monte, 'carta', 'cartas')} no monte`}
            onClick={(ev) => enviar(comprar, ev.detail)}
          >
            <span className="un-monte-cartas">
              <CostasDaCarta />
            </span>
            <span className="un-monte-texto">{comprar < 0 ? visao.monte : visao.aPagar > 0 ? `Comprar ${visao.aPagar}` : 'Comprar'}</span>
          </button>
          <div className="un-descarte" role="img" aria-label={carta === undefined ? 'Descarte vazio' : `No descarte: ${nomeDaCarta(carta)}`}>
            {visao.pilha.map((c, i) => (
              <div key={c} ref={i === visao.pilha.length - 1 ? topo : undefined} className="un-descartada" data-fundo={visao.pilha.length - 1 - i}>
                <CartaDoUno carta={c} />
              </div>
            ))}
          </div>
          <p className={cor === null ? 'un-cor un-cor--falta' : 'un-cor'} style={cor === null ? undefined : { color: cor.tinta, backgroundColor: cor.campo, borderColor: cor.fundo }}>
            {visao.cor !== null && <SimboloDaCor cor={visao.cor} className="un-cor-simbolo" />}
            {cor === null ? 'Falta a cor' : cor.nome}
            {visao.aPagar > 0 && <strong className="un-ataque">+{visao.aPagar}</strong>}
          </p>
        </div>

        {fimDaRodada !== null && visao.fim === null && encerrada !== true && <FimDaRodada visao={visao} nomes={nomes} onContinuar={continuar < 0 ? undefined : (cliques) => enviar(continuar, cliques)} />}
        {(escolha !== null || abreComCor) && fimDaRodada === null && (
          <EscolhaNaMesa
            titulo={escolha?.tipo === 'pessoa' ? 'Trocar de mão com quem?' : 'Qual cor vale agora?'}
            onVoltar={abreComCor ? undefined : voltarDaEscolha}
          >
            {escolha?.tipo === 'pessoa'
              ? ordem
                  .filter((l) => visao.sairam[l] !== true)
                  .map((l) => (
                    <button key={l} type="button" className="jm-btn" onClick={(ev) => escolherPessoa(l, ev.detail)}>
                      {nomeDoLugar(nomes, l)} <span className="un-fraco">{plural(visao.quantidadeNaMao[l] ?? 0, 'carta', 'cartas')}</span>
                    </button>
                  ))
              : CORES_DO_UNO.map((c) => (
                  <button key={c} type="button" className="jm-btn un-btn-cor" style={{ backgroundColor: COR_NA_TELA[c].campo, color: COR_NA_TELA[c].tinta }} onClick={(ev) => escolherCor(c, ev.detail)}>
                    <SimboloDaCor cor={c} className="un-cor-simbolo" />
                    {COR_NA_TELA[c].nome}
                  </button>
                ))}
          </EscolhaNaMesa>
        )}
      </div>

      <p className="un-relato" role="status" aria-live="polite">
        {relatoDaMesa(visao, nomes, EVENTOS_NO_RELATO)}
      </p>

      {lugar !== null && visao.minhaMao !== null && (
        <>
          <div className={classes('un-eu', minhaVez && 'un-eu--vez')}>
            <span className="un-eu-vez">{minhaVez ? 'Sua vez' : encerrada === true ? 'Partida encerrada' : `Você: ${plural(visao.minhaMao.length, 'carta', 'cartas')}`}</span>
            <span className="un-eu-dica">{dica}</span>
            <span className="un-eu-pontos">{plural(visao.placar[lugar] ?? 0, 'ponto', 'pontos')}</span>
            {passar >= 0 && (
              <button type="button" className="jm-btn" onClick={(ev) => enviar(passar, ev.detail)}>
                Passar
              </button>
            )}
            {gritar >= 0 && (
              <button type="button" className={classes('jm-btn', 'un-btn-grito', visao.devendo.includes(lugar) && 'un-btn-grito--ja')} onClick={(ev) => enviar(gritar, ev.detail)}>
                Uno!
              </button>
            )}
          </div>
          <MaoEmLeque
            mao={maoArrumada(visao.minhaMao).map((c) => ({ chave: c, nome: nomeDaCarta(c), desenho: <CartaDoUno carta={c} />, destaque: visao.comprada === c }))}
            servem={servem}
            minhaVez={minhaVez}
            caixa={mao}
            cartas={cartas}
            trava={trava}
            onJogar={jogar}
          />
        </>
      )}
      {maosAbertas !== undefined && <MaosAbertas maos={maosAbertas} nomes={nomes} sairam={visao.sairam} />}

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
      {visao.fim !== null && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} dosPontos="" />}
    </div>
  )
}

interface PropsDaPlaca {
  nome: string
  cartas: number
  pontos: number
  daVez: boolean
  gritou: boolean
  saiu: boolean
  caiu: boolean
  onAcusar?: (cliques: number) => void
  guardar: (el: HTMLElement | null) => void
}

function Placa({ nome, cartas, pontos, daVez, gritou, saiu, caiu, onAcusar, guardar }: PropsDaPlaca) {
  const situacao = saiu ? 'saiu' : caiu ? 'caiu' : gritou && cartas === 1 ? 'Uno!' : daVez ? 'joga agora' : plural(pontos, 'ponto', 'pontos')
  return (
    <li className={classes('un-placa', daVez && 'un-placa--vez', saiu && 'un-placa--saiu')} ref={guardar} aria-label={`${nome}: ${plural(cartas, 'carta', 'cartas')}, ${situacao}`}>
      <span className="un-placa-nome" title={nome}>
        {nome}
      </span>
      <span className="un-placa-mao" aria-hidden="true">
        {Array.from({ length: Math.min(cartas, COSTAS_NA_PLACA) }, (_, i) => (
          <span key={i} className="un-placa-costas" />
        ))}
        <strong className={classes(cartas === 1 && 'un-ultima')}>{cartas}</strong>
      </span>
      {onAcusar === undefined ? (
        <span className="un-placa-situacao">{situacao}</span>
      ) : (
        <button type="button" className="jm-btn un-btn-acusar" onClick={(ev) => onAcusar(ev.detail)}>
          Acusar
        </button>
      )}
    </li>
  )
}

function EscolhaNaMesa({ titulo, onVoltar, children }: { titulo: string; onVoltar?: (cliques: number) => void; children: ReactNode }) {
  const id = useId()
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    caixa.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [])
  return (
    <div
      className="un-escolha"
      ref={caixa}
      role="dialog"
      aria-labelledby={id}
      onKeyDown={(ev) => {
        if (ev.key !== 'Escape' || onVoltar === undefined) return
        ev.stopPropagation()
        onVoltar(0)
      }}
    >
      <h3 id={id}>{titulo}</h3>
      <div className="un-escolha-opcoes">{children}</div>
      {onVoltar !== undefined && (
        <button type="button" className="jm-btn jm-btn--quieto" onClick={(ev) => onVoltar(ev.detail)}>
          Voltar
        </button>
      )}
    </div>
  )
}

function FimDaRodada({ visao, nomes, onContinuar }: { visao: VisaoUno; nomes: readonly string[]; onContinuar?: (cliques: number) => void }) {
  const fim = visao.fimDaRodada
  if (fim === null) return null
  const venceu = fim.vencedor === null ? null : fim.vencedor === visao.lugar ? 'Você' : nomeDoLugar(nomes, fim.vencedor)
  const naMesa = visao.sairam.flatMap((saiu, l) => (saiu ? [] : [l])).sort((a, b) => (visao.placar[b] ?? 0) - (visao.placar[a] ?? 0))
  return (
    <div className="un-fim-rodada" role="dialog" aria-label={`Fim da rodada ${visao.rodada}`}>
      <h3>{venceu === null ? 'Ninguém bateu' : `${venceu} ${fim.trancou ? 'levou a rodada' : 'bateu'}`}</h3>
      <p>{venceu === null ? 'A mesa trancou empatada: ninguém pontua.' : `${plural(fim.ganhou, 'ponto', 'pontos')} pelas cartas que sobraram nas mãos dos outros.`}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col">Na mão</th>
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {naMesa.map((l) => (
            <tr key={l} className={classes(l === fim.vencedor && 'jm-venceu')}>
              <td>{nomeDoLugar(nomes, l)}</td>
              <td>{fim.naMao[l] ?? 0}</td>
              <td>{visao.placar[l] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {onContinuar === undefined ? (
        <p>Esperando alguém da mesa dar as cartas.</p>
      ) : (
        <button type="button" className="jm-btn jm-btn--primario" autoFocus onClick={(ev) => onContinuar(ev.detail)}>
          Dar as cartas
        </button>
      )}
    </div>
  )
}

/** As mãos de todos, na tela do mestre que assiste e pediu para ver. */
function MaosAbertas({ maos, nomes, sairam }: { maos: readonly (readonly string[])[]; nomes: readonly string[]; sairam: readonly boolean[] }) {
  return (
    <div className="un-abertas" role="group" aria-label={`Mãos de ${juntarNomes(nomes)}`}>
      {maos.map((mao, l) =>
        sairam[l] === true ? null : (
          <div key={l} className="un-aberta">
            <span className="un-aberta-nome">{nomeDoLugar(nomes, l)}</span>
            <span className="un-aberta-cartas">
              {maoArrumada(mao).map((c) => (
                <span key={c} role="img" aria-label={nomeDaCarta(c)} className="un-mini">
                  <CartaDoUno carta={c} />
                </span>
              ))}
            </span>
          </div>
        ),
      )}
    </div>
  )
}
