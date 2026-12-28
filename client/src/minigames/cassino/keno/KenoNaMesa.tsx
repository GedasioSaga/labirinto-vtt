import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import { sorteioDoSistema } from '../../../lib/jogosDeMesa/sorteio'
import { textoDaRecusaDoCassino, type RecusaNaTela } from '../../../player/estadoDoCassino'
import type { SorteioDoKeno } from '../../../player/estadoDoKeno'
import { pausaDaFestaMs } from '../../../regras/cassino/festa'
import { MARCA_MAX, NUMEROS } from '../../../regras/cassino/keno/cartela'
import { MULTIPLOS_DA_APOSTA, nomeDaPeca } from '../tipos'
import type { CassinoOverlayProps } from '../tela/CassinoOverlay'
import { Festa } from '../tela/Festa'
import { apostaVizinha, BotaoDeReconectar, CAIU, Convite, EscolhaDaAposta, FichasDaPeca, focoEmControle, Gaveta, LE_O_RESULTADO_MS, numero, prenderOFoco, Saldo, Topo, useFocoNaTela } from '../tela/partesDaTela'
import { usePreferencia } from '../tela/preferencias'
import { festejando, forcasDaTela, useFestaEmCena } from '../tela/useFestaEmCena'
import { useSomDaPeca } from '../tela/useSomDaPeca'
import { Cartela } from './Cartela'
import { CorpoDoKeno, MEDIDAS_DO_KENO } from './CorpoDoKeno'
import { Globo } from './Globo'
import { RodadaDoKeno } from './RodadaDoKeno'
import { Tabela } from './Tabela'
import { useSorteioNaTela } from './useSorteioNaTela'
import './keno.css'

/**
 * O KENO na tela do jogador (`docs/planos/keno-2026-12-27.md`): a cartela, a espera e o globo soltando as bolas. A rodada é de
 * quem está no painel, e quem sorteia, cobra e paga é o mestre. O prêmio já está nas fichas quando a primeira bola cai; a tela
 * segura o saldo e o resultado até a última.
 */

const NENHUM: readonly number[] = []
/** O ronco do globo, de 0 a 1: com as bolas caindo, na espera da última, e girando devagar. */
const RONCO = { caindo: 1, ultima: 0.22, esperando: 0.1 } as const
const QUANTIDADES = Array.from({ length: MARCA_MAX }, (_, i) => i + 1)

const mesmosNumeros = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((n) => b.includes(n))
const fichas = (n: number): string => `${numero(n)} ${n === 1 ? 'ficha' : 'fichas'}`

/** Números ao acaso para quem não quer escolher. Só marcam a cartela: as bolas são do mestre. */
function aoAcaso(quantos: number): number[] {
  const todos = Array.from({ length: NUMEROS }, (_, i) => i + 1)
  return Array.from({ length: quantos }, () => todos.splice(Math.floor(sorteioDoSistema() * todos.length), 1)[0])
}

/** O que a rodada deu, em uma linha: também é o que o leitor de tela ouve. */
function resultado(sorteio: SorteioDoKeno): string {
  const { minha } = sorteio
  if (minha === undefined) return 'Você assistiu a esta rodada. Marque a sua cartela para a próxima.'
  const { acertos, numeros, premio, valor, douradaDela, grande } = minha
  const acertou = `Acertou ${acertos} de ${numeros.length}`
  if (premio === 0) return `${acertou}. Nada desta vez.`
  if (premio <= valor) return `${acertou}: a aposta voltou.`
  return `${grande === true ? 'Prêmio grande! ' : ''}${acertou}: ganhou ${fichas(premio)}${douradaDela === true ? ', com a dourada' : ''}.`
}

const textoDaRecusa = (recusa: RecusaNaTela): string => (recusa.motivo === 'aposta' && recusa.reaberta !== true ? 'O mestre mudou a aposta deste painel. Escolha de novo e confirme. Nada foi gasto.' : textoDaRecusaDoCassino(recusa))

export function KenoNaMesa({ cassino, acoes, reconectando = false, aoReconectar, emBatalha = false, raiz }: CassinoOverlayProps): JSX.Element {
  const { convite, conta, recusa, perguntando, keno } = cassino
  const { apostaMinima } = convite
  const { mesa, sorteio, pedido, emDia = false, tarde } = keno ?? {}
  const calmo = useMovimentoReduzido()
  const [marcados, setMarcados] = useState<readonly number[]>(NENHUM)
  /** A aposta em vezes a mínima: se o mestre mudar a mínima, a ficha escolhida continua a mesma. */
  const [vezes, setVezes] = useState<number>(1)
  // A cartela que o mestre tem dela vale mais que a marcada aqui: a página que recarregou volta com ela. A do sorteio entra uma vez
  // só, quando ele chega: a cartela que sai da mesa continua marcada, e não vira a da rodada passada.
  const posta = mesa?.minha
  const sorteada = sorteio?.minha
  const [vistas, setVistas] = useState<{ posta?: typeof posta; sorteada?: typeof sorteada }>({})
  if (vistas.posta !== posta || vistas.sorteada !== sorteada) {
    setVistas({ posta, sorteada })
    const nova = posta ?? (vistas.sorteada === sorteada ? undefined : sorteada)
    if (nova !== undefined) {
      setMarcados(nova.numeros)
      setVezes(MULTIPLOS_DA_APOSTA.find((n) => n * apostaMinima === nova.valor) ?? vezes)
    }
  }
  const valor = vezes * apostaMinima
  const [noBalcao, setNoBalcao] = useState(false)
  const [aviso, setAviso] = useState('')
  /** Ela já mexeu na cartela depois deste sorteio: os números que caíram apagam. */
  const [limpou, setLimpou] = useState<string | null>(null)
  /** O que a tela disse e ela já leu: some quando ela mexe na cartela. A recusa vai inteira, porque o `id` recomeça quando o pedido seguinte a apaga. */
  const [leu, setLeu] = useState<{ recusa: typeof recusa; apostaMinima: number; tarde: typeof tarde }>({ recusa: undefined, apostaMinima, tarde: undefined })
  const [comSom, setComSom] = usePreferencia('som')
  const [comFesta, setComFesta] = usePreferencia('festa')

  const som = useSomDaPeca(convite.som, comSom)
  const forcaDaFesta = comFesta ? convite.festa : 0
  const forcas = useMemo(() => forcasDaTela(forcaDaFesta, convite.partes, calmo), [calmo, convite.partes, forcaDaFesta])
  const [festa, maoDaFesta] = useFestaEmCena(forcas.contagem, som)
  const aoVer = useCallback((rodada: string) => acoes.viOKeno?.(rodada), [acoes])
  const pausaMs = sorteio?.minha === undefined ? 0 : pausaDaFestaMs(sorteio.minha, forcas.pausa)
  const { correndo, pousadas, tenso, mostrarTudo } = useSorteioNaTela(sorteio, { pausaMs, som, festa: maoDaFesta, aoVer })

  const naMesa = mesa?.minha !== undefined
  // Atrás do convite nada toca: ela ainda não disse se entra.
  const esperando = !perguntando && !correndo && mesa?.fechaEm !== undefined
  useEffect(() => {
    som()?.bolinhas(correndo ? (tenso || pousadas === sorteio?.bolas.length ? RONCO.ultima : RONCO.caindo) : esperando ? RONCO.esperando : 0)
  }, [comSom, correndo, esperando, pousadas, som, sorteio, tenso])

  const { tela, trazerOFoco } = useFocoNaTela(raiz)
  // O botão que tinha o foco saiu da tela (aceitou o convite, fechou as fichas): sem isto as teclas não chegam aqui.
  useEffect(() => {
    if (document.activeElement === document.body) trazerOFoco()
  }, [noBalcao, perguntando, trazerOFoco])

  const travada = correndo || naMesa || pedido !== undefined
  const podeConfirmar = !travada && !reconectando && !emBatalha && mesa !== undefined && emDia
  const semFichas = emDia && !correndo && !naMesa && conta.saldo < apostaMinima
  const contando = festa?.fase === 'contando'
  /** O último sorteio ainda está na cartela: ela não mexeu em nada depois dele. */
  const comResultado = sorteio !== undefined && !correndo && !naMesa && limpou !== sorteio.rodada
  const sairam = sorteio === undefined ? NENHUM : correndo ? sorteio.bolas.slice(0, pousadas) : comResultado ? sorteio.bolas : NENHUM
  const acertos = marcados.filter((n) => sairam.includes(n)).length

  /** Ela mexeu: o que se disse antes já foi lido, e o sorteio passado sai da cartela. */
  const mexer = (): void => {
    setAviso('')
    setLeu({ recusa, apostaMinima, tarde })
    if (sorteio !== undefined && !correndo) setLimpou(sorteio.rodada)
  }
  const marcar = (novos: readonly number[]): void => {
    mexer()
    setMarcados(novos)
    som()?.ficha()
  }
  const tocar = (n: number): void => {
    if (travada) {
      if (naMesa && !correndo) setAviso('Sua cartela já está na mesa. Para mudar, tire a cartela.')
      return
    }
    if (marcados.includes(n)) marcar(marcados.filter((outro) => outro !== n))
    else if (marcados.length < MARCA_MAX) marcar([...marcados, n])
    else setAviso(`A cartela leva até ${MARCA_MAX} números. Tire um para pôr outro.`)
  }
  const mudarAposta = (para: number | undefined): void => {
    if (travada || para === undefined) return
    mexer()
    setVezes(para)
    som()?.ficha()
  }
  const confirmar = (): void => {
    if (!podeConfirmar) return
    if (marcados.length === 0) setAviso(`Marque de 1 a ${MARCA_MAX} números antes.`)
    else if (conta.saldo < valor) setAviso('Faltam fichas para esta aposta. Escolha uma menor.')
    else if (acoes.apostarNoKeno?.({ numeros: marcados, valor }) === true) {
      mexer()
      maoDaFesta.limpar()
      som()?.puxou()
    }
  }
  const tirar = (): void => {
    if (acoes.tirarDoKeno?.() === true) setAviso('')
  }

  const teclar = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (noBalcao) setNoBalcao(false)
      else acoes.fecharCassino()
      return
    }
    if (e.key === 'Tab') {
      prenderOFoco(e)
      return
    }
    if (perguntando || noBalcao || focoEmControle(e.target)) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) confirmar()
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      mudarAposta(apostaVizinha(vezes, e.key === 'ArrowRight' ? 1 : -1))
    }
  }
  /** Clicou com o mouse: o foco volta para a tela, e a barra de espaço confirma. Pelo Tab, ele fica no botão. */
  const devolverOFoco = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.detail > 0 && e.target instanceof Element && e.target.closest('.cas-aposta, .kn-quadro, .kn-por-mim, .cas-topo') !== null) trazerOFoco()
  }

  // A aposta sai do saldo quando as bolas começam a cair; o prêmio só entra depois da última.
  const saldo = correndo && sorteio?.minha !== undefined ? conta.saldo - sorteio.minha.premio : conta.saldo
  const recado = reconectando
    ? naMesa ? 'A conexão caiu. Sua cartela continua na mesa, e suas fichas estão guardadas.' : correndo ? 'A conexão caiu. As bolas já estavam sorteadas, e o seu prêmio está guardado.' : CAIU
    : recusa !== undefined && recusa !== leu.recusa
      ? textoDaRecusa(recusa)
      : tarde !== undefined && tarde !== leu.tarde && !naMesa
        ? 'A rodada fechou antes de a sua cartela chegar. Nada foi cobrado.'
        : aviso !== ''
          ? aviso
          : correndo || contando
            ? ''
            : leu.apostaMinima !== apostaMinima
              ? `O mestre mudou a aposta deste painel: agora começa em ${numero(apostaMinima)}.`
              : semFichas && !convite.balcaoAqui
                ? 'Suas fichas acabaram. O balcão de fichas fica nesta sala.'
                : naMesa
                  ? `Cartela na mesa, valendo ${fichas(mesa?.minha?.valor ?? valor)}. Elas só saem quando a rodada fechar.`
                  : comResultado
                    ? resultado(sorteio)
                    : marcados.length === 0 ? `Marque de 1 a ${MARCA_MAX} números e confirme.` : ''

  // A batalha começou: as bolas vão todas para a bandeja, ela lê o que deu, e o painel sai da frente. No mapa ela lê de novo.
  const viuCair = useRef(false)
  const sair = useRef<() => void>(() => undefined)
  useLayoutEffect(() => {
    sair.current = () => {
      const daRodada = viuCair.current && sorteio !== undefined ? `Na última rodada: ${resultado(sorteio)}` : naMesa ? 'Sua cartela saiu da mesa, e nada foi cobrado.' : 'Suas fichas estão guardadas.'
      acoes.fecharCassino(perguntando ? 'A batalha começou. O convite do mestre fica para depois.' : `A batalha começou, e você saiu do keno. ${daRodada}`)
    }
  })
  useEffect(() => {
    if (!emBatalha) return undefined
    if (correndo) {
      viuCair.current = true
      mostrarTudo()
      return undefined
    }
    maoDaFesta.pular()
    const saida = setTimeout(() => sair.current(), viuCair.current ? LE_O_RESULTADO_MS : 0)
    return () => clearTimeout(saida)
  }, [correndo, emBatalha, maoDaFesta, mostrarTudo])

  const balcao = <FichasDaPeca cassino={cassino} conta={conta} acoes={acoes} reconectando={reconectando} aoReconectar={aoReconectar} som={som} />
  const acesa = festejando(festa) && forcas.luzes > 0 ? festa.tamanho : 'nada'
  const segura = festa?.fase === 'segura'

  return (
    <div className="cassino kn" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} onClick={devolverOFoco} data-segura={tenso || segura || undefined} data-tensa={tenso || undefined}>
      <Topo convite={convite} aoSair={() => acoes.fecharCassino()} preferencias={{ comSom, setComSom, comFesta, setComFesta }} />
      {perguntando ? (
        <Convite convite={convite} conta={conta} acoes={acoes} titulo="O mestre chamou você para jogar" nome={nomeDaPeca(convite)} entrar="Jogar">
          <div className="cas-maquina"><CorpoDoKeno><Globo correndo={false} esperando={false} calmo /></CorpoDoKeno></div>
        </Convite>
      ) : (
        <div className="cas-sala">
          <div className="cas-palco">
            <div className="cas-maquina" data-correndo={correndo || undefined} data-calmo={calmo || undefined} data-festa={acesa} data-segura={tenso || segura || undefined} data-tensa={tenso || undefined} style={{ '--luzes': forcas.luzes } as CSSProperties}>
              <div className="cas-raios" />
              <CorpoDoKeno semNome={festejando(festa) && festa.tamanho !== 'bom'}><Globo correndo={correndo} esperando={esperando} calmo={calmo} {...(sorteio === undefined ? {} : { sorteio })} /></CorpoDoKeno>
              <div className="cas-acesa" />
              <div className="cas-sombra" />
            </div>
            {emBatalha && <p className="cas-aviso" role="alert">A batalha começou. O painel já sai da frente.</p>}
          </div>
          <aside className="cas-premios kn-lado">
            <RodadaDoKeno mesa={mesa} sorteio={sorteio} correndo={correndo} pousadas={pousadas} tenso={tenso} acertos={acertos} comResultado={comResultado} />
            <Cartela marcados={marcados} sairam={sairam} travada={travada} aoTocar={tocar} />
            <div className="kn-por-mim" role="group" aria-label="Escolher por mim">
              <span>Escolher por mim</span>
              <div>
                {QUANTIDADES.map((n) => <button key={n} type="button" aria-label={n === 1 ? '1 número' : `${n} números`} disabled={travada} onClick={() => marcar(aoAcaso(n))}>{n}</button>)}
              </div>
              <button type="button" className="cas-pequeno" disabled={travada || marcados.length === 0} onClick={() => marcar(NENHUM)}>Limpar</button>
            </div>
            <Tabela marcados={marcados.length} aposta={valor} dourada={convite.dourada ?? 1} acertos={sairam.length === 0 ? null : acertos} {...(convite.premio === undefined ? {} : { premio: convite.premio.nome })} />
          </aside>
          <footer className="cas-mesa">
            <p className="cas-saldo">{emDia ? <Saldo valor={saldo} calmo={calmo} {...(contando ? { contagemMs: festa.contagemMs } : {})} /> : <strong>…</strong>} {saldo === 1 ? 'ficha' : 'fichas'}</p>
            <EscolhaDaAposta vezes={vezes} apostaMinima={apostaMinima} travada={travada} aoMudar={mudarAposta}>por rodada</EscolhaDaAposta>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {!noBalcao && reconectando && aoReconectar !== undefined && <BotaoDeReconectar aoReconectar={aoReconectar} />}
            {convite.balcaoAqui && !reconectando && !travada && <button type="button" className={`cas-acao${semFichas ? ' forte' : ''}`} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
            {correndo ? (
              <button type="button" className="cas-acao" onClick={mostrarTudo}>Mostrar tudo</button>
            ) : contando ? (
              <button type="button" className="cas-acao" onClick={() => maoDaFesta.pular()}>Pular</button>
            ) : naMesa ? (
              // O segundo clique de quem confirmou com dois não tira a cartela que ele acabou de pôr.
              <button type="button" className="cas-acao" disabled={pedido !== undefined || reconectando} onClick={(e) => { if (e.detail < 2) tirar() }}>Tirar a cartela</button>
            ) : (
              <button type="button" className={`cas-acao${semFichas ? '' : ' forte'}`} disabled={!podeConfirmar} onClick={confirmar}>{sorteio?.minha !== undefined && mesmosNumeros(marcados, sorteio.minha.numeros) ? 'Repetir a cartela' : 'Confirmar'}</button>
            )}
          </footer>
          {festa !== null && sorteio?.minha !== undefined && forcaDaFesta > 0 && (
            <Festa
              medidas={MEDIDAS_DO_KENO} festa={festa} premio={sorteio.minha.premio} forcas={forcas} calmo={calmo} raiz={tela}
              {...(sorteio.minha.levouOPremio === true && convite.premio !== undefined ? { item: convite.premio.nome } : {})}
            />
          )}
          {noBalcao && <Gaveta voltar="Voltar ao painel" aoFechar={() => setNoBalcao(false)}>{balcao}</Gaveta>}
        </div>
      )}
    </div>
  )
}
