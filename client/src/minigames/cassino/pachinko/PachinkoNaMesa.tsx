import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent, type MouseEvent } from 'react'
import { useMovimentoReduzido } from '../../../fechaduras/useMovimentoReduzido'
import { textoDaRecusaDoCassino, type RecusaNaTela } from '../../../player/estadoDoCassino'
import { BOLAS_POR_APOSTA, FORCA_MAXIMA, type EventoDaMaquina } from '../../../regras/cassino/pachinko/maquina'
import { escolhasDoPachinko } from '../../../regras/cassino/pachinko/opcoes'
import { MULTIPLOS_DA_APOSTA, nomeDaPeca } from '../tipos'
import type { CassinoOverlayProps } from '../tela/CassinoOverlay'
import { Festa } from '../tela/Festa'
import { apostaVizinha, BotaoDeReconectar, Convite, EscolhaDaAposta, FichasDaPeca, focoEmControle, Gaveta, LE_O_RESULTADO_MS, numero, prenderOFoco, Saldo, Topo, useFocoNaTela } from '../tela/partesDaTela'
import { usePreferencia } from '../tela/preferencias'
import { festejando, forcasDaTela, useFestaEmCena } from '../tela/useFestaEmCena'
import { useSomDaPeca } from '../tela/useSomDaPeca'
import type { VistaDaCena } from './cena'
import { CorpoDoPachinko, estiloDoVidro, MEDIDAS_DO_PACHINKO, MesaDoConvite } from './CorpoDoPachinko'
import { limitarForca, Manopla } from './Manopla'
import { PremiosDoPachinko } from './PremiosDoPachinko'
import { useCenaDoPachinko } from './useCenaDoPachinko'
import './pachinko.css'

/**
 * O PACHINKO na tela do jogador (`docs/planos/cassino-2026-12-26.md`, K4): a manopla na mão dela, as bolas caindo entre os pregos, os
 * três números e a festa. A página roda a mesma física que o mestre e só escolhe a força. O saldo e tudo o que se lê aqui são os da
 * bola que já caiu nesta tela, e nunca a conta que o mestre já fez.
 */

const FORCA_DE_COMECO = 50
const PASSO_DA_SETA = { fino: 1, largo: 5 } as const

/** A força depois desta tecla. `undefined` = não é tecla de força. */
function forcaPelaTecla({ key, shiftKey }: Pick<KeyboardEvent, 'key' | 'shiftKey'>, forca: number): number | undefined {
  const passo = shiftKey ? PASSO_DA_SETA.largo : PASSO_DA_SETA.fino
  if (key === 'Home') return 0
  if (key === 'End') return FORCA_MAXIMA
  if (key === 'ArrowRight' || key === 'ArrowUp') return limitarForca(forca + passo)
  return key === 'ArrowLeft' || key === 'ArrowDown' ? limitarForca(forca - passo) : undefined
}

const DE_FABRICA = escolhasDoPachinko()
const ABERTURA = 'Hora da festa!'
const RENDEU = 'A festa rendeu'

const emFichas = (quintos: number): number => Math.floor(quintos / BOLAS_POR_APOSTA)
const fichas = (n: number): string => `${numero(n)} ${n === 1 ? 'ficha' : 'fichas'}`
const textoDaRecusa = (recusa: RecusaNaTela): string => (recusa.motivo === 'aposta' && recusa.reaberta !== true ? 'O mestre mudou a aposta desta máquina. Escolha de novo e lance. Nada foi gasto.' : textoDaRecusaDoCassino(recusa))
/** O que passa sozinho, ou com um passo dela: a festa não anda até lá. */
const A_FESTA_ESPERA: readonly RecusaNaTela['motivo'][] = ['pausa', 'longe']

/** O que acontece com as bolas dela se a tela sair da frente agora. */
function seSair({ festa, vazia }: VistaDaCena): string | undefined {
  if (festa !== null) return 'A festa continua de onde parou quando você voltar.'
  return vazia ? undefined : 'As bolas que ainda caíam valem do mesmo jeito.'
}

interface PlacaDaFesta {
  titulo: string
  premio: number
  item: boolean
}

export function PachinkoNaMesa({ cassino, acoes, reconectando = false, aoReconectar, emBatalha = false, raiz }: CassinoOverlayProps): JSX.Element {
  const { convite, conta, recusa, perguntando, pachinko } = cassino
  const { apostaMinima } = convite
  const calmo = useMovimentoReduzido()
  const [forca, setForca] = useState(FORCA_DE_COMECO)
  /** A manopla presa lança sozinha; na mão, só enquanto ela segura. */
  const [presa, setPresa] = useState(false)
  const [segurando, setSegurando] = useState(false)
  /** A aposta em vezes a mínima: se o mestre mudar a mínima, a ficha escolhida continua a mesma. */
  const [vezes, setVezes] = useState<number>(1)
  const [noBalcao, setNoBalcao] = useState(false)
  const [placa, setPlaca] = useState<PlacaDaFesta | null>(null)
  /** Já lançou uma vez: a dica de como se joga sai. */
  const [jaSabe, setJaSabe] = useState(false)
  /** A aposta que mudou já foi dita: some quando ela mexe na máquina. */
  const [leuAAposta, setLeuAAposta] = useState(apostaMinima)
  const [comSom, setComSom] = usePreferencia('som')
  const [comFesta, setComFesta] = usePreferencia('festa')

  const [recusaVista, setRecusaVista] = useState(recusa)
  if (recusaVista !== recusa) {
    setRecusaVista(recusa)
    if (recusa !== undefined) {
      setPresa(false)
      setSegurando(false)
    }
  }

  const som = useSomDaPeca(convite.som, comSom)
  const forcaDaFesta = comFesta ? convite.festa : 0
  const forcas = useMemo(() => forcasDaTela(forcaDaFesta, convite.partes, calmo), [calmo, convite.partes, forcaDaFesta])
  const [festa, maoDaFesta] = useFestaEmCena(forcas.contagem, som)
  const vezDaFesta = useRef(0)
  /** Quantos prêmios do Acervo as placas já contaram: ele chega com a festa, e se diz no fim dela. */
  const premiosDitos = useRef(pachinko?.premios ?? 0)

  const aoAcontecer = (evento: EventoDaMaquina): void => {
    if (evento.tipo === 'soltou') {
      if (!jaSabe) setJaSabe(true)
      if (festa?.fase === 'sobra') maoDaFesta.limpar()
    } else if (evento.tipo === 'festa') {
      setPlaca({ titulo: ABERTURA, premio: 0, item: false })
      maoDaFesta.comecar(++vezDaFesta.current, evento.festa === 'grande' ? 'otimo' : 'bom', true)
    } else if (evento.tipo === 'fim') {
      const premios = pachinko?.premios ?? 0
      setPlaca({ titulo: RENDEU, premio: emFichas(evento.ganhou), item: premios > premiosDitos.current })
      premiosDitos.current = premios
      if (evento.ganhou > 0) maoDaFesta.comecar(++vezDaFesta.current, evento.festa === 'grande' ? 'grande' : 'bom')
    } else if (evento.tipo === 'girou') {
      // Só sai a placa que já estava na tela: a festa pode acabar e o próximo giro começar no mesmo quadro.
      if (placa?.titulo === RENDEU && !festejando(festa)) setPlaca(null)
    }
  }

  const livre = !perguntando && !reconectando && !emBatalha && !noBalcao
  const querLancar = livre && (presa || segurando)
  const escolhida = vezes * apostaMinima
  const { vista, viva } = useCenaDoPachinko({ pachinko, recusa, forca: querLancar ? forca : null, valor: escolhida, segura: perguntando || noBalcao, calmo, som, acoes, aoAcontecer })
  // Com bola na mesa a aposta é a dela: só com a mesa vazia se troca.
  const valor = vista.vazia ? escolhida : vista.valor
  const semFichas = vista.quintos < valor
  const lancando = querLancar && !semFichas
  /** Nada no ar, e as fichas não pagam a próxima bola: não há o que lançar. */
  const naoDa = vista.pronta && semFichas && (vista.vazia || vista.soAFesta)
  /** Nem baixando a aposta. Na festa ela não se troca: vale a da bola que a abriu. */
  const acabou = naoDa && (!vista.vazia || vista.quintos < apostaMinima)

  const { tela, trazerOFoco } = useFocoNaTela(raiz)
  // O botão que tinha o foco saiu da tela (aceitou o convite, fechou as fichas): sem isto a barra de espaço não chega aqui.
  useEffect(() => {
    if (document.activeElement === document.body) trazerOFoco()
  }, [noBalcao, perguntando, trazerOFoco])

  const mexer = (): void => setLeuAAposta(apostaMinima)
  const prender = (): void => {
    if (!livre || !vista.pronta || (!presa && naoDa)) return
    mexer()
    som()?.dente()
    setPresa(!presa)
  }
  const mudarForca = (nova: number): void => {
    // A catraca da mola: um dente a cada cinco pontos.
    if (Math.floor(nova / 5) !== Math.floor(forca / 5)) som()?.dente()
    setForca(nova)
  }
  const mudarAposta = (para: number | undefined): void => {
    if (!vista.vazia || para === undefined) return
    mexer()
    setVezes(para)
    som()?.ficha()
  }

  const teclar = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (noBalcao) setNoBalcao(false)
      else fechar()
      return
    }
    if (e.key === 'Tab') {
      prenderOFoco(e)
      return
    }
    if (perguntando || noBalcao || focoEmControle(e.target)) return
    const nova = forcaPelaTecla(e, forca)
    if (nova !== undefined) {
      e.preventDefault()
      mudarForca(nova)
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) prender()
    } else if (e.key === '+' || e.key === '-') {
      mudarAposta(apostaVizinha(vezes, e.key === '+' ? 1 : -1))
    }
  }
  /** Clicou com o mouse: o foco volta para a tela, e a barra de espaço lança. Pelo Tab, ele fica no botão. */
  const devolverOFoco = (e: MouseEvent<HTMLDivElement>): void => {
    if (e.detail > 0 && e.target instanceof Element && e.target.closest('.cas-aposta, .cas-topo, .pk-prender') !== null) trazerOFoco()
  }

  const fechar = (): void => {
    const deixou = perguntando ? undefined : seSair(vista)
    acoes.fecharCassino(deixou === undefined ? undefined : `Você saiu do pachinko. ${deixou}`)
  }

  const recado = reconectando
    ? 'A conexão caiu. A máquina espera como está, e suas fichas estão guardadas.'
    : recusa !== undefined && !lancando
      ? `${textoDaRecusa(recusa)}${vista.festa !== null && A_FESTA_ESPERA.includes(recusa.motivo) ? ' A festa espera por você.' : ''}`
      : vista.esperando
        ? 'Esperando o mestre.'
        : leuAAposta !== apostaMinima
          ? `O mestre mudou a aposta desta máquina: agora começa em ${numero(apostaMinima)}.`
          : vista.festa !== null
            ? !naoDa
              ? 'Acerte o portão aberto, embaixo da mesa.'
              : convite.balcaoAqui
                ? 'Faltam fichas para mais uma bola. Pegue fichas: a festa espera por você.'
                : 'Faltam fichas para mais uma bola. A festa espera enquanto você vai ao balcão desta sala.'
            : placa?.titulo === RENDEU && !festejando(festa)
              ? placa.premio === 0 ? 'A festa acabou, e nenhuma bola entrou no portão.' : `A festa rendeu ${fichas(placa.premio)}.`
              : acabou
                ? convite.balcaoAqui ? 'Suas fichas acabaram.' : 'Suas fichas acabaram. O balcão de fichas fica nesta sala.'
                : naoDa
                  ? 'Faltam fichas para esta aposta. Baixe a aposta.'
                  : !jaSabe && vista.pronta && !lancando
                    ? 'Segure a manopla para lançar, e arraste para mudar a força.'
                    : ''

  // A batalha começou: a manopla solta, ela vê as bolas mais um instante, e a máquina sai da frente. O mestre conta o que faltou cair.
  const sair = useRef<() => void>(() => undefined)
  useLayoutEffect(() => {
    sair.current = () => acoes.fecharCassino(perguntando ? 'A batalha começou. O convite do mestre fica para depois.' : `A batalha começou, e você saiu do pachinko. ${seSair(vista) ?? 'Suas fichas estão guardadas.'}`)
  })
  useEffect(() => {
    if (!emBatalha) return undefined
    setPresa(false)
    setSegurando(false)
    maoDaFesta.pular()
    const saida = setTimeout(() => sair.current(), perguntando ? 0 : LE_O_RESULTADO_MS)
    return () => clearTimeout(saida)
  }, [emBatalha, maoDaFesta, perguntando])

  const balcao = <FichasDaPeca cassino={cassino} conta={conta} acoes={acoes} reconectando={reconectando} aoReconectar={aoReconectar} som={som} />
  const daPlaca = festejando(festa) ? festa.tamanho : null
  const acesa = forcas.luzes === 0 ? 'nada' : (daPlaca ?? (vista.festa === null ? 'nada' : 'bom'))
  const saldo = emFichas(vista.quintos)

  return (
    <div className="cassino pk" ref={tela} role="dialog" aria-modal={raiz === undefined} aria-label={convite.npc} tabIndex={-1} onKeyDown={teclar} onClick={devolverOFoco}>
      <Topo convite={convite} aoSair={fechar} preferencias={{ comSom, setComSom, comFesta, setComFesta }} />
      {perguntando ? (
        <Convite convite={convite} conta={conta} acoes={acoes} titulo="O mestre chamou você para jogar" nome={nomeDaPeca(convite)} entrar="Jogar">
          <div className="cas-maquina">
            <CorpoDoPachinko folga={DE_FABRICA.folga}>
              <MesaDoConvite />
              <Manopla forca={forca} lancando={false} desligada aoMudar={setForca} aoSegurar={setSegurando} />
            </CorpoDoPachinko>
          </div>
        </Convite>
      ) : (
        <div className="cas-sala">
          <div className="cas-palco">
            <div className="cas-maquina" data-correndo={!vista.vazia || undefined} data-calmo={calmo || undefined} data-festa={acesa} style={{ '--luzes': forcas.luzes } as CSSProperties}>
              <div className="cas-raios" />
              <CorpoDoPachinko folga={vista.regras.folga} semNome={daPlaca !== null && daPlaca !== 'bom'}>
                <canvas ref={viva} className="pk-mesa" style={estiloDoVidro} aria-hidden="true" />
                <Manopla forca={forca} lancando={lancando} desligada={!livre || !vista.pronta} aoMudar={mudarForca} aoSegurar={(segura) => { if (segura) { mexer(); trazerOFoco() } setSegurando(segura) }} />
              </CorpoDoPachinko>
              <div className="cas-acesa" />
            </div>
            {emBatalha && <p className="cas-aviso" role="alert">A batalha começou. A máquina já sai da frente.</p>}
          </div>
          <PremiosDoPachinko vista={vista} aposta={valor} {...(convite.premio === undefined ? {} : { premio: convite.premio.nome })} />
          <footer className="cas-mesa">
            <p className="cas-saldo">
              {vista.pronta ? <Saldo valor={saldo} calmo={calmo} /> : <strong>…</strong>} {saldo === 1 ? 'ficha' : 'fichas'}
              <span className="pk-bolas">{vista.pronta ? `dá para ${numero(Math.floor(vista.quintos / valor))} ${Math.floor(vista.quintos / valor) === 1 ? 'bola' : 'bolas'}` : ''}</span>
            </p>
            <EscolhaDaAposta vezes={MULTIPLOS_DA_APOSTA.find((n) => n * apostaMinima === valor) ?? vezes} apostaMinima={apostaMinima} travada={!vista.vazia || !livre} aoMudar={mudarAposta}>{vista.vazia ? `por ${BOLAS_POR_APOSTA} bolas` : 'troca com a mesa vazia'}</EscolhaDaAposta>
            <p className="cas-recado" role="status" aria-live="polite">{recado}</p>
            {!noBalcao && reconectando && aoReconectar !== undefined && <BotaoDeReconectar aoReconectar={aoReconectar} />}
            {convite.balcaoAqui && !reconectando && (vista.vazia || vista.soAFesta) && !lancando && <button type="button" className={`cas-acao${acabou ? ' forte' : ''}`} onClick={() => setNoBalcao(true)}>{conta.modo === 'moedas' ? 'Trocar fichas' : 'Pegar fichas'}</button>}
            {festa?.fase === 'contando' && <button type="button" className="cas-acao" onClick={() => maoDaFesta.pular()}>Pular</button>}
            <button type="button" className={`cas-acao pk-prender${naoDa ? '' : ' forte'}`} disabled={!livre || !vista.pronta || (!presa && naoDa)} onClick={prender}>{presa ? 'Soltar a manopla' : 'Prender a manopla'}</button>
          </footer>
          {festa !== null && placa !== null && forcaDaFesta > 0 && (
            <Festa medidas={MEDIDAS_DO_PACHINKO} festa={festa} premio={placa.premio} titulo={placa.titulo} forcas={forcas} calmo={calmo} raiz={tela} {...(placa.item && convite.premio !== undefined ? { item: convite.premio.nome } : {})} />
          )}
          {noBalcao && <Gaveta voltar="Voltar à máquina" aoFechar={() => setNoBalcao(false)}>{balcao}</Gaveta>}
        </div>
      )}
    </div>
  )
}
