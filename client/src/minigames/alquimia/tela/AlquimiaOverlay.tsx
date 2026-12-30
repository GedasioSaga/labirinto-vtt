import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type JSX, type PointerEvent as PointerDoReact } from 'react'
import { createPortal } from 'react-dom'
import { feitaDaMistura, paginaDaMistura, PREFIXO_DO_PERGAMINHO, type OQuePreparar } from '../../../regras/alquimia/bancadaLivre'
import { quantosNaMochila, receitasDaMesa } from '../../../regras/alquimia/preparo'
import { INGREDIENTES } from '../../../regras/alquimia/tabela'
import { estaCalado, usePreferenciaDoCanal, useSomStore } from '../../../stores/somStore'
import type { CarriedItem } from '../../../types/map'
import { textoDaRecusaDaAlquimia, type AlquimiaDoJogador } from '../../../player/estadoDaAlquimia'
import { ganhoDaMesa } from '../../danca/tela/audioDaDanca'
import { fundo, H, LUGARES, W } from '../arte'
import { abrirAudio, type AudioDaBancada } from './audio'
import { Caderno } from './Caderno'
import { MotorDaBancada, type MesaDaBancada } from './motor'
import { Bancada, Comeco, Etapas, frascosNaMochila, IconeDaPlanta, Livro, Mochila, Painel, Resultado } from './pecas'
import { gravarSom, lerSom } from './preferencias'
import { movimentoReduzido, ouvirMovimento } from '../../../lib/movimento'
import './alquimia.css'

/**
 * A MESA DE ALQUIMIA na tela do jogador (docs/design/alquimia/ENCAIXE.md): mochila, bancada e livro por cima do mapa. Porte do
 * protótipo que o dono jogou e aprovou (23/12/2026). O preparo roda aqui; a mochila só muda quando o mestre entrega o frasco.
 */

export interface AlquimiaOverlayProps {
  alquimia: AlquimiaDoJogador
  /** A mochila da ficha que está na mesa (`convite.tokenId`), como o mestre a mandou. */
  mochila: readonly CarriedItem[]
  aoPreparar(oQue: OQuePreparar): boolean
  aoTerminar(notas: readonly number[]): boolean
  aoFechar(): void
}

/** A demonstração e as etapas precisam destes fundos prontos, um de cada vez, para nenhuma engasgar ao abrir. */
const FUNDOS = ['moer', 'extrair', 'misturar'] as const
const FUNDOS_DA_LIVRE = [...FUNDOS, 'ferver', 'nascimento'] as const
const PRIMEIRO_FUNDO_MS = 250
const ENTRE_FUNDOS_MS = 160
/** Quanto a mão anda antes de o clique virar arrasto. */
const FOLGA_DO_CLIQUE_PX = 6
const MEIO_DO_FANTASMA = { x: 46, y: 52 }

export function AlquimiaOverlay(props: AlquimiaOverlayProps): JSX.Element {
  return createPortal(<TelaDaAlquimia key={props.alquimia.sessao} {...props} />, document.body)
}

/** Foco num controle: espaço e setas são dele, não da mão. */
const focoEmControle = (alvo: EventTarget | null): boolean => alvo instanceof Element && alvo.closest('button, input, .alq-folha') !== null

function TelaDaAlquimia({ alquimia, mochila, aoPreparar, aoTerminar, aoFechar }: AlquimiaOverlayProps): JSX.Element {
  const { convite } = alquimia
  const receitas = useMemo(() => receitasDaMesa(convite.receitas), [convite.receitas])
  /** Presente = a mesa Livre. */
  const { caderno } = convite
  const livre = caderno !== undefined
  const lugares = LUGARES[livre ? 'livre' : 'receitas']
  const mesa = useMemo<MesaDaBancada>(
    () => ({ livre, receitas, dificuldade: convite.dificuldade, tem: Object.fromEntries(INGREDIENTES.map(({ id }) => [id, quantosNaMochila(mochila, id)])) }),
    [livre, receitas, convite.dificuldade, mochila],
  )
  const prontos = useMemo(() => frascosNaMochila(receitas, mochila), [receitas, mochila])

  const [comSom, setComSom] = useState(lerSom)
  const { volume, mudo } = usePreferenciaDoCanal('efeitos')
  const somAtivo = comSom && !estaCalado({ volume, mudo })
  const ganho = somAtivo ? ganhoDaMesa({ volume, mudo }) : 0
  const audioRef = useRef<AudioDaBancada | null>(null)

  const pedidos = useRef({ aoPreparar, aoTerminar, aoFechar })
  pedidos.current = { aoPreparar, aoTerminar, aoFechar }
  const [motor] = useState(
    () =>
      new MotorDaBancada(mesa, {
        preparar: (oQue) => pedidos.current.aoPreparar(oQue),
        terminar: (notas) => pedidos.current.aoTerminar(notas),
        som: (tipo, seguidos) => audioRef.current?.som.evento(tipo, seguidos),
        estado: (etapa) => audioRef.current?.som.estado(etapa),
        cala: () => audioRef.current?.som.cala(),
      }),
  )
  const vista = useSyncExternalStore(motor.assinar, motor.ler)
  const { fase, pratos, plano } = vista
  // Na Livre, só o que ela tem: a mesa não conta que plantas existem. O que está no prato continua à vista mesmo depois de acabar.
  const plantas = useMemo(
    () => INGREDIENTES.filter(({ id }) => (livre ? (mesa.tem[id] ?? 0) > 0 || pratos.includes(id) : receitas.some((receita) => receita.ingredientes.includes(id)))),
    [livre, receitas, mesa, pratos],
  )
  const pergaminhos = useMemo(() => mochila.filter(({ itemId }) => itemId?.startsWith(PREFIXO_DO_PERGAMINHO) === true), [mochila])
  const mistura = plano?.pede !== null && plano?.pede !== undefined && 'mistura' in plano.pede ? plano.pede.mistura : null
  const conhecida = caderno === undefined || mistura === null ? null : paginaDaMistura(caderno, mistura)
  const feita = caderno === undefined || mistura === null ? null : feitaDaMistura(caderno, mistura)

  const telaRef = useRef<HTMLCanvasElement>(null)
  const palcoRef = useRef<HTMLDivElement>(null)
  const prepararRef = useRef<HTMLButtonElement>(null)

  // ─── O que chega do mestre ────────────────────────────────────────────────

  useLayoutEffect(() => motor.mudarMesa(mesa), [motor, mesa])
  const { preparo, frasco, recusa, quedas } = alquimia
  useEffect(() => {
    if (preparo !== undefined) motor.comecar(preparo.id, preparo)
  }, [motor, preparo])
  useEffect(() => {
    if (frasco !== undefined) motor.saiu(frasco)
  }, [motor, frasco])
  useEffect(() => {
    if (recusa === undefined) return
    const texto = textoDaRecusaDaAlquimia(recusa.motivo)
    if (recusa.motivo !== 'ficha_recusada' || !motor.naoGuardou(texto)) motor.volteiSemNada(texto)
  }, [motor, recusa])
  useEffect(() => {
    // Com o pedido ainda sem resposta, ele vai de novo sozinho (`conviteNaTela.ts`): a tela continua esperando.
    if (quedas > 0 && motor.ler().fase !== 'pedindo') motor.volteiSemNada('A conexão caiu. Nada foi gasto.')
  }, [motor, quedas])

  // ─── Som ──────────────────────────────────────────────────────────────────

  /** Só funciona de verdade dentro de um gesto (toque, tecla, clique). */
  const acordarSom = useCallback((): void => {
    if (ganho <= 0) return
    if (audioRef.current === null) audioRef.current = abrirAudio(ganho)
    else audioRef.current.retomar()
  }, [ganho])
  useEffect(() => audioRef.current?.definirGanho(ganho), [ganho])

  const alternarSom = (): void => {
    gravarSom(!somAtivo)
    setComSom(!somAtivo)
    if (somAtivo) return
    // Som da mesa calado: ligar aqui liga a mesa também, senão o botão mentiria.
    useSomStore.getState().fazerSoar(['efeitos'])
  }

  // ─── O relógio, o palco e a saída ─────────────────────────────────────────

  useEffect(() => {
    const c = telaRef.current?.getContext('2d') ?? null
    if (c === null) return
    let pedido = requestAnimationFrame(function quadro(agora) {
      pedido = requestAnimationFrame(quadro)
      motor.quadro(agora, c)
    })
    return () => cancelAnimationFrame(pedido)
  }, [motor])

  useLayoutEffect(() => {
    const tela = telaRef.current
    if (tela === null) return
    const medir = (): void => {
      const { width, height } = tela.getBoundingClientRect()
      if (width === 0) return
      const densidade = Math.min(2, window.devicePixelRatio || 1)
      tela.width = Math.round(width * densidade)
      tela.height = Math.round(height * densidade)
      motor.medir(tela.width / W)
    }
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const olheiro = new ResizeObserver(medir)
    olheiro.observe(tela)
    return () => olheiro.disconnect()
  }, [motor])

  useEffect(() => {
    const mudou = (): void => {
      motor.calmo = movimentoReduzido()
    }
    mudou()
    const pararDeOuvirOMovimento = ouvirMovimento(mudou)
    const fundos = (motor.livre ? FUNDOS_DA_LIVRE : FUNDOS).map((gesto, i) => window.setTimeout(() => fundo(gesto, motor.escalaDoFundo), PRIMEIRO_FUNDO_MS + i * ENTRE_FUNDOS_MS))
    return () => {
      pararDeOuvirOMovimento()
      fundos.forEach((relogio) => window.clearTimeout(relogio))
      motor.destruir()
      audioRef.current?.fechar()
      audioRef.current = null
    }
  }, [motor])

  // ─── Teclado e foco ───────────────────────────────────────────────────────

  useEffect(() => {
    const desceu = (e: KeyboardEvent): void => {
      // Tela modal: o mapa atrás não ouve as teclas (setas e WASD mexeriam a ficha).
      e.stopPropagation()
      if (e.ctrlKey || e.metaKey || e.altKey) return
      acordarSom()
      if (e.key === 'Escape') {
        e.preventDefault()
        if (!motor.escapa()) pedidos.current.aoFechar()
        return
      }
      if (!focoEmControle(e.target) && motor.teclaDesceu(e.key)) e.preventDefault()
    }
    const subiu = (e: KeyboardEvent): void => {
      e.stopPropagation()
      motor.teclaSubiu(e.key)
    }
    const solta = (): void => motor.solta()
    const perdeu = (): void => motor.perdeuOFoco()
    window.addEventListener('keydown', desceu, true)
    window.addEventListener('keyup', subiu, true)
    window.addEventListener('pointerup', solta)
    window.addEventListener('pointercancel', solta)
    window.addEventListener('blur', perdeu)
    return () => {
      window.removeEventListener('keydown', desceu, true)
      window.removeEventListener('keyup', subiu, true)
      window.removeEventListener('pointerup', solta)
      window.removeEventListener('pointercancel', solta)
      window.removeEventListener('blur', perdeu)
    }
  }, [motor, acordarSom])

  // Jogando, o foco é do palco (as teclas são da mão); na bancada, do "Preparar".
  useEffect(() => {
    if (fase === 'jogo') palcoRef.current?.focus({ preventScroll: true })
    if (fase === 'bancada') prepararRef.current?.focus({ preventScroll: true })
  }, [fase, vista.etapa])

  // ─── Ponteiro: a mão no preparo, e o arrasto da mochila ───────────────────

  const noPalco = (e: { clientX: number; clientY: number }): { x: number; y: number; dentro: boolean } | null => {
    const r = telaRef.current?.getBoundingClientRect()
    if (r === undefined || r.width === 0) return null
    const x = ((e.clientX - r.left) / r.width) * W
    const y = ((e.clientY - r.top) / r.height) * H
    return { x, y, dentro: x >= 0 && x <= W && y >= 0 && y <= H }
  }

  const apertar = (e: PointerDoReact<HTMLDivElement>): void => {
    const ponto = noPalco(e)
    // Quem não quer esperar o frasco encher clica na mesa.
    if (fase === 'nascendo') return motor.mostraONome()
    if (fase !== 'jogo' || e.button !== 0 || ponto === null || focoEmControle(e.target)) return
    e.preventDefault()
    motor.aperta({ x: ponto.x, y: ponto.y })
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  /** Onde ela nasce; daí em diante o ponteiro a leva direto, sem passar pelo React. */
  const [arrastada, setArrastada] = useState<{ id: string; transform: string } | null>(null)
  const [alvo, setAlvo] = useState<number | null>(null)
  const [solto, setSolto] = useState<number | null>(null)
  /** A planta da mochila embaixo do cursor ou do foco: na mesa Livre, a mesa diz para que ela serve. */
  const [olhada, setOlhada] = useState<string | null>(null)
  const fantasmaRef = useRef<HTMLDivElement>(null)
  /** O clique que o navegador manda ao soltar um arrasto não conta. */
  const veioDoArrasto = useRef(false)

  /** Da mochila para o prato, de um prato para outro, ou para fora da bancada. */
  const pegar = (e: PointerDoReact<HTMLElement>, id: string, doPrato: number | null): void => {
    if (e.button !== 0 || fase !== 'bancada' || (doPrato === null && (mesa.tem[id] ?? 0) === 0)) return
    const { clientX, clientY, pointerId } = e
    let andou = false
    const embaixoDe = (m: PointerEvent): string => `translate(${m.clientX - MEIO_DO_FANTASMA.x}px, ${m.clientY - MEIO_DO_FANTASMA.y}px)`
    const pratoEm = (m: PointerEvent): number | null => {
      const ponto = noPalco(m)
      if (ponto === null || !ponto.dentro) return null
      return lugares.pires.reduce((melhor, x, i) => (Math.abs(ponto.x - x) < Math.abs(ponto.x - lugares.pires[melhor]) ? i : melhor), 0)
    }
    const anda = (m: PointerEvent): void => {
      if (m.pointerId !== pointerId) return
      if (!andou) {
        if (Math.hypot(m.clientX - clientX, m.clientY - clientY) < FOLGA_DO_CLIQUE_PX) return
        andou = true
        motor.pegou()
        setArrastada({ id, transform: embaixoDe(m) })
      }
      if (fantasmaRef.current !== null) fantasmaRef.current.style.transform = embaixoDe(m)
      setAlvo(pratoEm(m))
    }
    const acabou = (m: PointerEvent): void => {
      if (m.pointerId !== pointerId) return
      window.removeEventListener('pointermove', anda)
      window.removeEventListener('pointerup', acabou)
      window.removeEventListener('pointercancel', acabou)
      if (!andou) return
      veioDoArrasto.current = true
      window.setTimeout(() => (veioDoArrasto.current = false), 0)
      setArrastada(null)
      setAlvo(null)
      const prato = m.type === 'pointerup' ? pratoEm(m) : null
      setSolto(prato)
      if (prato !== null) motor.poe(id, prato)
      else if (doPrato !== null && m.type === 'pointerup') motor.tira(id)
    }
    window.addEventListener('pointermove', anda)
    window.addEventListener('pointerup', acabou)
    window.addEventListener('pointercancel', acabou)
  }

  const escolher = (id: string): void => {
    if (veioDoArrasto.current) return
    setSolto(null)
    motor.alterna(id)
  }

  const jogando = fase === 'jogo'
  const ocupada = fase === 'pedindo' || fase === 'esperando'

  return (
    <div
      className="alquimia"
      role="dialog"
      aria-modal="true"
      aria-label={convite.npc}
      onPointerDownCapture={acordarSom}
      onPointerMove={(e) => {
        const ponto = noPalco(e)
        if (ponto !== null) motor.moveMao({ x: ponto.x, y: ponto.y })
      }}
    >
      <header className="alq-topo">
        <div className="alq-nome">
          <h1>{convite.npc}</h1>
          {convite.fala !== '' && <p>{convite.fala}</p>}
        </div>
        <button type="button" className="alq-botao" aria-pressed={somAtivo} onClick={alternarSom}>{somAtivo ? 'Som ligado' : 'Som mudo'}</button>
        <button type="button" className="alq-botao" onClick={aoFechar}>Fechar</button>
      </header>
      <main className="alq-mesa">
        <Mochila plantas={plantas} tem={mesa.tem} vista={vista} aoEscolher={escolher} aoPegar={(e, id) => pegar(e, id, null)} aoOlhar={setOlhada} />
        <section className="alq-centro" aria-label="Bancada">
          <div ref={palcoRef} className={jogando ? 'alq-palco jogando' : fase === 'nascendo' ? 'alq-palco nascendo' : 'alq-palco'} tabIndex={-1} onPointerDown={apertar}>
            <canvas ref={telaRef} aria-hidden="true" />
            {(fase === 'bancada' || fase === 'pedindo') && (
              <Bancada vista={vista} lugares={lugares} receitas={receitas} livre={livre ? { conhecida, feita, olhada, aoGesto: (id, gesto) => motor.escolheGesto(id, gesto) } : undefined} alvo={alvo} solto={solto} aoTirar={escolher} aoPegar={pegar} />
            )}
            {vista.comeco !== null && <Comeco {...vista.comeco} />}
            {vista.dica !== null && <p className="alq-dica" data-tom={vista.dica.perigo ? 'perigo' : ''}>{vista.dica.texto}</p>}
            {vista.legenda !== null && (
              <p key={vista.legenda.texto} className="alq-legenda" role="status" style={{ left: `${(vista.legenda.x / W) * 100}%`, top: `${(vista.legenda.y / H) * 100}%` }}>
                {vista.legenda.texto}
              </p>
            )}
            {vista.carimbo !== null && <div className="alq-carimbo" data-tom={vista.carimbo.tom}>{vista.carimbo.palavra}</div>}
            {vista.painel !== null && (
              <Painel painel={vista.painel}>
                {vista.painel.tipo === 'recusado' ? (
                  <button type="button" className="alq-botao forte" onClick={() => motor.segue()}>Tentar de novo</button>
                ) : vista.painel.tipo === 'falhou' ? (
                  <>
                    <button type="button" className="alq-botao forte" onClick={() => motor.tentarDeNovo()}>Tentar de novo</button>
                    <button type="button" className="alq-botao" onClick={() => motor.verComo()}>Ver como é</button>
                    <button type="button" className="alq-botao" onClick={() => motor.segue()}>Seguir assim</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="alq-botao forte" onClick={() => motor.agoraEu()}>Agora eu</button>
                    <button type="button" className="alq-botao" onClick={() => motor.verDeNovo()}>Ver de novo</button>
                  </>
                )}
              </Painel>
            )}
            {fase === 'resultado' && vista.resultado !== null && <Resultado resultado={vista.resultado} tem={mesa.tem} aoVoltar={() => motor.volta()} aoRepetir={() => motor.repete()} />}
          </div>
          <div className="alq-barra">
            <Etapas vista={vista} />
            <div className="alq-acoes">
              {fase === 'demo' && vista.painel === null && (
                <button type="button" className="alq-botao" onClick={() => motor.pula()}>{vista.demo?.temMais === true ? 'Pular esta etapa' : 'Pular'}</button>
              )}
              {(fase === 'bancada' || jogando) && <button type="button" className="alq-botao" onClick={() => motor.verComo()}>Ver como é</button>}
              {(jogando || fase === 'fim') && <button type="button" className="alq-botao" onClick={() => motor.larga()}>Largar o preparo (Esc)</button>}
              {(fase === 'bancada' || fase === 'pedindo') && (
                <button ref={prepararRef} type="button" className="alq-botao forte" disabled={plano === null || ocupada} onClick={() => motor.prepara()}>Preparar</button>
              )}
            </div>
          </div>
          <p className="alq-aviso" role="status" data-tom={vista.aviso.forte ? 'forte' : ''}>{vista.aviso.texto}</p>
        </section>
        {caderno === undefined
          ? <Livro receitas={receitas} prontos={prontos} tem={mesa.tem} aoEscolher={({ ingredientes }) => motor.poeNaMesa(ingredientes)} />
          : <Caderno caderno={caderno} tem={mesa.tem} pergaminhos={pergaminhos} aoEscolher={({ receita }) => motor.poeNaMesa(receita.map(({ id }) => id), receita)} />}
      </main>
      {arrastada !== null && <div ref={fantasmaRef} className="alq-fantasma" style={{ transform: arrastada.transform }}><IconeDaPlanta id={arrastada.id} direto /></div>}
    </div>
  )
}
