/**
 * A CAIXA DE MÚSICA NO QUADRO DO PUZZLE (29/11): a base (a mesa, a tampa com a
 * folha, a caixa e o tambor, `BaseDaCaixaDeMusica`) e o que se mexe
 * (`PainelDaCaixaDeMusica`): os furos do tambor, as notas da partitura, as
 * lâminas do pente, a manivela, a gaveta secreta e a coluna dos controles.
 *
 * Pôr e tirar pinos: tocar no furo (ao soltar, como todo botão) ou arrastar por
 * vários furos, que ficam todos como o primeiro ficou; pelo teclado, as setas
 * andam pelo tambor e Espaço ou Enter põe ou tira. Pelo fio vai só o pino
 * (casa e lado, absoluto); a tela mostra na hora e o host confirma pela vista.
 *
 * A manivela gira o tambor: os pinos passam pelo pente da esquerda, cada lâmina
 * tocada vibra e soa (agendada passo a passo, para parar no meio). "Ouvir a
 * partitura" toca a melodia da tampa e acende cada nota. Quando a melodia
 * bate, o tambor dá a volta sozinho, a gaveta secreta abre e o trinco soa. Com
 * movimento reduzido, nada gira nem vibra: a coluna lida e a lâmina acendem.
 * Sem `onPino` (o editor, a miniatura), tudo é só para ver.
 *
 * Como nas outras mecânicas, o último furo de cada outra pessoa fica marcado
 * com o nome dela (a vista leva `ultimas`), e o leitor de tela diz quem mexeu.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes, movimentoReduzido } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { CaixaDeMusicaNaVista } from '../tipos'
import { ALTURA_DO_QUADRO, LARGURA_DO_QUADRO, PAINEL, degrauNaPauta, geometriaDaCaixa, linhaDaNota, urlDaCaixaDeMusica, type GeometriaDaCaixa, type Retangulo } from './arte'
import { melodiaEmNotas, notasPorPasso } from './caixaDeMusica'
import { NOTAS_DA_ESCALA, PAUSA, SEGUNDOS_POR_PASSO } from './musica'
import { tocarPasso, tocarPino, tocarTrinco } from './somDaCaixaDeMusica'
import './caixaDeMusica.css'

/** A previsão do pino cai se o host não chegar nela neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 1600
/** O som de cada passo sai agendado um pouco antes da hora: um quadro atrasado não atrasa a nota. */
const ANTECIPACAO_MS = 120
/** A melodia certa começa a tocar sozinha um instante depois do último pino. */
export const ATRASO_DA_VOLTA_FINAL_MS = 320
/** O pino desenhado em relação à casa (o furo é menor). */
const PINO_NA_CASA = 0.46
const FURO_NA_CASA = 0.2
const PASSO_MS = SEGUNDOS_POR_PASSO * 1000

type Toque = 'volta' | 'partitura'

function pct(valor: number): string {
  return `${(valor * 100).toFixed(3)}%`
}
function noQuadro(r: Retangulo): CSSProperties {
  return { left: pct(r.x / LARGURA_DO_QUADRO), top: pct(r.y / ALTURA_DO_QUADRO), width: pct(r.largura / LARGURA_DO_QUADRO), height: pct(r.altura / ALTURA_DO_QUADRO) }
}

/** Quanto dura uma volta inteira desta caixa (a tela do jogador espera isto antes do cartão do desfecho). */
export function duracaoDaVoltaMs(caixa: Pick<CaixaDeMusicaNaVista, 'passos'>): number {
  return caixa.passos * PASSO_MS
}

/** A base da caixa: a arte do quadro, por baixo da camada. */
export function BaseDaCaixaDeMusica({ caixa }: { caixa: CaixaDeMusicaNaVista }) {
  return (
    <div className="qpz__arte qpz-cm-base">
      <img src={urlDaCaixaDeMusica(caixa.material, caixa.passos, NOTAS_DA_ESCALA[caixa.escala].length, caixa.partitura !== null)} alt="" draggable={false} />
    </div>
  )
}

export interface PropsDaCaixaDeMusica {
  caixa: CaixaDeMusicaNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor e a miniatura). */
  onPino?: (casa: number, ligado: boolean) => void
  /** A miniatura de Meus puzzles: sem a manivela, sem o leitor de tela. */
  miniatura?: boolean
  /** Onde a tela do jogador pendura o teclado do tambor; ausente = o tambor ouve as teclas ele mesmo. */
  teclado?: RefObject<TecladoDoControle | null>
  /** O nome de quem joga nesta tela: o último furo dele não leva nome (só o dos outros). */
  eu?: string
}

export function PainelDaCaixaDeMusica({ caixa, resolvido, onPino, miniatura = false, teclado, eu }: PropsDaCaixaDeMusica) {
  const interativo = onPino !== undefined && !resolvido
  const notas = NOTAS_DA_ESCALA[caixa.escala]
  const g = geometriaDaCaixa(caixa.passos, notas.length)
  const total = caixa.passos * notas.length

  // ------------------------------------------------------------ os pinos: os da vista, com o que este jogador acabou de mexer por cima
  const [pendentes, setPendentes] = useState<ReadonlyMap<number, boolean>>(() => new Map())
  const daVista = useMemo(() => new Set(caixa.pinos), [caixa.pinos])
  const mostrados = new Set(daVista)
  for (const [casa, ligado] of pendentes) {
    if (ligado) mostrados.add(casa)
    else mostrados.delete(casa)
  }
  const mostradosAgora = useRef(mostrados)
  mostradosAgora.current = mostrados

  // A vista chegou: o que ela já confirma sai da previsão; um pino que mudou sem ser daqui (outro jogador) faz o tique e o leitor diz quem foi.
  const vistaAnterior = useRef(daVista)
  const enviados = useRef(new Map<number, boolean>())
  const ultimasAgora = useRef(caixa.ultimas)
  ultimasAgora.current = caixa.ultimas
  useEffect(() => {
    const antes = vistaAnterior.current
    vistaAnterior.current = daVista
    if (antes === daVista) return
    const mudou = [...daVista].find((casa) => !antes.has(casa)) ?? [...antes].find((casa) => !daVista.has(casa))
    if (mudou !== undefined && enviados.current.get(mudou) !== daVista.has(mudou)) {
      const ligado = daVista.has(mudou)
      tocarPino(ligado)
      const quem = ultimasAgora.current.at(-1)
      if (quem !== undefined && quem.peca === mudou && quem.por !== '' && quem.por !== eu) {
        setAviso(`${quem.por} ${ligado ? 'pôs um pino' : 'tirou um pino'}: passo ${Math.floor(mudou / notas.length) + 1}, ${notas[mudou % notas.length]?.falado ?? ''}.`)
      }
    }
    for (const casa of [...enviados.current.keys()]) if (daVista.has(casa) === enviados.current.get(casa)) enviados.current.delete(casa)
    setPendentes((agora) => {
      const restam = new Map([...agora].filter(([casa, ligado]) => daVista.has(casa) !== ligado))
      return restam.size === agora.size ? agora : restam
    })
  }, [daVista])
  useEffect(() => {
    if (pendentes.size === 0) return
    const espera = window.setTimeout(() => {
      enviados.current.clear()
      setPendentes(new Map())
    }, ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [pendentes])

  const [aviso, setAviso] = useState('')
  const parar = useRef<() => void>(() => undefined)

  function mexer(casa: number, ligado: boolean): void {
    if (onPino === undefined || resolvido || mostradosAgora.current.has(casa) === ligado) return
    parar.current()
    enviados.current.set(casa, ligado)
    setPendentes((agora) => new Map(agora).set(casa, ligado))
    mostradosAgora.current = new Set(mostradosAgora.current)
    if (ligado) mostradosAgora.current.add(casa)
    else mostradosAgora.current.delete(casa)
    tocarPino(ligado)
    const passo = Math.floor(casa / notas.length)
    setAviso(`${ligado ? 'Pino posto' : 'Pino tirado'}: passo ${passo + 1}, ${notas[casa % notas.length]?.falado ?? ''}.`)
    onPino(casa, ligado)
  }

  // ------------------------------------------------------------ a volta do tambor e a partitura tocando
  const raiz = useRef<HTMLDivElement>(null)
  const faixa = useRef<HTMLDivElement>(null)
  const braco = useRef<SVGGElement>(null)
  const leitura = useRef<HTMLSpanElement>(null)
  const laminas = useRef<(SVGGElement | null)[]>([])
  const brilhos = useRef<(SVGCircleElement | null)[]>([])
  const [tocando, setTocando] = useState<Toque | null>(null)
  const [destravada, setDestravada] = useState(resolvido)

  function marcarPasso(tipo: Toque, passo: number, tocadas: readonly number[], reduzido: boolean): void {
    for (const nota of tocadas) {
      const lamina = laminas.current[nota]
      if (lamina === null || lamina === undefined) continue
      // A lâmina tocada vibra (ou só acende, com movimento reduzido).
      if (reduzido) lamina.animate([{ opacity: 1 }, { opacity: 0.45 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' })
      else lamina.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(3px)' }, { transform: 'translateY(-1.5px)' }, { transform: 'translateY(0)' }], { duration: 280, easing: 'ease-out' })
    }
    if (tipo === 'partitura') {
      brilhos.current[passo]?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 560, easing: 'ease-out' })
      return
    }
    const coluna = leitura.current
    if (reduzido && coluna !== null) {
      coluna.style.left = pct(passo / caixa.passos)
      coluna.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: PASSO_MS, easing: 'ease-out' })
    }
  }

  function comecar(tipo: Toque, aoFim?: () => void): void {
    parar.current()
    const reduzido = movimentoReduzido()
    const tocadas: number[][] = tipo === 'volta' ? notasPorPasso([...mostradosAgora.current], { passos: caixa.passos, notas: notas.length }) : (caixa.partitura ?? []).map((nota) => (nota === PAUSA ? [] : [nota]))
    const passos = caixa.passos
    const duracao = passos * PASSO_MS
    // O passo `k` chega ao pente meio passo depois de sair da borda (a volta termina alinhada como começou).
    const hora = (k: number) => (k + 0.5) * PASSO_MS
    const animacoes: Animation[] = []
    if (tipo === 'volta' && !reduzido) {
      const tira = faixa.current?.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(-50%, 0, 0)' }], { duration: duracao, easing: 'linear' })
      const gira = braco.current?.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${(passos / 4) * 360}deg)` }], { duration: duracao, easing: 'linear' })
      if (tira !== undefined) animacoes.push(tira)
      if (gira !== undefined) animacoes.push(gira)
    }
    const inicio = performance.now()
    let agendado = -1
    let marcado = -1
    let quadro = 0
    const terminar = (): void => {
      cancelAnimationFrame(quadro)
      for (const animacao of animacoes) animacao.cancel()
      parar.current = () => undefined
      setTocando(null)
    }
    const passar = (agora: number): void => {
      const t = agora - inicio
      while (agendado + 1 < passos && hora(agendado + 1) <= t + ANTECIPACAO_MS) {
        agendado += 1
        tocarPasso(tocadas[agendado] ?? [], caixa.escala, (hora(agendado) - t) / 1000)
      }
      while (marcado + 1 < passos && hora(marcado + 1) <= t) {
        marcado += 1
        marcarPasso(tipo, marcado, tocadas[marcado] ?? [], reduzido)
      }
      if (t >= duracao) {
        terminar()
        aoFim?.()
        return
      }
      quadro = requestAnimationFrame(passar)
    }
    quadro = requestAnimationFrame(passar)
    parar.current = terminar
    setTocando(tipo)
  }
  useEffect(() => () => parar.current(), [])

  // Resolveu agora (não ao abrir uma caixa já resolvida): o tambor dá a volta com a melodia certa, e no fim a gaveta abre.
  const resolvidoVisto = useRef(resolvido)
  const comecarAgora = useRef(comecar)
  comecarAgora.current = comecar
  useEffect(() => {
    if (resolvido === resolvidoVisto.current) return
    resolvidoVisto.current = resolvido
    if (!resolvido) {
      setDestravada(false)
      return
    }
    const espera = window.setTimeout(
      () =>
        comecarAgora.current('volta', () => {
          setDestravada(true)
          tocarTrinco()
          setAviso('A melodia bateu: a gaveta secreta da caixa abriu.')
        }),
      ATRASO_DA_VOLTA_FINAL_MS,
    )
    return () => window.clearTimeout(espera)
  }, [resolvido])

  // ------------------------------------------------------------ o teclado: setas andam pelo tambor (Espaço e Enter são do próprio botão)
  const [foco, setFoco] = useState(0)
  const tambor = useRef<HTMLDivElement>(null)
  const tecla = (evento: KeyboardEvent): boolean => {
    if (!interativo || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const alvo = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-casa]') : null
    if (alvo === null || tambor.current === null || !tambor.current.contains(alvo)) return false
    const casa = Number(alvo.dataset.casa)
    const passo = Math.floor(casa / notas.length)
    const nota = casa % notas.length
    const destino: Partial<Record<string, number>> = {
      ArrowRight: passo < caixa.passos - 1 ? casa + notas.length : casa,
      ArrowLeft: passo > 0 ? casa - notas.length : casa,
      ArrowUp: nota < notas.length - 1 ? casa + 1 : casa,
      ArrowDown: nota > 0 ? casa - 1 : casa,
      Home: nota,
      End: (caixa.passos - 1) * notas.length + nota,
    }
    const nova = destino[evento.key]
    if (nova === undefined) return false
    evento.preventDefault()
    setFoco(nova)
    tambor.current.querySelector<HTMLElement>(`[data-casa="${nova}"]`)?.focus()
    return true
  }
  const teclaAgora = useRef(tecla)
  teclaAgora.current = tecla
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  // ------------------------------------------------------------ o arrasto: marca vários furos como o primeiro ficou
  const pintura = useRef<{ id: number; origem: number; ligado: boolean; ativa: boolean; vistas: Set<number> } | null>(null)
  const ignorarClique = useRef(false)
  function casaSob(evento: EventoDePonteiro): number | null {
    const sob = document.elementFromPoint(evento.clientX, evento.clientY)?.closest<HTMLElement>('[data-casa]')
    return sob === null || sob === undefined || tambor.current === null || !tambor.current.contains(sob) ? null : Number(sob.dataset.casa)
  }
  function apertar(evento: EventoDePonteiro<HTMLDivElement>): void {
    if (!interativo || pintura.current !== null || evento.button !== 0) return
    const casa = casaSob(evento)
    if (casa === null) return
    pintura.current = { id: evento.pointerId, origem: casa, ligado: !mostradosAgora.current.has(casa), ativa: false, vistas: new Set([casa]) }
  }
  function mover(evento: EventoDePonteiro<HTMLDivElement>): void {
    const p = pintura.current
    if (p === null || p.id !== evento.pointerId) return
    const casa = casaSob(evento)
    if (casa === null || p.vistas.has(casa)) return
    if (!p.ativa) {
      p.ativa = true
      mexer(p.origem, p.ligado)
    }
    p.vistas.add(casa)
    mexer(casa, p.ligado)
  }
  function soltar(evento: EventoDePonteiro<HTMLDivElement>): void {
    const p = pintura.current
    if (p === null || p.id !== evento.pointerId) return
    pintura.current = null
    // O arrasto já marcou tudo: o clique que o navegador manda depois não desfaz o primeiro furo.
    if (p.ativa) {
      ignorarClique.current = true
      window.setTimeout(() => {
        ignorarClique.current = false
      }, 0)
    }
  }
  function clicar(casa: number): void {
    if (ignorarClique.current) {
      ignorarClique.current = false
      return
    }
    setFoco(casa)
    mexer(casa, !mostradosAgora.current.has(casa))
  }

  // ------------------------------------------------------------ o desenho
  const t = g.tambor
  const largura = { coluna: g.coluna / t.largura, linha: g.linha / t.altura }
  const lado = Math.min(g.coluna, g.linha)
  // O pino e o furo em relação à casa (a casa da faixa e o botão têm a mesma forma); os riscos dos passos, pela faixa (duas voltas).
  const medidas = { '--cm-pino': pct((lado * PINO_NA_CASA) / g.coluna), '--cm-furo': pct((lado * FURO_NA_CASA) / g.coluna), '--cm-colunas': String(2 * caixa.passos) } as CSSProperties
  const casas = Array.from({ length: total }, (_, casa) => casa)
  const girando = tocando === 'volta'
  const postos = mostrados.size
  // O último furo de cada outra pessoa, com o nome (some na volta, que corre a tira por baixo).
  const deOutros = onPino === undefined || resolvido || girando ? [] : caixa.ultimas.filter((ultima) => ultima.por !== '' && ultima.por !== eu && ultima.peca < total)
  const quemMexeu = new Map(deOutros.map((ultima) => [ultima.peca, ultima.por]))
  const movimentos = `${caixa.movimentos} ${caixa.movimentos === 1 ? 'movimento' : 'movimentos'}`

  return (
    <div ref={raiz} className={classes('qpz-cm', resolvido && 'is-resolvido', destravada && 'is-destravada', girando && 'is-girando', !interativo && 'is-parado')} data-material={caixa.material}>
      {caixa.partitura !== null ? <Partitura caixa={caixa} g={g} brilhos={brilhos} /> : !miniatura && <p className="qpz-cm__sem-partitura" style={noQuadro(g.folha)}>A partitura não está na tampa.</p>}

      <Mecanismo caixa={caixa} g={g} laminas={laminas} braco={braco} />

      <div
        ref={tambor}
        className="qpz-cm__tambor"
        style={{ ...noQuadro(t), ...medidas }}
        role="group"
        aria-label={`Tambor de ${caixa.passos} passos e ${notas.length} lâminas: ${postos} ${postos === 1 ? 'pino' : 'pinos'}`}
        onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLDivElement>) => void tecla(evento.nativeEvent) : undefined}
        onPointerDown={apertar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
      >
        {/* A superfície do tambor (os riscos dos passos, os furos e os pinos), duas vezes: na volta ela corre para o pente e emenda. */}
        <div ref={faixa} className="qpz-cm__faixa" aria-hidden="true">
          {[0, 1].flatMap((copia) =>
            casas.map((casa) => {
              const passo = Math.floor(casa / notas.length)
              const lugar: CSSProperties = { left: pct((copia + passo * largura.coluna) / 2), top: pct(linhaDaNota(casa % notas.length, notas.length) * largura.linha), width: pct(largura.coluna / 2), height: pct(largura.linha) }
              return <span key={`${copia}-${casa}`} className="qpz-cm__furo-desenho" style={lugar} data-ligado={mostrados.has(casa) || undefined} />
            }),
          )}
        </div>
        <span className="qpz-cm__curva" aria-hidden="true" />
        <span ref={leitura} className="qpz-cm__leitura" style={{ width: pct(largura.coluna) }} aria-hidden="true" />
        {interativo &&
          casas.map((casa) => {
            const passo = Math.floor(casa / notas.length)
            const nota = casa % notas.length
            const lugar: CSSProperties = { left: pct(passo * largura.coluna), top: pct(linhaDaNota(nota, notas.length) * largura.linha), width: pct(largura.coluna), height: pct(largura.linha) }
            return (
              <button
                key={casa}
                type="button"
                className="qpz-cm__furo"
                style={lugar}
                data-casa={casa}
                data-quem={quemMexeu.has(casa) || undefined}
                tabIndex={casa === foco ? 0 : -1}
                aria-pressed={mostrados.has(casa)}
                aria-label={`Passo ${passo + 1}, ${notas[nota]?.falado ?? ''}${quemMexeu.has(casa) ? `, ${quemMexeu.get(casa) ?? ''} mexeu aqui` : ''}`}
                onFocus={() => setFoco(casa)}
                onClick={() => clicar(casa)}
              />
            )
          })}
        {deOutros.map((ultima) => {
          const passo = Math.floor(ultima.peca / notas.length)
          const lugar: CSSProperties = { left: pct((passo + 0.5) * largura.coluna), top: pct(linhaDaNota(ultima.peca % notas.length, notas.length) * largura.linha) }
          return (
            <span key={`quem-${ultima.por}`} className="qpz-cm__quem" style={lugar} aria-hidden="true">
              {ultima.por}
            </span>
          )
        })}
      </div>

      {!miniatura && (
        <button
          type="button"
          className="qpz-cm__manivela"
          style={noQuadro({ x: g.manivela.x - 34, y: g.manivela.y - 44, largura: 104, altura: 140 })}
          aria-label={girando ? 'Parar a manivela' : 'Girar a manivela'}
          tabIndex={onPino === undefined ? 0 : -1}
          aria-hidden={onPino === undefined ? undefined : true}
          onClick={() => (girando ? parar.current() : comecar('volta'))}
        />
      )}

      {onPino !== undefined && (
        <div className="qpz-cm__painel" style={{ left: pct(PAINEL.x / LARGURA_DO_QUADRO), top: pct(PAINEL.y / ALTURA_DO_QUADRO), width: pct(PAINEL.largura / LARGURA_DO_QUADRO) }}>
          <p className="qpz-cm__titulo">{resolvido ? (destravada ? 'A gaveta secreta abriu.' : 'A melodia bateu.') : 'Caixa de música'}</p>
          <button type="button" className="qpz-cm__botao qpz-cm__botao--manivela" aria-pressed={girando} onClick={() => (girando ? parar.current() : comecar('volta'))}>
            {girando ? 'Parar' : 'Girar a manivela'}
          </button>
          {caixa.partitura !== null && (
            <button type="button" className="qpz-cm__botao" aria-pressed={tocando === 'partitura'} onClick={() => (tocando === 'partitura' ? parar.current() : comecar('partitura'))}>
              {tocando === 'partitura' ? 'Parar' : 'Ouvir a partitura'}
            </button>
          )}
          <p className="qpz-cm__contas">
            {movimentos}, {postos} {postos === 1 ? 'pino' : 'pinos'} no tambor
          </p>
          {interativo && <p className="qpz-cm__dica">Toque num furo para pôr ou tirar o pino; arraste para marcar vários. As setas andam pelo tambor.</p>}
        </div>
      )}
      {!miniatura && (
        <span className="qpz-cm__leitor" aria-live="polite">
          {aviso}
        </span>
      )}
    </div>
  )
}

/** A partitura presa na tampa: a pauta, as notas (uma por passo, em cima da coluna do tambor) e, se o mestre deixa, os nomes. */
function Partitura({ caixa, g, brilhos }: { caixa: CaixaDeMusicaNaVista; g: GeometriaDaCaixa; brilhos: RefObject<(SVGCircleElement | null)[]> }) {
  const partitura = caixa.partitura ?? []
  const { y, espaco } = g.pauta
  const base = y + 4 * espaco
  const x0 = g.folha.x + 22
  const x1 = g.folha.x + g.folha.largura - 22
  const meio = y + 2 * espaco
  const yDo = (degrau: number) => base - ((degrau - 2) * espaco) / 2
  const xDo = (passo: number) => g.tambor.x + (passo + 0.5) * g.coluna
  return (
    <svg className="qpz-cm__pauta" viewBox={`0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}`} preserveAspectRatio="none" role="img" aria-label={`Partitura: ${melodiaEmNotas(partitura, caixa.escala)}`}>
      {[0, 1, 2, 3, 4].map((linha) => (
        <line key={linha} x1={x0} x2={x1} y1={y + linha * espaco} y2={y + linha * espaco} className="qpz-cm__linha-da-pauta" />
      ))}
      <line x1={x0} x2={x0} y1={y} y2={base} className="qpz-cm__barra" />
      {Array.from({ length: Math.floor((caixa.passos - 1) / 4) }, (_, i) => g.tambor.x + (i + 1) * 4 * g.coluna).map((x) => (
        <line key={x} x1={x} x2={x} y1={y} y2={base} className="qpz-cm__barra" />
      ))}
      <line x1={x1 - 9} x2={x1 - 9} y1={y} y2={base} className="qpz-cm__barra" />
      <rect x={x1 - 5} y={y} width={5} height={4 * espaco} className="qpz-cm__barra-final" />
      {partitura.map((nota, passo) => {
        const x = xDo(passo)
        if (nota === PAUSA) {
          return <path key={passo} className="qpz-cm__pausa" d={`M${x - 3} ${meio - 24} l9 10 q-7 6 -2 13 l7 9 q-9 -3 -10 4 q-1 6 5 10 q-12 -2 -10 -11 q1 -6 8 -6 l-8 -10 q6 -7 1 -13 z`} />
        }
        const degrau = degrauNaPauta(nota, caixa.escala)
        const yNota = yDo(degrau)
        const acima = degrau < 6
        return (
          <g key={passo}>
            <circle ref={(el) => void (brilhos.current[passo] = el)} cx={x} cy={yNota} r={20} className="qpz-cm__brilho-da-nota" />
            {degrau === 0 && <line x1={x - 17} x2={x + 17} y1={base + espaco} y2={base + espaco} className="qpz-cm__linha-da-pauta" />}
            <ellipse cx={x} cy={yNota} rx={10} ry={7.2} transform={`rotate(-20 ${x} ${yNota})`} className="qpz-cm__cabeca" />
            <line x1={acima ? x + 9 : x - 9} x2={acima ? x + 9 : x - 9} y1={yNota + (acima ? -2 : 2)} y2={yNota + (acima ? -3.1 * espaco : 3.1 * espaco)} className="qpz-cm__haste" />
            {caixa.nomesDasNotas && (
              <text x={x} y={base + 2.95 * espaco} className="qpz-cm__nome-na-pauta">
                {NOTAS_DA_ESCALA[caixa.escala][nota]?.curto ?? ''}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** O pente (as lâminas e, se o mestre deixa, os nomes no bloco), a manivela e a frente da gaveta secreta. */
function Mecanismo({ caixa, g, laminas, braco }: { caixa: CaixaDeMusicaNaVista; g: GeometriaDaCaixa; laminas: RefObject<(SVGGElement | null)[]>; braco: RefObject<SVGGElement | null> }) {
  const notas = NOTAS_DA_ESCALA[caixa.escala]
  const alturaDaLamina = Math.min(15, g.linha * 0.3)
  const { manivela, gaveta } = g
  const madeira = caixa.material === 'ebano' ? ['#3a302b', '#120e0c'] : ['#80522e', '#4a2e19']
  return (
    <svg className="qpz-cm__cena" viewBox={`0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="cmx-lamina" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e4e8ec" />
          <stop offset="0.5" stopColor="#9aa2aa" />
          <stop offset="1" stopColor="#5e656c" />
        </linearGradient>
        <linearGradient id="cmx-gaveta" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={madeira[0]} />
          <stop offset="1" stopColor={madeira[1]} />
        </linearGradient>
        <radialGradient id="cmx-luz" cx="50%" cy="0%" r="80%">
          <stop offset="0" stopColor="#ffe3a0" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffb648" stopOpacity="0" />
        </radialGradient>
      </defs>
      {notas.map((nota, i) => {
        const y = g.tambor.y + (linhaDaNota(i, notas.length) + 0.5) * g.linha
        return (
          <g key={i} ref={(el) => void (laminas.current[i] = el)} className="qpz-cm__lamina">
            <rect x={g.pente.x + g.pente.largura - 4} y={y - alturaDaLamina / 2} width={g.tambor.x - (g.pente.x + g.pente.largura) + 7} height={alturaDaLamina} rx={alturaDaLamina / 2} fill="url(#cmx-lamina)" />
            {caixa.nomesDasNotas && (
              <text x={g.pente.x + g.pente.largura / 2} y={y} dy="0.36em" className="qpz-cm__nome-no-pente" style={{ fontSize: Math.min(20, g.linha * 0.36) }}>
                {nota.curto}
              </text>
            )}
          </g>
        )
      })}
      <g ref={braco} className="qpz-cm__braco" style={{ transformOrigin: `${manivela.x + 4}px ${manivela.y}px` }}>
        <rect x={manivela.x - 3} y={manivela.y - 6} width={14} height={manivela.braco + 6} rx={6} fill="#c9a052" stroke="#5e4318" strokeWidth={1.5} />
        <circle cx={manivela.x + 4} cy={manivela.y + manivela.braco} r={14} fill="#5a3820" stroke="#2a180b" strokeWidth={2} />
        <circle cx={manivela.x + 4} cy={manivela.y} r={9} fill="#f2d48a" stroke="#6d4d1e" strokeWidth={2} />
      </g>
      <rect x={gaveta.x} y={gaveta.y} width={gaveta.largura} height={gaveta.altura} className="qpz-cm__vao" fill="url(#cmx-luz)" />
      <g className="qpz-cm__gaveta">
        <rect x={gaveta.x} y={gaveta.y} width={gaveta.largura} height={gaveta.altura} rx={4} fill="url(#cmx-gaveta)" stroke="rgba(0,0,0,0.5)" strokeWidth={2} />
        <rect x={gaveta.x + 10} y={gaveta.y + 8} width={gaveta.largura - 20} height={gaveta.altura - 16} rx={3} fill="none" stroke="#c9a052" strokeOpacity={0.5} strokeWidth={1.5} />
        <circle cx={gaveta.x + gaveta.largura / 2} cy={gaveta.y + gaveta.altura / 2} r={8} fill="#f2d48a" stroke="#6d4d1e" strokeWidth={2} />
      </g>
    </svg>
  )
}
