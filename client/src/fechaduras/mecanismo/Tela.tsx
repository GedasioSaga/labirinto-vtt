import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro } from 'react'
import { useMaoDaDemonstracao } from '../demonstracao/useMaoDaDemonstracao'
import type { PropsDaTela } from '../tipos'
import { amostrarGiro, DURACAO_DO_GIRO, relacoesDoGiro } from './giro'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import { acionar, colocar, estadoInicial, gerarMecanismo, NOME_DO_TAMANHO, porAPeca, RAIO, tirar, tirarAPeca, type EstadoDoMecanismo, type Resultado, type Tamanho } from './logica'
import { maoDoMecanismo } from './mao'
import { CURSO_DO_FERROLHO, IconeDaEngrenagem, medidasDaPlaca, Placa, pontoDoEixo, U } from './Placa'
import { somDoResultado, tocarSomDoMecanismo } from './sons'
import './mecanismo.css'

/**
 * A TELA DO MECANISMO (porta de ferro; PLANO das fechaduras, tipo 2). O
 * jogador arrasta engrenagens da bandeja para os eixos (ou toca a engrenagem
 * e depois o eixo; no teclado, Enter e Enter) e puxa a alavanca: a manivela
 * gira e a placa mostra até onde a força chegou. Tudo girando junto e a trava
 * no sentido da seta: o ferrolho corre e a porta abre. Nada quebra: errar só
 * conta. A peça que falta (opção da porta) tem o encaixe tracejado e vem da
 * mochila; o host confere se a ficha tem.
 */

const MOVER_PARA_ARRASTAR_PX = 5
/** Quanto tempo a batida fica marcada. */
const BATE_MS = 380
/** Depois de travar ou girar solto, a alavanca volta e as engrenagens voltam ao repouso. */
const VOLTA_MS = 280
/** Movimento reduzido: sem giro, o resultado aparece parado e a porta abre depois disto. */
const ESPERA_REDUZIDO_MS = 450
/** Distância (em unidades da placa) em que o arrasto "pega" o eixo mais perto. */
const RAIO_DO_ALVO = 0.48

type Tom = 'neutro' | 'ruim' | 'bom'
interface Mensagem {
  texto: string
  tom: Tom
}

const AJUDA = 'Arraste as engrenagens até a força da manivela chegar à trava, depois puxe a alavanca.'

const PlacaParada = memo(Placa)

function nomeDaEngrenagem(t: Tamanho): string {
  return `Engrenagem ${NOME_DO_TAMANHO[t]}`
}

function textoDoResultado(r: Resultado, sentido: 1 | -1, peca: string | undefined): Mensagem {
  if (r.tipo === 'abriu') return { texto: 'Tudo girou junto: a trava soltou.', tom: 'bom' }
  if (r.tipo === 'falta_peca') return { texto: `Montou, mas não gira: falta ${peca ?? 'uma peça'}.`, tom: 'ruim' }
  if (r.tipo === 'contramao') return { texto: `A trava girou ao contrário e travou. Ela solta girando no sentido ${sentido === 1 ? 'horário' : 'anti-horário'}.`, tom: 'ruim' }
  return { texto: 'Girou solto: a força não chega à trava.', tom: 'ruim' }
}

export default function TelaDeMecanismo({ fechadura, semente, reduzido, aoTerminar, temAPeca, demonstracao = false }: PropsDaTela) {
  const m = useMemo(() => gerarMecanismo(fechadura, semente), [fechadura, semente])
  const resolverImagem = useImagemDaMesa()
  const [estado, setEstado] = useState<EstadoDoMecanismo>(estadoInicial)
  const [historico, setHistorico] = useState<EstadoDoMecanismo[]>([])
  const [naMao, setNaMao] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<{ pecaId: string; tamanho: Tamanho; x: number; y: number } | null>(null)
  const [alvo, setAlvo] = useState<string | null>(null)
  const [bateu, setBateu] = useState<{ eixo: string; contra: string | null } | null>(null)
  const [girando, setGirando] = useState<Resultado | null>(null)
  const [mensagem, setMensagem] = useState<Mensagem>({ texto: AJUDA, tom: 'neutro' })
  const placa = useRef<HTMLDivElement>(null)
  const fantasma = useRef<HTMLDivElement>(null)
  const engolirClique = useRef(false)
  const terminou = useRef(false)
  const medidas = medidasDaPlaca(m)
  const { largura, altura } = medidas
  const tamanhoDe = (pecaId: string): Tamanho | undefined => m.pecas.find((p) => p.id === pecaId)?.tamanho
  const naPlaca = new Set(Object.values(estado.postas))
  const naBandeja = m.pecas.filter((p) => !naPlaca.has(p.id))

  useEffect(() => {
    if (bateu === null) return
    const id = window.setTimeout(() => setBateu(null), BATE_MS)
    return () => window.clearTimeout(id)
  }, [bateu])

  const mudar = (novo: EstadoDoMecanismo) => {
    setHistorico((h) => [...h, estado])
    setEstado(novo)
  }

  const porNoEixo = (pecaId: string, eixoId: string) => {
    setNaMao(null)
    const tamanho = tamanhoDe(pecaId)
    const r = colocar(m, estado, pecaId, eixoId)
    if (r.ok) {
      mudar(r.estado)
      tocarSomDoMecanismo('encaixe')
      setMensagem({ texto: `${tamanho === undefined ? 'Engrenagem' : nomeDaEngrenagem(tamanho)} no eixo.`, tom: 'neutro' })
      return
    }
    setEstado(r.estado)
    if (r.motivo === 'bate') {
      tocarSomDoMecanismo('bate')
      setBateu({ eixo: eixoId, contra: r.contra ?? null })
      setMensagem({ texto: 'Não cabe: bate na engrenagem vizinha.', tom: 'ruim' })
    } else if (r.motivo === 'reservado') {
      setBateu({ eixo: eixoId, contra: null })
      setMensagem({ texto: `Esse encaixe é da peça que falta: ${m.encaixe?.nome ?? ''}.`, tom: 'ruim' })
    }
  }

  const devolver = (eixoId: string) => {
    mudar(tirar(estado, eixoId))
    setMensagem({ texto: 'A engrenagem voltou para a bandeja.', tom: 'neutro' })
  }

  const desfazer = () => {
    const anterior = historico[historico.length - 1]
    if (anterior === undefined || girando !== null) return
    setHistorico(historico.slice(0, -1))
    setEstado({ ...anterior, passos: estado.passos, erros: estado.erros })
    setMensagem({ texto: 'Desfeito.', tom: 'neutro' })
  }

  const puxar = () => {
    if (girando !== null) return
    setNaMao(null)
    const { resultado, estado: depois } = acionar(m, estado)
    setEstado(depois)
    setGirando(resultado)
    setMensagem({ texto: 'A manivela gira…', tom: 'neutro' })
    tocarSomDoMecanismo(somDoResultado(resultado.tipo))
  }

  const encaixarAPeca = () => {
    if (estado.pecaPosta) {
      mudar(tirarAPeca(estado))
      setMensagem({ texto: 'A peça voltou para a mochila.', tom: 'neutro' })
      return
    }
    const r = porAPeca(m, estado)
    if (r.ok) {
      mudar(r.estado)
      tocarSomDoMecanismo('encaixe')
      setMensagem({ texto: `${m.encaixe?.nome ?? 'A peça'} no encaixe. Ao abrir, o host confere se ela está na sua mochila.`, tom: 'neutro' })
      return
    }
    setEstado(r.estado)
    tocarSomDoMecanismo('bate')
    if (m.encaixe !== null) setBateu({ eixo: m.encaixe.eixo.id, contra: r.contra ?? null })
    setMensagem({ texto: 'Não cabe: bate na engrenagem vizinha.', tom: 'ruim' })
  }

  // O giro da alavanca: o rAF só pergunta o tempo; o quadro é o do gráfico (amostrarGiro).
  useEffect(() => {
    if (girando === null) return
    const svg = placa.current?.querySelector('svg')
    if (svg === null || svg === undefined) return
    const nos = [...svg.querySelectorAll<SVGGElement>('[data-giro]')]
    const ferrolho = svg.querySelector<SVGGElement>('[data-ferrolho]')
    const relacoes = relacoesDoGiro(m, estado)
    const desenhar = (t: number, fator = 1) => {
      const q = amostrarGiro(relacoes, girando, t, reduzido)
      for (const no of nos) {
        const angulo = (q.angulos[no.dataset.giro ?? ''] ?? 0) * fator
        no.setAttribute('transform', `rotate(${(Number(no.dataset.fase ?? 0) + angulo).toFixed(2)})`)
      }
      ferrolho?.setAttribute('transform', `translate(${(q.ferrolho * CURSO_DO_FERROLHO * fator).toFixed(2)} 0)`)
    }
    const fim = DURACAO_DO_GIRO[girando.tipo]
    const acabar = () => {
      setMensagem(textoDoResultado(girando, m.trava.sentido, m.encaixe?.nome))
      if (girando.tipo === 'abriu') {
        if (!terminou.current) {
          terminou.current = true
          aoTerminar({ tipo: 'venceu' })
        }
        return
      }
      setGirando(null)
    }
    let quadro = 0
    let tempo = 0
    if (reduzido) {
      desenhar(fim)
      tempo = window.setTimeout(() => {
        if (girando.tipo !== 'abriu') desenhar(0, 0)
        acabar()
      }, ESPERA_REDUZIDO_MS)
      return () => window.clearTimeout(tempo)
    }
    const inicio = performance.now()
    const passo = (agora: number) => {
      const t = (agora - inicio) / 1000
      if (t < fim) {
        desenhar(t)
        quadro = requestAnimationFrame(passo)
        return
      }
      desenhar(fim)
      if (girando.tipo === 'abriu') return acabar()
      // A alavanca volta: tudo retorna ao repouso (ease-out), e o jogador continua.
      const volta = t - fim
      if (volta * 1000 < VOLTA_MS) {
        const x = volta / (VOLTA_MS / 1000)
        desenhar(fim, (1 - x) ** 3)
        quadro = requestAnimationFrame(passo)
        return
      }
      desenhar(fim, 0)
      acabar()
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
    // O giro roda uma vez por puxada: `estado` muda só os contadores enquanto gira.
  }, [girando])

  /** O eixo livre mais perto do ponteiro, dentro do raio de pegar. */
  const eixoSob = (x: number, y: number): string | null => {
    const caixa = placa.current?.getBoundingClientRect()
    if (caixa === undefined || caixa.width === 0) return null
    const px = ((x - caixa.left) / caixa.width) * largura
    const py = ((y - caixa.top) / caixa.height) * altura
    let melhor: string | null = null
    let menor = RAIO_DO_ALVO * U
    for (const e of m.eixos) {
      const p = pontoDoEixo(medidas, e.col, e.lin)
      const d = Math.hypot(p.x - px, p.y - py)
      if (d < menor) {
        menor = d
        melhor = e.id
      }
    }
    return melhor
  }

  const moverFantasma = (x: number, y: number) => {
    if (fantasma.current !== null) fantasma.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
  }

  /** Arrastar da bandeja (ou de um eixo): o fantasma segue o ponteiro, o eixo sob ele acende, soltar fora devolve. */
  const pegar = (evento: EventoDePonteiro<HTMLButtonElement>, pecaId: string, de: string | null) => {
    if (girando !== null || evento.button !== 0) return
    const tamanho = tamanhoDe(pecaId)
    if (tamanho === undefined) return
    const botao = evento.currentTarget
    const x0 = evento.clientX
    const y0 = evento.clientY
    let ativo = false
    botao.setPointerCapture(evento.pointerId)
    const mover = (p: PointerEvent) => {
      if (!ativo && Math.hypot(p.clientX - x0, p.clientY - y0) < MOVER_PARA_ARRASTAR_PX) return
      if (!ativo) {
        ativo = true
        setNaMao(null)
        setArrastando({ pecaId, tamanho, x: p.clientX, y: p.clientY })
      }
      moverFantasma(p.clientX, p.clientY)
      setAlvo(eixoSob(p.clientX, p.clientY))
    }
    const soltar = (p: PointerEvent) => {
      botao.removeEventListener('pointermove', mover)
      botao.removeEventListener('pointerup', soltar)
      botao.removeEventListener('pointercancel', soltar)
      if (!ativo) return
      engolirClique.current = true
      setArrastando(null)
      setAlvo(null)
      const eixo = p.type === 'pointercancel' ? null : eixoSob(p.clientX, p.clientY)
      if (eixo !== null && eixo !== de) porNoEixo(pecaId, eixo)
      else if (eixo === null && de !== null) devolver(de)
      else if (eixo === null) setMensagem({ texto: 'Solte a engrenagem num eixo da placa.', tom: 'neutro' })
    }
    botao.addEventListener('pointermove', mover)
    botao.addEventListener('pointerup', soltar)
    botao.addEventListener('pointercancel', soltar)
  }

  const cliqueEngolido = (): boolean => {
    if (!engolirClique.current) return false
    engolirClique.current = false
    return true
  }

  const tocarNaBandeja = (pecaId: string) => {
    if (cliqueEngolido() || girando !== null) return
    const tamanho = tamanhoDe(pecaId)
    if (naMao === pecaId || tamanho === undefined) {
      setNaMao(null)
      setMensagem({ texto: AJUDA, tom: 'neutro' })
      return
    }
    setNaMao(pecaId)
    setMensagem({ texto: `${nomeDaEngrenagem(tamanho)} na mão: toque num eixo. Esc solta.`, tom: 'neutro' })
    // G4: no teclado, o próximo passo é escolher o eixo; sem isto era Shift+Tab da bandeja de volta à placa. Placa cheia = o foco fica.
    placa.current?.querySelector<HTMLButtonElement>('.fch-mec__alvo:not([data-ocupado]):not(:disabled)')?.focus()
  }

  const tocarNoEixo = (eixoId: string) => {
    if (cliqueEngolido() || girando !== null) return
    if (naMao !== null) return porNoEixo(naMao, eixoId)
    if (estado.postas[eixoId] !== undefined) return devolver(eixoId)
    setMensagem({ texto: 'Escolha uma engrenagem na bandeja primeiro.', tom: 'neutro' })
  }

  useMaoDaDemonstracao(demonstracao, maoDoMecanismo, () => ({ m, estado, naMao, girando: girando !== null }), (gesto) => {
    if (gesto.faz === 'pegar') tocarNaBandeja(gesto.peca)
    else if (gesto.faz === 'por') tocarNoEixo(gesto.eixo)
    else puxar()
  })

  const teclar = (evento: EventoDeTecla<HTMLDivElement>) => {
    if (evento.key === 'Escape' && naMao !== null) {
      // Esc com a peça na mão só solta a peça; o próximo Esc é da moldura (desistir).
      evento.preventDefault()
      evento.stopPropagation()
      setNaMao(null)
      setMensagem({ texto: AJUDA, tom: 'neutro' })
      return
    }
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'z') {
      evento.preventDefault()
      desfazer()
    }
  }

  const rotuloDoEixo = (eixoId: string): string => {
    const pecaId = estado.postas[eixoId]
    const tamanho = pecaId === undefined ? undefined : tamanhoDe(pecaId)
    const [col, lin] = eixoId.split('-')
    const onde = `Eixo ${col}, linha ${Number(lin) + 1}`
    if (m.encaixe !== null && m.encaixe.eixo.id === eixoId) return `${onde}: encaixe da peça que falta (${m.encaixe.nome})`
    if (tamanho !== undefined) return `${onde}: ${nomeDaEngrenagem(tamanho).toLowerCase()}. Toque para devolver à bandeja.`
    return `${onde}: vazio`
  }

  const enc = m.encaixe
  // A miniatura da peça escolhida no editor (o item do Acervo): no encaixe tracejado e no botão de encaixar.
  const miniatura = enc === null ? null : resolverImagem(fechadura.pecaImagem)
  const pontoDoEncaixe = enc === null ? null : pontoDoEixo(medidas, enc.eixo.col, enc.eixo.lin)
  return (
    <div className="fch-mecanismo" onKeyDown={teclar} data-girando={girando !== null ? '' : undefined}>
      <div
        ref={placa}
        className="fch-mec__placa-caixa"
        style={{ aspectRatio: `${largura} / ${altura}` }}
        data-colunas={m.colunas}
        data-linhas={m.linhas}
        data-manivela-tamanho={m.manivela.tamanho}
        data-manivela-lin={m.manivela.eixo.lin}
        data-trava-tamanho={m.trava.tamanho}
        data-trava-lin={m.trava.eixo.lin}
        data-trava-sentido={m.trava.sentido}
        data-encaixe-eixo={enc?.eixo.id}
        data-encaixe-tamanho={enc?.tamanho}
      >
        <PlacaParada quadro={m} postas={estado.postas} pecaPosta={estado.pecaPosta} bateu={bateu?.contra ?? null} />
        {m.eixos.map((e) => {
          const p = pontoDoEixo(medidas, e.col, e.lin)
          const pecaId = estado.postas[e.id]
          return (
            <button
              key={e.id}
              type="button"
              className="fch-mec__alvo"
              style={{ left: `${(p.x / largura) * 100}%`, top: `${(p.y / altura) * 100}%`, width: `max(44px, ${((0.62 * U) / largura) * 100}%)` }}
              data-eixo={e.id}
              data-col={e.col}
              data-lin={e.lin}
              data-ocupado={pecaId !== undefined ? '' : undefined}
              data-acende={alvo === e.id || (naMao !== null && alvo === null) ? '' : undefined}
              data-bate={bateu?.eixo === e.id ? '' : undefined}
              aria-label={rotuloDoEixo(e.id)}
              disabled={girando !== null}
              onClick={() => tocarNoEixo(e.id)}
              onPointerDown={pecaId !== undefined ? (ev) => pegar(ev, pecaId, e.id) : undefined}
            />
          )
        })}
        {enc !== null && pontoDoEncaixe !== null && miniatura !== null && !estado.pecaPosta && (
          <img
            className="fch-mec__falta-miniatura"
            src={miniatura}
            alt=""
            draggable={false}
            style={{ left: `${(pontoDoEncaixe.x / largura) * 100}%`, top: `${(pontoDoEncaixe.y / altura) * 100}%`, width: `${((RAIO[enc.tamanho] * U * 1.5) / largura) * 100}%` }}
          />
        )}
        {enc !== null && !estado.pecaPosta && (
          <span className="fch-mec__falta" style={{ left: `${(pontoDoEixo(medidas, enc.eixo.col, enc.eixo.lin).x / largura) * 100}%`, top: `${((pontoDoEixo(medidas, enc.eixo.col, enc.eixo.lin).y + 0.62 * U) / altura) * 100}%` }} title={enc.nome}>
            falta: {enc.nome}
          </span>
        )}
      </div>

      <div className="fch-mec__bandeja" role="group" aria-label="Bandeja de engrenagens">
        {naBandeja.length === 0 && <p className="fch-mec__vazia">Todas as engrenagens estão na placa.</p>}
        {naBandeja.map((p) => (
          <button
            key={p.id}
            type="button"
            className="fch-mec__peca"
            data-peca-tamanho={p.tamanho}
            aria-pressed={naMao === p.id}
            data-arrastando={arrastando?.pecaId === p.id ? "" : undefined}
            aria-label={nomeDaEngrenagem(p.tamanho)}
            disabled={girando !== null}
            onClick={() => tocarNaBandeja(p.id)}
            onPointerDown={(ev) => pegar(ev, p.id, null)}
          >
            <IconeDaEngrenagem tamanho={p.tamanho} />
          </button>
        ))}
      </div>
      <p className="fch-mec__regra">Lado a lado, engrenam pequena com grande e média com média. Cada engrenagem inverte o sentido.</p>
      {/* Antes de jogar: sem a peça na mochila, a porta não abre (o host recusaria só no fim). */}
      {enc !== null && temAPeca !== null && (
        <p className="fch-mec__peca-na-mochila" data-tem-a-peca={temAPeca ? 'sim' : 'nao'}>
          {temAPeca ? `${enc.nome} está na sua mochila.` : `${enc.nome} não está na sua mochila: sem ela a porta não abre.`}
        </p>
      )}

      <div className="fch-mec__acoes">
        {enc !== null && (
          <button type="button" className="fch-botao" onClick={encaixarAPeca} disabled={girando !== null || (temAPeca === false && !estado.pecaPosta)}>
            {miniatura !== null && <img className="fch-mec__botao-miniatura" src={miniatura} alt="" draggable={false} />}
            {estado.pecaPosta ? `Tirar ${enc.nome}` : `Encaixar ${enc.nome} (da mochila)`}
          </button>
        )}
        <button type="button" className="fch-botao" onClick={desfazer} disabled={historico.length === 0 || girando !== null} aria-keyshortcuts="Control+Z">
          Desfazer
        </button>
        <button type="button" className="fch-botao fch-botao--principal fch-mec__alavanca" onClick={puxar} disabled={girando !== null} data-puxada={girando !== null ? '' : undefined}>
          <svg viewBox="0 0 20 20" aria-hidden="true" className="fch-mec__alavanca-icone">
            <rect x="3" y="15" width="14" height="3" rx="1.5" />
            <g className="fch-mec__alavanca-braco">
              <rect x="9" y="4" width="2.4" height="12" rx="1.2" />
              <circle cx="10.2" cy="4" r="2.6" />
            </g>
          </svg>
          Puxar a alavanca
        </button>
      </div>
      <p className="fch-mec__status" role="status" data-tom={mensagem.tom}>
        {mensagem.texto}
      </p>

      {arrastando !== null && (
        <div ref={fantasma} className="fch-mec__fantasma" aria-hidden="true" style={{ transform: `translate(${arrastando.x}px, ${arrastando.y}px) translate(-50%, -50%)` }}>
          <IconeDaEngrenagem tamanho={arrastando.tamanho} />
        </div>
      )}
    </div>
  )
}
