import { memo, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { dataPorExtenso, type DataNaFaixa, type LugarNaFaixa, type Regua, type SepararPor, type Trilha } from '../../lib/preparo/faixaDoTempo'
import { mesmaData, rotuloDoQuando, type NivelDaData } from '../../lib/preparo/linhaDoTempo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { Evento } from '../../lib/preparo/tipos'
import type { MesDoCalendario } from '../../regras/calendario/tipos'
import { BordaQueAnda } from '../parede/bordaQueAnda'
import type { Vista } from '../parede/controleDaVista'
import { useVistaGuardada } from '../vistaGuardada'
import { CLASSE_DO_CORPO, criarFantasma, escreverDica, moverFantasma } from './arrastarNaLinha'
import { chaveDaPeca, ControleDaFaixa, dentroDe } from './controleDaFaixa'
import type { HojeDoMapa } from './hojeDoMapa'
import './faixa.css'

/**
 * A FAIXA DO TEMPO (pedido do mestre: a linha do tempo de lado, com zoom, e
 * separada por personagem, lugar ou facção). É outra vista dos MESMOS eventos
 * da lista: o que muda aqui muda lá.
 *
 * - A roda aproxima no ponteiro, Shift+roda anda de lado, o fundo arrasta. O
 *   zoom vai das eras até o dia.
 * - Arrastar uma peça muda SÓ a data, até onde o zoom mostra (ano, mês ou dia),
 *   nunca de quem é o evento. Solta fora da faixa, nada muda. Um evento sem
 *   data, arrastado do alto para a faixa, ganha uma.
 * - Peças que não cabem juntas viram "+N"; o clique lista todas na gaveta.
 */

/** Um clique com a mão tremida ainda é um clique. */
const FOLGA_DO_CLIQUE = 4
/** O ponteiro fora da faixa solta na beirada dela. */
const BEIRADA = 10
const GUARDAR_DEPOIS_MS = 400

const NIVEIS: readonly { readonly nivel: NivelDaData; readonly rotulo: string; readonly dica: string; readonly z: number }[] = [
  { nivel: 'eras', rotulo: 'Eras', dica: 'Ver a linha inteira', z: 0 },
  { nivel: 'anos', rotulo: 'Anos', dica: 'Arrastar um evento muda o ano', z: 1 },
  { nivel: 'meses', rotulo: 'Meses', dica: 'Arrastar um evento muda o mês', z: 7 },
  { nivel: 'dias', rotulo: 'Dias', dica: 'Arrastar um evento muda o dia', z: 45 },
]

const SEPARAR: readonly { readonly valor: SepararPor; readonly rotulo: string }[] = [
  { valor: 'nada', rotulo: 'Nada' },
  { valor: 'personagem', rotulo: 'Personagem' },
  { valor: 'lugar', rotulo: 'Lugar' },
  { valor: 'faccao', rotulo: 'Facção' },
]

const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/**
 * O que se guarda para reabrir noutra largura: que se via a linha inteira (o
 * zoom dela muda com a tela) ou, de mais perto, a data do meio da tela, e não px.
 */
type VistaDaFaixa = { readonly campanha: string } & ({ readonly t: 'inteira' } | { readonly t: 'perto'; readonly z: number; readonly data: DataNaFaixa })

function lerVistaDaFaixa(bruto: unknown): VistaDaFaixa | null {
  if (typeof bruto !== 'object' || bruto === null || !('campanha' in bruto)) return null
  const { campanha } = bruto
  if (typeof campanha !== 'string') return null
  if ('t' in bruto && bruto.t === 'inteira') return { campanha, t: 'inteira' }
  // Sem `t`: guardada antes de 28/12/2026, sempre de perto.
  if (!('z' in bruto) || !('data' in bruto)) return null
  const { z, data } = bruto
  if (typeof z !== 'number' || !(z > 0) || typeof data !== 'object' || data === null || !('era' in data) || !('ano' in data)) return null
  const { era, ano } = data
  if (typeof era !== 'string' || typeof ano !== 'number') return null
  const mes = 'mes' in data && typeof data.mes === 'number' ? data.mes : undefined
  const dia = 'dia' in data && typeof data.dia === 'number' ? data.dia : undefined
  return { campanha, t: 'perto', z, data: { era, ano, mes, dia } }
}

type Gesto = { readonly deX: number; readonly deY: number; andou: boolean } & (
  | { readonly t: 'fundo'; readonly vista: Vista; readonly chave: string | null }
  | {
      readonly t: 'mao'
      readonly eventoId: string
      /** A peça da faixa; `null` = um evento sem data, do alto. */
      readonly chave: string | null
      /** Do começo da peça até o ponteiro: quem mira a data é o começo dela. */
      readonly pega: number
      readonly borda: BordaQueAnda
      ponteiro: Ponto
      lugar: LugarNaFaixa | null
      /** Uma peça da faixa por cima dos eventos sem data: ali não solta, e a dica diz como tirar a data. */
      naBandeja: boolean
      fantasma: ReturnType<typeof criarFantasma> | null
    }
)
type NaMao = Extract<Gesto, { t: 'mao' }>

interface PecaProps {
  chave: string
  evento: Evento
  meses: readonly MesDoCalendario[]
  aberta: boolean
  chegou: boolean
  aoAcenderAcabar: () => void
}

/** O lugar, o "+N", o Tab e o `hidden` são do controle: aqui eles nunca mudam. */
const Peca = memo(function Peca({ chave, evento, meses, aberta, chegou, aoAcenderAcabar }: PecaProps) {
  const titulo = evento.titulo || 'Evento sem título'
  const quando = [String(evento.quando.ano), rotuloDoQuando(evento.quando, true, meses)].filter((parte) => parte !== '').join(', ')
  return (
    <button
      type="button"
      className={`fd-peca${evento.segredo ? ' fd-peca--segredo' : ''}${chegou ? ' fd-peca--chegou' : ''}`}
      data-peca={chave}
      data-peca-evento={evento.id}
      tabIndex={-1}
      aria-expanded={aberta}
      title={`${titulo}\n${quando}`}
      onAnimationEnd={chegou ? aoAcenderAcabar : undefined}
    >
      <span className="fd-peca__tit">{titulo}</span>
      <span className="fd-peca__quando">
        {quando}
        {evento.segredo && <span className="pr-sr">, segredo</span>}
      </span>
      <span className="fd-peca__mais" data-mais="" hidden />
    </button>
  )
})

export interface PortaDaFaixa {
  /** Aproxima até estes eventos se separarem. */
  chegarPerto: (eventoIds: readonly string[]) => void
  /** A peça que mostra este evento, para o foco voltar a ela; `null` = nenhuma à vista. */
  pecaDe: (eventoId: string) => HTMLElement | null
}

interface FaixaDoTempoProps {
  porta: Ref<PortaDaFaixa>
  campanha: string
  regua: Regua
  trilhas: readonly Trilha[]
  separar: SepararPor
  bandeja: readonly Evento[]
  /** O mapa aberto é desta campanha e tem agenda; sem calendário, há o dia e não há data. */
  hoje: HojeDoMapa | null
  editavel: boolean
  /** O evento aberto na gaveta. */
  aberto: string | null
  /** O que a gaveta mostra: muda quando a altura dela muda. */
  naGaveta: string
  /** Acabou de mudar de data ou de ser salvo: acende uma vez. */
  chegou: string | null
  /** O evento que outra página pediu para ver: só na abertura. */
  mostrar: string | null
  gaveta: ReactNode
  caixaDaGaveta: { readonly current: HTMLElement | null }
  aoSeparar: (separar: SepararPor) => void
  aoEscolher: (eventoId: string, peloTeclado: boolean) => void
  aoAbrirPilha: (eventoIds: readonly string[], peloTeclado: boolean) => void
  /** O clique num evento sem data. */
  aoDarData: (eventoId: string) => void
  aoFecharGaveta: () => void
  /** O arrasto vai começar; `false` = há um evento por salvar, e ele fica parado. */
  aoPegar: () => boolean
  aoSoltar: (eventoId: string, lugar: LugarNaFaixa, nivel: NivelDaData) => void
  aoAbrirVerbete: (verbeteId: string) => void
  aoAcenderAcabar: () => void
  anunciar: (texto: string) => void
}

export function FaixaDoTempo({ porta, campanha, regua, trilhas, separar, bandeja, hoje, editavel, aberto, naGaveta, chegou, mostrar, gaveta, caixaDaGaveta, aoSeparar, aoEscolher, aoAbrirPilha, aoDarData, aoFecharGaveta, aoPegar, aoSoltar, aoAbrirVerbete, aoAcenderAcabar, anunciar }: FaixaDoTempoProps) {
  const raiz = useRef<HTMLDivElement>(null)
  const parede = useRef<HTMLDivElement>(null)
  const mundo = useRef<HTMLDivElement>(null)
  const marcas = useRef<HTMLDivElement>(null)
  const pistas = useRef<HTMLDivElement>(null)
  const nomes = useRef<HTMLDivElement>(null)
  const linhaDoHoje = useRef<HTMLDivElement>(null)
  const guia = useRef<HTMLDivElement>(null)
  const caixaDaBandeja = useRef<HTMLDivElement>(null)
  const controle = useRef<ControleDaFaixa | null>(null)
  const gesto = useRef<Gesto | null>(null)
  const { meses } = regua
  const unica = separar === 'nada'

  const [guardada, setGuardada] = useVistaGuardada<VistaDaFaixa | null>('tempo:faixa', null, lerVistaDaFaixa)
  const relogio = useRef(0)
  /** O botão aceso: "Eras" também quando a linha inteira cabe na tela de mais perto. */
  const [nivel, setNivel] = useState<NivelDaData>('anos')
  const avisarVista = useRef<(vista: Vista) => void>(() => undefined)
  avisarVista.current = ({ z }) => {
    const agora = controle.current
    if (agora === null) return
    setNivel(agora.vendoTudo() ? 'eras' : agora.nivel())
    window.clearTimeout(relogio.current)
    relogio.current = window.setTimeout(() => {
      if (controle.current?.vendoTudo() === true) {
        setGuardada({ campanha, t: 'inteira' })
        return
      }
      const meio = controle.current?.meio()
      if (meio?.t !== 'data') return
      const { era, ano, mes, dia } = meio
      setGuardada({ campanha, t: 'perto', z, data: { era, ano, mes, dia } })
    }, GUARDAR_DEPOIS_MS)
  }
  useEffect(() => () => window.clearTimeout(relogio.current), [])

  /** O evento que a mão acabou de soltar: quando a data dele mudar, ele fica onde foi solto. */
  const solto = useRef<string | null>(null)
  const primeira = useRef(true)
  useLayoutEffect(() => {
    if (parede.current === null || mundo.current === null || marcas.current === null || pistas.current === null || nomes.current === null || linhaDoHoje.current === null || guia.current === null) return
    const novo = new ControleDaFaixa(parede.current, mundo.current, { marcas: marcas.current, pistas: pistas.current, nomes: nomes.current, hoje: linhaDoHoje.current, guia: guia.current }, (vista) => avisarVista.current(vista))
    controle.current = novo
    primeira.current = true
    return () => {
      novo.soltar()
      controle.current = null
    }
  }, [])

  // O React desenhou: eras, trilhas e peças vão ao lugar antes de a tela pintar.
  useLayoutEffect(() => {
    const agora = controle.current
    if (agora === null) return
    const quem = solto.current === null ? undefined : trilhas.flatMap((trilha) => trilha.eventos).find((evento) => evento.id === solto.current)
    solto.current = null
    agora.ligar(regua, trilhas, unica, quem?.quando ?? null)
    if (!primeira.current) return
    primeira.current = false
    const deAntes = guardada !== null && guardada.campanha === campanha && guardada.t === 'perto' ? agora.vistaNaData(guardada.data, guardada.z) : null
    const pedida = mostrar === null ? null : agora.vistaDoEvento(mostrar, Math.max(1, deAntes?.z ?? 1))
    agora.levar(new Map(), pedida ?? deAntes ?? agora.vistaInteira(), false)
    // Numa tela menor, ou com a linha mudada, o que se guardou pode não mostrar evento nenhum.
    if (pedida === null && !agora.temEventoAVista()) agora.levar(new Map(), agora.vistaInteira(), false)
    // O que se guardou e o que outra página pediu só valem na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regua, trilhas, unica])

  // A gaveta abre por cima: a peça sai de trás dela, andando o mínimo.
  useLayoutEffect(() => {
    const agora = controle.current
    if (agora === null || parede.current === null) return
    const caixa = caixaDaGaveta.current?.getBoundingClientRect()
    const { width } = parede.current.getBoundingClientRect()
    const embaixo = caixa !== undefined && caixa.width > width * 0.7
    agora.tapar(caixa === undefined ? { direita: 0, baixo: 0 } : { direita: embaixo ? 0 : caixa.width, baixo: embaixo ? caixa.height : 0 })
    const peca = aberto === null ? null : agora.pecaDoEvento(aberto)
    if (peca !== null) agora.mostrar(peca)
  }, [aberto, naGaveta, caixaDaGaveta])

  // A roda precisa de `passive: false` para não rolar a página: o React registra passiva.
  useEffect(() => {
    const [caixa, lado] = [parede.current, nomes.current?.parentElement ?? null]
    if (caixa === null || lado === null) return
    const pixels = (evento: WheelEvent, quanto: number) => (evento.deltaMode === 0 ? quanto : quanto * 32)
    const aoRodar = (evento: WheelEvent) => {
      evento.preventDefault()
      // No Windows, Shift+roda já chega de lado (`deltaX`); noutros, não. A roda que tem o próprio lado (trackpad) também anda.
      const deLado = evento.shiftKey ? evento.deltaX + evento.deltaY : Math.abs(evento.deltaX) > Math.abs(evento.deltaY) ? evento.deltaX : 0
      if (deLado !== 0) {
        controle.current?.andar({ x: -pixels(evento, deLado), y: 0 })
        return
      }
      const { left, top } = caixa.getBoundingClientRect()
      controle.current?.aproximar(Math.exp(-Math.max(-160, Math.min(160, pixels(evento, evento.deltaY))) * 0.0018), { x: evento.clientX - left, y: evento.clientY - top })
      // Com um evento na mão, a roda escolhe o detalhe (ano, mês ou dia), e a data debaixo dele muda junto.
      if (gesto.current?.t === 'mao') controle.current?.desenhar(acoes.current.levarNaMao)
    }
    const aoRodarNosNomes = (evento: WheelEvent) => {
      evento.preventDefault()
      controle.current?.andar({ x: 0, y: -pixels(evento, evento.deltaY) })
    }
    caixa.addEventListener('wheel', aoRodar, { passive: false })
    lado.addEventListener('wheel', aoRodarNosNomes, { passive: false })
    return () => {
      caixa.removeEventListener('wheel', aoRodar)
      lado.removeEventListener('wheel', aoRodarNosNomes)
    }
  }, [])

  useImperativeHandle(porta, () => ({
    chegarPerto: (eventoIds) => {
      const vista = controle.current?.vistaQueSepara(eventoIds) ?? null
      if (vista !== null) controle.current?.levar(new Map(), vista, true)
    },
    pecaDe: (eventoId) => {
      const chave = controle.current?.pecaDoEvento(eventoId) ?? null
      const peca = chave === null ? null : (controle.current?.elementoDe(chave) ?? null)
      return peca?.hidden === false ? peca : null
    },
  }))

  // ─── Pegar, levar e soltar ─────────────────────────────────────────────────

  const eventoDe = (eventoId: string): Evento | undefined => bandeja.find((um) => um.id === eventoId) ?? trilhas.flatMap((trilha) => trilha.eventos).find((um) => um.id === eventoId)

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    const agora = controle.current
    const caixa = parede.current
    if (agora === null || caixa === null || evento.button > 1 || !evento.isPrimary || !(evento.target instanceof Element)) return
    raiz.current?.removeAttribute('data-teclado')
    const pilula = evento.button === 0 ? evento.target.closest<HTMLElement>('[data-pilula]') : null
    if (pilula === null && !caixa.contains(evento.target)) return
    const peca = evento.target.closest<HTMLElement>('[data-peca]')
    const base = { deX: evento.clientX, deY: evento.clientY, andou: false }
    const chave = peca?.dataset.peca ?? null
    const eventoId = (pilula?.dataset.pilula ?? peca?.dataset.pecaEvento) || null
    if (eventoId !== null && evento.button === 0) {
      const x = chave === null ? null : agora.xDaPeca(chave)
      const pega = x === null ? 0 : (agora.xEm(evento.clientX, agora.molduraLivre()) - x) * agora.vistaDeAgora().z
      gesto.current = { t: 'mao', eventoId, chave, pega, borda: new BordaQueAnda(), ponteiro: { x: evento.clientX, y: evento.clientY }, lugar: null, naBandeja: false, fantasma: null, ...base }
    } else gesto.current = { t: 'fundo', vista: agora.vistaDeAgora(), chave: null, ...base }
    raiz.current?.setPointerCapture(evento.pointerId)
  }

  /** Só leitura: a mão não pega o evento, mas ainda anda pela faixa. */
  const virarFundo = (atual: NaMao, agora: ControleDaFaixa) => {
    gesto.current = { t: 'fundo', vista: agora.vistaDeAgora(), chave: atual.chave, deX: atual.deX, deY: atual.deY, andou: true }
  }

  const comecarAMover = (atual: NaMao, agora: ControleDaFaixa): boolean => {
    if (!editavel) {
      virarFundo(atual, agora)
      return true
    }
    if (!aoPegar()) {
      gesto.current = null
      return false
    }
    agora.parar()
    atual.fantasma = criarFantasma(eventoDe(atual.eventoId)?.titulo || 'Evento sem título')
    atual.fantasma.dica.textContent = 'Solte na faixa'
    raiz.current?.setAttribute('data-gesto', 'mao')
    document.body.classList.add(CLASSE_DO_CORPO)
    marcarNaMao(atual, true)
    anunciar('Arrastando. Solte na data nova, ou Esc para desistir.')
    return true
  }
  /** O evento está em mais de uma trilha: todas as peças dele esmaecem, porque todas vão mudar. */
  const marcarNaMao = ({ eventoId }: NaMao, sim: boolean) => {
    for (const peca of raiz.current?.querySelectorAll<HTMLElement>('[data-peca], [data-pilula]') ?? []) if ((peca.dataset.pecaEvento ?? peca.dataset.pilula) === eventoId) peca.toggleAttribute('data-levado', sim)
  }

  const dizerOnde = (atual: NaMao, lugar: LugarNaFaixa | null, nivelDeAgora: NivelDaData) => {
    const dica = atual.fantasma?.dica ?? null
    if (lugar === null) {
      if (atual.naBandeja) escreverDica(dica, 'Para tirar a data, abra o evento e escolha ', 'Sem data', '')
      else escreverDica(dica, 'Solte na faixa', '', '')
      return
    }
    const era = regua.eras.find((uma) => uma.era.id === lugar.era)?.era.nome || 'Era sem nome'
    if (lugar.t === 'era') {
      escreverDica(dica, 'Soltar em ', era, ': o ano vem a seguir')
      return
    }
    const quando = eventoDe(atual.eventoId)?.quando
    const fica = atual.chave !== null && quando !== undefined && mesmaData(quando, lugar, nivelDeAgora)
    escreverDica(dica, fica ? 'Continua em ' : 'Soltar em ', dataPorExtenso(lugar, meses), regua.eras.length > 1 ? `, ${era}` : '')
  }

  /** Uma vez por quadro. Perto da borda a faixa anda mesmo com o ponteiro parado, e a data debaixo dele muda junto. */
  const levarNaMao = () => {
    const atual = gesto.current
    const agora = controle.current
    if (agora === null || atual?.t !== 'mao' || !atual.andou) return
    const { ponteiro } = atual
    const moldura = agora.molduraLivre()
    // A pílula só ganha data por cima da faixa; a peça, que já era dela, também rente à beirada.
    const mira = atual.chave === null ? dentroDe(ponteiro, moldura) : agora.naFaixa(ponteiro)
    const naBandeja = !mira && atual.chave !== null && caixaDaBandeja.current !== null && dentroDe(ponteiro, caixaDaBandeja.current.getBoundingClientRect())
    const anda = mira ? atual.borda.passo(ponteiro, { left: moldura.left, right: moldura.right, top: Number.NEGATIVE_INFINITY, bottom: Number.POSITIVE_INFINITY }, performance.now()) : null
    if (anda !== null && anda.x !== 0) agora.andar({ x: anda.x, y: 0 })
    const x = Math.max(moldura.left + BEIRADA, Math.min(moldura.right - BEIRADA, ponteiro.x)) - atual.pega
    const lugar = mira ? agora.lugarEm(agora.xEm(x, moldura)) : null
    const mudou = naBandeja !== atual.naBandeja || JSON.stringify(lugar) !== JSON.stringify(atual.lugar)
    atual.naBandeja = naBandeja
    atual.lugar = lugar
    if (mudou) dizerOnde(atual, lugar, agora.nivel())
    // Depois de a dica mudar: é pela largura nova que ele sabe onde parar.
    if (atual.fantasma !== null) moverFantasma(atual.fantasma.fantasma, ponteiro.x, ponteiro.y)
    agora.guiar(lugar)
    if (anda !== null) agora.desenhar(levarNaMao)
  }

  const aoAndar = (evento: PointerEvent<HTMLDivElement>) => {
    const agora = controle.current
    let atual = gesto.current
    if (agora === null || atual === null) return
    const [dx, dy] = [evento.clientX - atual.deX, evento.clientY - atual.deY]
    if (!atual.andou) {
      if (Math.hypot(dx, dy) < FOLGA_DO_CLIQUE) return
      if (atual.t === 'mao' && !comecarAMover(atual, agora)) return
      atual = gesto.current
      if (atual === null) return
      atual.andou = true
      if (atual.t === 'fundo') raiz.current?.setAttribute('data-gesto', 'fundo')
    }
    if (atual.t === 'fundo') {
      agora.arrastarParede({ ...atual.vista, x: atual.vista.x + dx, y: atual.vista.y + dy })
      return
    }
    atual.ponteiro = { x: evento.clientX, y: evento.clientY }
    agora.desenhar(levarNaMao)
  }

  const clicarNaPeca = (chave: string, peloTeclado: boolean) => {
    const eventos = controle.current?.eventosDe(chave) ?? []
    const [primeiro] = eventos
    if (primeiro === undefined) return
    controle.current?.focar(chave)
    if (eventos.length > 1) aoAbrirPilha(eventos, peloTeclado)
    else aoEscolher(primeiro, peloTeclado)
  }

  const largar = (onde: Ponto | null) => {
    const atual = gesto.current
    const agora = controle.current
    gesto.current = null
    raiz.current?.removeAttribute('data-gesto')
    if (atual === null || agora === null) return
    if (atual.t === 'mao' && atual.andou) {
      if (onde !== null) {
        // O último quadro pode não ter desenhado: a data que vale é a de onde a mão parou.
        gesto.current = atual
        atual.ponteiro = onde
        levarNaMao()
        gesto.current = null
      }
      const { lugar } = atual
      limparDaMao(atual)
      if (onde === null) anunciar('Arrasto cancelado.')
      else if (lugar !== null) {
        solto.current = atual.eventoId
        aoSoltar(atual.eventoId, lugar, agora.nivel())
      } else anunciar('Ficou onde estava.')
      return
    }
    if (atual.andou || onde === null) return
    if (atual.chave !== null) clicarNaPeca(atual.chave, false)
    else if (atual.t === 'mao') aoDarData(atual.eventoId)
    else aoFecharGaveta()
  }
  const limparDaMao = (atual: NaMao) => {
    atual.fantasma?.fantasma.remove()
    atual.fantasma = null
    marcarNaMao(atual, false)
    document.body.classList.remove(CLASSE_DO_CORPO)
    controle.current?.desenhar(() => undefined)
    controle.current?.guiar(null)
  }

  // Esc com um evento na mão devolve, antes de qualquer outro Esc da página; e sair da página no meio do arrasto não deixa o fantasma para trás.
  const acoes = useRef({ largar, limparDaMao, levarNaMao })
  acoes.current = { largar, limparDaMao, levarNaMao }
  useEffect(() => {
    const aoTeclarNaPagina = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== 'Escape' || gesto.current?.t !== 'mao' || !gesto.current.andou) return
      evento.preventDefault()
      evento.stopPropagation()
      acoes.current.largar(null)
    }
    window.addEventListener('keydown', aoTeclarNaPagina, true)
    return () => {
      window.removeEventListener('keydown', aoTeclarNaPagina, true)
      if (gesto.current?.t === 'mao') acoes.current.limparDaMao(gesto.current)
      gesto.current = null
    }
  }, [])

  // ─── Teclado e botões ──────────────────────────────────────────────────────

  // Enter e Espaço chegam como clique sem ponteiro (`detail` 0); o clique do ponteiro já foi tratado ao soltar.
  const aoClicar = (evento: MouseEvent<HTMLDivElement>) => {
    if (evento.detail !== 0 || !(evento.target instanceof Element)) return
    const chave = evento.target.closest<HTMLElement>('[data-peca]')?.dataset.peca
    const pilula = evento.target.closest<HTMLElement>('[data-pilula]')?.dataset.pilula
    if (chave !== undefined) clicarNaPeca(chave, true)
    else if (pilula !== undefined) aoDarData(pilula)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const agora = controle.current
    if (agora === null || !(evento.target instanceof Element) || evento.altKey || evento.ctrlKey || evento.metaKey || caixaDaGaveta.current?.contains(evento.target)) {
      if (evento.key === 'Escape' && evento.target instanceof Element && caixaDaGaveta.current?.contains(evento.target)) {
        evento.preventDefault()
        evento.stopPropagation()
        aoFecharGaveta()
      }
      return
    }
    const feita = () => {
      evento.preventDefault()
      evento.stopPropagation()
    }
    raiz.current?.setAttribute('data-teclado', '')
    const seta = SETAS[evento.key]
    const chave = evento.target.closest<HTMLElement>('[data-peca]')?.dataset.peca
    if (seta !== undefined && chave !== undefined) {
      feita()
      const outra = agora.vizinho(chave, seta[0], seta[1])
      if (outra === null) return
      agora.focar(outra)
      agora.elementoDe(outra)?.focus({ preventScroll: true })
    } else if (evento.key === '+' || evento.key === '=') {
      feita()
      agora.aproximar(1.4)
    } else if (evento.key === '-') {
      feita()
      agora.aproximar(1 / 1.4)
    } else if (evento.key === '0') {
      feita()
      agora.levar(new Map(), agora.vistaInteira(), false)
    } else if (evento.key === 'Escape' && naGaveta !== '') {
      feita()
      aoFecharGaveta()
    }
  }

  /** O clique do ponteiro leva a vista; a tecla chega na hora. */
  const levarA = (vista: Vista | null | undefined, evento: MouseEvent) => {
    if (vista !== null && vista !== undefined) controle.current?.levar(new Map(), vista, evento.detail !== 0)
  }
  const irAoNivel = ({ nivel: qual, z }: (typeof NIVEIS)[number], evento: MouseEvent) => levarA(qual === 'eras' ? controle.current?.vistaInteira() : controle.current?.vistaNoNivel(qual, z, aberto), evento)
  const irAoHoje = (evento: MouseEvent) => {
    const agora = controle.current
    if (agora !== null && regua.hoje !== null) levarA(agora.vistaNaData(regua.hoje, Math.max(1, agora.vistaDeAgora().z)), evento)
  }

  const semNinguem = !unica && trilhas.every(({ id }) => id === '')
  const oQueFalta = separar === 'personagem' ? 'personagem' : separar === 'lugar' ? 'lugar' : 'facção'
  const semCalendario = hoje !== null && hoje.data === null ? `O mapa está no dia ${hoje.dia}, sem calendário.` : null

  return (
    <div className={`fd${unica ? '' : ' fd--separada'}`} ref={raiz} role="group" aria-label="Faixa do tempo" onPointerDown={aoApertar} onPointerMove={aoAndar} onPointerUp={(evento) => largar({ x: evento.clientX, y: evento.clientY })} onPointerCancel={() => largar(null)} onClick={aoClicar} onKeyDown={aoTeclar} onDragStart={(evento) => evento.preventDefault()}>
      <div className="fd-barra">
        <div className="fd-niveis" role="group" aria-label="Zoom da faixa">
          {NIVEIS.map((um) => (
            <button key={um.nivel} type="button" className="gr-bt gr-bt--p gr-bt--fantasma" aria-pressed={nivel === um.nivel} title={um.dica} onClick={(evento) => irAoNivel(um, evento)}>
              {um.rotulo}
            </button>
          ))}
          <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Afastar" title="Afastar (−, ou a roda)" onClick={() => controle.current?.aproximar(1 / 1.4)}>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M5 10h10" />
            </svg>
          </button>
          <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Aproximar" title="Aproximar (+, ou a roda)" onClick={() => controle.current?.aproximar(1.4)}>
            <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
              <path d="M5 10h10M10 5v10" />
            </svg>
          </button>
          {hoje !== null && (
            <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={regua.hoje === null} title={semCalendario ?? 'Ir ao dia em que o mapa está'} onClick={irAoHoje}>
              Hoje
            </button>
          )}
        </div>
        {semCalendario !== null && <span className="fd-barra__nota">{semCalendario}</span>}
        <label className="lt-filtro fd-separar">
          Separar por
          <select value={separar} onChange={(evento) => aoSeparar(SEPARAR.find(({ valor }) => valor === evento.target.value)?.valor ?? 'nada')}>
            {SEPARAR.map(({ valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>
      </div>
      {semNinguem && (
        <p className="fd-nota" role="note">
          Nenhum evento tem {oQueFalta} ainda. Ponha em "Quem esteve lá, e onde".
        </p>
      )}
      {bandeja.length > 0 && (
        <div className="fd-bandeja" ref={caixaDaBandeja} role="group" aria-label="Eventos sem data">
          <span className="fd-bandeja__rot">Sem data</span>
          {bandeja.map((evento) => (
            <button key={evento.id} type="button" className={`fd-pilula${evento.segredo ? ' fd-pilula--segredo' : ''}${chegou === evento.id ? ' fd-peca--chegou' : ''}`} data-pilula={evento.id} title={editavel ? 'Arraste até a faixa, ou clique para dar a data' : undefined} onAnimationEnd={chegou === evento.id ? aoAcenderAcabar : undefined}>
              {evento.titulo || 'Evento sem título'}
              {evento.segredo && <span className="pr-sr">, segredo</span>}
            </button>
          ))}
        </div>
      )}
      <div className="fd-corpo">
        <div className="fd-nomes" hidden={unica}>
          <div className="fd-nomes__dentro" ref={nomes}>
            {trilhas.map(({ id, nome, eventos }) => (
              <div key={id} className="fd-nomes__um" data-pista={id}>
                {id === '' ? (
                  <span className="fd-nome fd-nome--sem">{nome}</span>
                ) : (
                  <button type="button" className="fd-nome" title={`Abrir ${nome || 'o verbete'}`} onClick={() => aoAbrirVerbete(id)}>
                    {nome || 'Sem nome'}
                  </button>
                )}
                <span className="fd-nomes__conta">{eventos.length === 1 ? '1 evento' : `${eventos.length} eventos`}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="fd-parede" ref={parede}>
          <div className="fd-eras" aria-hidden="true">
            {regua.eras.map(({ era }) => (
              <div key={era.id} className="fd-era" data-era-na-faixa={era.id}>
                <span className="fd-era__nome">{era.nome || 'Era sem nome'}</span>
              </div>
            ))}
          </div>
          <div className="fd-janela" aria-hidden="true">
            <div className="fd-pistas" ref={pistas}>
              {trilhas.map(({ id }) => (
                <div key={id} className="fd-pista" data-pista={id} />
              ))}
            </div>
          </div>
          <div className="fd-hoje" ref={linhaDoHoje} aria-hidden="true" hidden>
            <span className="fd-hoje__rot">Hoje</span>
          </div>
          <div className="fd-janela">
            <div className="fd-mundo" ref={mundo}>
              {trilhas.flatMap(({ id, eventos }) =>
                eventos.map((evento) => <Peca key={chaveDaPeca(id, evento.id)} chave={chaveDaPeca(id, evento.id)} evento={evento} meses={meses} aberta={aberto === evento.id} chegou={chegou === evento.id} aoAcenderAcabar={aoAcenderAcabar} />),
              )}
            </div>
          </div>
          <div className="fd-marcas" ref={marcas} aria-hidden="true" />
          <div className="fd-guia" ref={guia} aria-hidden="true" hidden />
        </div>
        {gaveta}
      </div>
    </div>
  )
}
