/**
 * A BALANÇA NO QUADRO (25/12/2026): a base fixa do estúdio (`BaseDaBalanca`) e,
 * por cima, os dois pratos, o travessão, a alavanca, as peças, o quadro das
 * pesagens e o cofrinho, que abre quando a conta fecha.
 *
 * Os gestos: clicar numa peça da bandeja a põe no prato mais vazio, e clicar
 * nela no prato a traz de volta; arrastar põe onde soltar; com o foco nela, 1 e
 * 2 são os pratos, 0 a bandeja e 3 a tampa do cofrinho. As setas andam pelas
 * peças. "Pesar" solta o travessão, e mexer num prato o prende de novo.
 *
 * Quem decide é o host: a peça vai na hora para onde a mão a pôs
 * (`aCaminho`) e, se o host não aceitar, volta. Sem `onPrato` (o editor e a
 * miniatura), tudo é só para ver.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ToqueDoReact, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { BalancaNaVista, LugarNaBalanca, PesagemFeita } from '../tipos'
import { noQuadro } from '../olhares/geometria'
import { NOME_DA_PECA, pedidoDaBalanca, porQueRecomecou } from './balanca'
import {
  ALAVANCA,
  BOTAO_DE_APONTAR,
  BOTAO_PESAR,
  caixaDaCarga,
  caixaDoPrato,
  descidaDoPrato,
  EIXO,
  emCqw,
  graus,
  LADO_DA_PECA,
  lugarNoPonto,
  noQuadroPeloCanto,
  PARTES_DA_BALANCA,
  pousos,
  QUADRO_DAS_CONTAS,
  VAO_DO_COFRE,
  type PousoDaPeca,
} from './geometria'
import { urlDaBalanca, useImagensDaBalanca } from './imagens'
import { tocarSomDaBalanca } from './somDaBalanca'
import './balanca.css'

/** O desfecho espera o travessão parar e a tampa do cofrinho correr. */
export const DURACAO_DO_COFRINHO_MS = 1750

export function BaseDaBalanca({ balanca }: { balanca: BalancaNaVista }) {
  return (
    <div className="qpz__arte">
      <img src={urlDaBalanca(balanca.material, 'base')} alt="" draggable={false} />
    </div>
  )
}

export interface PropsDoPainelDaBalanca {
  balanca: BalancaNaVista
  resolvido: boolean
  eu?: string
  /** Ausente = só para ver (o editor e a miniatura). */
  onPrato?: (peca: number, lugar: LugarNaBalanca) => void
  onPesar?: () => void
  onAcusar?: () => void
  /** Onde a tela do jogador pendura o teclado do painel; ausente = as peças ouvem elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
}

/** Quanto a mão anda antes de o clique virar arrasto. */
const FOLGA_DO_CLIQUE_PX = 6
/** Sem resposta do host neste tempo, a peça volta para onde ele diz que ela está. */
const ESPERA_DO_HOST_MS = 1500

const ONDE: Readonly<Record<LugarNaBalanca, string>> = { mesa: 'na bandeja', esquerda: 'no prato da esquerda', direita: 'no prato da direita', apontada: 'na tampa do cofre' }
const QUANTO = ['', 'pouco', 'bastante', 'muito'] as const

function podemReceber(balanca: Pick<BalancaNaVista, 'modo' | 'doisPratos'>): readonly LugarNaBalanca[] {
  if (balanca.modo === 'falsa') return ['mesa', 'esquerda', 'direita', 'apontada']
  return balanca.doisPratos === true ? ['mesa', 'esquerda', 'direita'] : ['mesa', 'direita']
}

/** Para onde o clique leva a peça: da bandeja para o prato mais vazio, do prato de volta (com pesos dos dois lados, passa pelo outro prato antes). */
function paraOndeVai(balanca: BalancaNaVista, lugares: readonly LugarNaBalanca[], peca: number): LugarNaBalanca {
  const quantas = (lugar: LugarNaBalanca) => lugares.filter((onde) => onde === lugar).length
  const lugar = lugares[peca]
  if (balanca.modo === 'falsa') return lugar === 'mesa' ? (quantas('direita') < quantas('esquerda') ? 'direita' : 'esquerda') : 'mesa'
  if (lugar === 'mesa') return 'direita'
  return lugar === 'direita' && balanca.doisPratos === true ? 'esquerda' : 'mesa'
}

function nomeDaPeca(balanca: BalancaNaVista, peca: number): string {
  return balanca.modo === 'falsa' ? `${NOME_DA_PECA[balanca.material].uma} ${peca + 1}` : `Peso de ${balanca.pesos?.[peca] ?? 0}`
}

/** O que está escrito de um lado da pesagem: os números das peças, ou a soma dos pesos. */
function ladoDaNota(balanca: BalancaNaVista, lado: 'esquerda' | 'direita', nota: PesagemFeita): string {
  if (balanca.modo === 'falsa') return nota[lado].map((i) => i + 1).join(' ')
  const pesos = nota[lado].map((i) => String(balanca.pesos?.[i] ?? 0))
  return lado === 'esquerda' ? ['Carga', ...pesos].join(' + ') : pesos.join(' + ') || 'nada'
}

function oQueDeu(balanca: BalancaNaVista, desce: number): string {
  if (desce === 0) return 'ficaram iguais'
  if (balanca.modo === 'falsa') return desce < 0 ? 'a esquerda desceu' : 'a direita desceu'
  return `${desce < 0 ? 'faltou' : 'passou'} ${QUANTO[Math.abs(desce)] ?? ''}`.trim()
}

function QuadroDasContas({ balanca }: { balanca: BalancaNaVista }) {
  const { notas, limite, feitas } = balanca
  const fim = useRef<HTMLOListElement>(null)
  const quantas = notas?.length ?? 0
  const recomecou = porQueRecomecou(balanca.ultima)
  useEffect(() => {
    // A pesagem nova fica à vista mesmo com o quadro cheio.
    if (fim.current !== null) fim.current.scrollTop = fim.current.scrollHeight
  }, [quantas])
  return (
    <section className="qpz-ba__contas" style={noQuadro(QUADRO_DAS_CONTAS)} aria-label="Quadro das pesagens">
      <p className="qpz-ba__pedido">{pedidoDaBalanca(balanca)}</p>
      <p className="qpz-ba__quantas">{limite === 0 ? `Pesagens: ${feitas}` : `Pesagens: ${feitas} de ${limite}`}</p>
      {recomecou !== null ? (
        <p className="qpz-ba__recomecou">{recomecou} A conta recomeçou do zero.</p>
      ) : notas === undefined ? (
        <p className="qpz-ba__vazio">Ninguém anota aqui: guardem de cabeça.</p>
      ) : notas.length === 0 ? (
        <p className="qpz-ba__vazio">Cada pesagem fica escrita neste quadro.</p>
      ) : (
        <ol className="qpz-ba__notas" ref={fim} data-modo={balanca.modo}>
          {notas.map((nota, i) => (
            <li key={`${feitas}-${i}`} aria-label={`${ladoDaNota(balanca, 'esquerda', nota)} contra ${ladoDaNota(balanca, 'direita', nota)}: ${oQueDeu(balanca, nota.desce)}`}>
              <span className={classes('qpz-ba__lado', nota.desce <= 0 && 'is-embaixo')}>{ladoDaNota(balanca, 'esquerda', nota)}</span>
              <span className="qpz-ba__risco" data-desce={Math.sign(nota.desce)} aria-hidden="true" />
              <span className={classes('qpz-ba__lado', nota.desce >= 0 && 'is-embaixo')}>{ladoDaNota(balanca, 'direita', nota)}</span>
              {balanca.modo === 'equilibrar' && <em>{oQueDeu(balanca, nota.desce)}</em>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const pousoEmCss = ({ x, y, escala }: PousoDaPeca): string => `translate(${emCqw(x - LADO_DA_PECA / 2)}, ${emCqw(y - LADO_DA_PECA / 2)}) scale(${escala.toFixed(3)})`

interface NaMao {
  peca: number
  /** Da ponta do dedo ao meio da peça, em px do quadro. */
  dx: number
  dy: number
  xIni: number
  yIni: number
  arrastando: boolean
}

export function PainelDaBalanca({ balanca, resolvido, eu, onPrato, onPesar, onAcusar, teclado }: PropsDoPainelDaBalanca) {
  const { material, modo, lugares: doHost, solta, desce, ultima, feitas } = balanca
  const { pronto, demora } = useImagensDaBalanca(material, modo)
  const interativo = onPrato !== undefined && !resolvido
  const podem = podemReceber(balanca)

  // ---------------------------------------------------------------- a peça vai na hora; o host confirma
  const [aCaminho, setACaminho] = useState<ReadonlyMap<number, LugarNaBalanca>>(new Map())
  const [vistos, setVistos] = useState(doHost)
  if (vistos !== doHost) {
    setVistos(doHost)
    if (aCaminho.size > 0) setACaminho(new Map([...aCaminho].filter(([peca, lugar]) => doHost[peca] !== undefined && doHost[peca] !== lugar)))
  }
  useEffect(() => {
    if (aCaminho.size === 0) return
    const volta = window.setTimeout(() => setACaminho(new Map()), ESPERA_DO_HOST_MS)
    return () => window.clearTimeout(volta)
  }, [aCaminho])
  const lugares = useMemo(() => doHost.map((lugar, i) => aCaminho.get(i) ?? lugar), [doHost, aCaminho])
  const onde = useMemo(() => pousos(lugares, modo === 'equilibrar'), [lugares, modo])

  const mandar = (peca: number, lugar: LugarNaBalanca) => {
    if (!interativo || onPrato === undefined || !podem.includes(lugar) || lugares[peca] === lugar) return
    setACaminho((antes) => {
      const agora = new Map(antes)
      // Só uma é apontada por vez: a que estava na tampa volta junto.
      if (lugar === 'apontada') lugares.forEach((antiga, i) => antiga === 'apontada' && agora.set(i, 'mesa'))
      return agora.set(peca, lugar)
    })
    tocarSomDaBalanca('poe', material)
    onPrato(peca, lugar)
  }

  // ---------------------------------------------------------------- o som do que voltou do host
  const chaveDoFeito = ultima === null ? '' : `${ultima.fez}|${feitas}|${ultima.por}|${solta ? 1 : 0}`
  const feitoAntes = useRef(chaveDoFeito)
  useLayoutEffect(() => {
    const antes = feitoAntes.current
    feitoAntes.current = chaveDoFeito
    if (onPrato === undefined || antes === chaveDoFeito || ultima === null) return
    if (ultima.fez === 'apontouErrada') tocarSomDaBalanca('errada', material)
    else if (resolvido) {
      if (ultima.fez === 'igualou') tocarSomDaBalanca('pesa', material)
      tocarSomDaBalanca('acerto', material)
    } else if (solta) {
      tocarSomDaBalanca('pesa', material)
      if (desce === 0) tocarSomDaBalanca('igual', material)
      if (ultima.fez === 'acabaram') tocarSomDaBalanca('errada', material)
    }
    // `chaveDoFeito` resume o que voltou: a mesma vista repetida pela rede não toca de novo.
  }, [chaveDoFeito, resolvido, material, onPrato])

  // ---------------------------------------------------------------- arrastar
  const painel = useRef<HTMLDivElement>(null)
  const mao = useRef<NaMao | null>(null)
  const soltouAgora = useRef(false)
  const [naMao, setNaMao] = useState<number | null>(null)
  const [alvo, setAlvo] = useState<LugarNaBalanca | null>(null)
  const noPainel = (evento: { clientX: number; clientY: number }) => {
    const caixa = painel.current?.getBoundingClientRect()
    return caixa === undefined || caixa.width === 0 ? { x: 0, y: 0 } : { x: ((evento.clientX - caixa.left) / caixa.width) * 1600, y: ((evento.clientY - caixa.top) / caixa.height) * 1000 }
  }
  const pegar = (evento: ToqueDoReact<HTMLButtonElement>, peca: number) => {
    soltouAgora.current = false
    if (!interativo || evento.button !== 0 || mao.current !== null) return
    const caixa = evento.currentTarget.getBoundingClientRect()
    const meio = noPainel({ clientX: caixa.left + caixa.width / 2, clientY: caixa.top + caixa.height / 2 })
    const dedo = noPainel(evento)
    mao.current = { peca, dx: meio.x - dedo.x, dy: meio.y - dedo.y, xIni: evento.clientX, yIni: evento.clientY, arrastando: false }
    evento.currentTarget.setPointerCapture(evento.pointerId)
  }
  const mover = (evento: ToqueDoReact<HTMLButtonElement>) => {
    const agora = mao.current
    if (agora === null) return
    if (!agora.arrastando) {
      if (Math.hypot(evento.clientX - agora.xIni, evento.clientY - agora.yIni) < FOLGA_DO_CLIQUE_PX) return
      agora.arrastando = true
      setNaMao(agora.peca)
    }
    const dedo = noPainel(evento)
    // Direto no elemento: a mão anda a cada quadro, e o painel não precisa desenhar de novo por isso.
    evento.currentTarget.style.transform = pousoEmCss({ x: dedo.x + agora.dx, y: dedo.y + agora.dy, escala: 1.06 })
    setAlvo(lugarNoPonto(dedo.x, dedo.y, podem))
  }
  const largar = (evento: ToqueDoReact<HTMLButtonElement>, valeu: boolean) => {
    const agora = mao.current
    mao.current = null
    if (agora === null || !agora.arrastando) return
    soltouAgora.current = true
    evento.currentTarget.style.transform = pousoEmCss(onde[agora.peca])
    setNaMao(null)
    setAlvo(null)
    const dedo = noPainel(evento)
    const lugar = valeu ? lugarNoPonto(dedo.x, dedo.y, podem) : null
    if (lugar !== null) mandar(agora.peca, lugar)
  }

  // ---------------------------------------------------------------- o teclado: uma parada de Tab só para as peças
  const [focada, setFocada] = useState(0)
  const naTab = Math.min(focada, lugares.length - 1)
  const tecla = (evento: globalThis.KeyboardEvent): boolean => {
    const daPeca = evento.target instanceof HTMLElement ? evento.target.closest<HTMLElement>('.qpz-ba__peca') : null
    if (daPeca === null || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const de = Number(daPeca.dataset.peca)
    const lugar = { 0: 'mesa', 1: 'esquerda', 2: 'direita', 3: 'apontada', Backspace: 'mesa', Delete: 'mesa' }[evento.key] as LugarNaBalanca | undefined
    if (lugar !== undefined) {
      evento.preventDefault()
      mandar(de, lugar)
      return true
    }
    const para = { ArrowRight: de + 1, ArrowDown: de + 1, ArrowLeft: de - 1, ArrowUp: de - 1, Home: 0, End: lugares.length - 1 }[evento.key]
    if (para === undefined) return false
    evento.preventDefault()
    if (para < 0 || para >= lugares.length) return true
    setFocada(para)
    painel.current?.querySelector<HTMLButtonElement>(`[data-peca="${para}"]`)?.focus()
    return true
  }
  const teclaAgora = useRef(tecla)
  useEffect(() => {
    teclaAgora.current = tecla
  })
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  if (!pronto) {
    return (
      <div className="qpz-ba" data-material={material}>
        <p className="qpz-ba__carregando" role="status">
          {demora ? 'Montando a balança. As imagens estão demorando a chegar.' : 'Montando a balança'}
        </p>
      </div>
    )
  }

  const angulo = graus(desce)
  const descida = { esquerda: descidaDoPrato('esquerda', angulo), direita: descidaDoPrato('direita', angulo) }
  const andar = (lado: 'esquerda' | 'direita'): CSSProperties => ({ translate: `${emCqw(descida[lado].x)} ${emCqw(descida[lado].y)}` })
  const apontada = lugares.indexOf('apontada')
  const peca = NOME_DA_PECA[material]
  const maiorPeso = Math.max(1, ...(balanca.pesos ?? []))
  const quem = ultima === null || ultima.por === '' || ultima.por === eu ? 'Você' : ultima.por
  const relato =
    onPrato === undefined || ultima === null
      ? ''
      : ultima.fez === 'apontouErrada'
        ? `${quem} apontou ${peca.artigo} errad${peca.artigo}. As pesagens recomeçam.`
        : ultima.fez === 'apontouCerta'
          ? `${quem} achou ${peca.artigo} ${peca.falsa}.`
          : ultima.fez === 'acabaram'
            ? // A nota da última saiu do quadro: mexido um prato, só o travessão solto ainda diria o que deu.
              `${solta ? `${quem} pesou: ${oQueDeu(balanca, desce)}. ` : ''}Acabaram as pesagens, e a conta recomeça.`
            : `${quem} pesou: ${oQueDeu(balanca, solta ? desce : (balanca.notas?.at(-1)?.desce ?? 0))}.`

  return (
    <div ref={painel} className={classes('qpz-ba', solta && 'is-solta', solta && desce === 0 && 'is-igual', resolvido && 'is-resolvido', !interativo && 'is-parada')} data-material={material} data-modo={modo} role="group" aria-label={modo === 'falsa' ? 'Balança: ache a peça falsa' : 'Balança: iguale a carga'}>
      {(['esquerda', 'direita'] as const).map((lado) => (
        <div key={lado} className={classes('qpz-ba__prato', alvo === lado && 'is-alvo')} data-lado={lado} style={{ ...noQuadro(caixaDoPrato(lado)), ...andar(lado) }}>
          <img src={urlDaBalanca(material, 'prato')} alt="" draggable={false} />
        </div>
      ))}
      {modo === 'equilibrar' && (
        <div className="qpz-ba__carga" data-lado="esquerda" style={{ ...noQuadro(caixaDaCarga()), ...andar('esquerda') }}>
          <img src={urlDaBalanca(material, 'carga')} alt="" draggable={false} />
          <span aria-label={balanca.carga === undefined ? 'A carga, sem o peso escrito' : `A carga pesa ${balanca.carga}`}>{balanca.carga ?? '?'}</span>
        </div>
      )}
      <img className="qpz-ba__travessao" src={urlDaBalanca(material, 'travessao')} alt="" draggable={false} style={{ ...noQuadroPeloCanto(PARTES_DA_BALANCA.travessao, EIXO), rotate: `${angulo}deg` }} />
      <img className="qpz-ba__alavanca" src={urlDaBalanca(material, 'alavanca')} alt="" draggable={false} style={noQuadroPeloCanto(PARTES_DA_BALANCA.alavanca, ALAVANCA)} />

      <QuadroDasContas balanca={balanca} />

      <div className={classes('qpz-ba__cofre', alvo === 'apontada' && 'is-alvo')} style={noQuadro(VAO_DO_COFRE)}>
        <img
          src={urlDaBalanca(material, 'tampa')}
          alt=""
          draggable={false}
          style={{
            left: `${((PARTES_DA_BALANCA.tampa.x - (VAO_DO_COFRE.x - VAO_DO_COFRE.largura / 2)) / VAO_DO_COFRE.largura) * 100}%`,
            top: `${((PARTES_DA_BALANCA.tampa.y - (VAO_DO_COFRE.y - VAO_DO_COFRE.altura / 2)) / VAO_DO_COFRE.altura) * 100}%`,
            width: `${(PARTES_DA_BALANCA.tampa.largura / VAO_DO_COFRE.largura) * 100}%`,
            height: `${(PARTES_DA_BALANCA.tampa.altura / VAO_DO_COFRE.altura) * 100}%`,
          }}
        />
      </div>
      <img className="qpz-ba__luz-do-fim" src={urlDaBalanca(material, 'luz')} alt="" draggable={false} aria-hidden="true" />

      <div role="group" aria-label={modo === 'falsa' ? `${lugares.length} peças` : `${lugares.length} pesos`}>
        {lugares.map((lugar, i) => {
          const noPrato = lugar === 'esquerda' || lugar === 'direita'
          return (
            <button
              key={i}
              type="button"
              className={classes('qpz-ba__peca', naMao === i && 'is-na-mao', noPrato && 'is-no-prato')}
              data-peca={i}
              data-lugar={lugar}
              style={{ transform: pousoEmCss(onde[i]), ...(noPrato && naMao !== i ? andar(lugar) : {}), '--ba-porte': modo === 'falsa' ? 1 : (0.74 + 0.26 * ((balanca.pesos?.[i] ?? 1) / maiorPeso)).toFixed(3) } as CSSProperties}
              tabIndex={onPrato !== undefined && i === naTab ? 0 : -1}
              aria-label={`${nomeDaPeca(balanca, i)}, ${ONDE[lugar]}`}
              aria-disabled={!interativo || undefined}
              onClick={() => {
                // O clique que o navegador manda depois de um arrasto não é um clique.
                if (soltouAgora.current) soltouAgora.current = false
                else mandar(i, paraOndeVai(balanca, lugares, i))
              }}
              onPointerDown={(evento) => pegar(evento, i)}
              onPointerMove={mover}
              onPointerUp={(evento) => largar(evento, true)}
              onPointerCancel={(evento) => largar(evento, false)}
              onKeyDown={teclado === undefined ? (evento) => void tecla(evento.nativeEvent) : undefined}
              onFocus={() => setFocada(i)}
            >
              <img src={urlDaBalanca(material, modo === 'falsa' ? 'peca' : 'peso')} alt="" draggable={false} />
              <span aria-hidden="true">{modo === 'falsa' ? i + 1 : balanca.pesos?.[i]}</span>
            </button>
          )
        })}
      </div>

      <button type="button" className="qpz-ba__botao" style={noQuadro(BOTAO_PESAR)} aria-disabled={!interativo || solta || undefined} onClick={() => interativo && !solta && onPesar?.()}>
        Pesar
      </button>
      {modo === 'falsa' ? (
        <button type="button" className="qpz-ba__botao" style={noQuadro(BOTAO_DE_APONTAR)} aria-disabled={!interativo || apontada === -1 || undefined} onClick={() => interativo && apontada !== -1 && onAcusar?.()}>
          {resolvido ? 'Aberto' : apontada === -1 ? `Ponha ${peca.artigo} ${peca.falsa} aqui` : `É ${peca.artigo} ${apontada + 1}`}
        </button>
      ) : (
        <p className="qpz-ba__plaqueta" style={noQuadro(BOTAO_DE_APONTAR)}>
          {resolvido ? 'Aberto' : 'Abre com os pratos iguais'}
        </p>
      )}
      <p className="qpz-ba__relato" aria-live="polite">
        {relato}
      </p>
    </div>
  )
}
