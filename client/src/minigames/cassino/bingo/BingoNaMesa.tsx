import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import { saldoNaRodada, type MesaDoBingo } from '../../../player/estadoDoBingo'
import { textoDaRecusaDoCassino, type RecusaNaTela } from '../../../player/estadoDoCassino'
import { faltam, NUMEROS } from '../../../regras/cassino/bingo/cartela'
import { vooDaVez } from '../../../regras/cassino/bingo/ritmo'
import { nomeDaPeca } from '../tipos'
import type { CassinoOverlayProps, MestreNaPeca } from '../tela/CassinoOverlay'
import { Festa } from '../tela/Festa'
import { BotaoDeReconectar, CAIU, Convite, FichasDaPeca, focoEmControle, Gaveta, LE_O_RESULTADO_MS, prenderOFoco, Saldo, Topo, useFocoNaTela } from '../tela/partesDaTela'
import { usePreferencia } from '../tela/preferencias'
import { festejando, forcasDaTela, useFestaEmCena } from '../tela/useFestaEmCena'
import { useSomDaPeca } from '../tela/useSomDaPeca'
import { CartelasDoBingo } from './CartelasDoBingo'
import { CorpoDoBingo, MEDIDAS_DO_BINGO } from './CorpoDoBingo'
import { GloboDoBingo } from './GloboDoBingo'
import { PremiosDoBingo, RodadaDoBingo } from './RodadaDoBingo'
import { GRITO, resultado } from './textos'
import { useMarcas } from './useMarcas'
import { FESTA_DA_LINHA, useAlarmeFalso, useBolasNaFrente, useFestaDaRodada } from './useRodadaDoBingo'
import { VendaDoBingo } from './VendaDoBingo'
import './bingo.css'

/**
 * O BINGO na tela do jogador (`docs/planos/bingo-2026-12-28.md`): o globo, a bola da vez, as cartelas dela e o grito. A rodada é de
 * quem está no globo; quem sorteia, confere e paga é o mestre. A tela não avisa quem esqueceu de marcar: o que ela sabe da
 * cartela é o que o dedo marcou. O mestre joga na mesma tela, sem fichas (`mestre`).
 */

/** O ronco do globo, de 0 a 1: cantando, e girando devagar na venda. */
const RONCO = { cantando: 0.34, esperando: 0.1 } as const

const textoDaRecusa = (recusa: RecusaNaTela): string => (recusa.motivo === 'aposta' && recusa.reaberta !== true ? 'O mestre mudou o preço da cartela. Escolha de novo. Nada foi gasto.' : textoDaRecusaDoCassino(recusa))
const bolas = (n: number): string => (n === 1 ? 'a próxima bola' : `${n} bolas`)

/** O que acontece com as cartelas dela se a tela sair da frente agora. */
function seSair({ fase, minhas }: MesaDoBingo): string | undefined {
  if (minhas === undefined || fase === 'fim') return undefined
  return fase === 'aberta' ? 'Você saiu do bingo. Suas cartelas voltaram, e nada foi cobrado.' : 'Suas cartelas continuam no jogo: a casa marca e grita por você.'
}

/** "Eu canto": a bola sai quando o mestre aperta, com um respiro entre uma e outra. */
function BotaoDeCantar({ cantar, cantaDesde = 0 }: Required<Pick<MestreNaPeca, 'cantar'>> & MestreNaPeca): JSX.Element {
  const [pode, setPode] = useState(0)
  useEffect(() => {
    const espera = setTimeout(() => setPode(cantaDesde), Math.max(0, cantaDesde - performance.now()))
    return () => clearTimeout(espera)
  }, [cantaDesde])
  return <button type="button" className="cas-acao forte" disabled={pode < cantaDesde} onClick={cantar}>Cantar a próxima</button>
}

export function BingoNaMesa({ cassino, acoes, reconectando = false, aoReconectar, emBatalha = false, raiz, mestre }: CassinoOverlayProps): JSX.Element {
  const { convite, conta, recusa, perguntando, bingo = {} } = cassino
  const { mesa, pedido, tarde } = bingo
  const { fase, premio = 'linha', calada, grito, meu } = mesa ?? {}
  const calmo = useMovimentoReduzido()
  const [noBalcao, setNoBalcao] = useState(false)
  const [aviso, setAviso] = useState('')
  /** O que a tela disse e ela já leu: some quando ela mexe de novo. */
  const [leu, setLeu] = useState<{ recusa: typeof recusa; tarde: typeof tarde }>({ recusa: undefined, tarde: undefined })
  const [comSom, setComSom] = usePreferencia('som')
  const [comFesta, setComFesta] = usePreferencia('festa')
  const [sozinho, setSozinho] = usePreferencia('marcarSozinho')

  const som = useSomDaPeca(convite.som, comSom)
  const forcaDaFesta = comFesta ? convite.festa : 0
  const forcas = useMemo(() => forcasDaTela(forcaDaFesta, convite.partes, calmo), [calmo, convite.partes, forcaDaFesta])
  const [festa, maoDaFesta] = useFestaEmCena(forcas.contagem, som)
  useFestaDaRodada(mesa, maoDaFesta, forcas)
  const linhaEmFesta = festa?.vez === FESTA_DA_LINHA
  const linhaSobrou = linhaEmFesta && festa.fase === 'sobra'
  useEffect(() => {
    // A bola seguinte rola nessa mesma calha, e nela se lê quem gritou: as moedas da linha não ficam ali até o fim da rodada.
    if (linhaSobrou) maoDaFesta.limpar()
  }, [linhaSobrou, maoDaFesta])

  const naFrente = useBolasNaFrente(mesa, som)
  const { marcados, marcar, guardar } = useMarcas(bingo, naFrente, sozinho)
  const alarme = useAlarmeFalso(mesa, som)

  const minhas = mesa?.minhas
  const correndo = fase === 'cantando' || fase === 'conferindo'
  const parada = mesa?.parada === true
  const deGraca = mesa?.deGraca === true || convite.deGraca === true
  /** Sem preço na tela: ninguém paga, ou quem joga é a casa. */
  const semPreco = deGraca || mestre !== undefined
  const preco = mesa?.preco ?? convite.apostaMinima
  const girando = parada || (fase !== 'cantando' && fase !== 'aberta') ? 'parado' : fase === 'cantando' ? (naFrente.length === NUMEROS ? 'parado' : 'cantando') : mesa?.proximaEm === undefined ? 'parado' : 'esperando'

  /** Pelas marcas dela, e não pelo que saiu: a tela não conta um número que ela deixou passar. */
  const porUma = useMemo(() => (minhas === undefined ? Infinity : Math.min(...minhas.map((cartela) => faltam(cartela, marcados, premio)))), [marcados, minhas, premio])
  const tensa = fase === 'cantando' && porUma === 1
  useEffect(() => {
    if (tensa) som()?.tensao()
  }, [naFrente, som, tensa])
  useEffect(() => {
    // Atrás do convite nada toca: ela ainda não disse se entra.
    som()?.bolinhas(perguntando || girando === 'parado' ? 0 : RONCO[girando])
  }, [comSom, girando, perguntando, som])

  const { tela, trazerOFoco } = useFocoNaTela(raiz)

  const tenho = pedido?.quantas ?? minhas?.length ?? 0
  const podeGritar = correndo && minhas !== undefined && naFrente.length > 0 && calada === undefined && !parada && !reconectando && !emBatalha
  const contando = festa?.fase === 'contando'
  const segura = festa?.fase === 'segura'
  const semFichas = !semPreco && fase === 'aberta' && tenho === 0 && conta.saldo < preco

  const mexer = (): void => {
    setAviso('')
    setLeu({ recusa, tarde })
  }
  const pedir = (quantas: number, trocar: boolean): void => {
    if (quantas === tenho && !trocar) return
    if (!semPreco && quantas > tenho && conta.saldo < quantas * preco) {
      setAviso(quantas === 1 ? 'Faltam fichas para a cartela.' : `Faltam fichas para ${quantas} cartelas.`)
      return
    }
    if (acoes.cartelasDoBingo?.(quantas, trocar) !== true) return
    mexer()
    maoDaFesta.limpar()
    som()?.ficha()
  }
  const tocar = useCallback(
    (numero: number): void => {
      if (sozinho && naFrente.includes(numero)) {
        setAviso('Com "Marcar sozinho" ligado, o que sai fica marcado.')
        return
      }
      setAviso('')
      marcar(numero)
      som()?.carimbo()
    },
    [marcar, naFrente, som, sozinho],
  )
  const gritar = (): void => {
    if (podeGritar && acoes.gritarNoBingo?.(premio) === true) mexer()
  }
  const mudarSozinho = (): void => {
    if (sozinho) guardar()
    setAviso('')
    setSozinho(!sozinho)
  }
  const sairDaPeca = (): void => acoes.fecharCassino(mesa === undefined || perguntando ? undefined : seSair(mesa))

  const teclar = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (noBalcao) setNoBalcao(false)
      else sairDaPeca()
      return
    }
    if (e.key === 'Tab') {
      prenderOFoco(e)
      return
    }
    if (perguntando || noBalcao || focoEmControle(e.target) || e.key !== ' ') return
    e.preventDefault()
    if (e.repeat) return
    if (mestre?.canta !== true) gritar()
    // Quem canta não grita pela barra: o botão de cantar se desliga a cada bola, e a tecla dele cairia no grito. No respiro, nada.
    else if (performance.now() >= (mestre.cantaDesde ?? 0)) mestre.cantar?.()
  }
  /** Clicou com o mouse: o foco volta para a tela, e a barra de espaço grita (ou canta a próxima, com quem canta). Pelo Tab, ele fica no botão. */
  const devolverOFoco = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.detail > 0 && e.target instanceof Element && e.target.closest('.bg-lado, .cas-topo') !== null) trazerOFoco()
  }

  /** O que o mestre ganha fica com a casa: ele lê a rodada como quem jogou de graça. */
  const paraLer = mesa === undefined || !semPreco ? mesa : { ...mesa, deGraca: true as const }
  // O que a festa ainda não contou não aparece no saldo.
  const { bingo: doBingo = 0, relampago = 0 } = meu ?? {}
  const saldo = saldoNaRodada(conta.saldo, mesa) - (segura ? doBingo + relampago : 0)
  const recado = reconectando
    ? correndo && minhas !== undefined ? 'A conexão caiu. Suas cartelas continuam no jogo: a casa marca e grita por você.' : CAIU
    : recusa !== undefined && recusa !== leu.recusa
      ? textoDaRecusa(recusa)
      : tarde !== undefined && tarde !== leu.tarde && minhas === undefined
        ? 'A venda fechou antes de o seu pedido chegar. Nada foi cobrado.'
        : aviso !== ''
          ? aviso
          : contando || segura || paraLer === undefined
            ? ''
            : fase === 'fim'
              ? resultado(paraLer, convite.premio?.nome)
              : calada !== undefined
                ? `Alarme falso: espere ${bolas(calada)} para gritar de novo.`
                : correndo && grito?.seu === true && grito.deu === 'tarde'
                  ? `Tarde demais: ${grito.premio === 'linha' ? 'a linha' : 'o bingo'} já tinha dono.`
                  : semFichas && !convite.balcaoAqui
                    ? 'Suas fichas acabaram. O balcão de fichas fica nesta sala.'
                    : fase === 'aberta'
                      ? tenho === 0 ? 'Escolha de 1 a 4 cartelas.' : semPreco ? 'Pode trocar ou devolver até a venda fechar.' : 'As fichas só saem quando a venda fechar.'
                      : minhas === undefined
                        ? 'Você está assistindo. A venda abre de novo quando esta rodada acabar.'
                        : tensa ? 'Falta uma!' : ''

  // A batalha começou: o mestre encerra a rodada, ela lê o que deu, e o globo sai da frente.
  const sair = useRef<() => void>(() => undefined)
  useLayoutEffect(() => {
    sair.current = () => {
      const daRodada = paraLer === undefined || (paraLer.minhas === undefined && fase !== 'fim') ? 'Suas fichas estão guardadas.' : fase === 'fim' ? resultado(paraLer, convite.premio?.nome) : semPreco ? 'A rodada parou aqui.' : 'As suas cartelas não foram cobradas.'
      acoes.fecharCassino(perguntando ? 'A batalha começou. O convite do mestre fica para depois.' : `A batalha começou, e você saiu do bingo. ${daRodada}`)
    }
  })
  const tinhaRodada = minhas !== undefined
  useEffect(() => {
    if (!emBatalha) return undefined
    maoDaFesta.pular()
    const saida = setTimeout(() => sair.current(), tinhaRodada ? LE_O_RESULTADO_MS : 0)
    return () => clearTimeout(saida)
  }, [emBatalha, maoDaFesta, tinhaRodada])

  const acertou = fase === 'conferindo' && grito?.deu === 'certo' ? grito : null
  // Pelo prêmio, e não pelo último grito: no empate quem gritou antes também levou.
  const levou = (fase === 'conferindo' || fase === 'fim') && mesa?.ganhou[premio]?.seu === true ? premio : undefined
  const premiada = useMemo(() => (levou === undefined ? undefined : { premio: levou, sairam: new Set(mesa?.sairam) }), [levou, mesa?.sairam])
  const faixa = alarme !== null ? (alarme.seu === true ? 'Alarme falso!' : `${alarme.quem} gritou à toa!`) : acertou !== null ? `${acertou.seu === true ? 'Você' : acertou.quem} gritou ${GRITO[acertou.premio]}` : ''
  const acesa = festejando(festa) && forcas.luzes > 0 ? festa.tamanho : 'nada'

  return (
    <div className="cassino bg" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} onClick={devolverOFoco} data-segura={segura || undefined}>
      <Topo convite={convite} aoSair={sairDaPeca} preferencias={{ comSom, setComSom, comFesta, setComFesta }} />
      {perguntando ? (
        <Convite convite={convite} conta={conta} acoes={acoes} titulo="O mestre chamou você para jogar" nome={nomeDaPeca(convite)} entrar="Jogar">
          <div className="cas-maquina"><CorpoDoBingo><GloboDoBingo vooMs={0} girando="parado" calmo /></CorpoDoBingo></div>
        </Convite>
      ) : (
        <div className="cas-sala">
          <div className="cas-palco">
            <div className="cas-maquina" data-correndo={girando === 'cantando' || undefined} data-calmo={calmo || undefined} data-festa={acesa} data-segura={segura || undefined} style={{ '--luzes': forcas.luzes } as CSSProperties}>
              <div className="cas-raios" />
              <CorpoDoBingo sairam={naFrente} vemOutra={(mesa?.sairam.length ?? 0) > naFrente.length}><GloboDoBingo mesa={mesa} vooMs={mesa === undefined ? 0 : vooDaVez(mesa)} girando={girando} calmo={calmo} /></CorpoDoBingo>
              <div className="cas-acesa" />
              <div className="cas-sombra" />
              <p className="bg-faixa" role="status" data-toa={alarme !== null || undefined}>{faixa !== '' && <span key={faixa}>{faixa}</span>}</p>
            </div>
            {emBatalha && <p className="cas-aviso" role="alert">A batalha começou. O globo já sai da frente.</p>}
          </div>
          <aside className="cas-premios bg-lado">
            <RodadaDoBingo mesa={mesa} naFrente={naFrente.length} souOMestre={mestre !== undefined} />
            {fase === 'aberta' && <VendaDoBingo tenho={tenho} preco={semPreco ? null : preco} travada={pedido !== undefined || reconectando || emBatalha} aoPedir={pedir} />}
            <div className="bg-mesa">
              {minhas === undefined ? <p className="bg-vazio">{fase === 'aberta' ? 'As suas cartelas aparecem aqui.' : ''}</p> : <CartelasDoBingo cartelas={minhas} marcados={marcados} aoTocar={tocar} {...(premiada === undefined ? {} : { premiada })} />}
              {alarme?.seu === true && <div className="bg-alarme" key={alarme.n} aria-hidden="true">Alarme falso</div>}
            </div>
            {minhas !== undefined && fase !== 'fim' && (
              <div className="bg-comandos">
                <button type="button" className="cas-pequeno" aria-pressed={sozinho} onClick={mudarSozinho}>{sozinho ? 'Marca sozinho' : 'Marco com o dedo'}</button>
                {correndo && <button type="button" className="bg-grito" data-pronta={porUma === 0 || undefined} disabled={!podeGritar} onClick={gritar}>{GRITO[premio]}</button>}
              </div>
            )}
            {mesa !== undefined && <PremiosDoBingo mesa={mesa} item={convite.premio?.nome} />}
          </aside>
          <footer className="cas-mesa">
            <p className="cas-saldo">
              {deGraca ? <strong>De graça</strong> : mestre !== undefined ? <strong>Sem fichas</strong> : <><Saldo valor={saldo} calmo={calmo} {...(contando ? { contagemMs: festa.contagemMs } : {})} /> {saldo === 1 ? 'ficha' : 'fichas'}</>}
            </p>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {!noBalcao && reconectando && aoReconectar !== undefined && <BotaoDeReconectar aoReconectar={aoReconectar} />}
            {convite.balcaoAqui && !semPreco && !reconectando && !(correndo && minhas !== undefined) && <button type="button" className={`cas-acao${semFichas ? ' forte' : ''}`} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
            {mestre?.cantar !== undefined && fase === 'cantando' && naFrente.length < NUMEROS && <BotaoDeCantar {...mestre} cantar={mestre.cantar} />}
            {contando && <button type="button" className="cas-acao" onClick={() => maoDaFesta.pular()}>Pular</button>}
          </footer>
          {festa !== null && meu !== undefined && forcaDaFesta > 0 && (
            <Festa
              medidas={MEDIDAS_DO_BINGO} festa={festa} premio={semPreco ? 0 : linhaEmFesta ? (meu.linha ?? 0) : doBingo + relampago} forcas={semPreco ? { ...forcas, fichas: 0 } : forcas} calmo={calmo} raiz={tela}
              titulo={GRITO[linhaEmFesta ? 'linha' : 'bingo']}
              {...(meu.levouOPremio === true && convite.premio !== undefined ? { item: convite.premio.nome } : {})}
            />
          )}
          {noBalcao && <Gaveta voltar="Voltar ao globo" aoFechar={() => setNoBalcao(false)}><FichasDaPeca cassino={cassino} conta={conta} acoes={acoes} reconectando={reconectando} aoReconectar={aoReconectar} som={som} /></Gaveta>}
        </div>
      )}
    </div>
  )
}
