import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { PASSO_DO_FLUXO, TAMANHO_DA_CAIXA } from '../../lib/preparo/arrumarFluxo'
import { TIPOS_DE_CAIXA, type NoJogo, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { CaixaDoFluxo, Fluxo } from '../../lib/preparo/tipos'
import type { Vista } from '../parede/controleDaVista'
import { CaixaNaFolha, type ComoAbriu, type ComoFechou, type NoCaminho } from './CaixaNaFolha'
import { ControleDaFolha } from './controleDaFolha'
import { Digitacao } from './digitarONome'
import type { NomesDasCaixas } from './nomesDasCaixas'

/**
 * A FOLHA DO FLUXO: as caixas, as setas e os gestos. Arrastar uma caixa a põe
 * em outro lugar; a bolinha embaixo dela cria a próxima com um clique, ou leva
 * uma seta até outra caixa (ou até o vazio, onde nasce uma); arrastar o fundo
 * anda; a roda aproxima. No teclado: setas andam pelas caixas, Shift com seta
 * move, Enter (ou começar a digitar) escreve o nome, N cria a próxima, L liga, P
 * marca por onde o grupo passou, 1 a 5 trocam o tipo, Delete apaga, + − 0 aproximam.
 */

/** Antes disto o aperto é clique, e não arrasto. */
const FOLGA_DO_CLIQUE = 4
const PASSO_DO_TECLADO = 24
/** Menor que isto não dá para escrever dentro da caixa: ao abrir o nome, a folha chega perto. */
const LEGIVEL = 0.75
/** Abaixo disto, "tudo na tela" não se lê: a folha abre onde a história está. */
const TUDO_CABE = 0.5
const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
const FOLGA_DA_CAIXA: Ponto = { x: TAMANHO_DA_CAIXA.w / 2 + 16, y: TAMANHO_DA_CAIXA.h / 2 + 24 }

export interface PortaDaFolha {
  verTudo(): void
  aproximar(fator: number): void
  /** O lugar na folha debaixo deste ponto da tela; `null` = fora dela. */
  lugarEm(clientX: number, clientY: number): Ponto | null
  meio(): Ponto
  /** Mostra (ou esconde, com `null`) onde a caixa nasceria. */
  fantasma(ponto: Ponto | null): void
  focar(id: string): void
  /** A próxima arrumação mostra a folha toda. */
  enquadrar(): void
}

type Gesto =
  | { readonly t: 'caixa'; readonly id: string; readonly deX: number; readonly deY: number; readonly ponto: Ponto; readonly z: number; andou: boolean }
  | { readonly t: 'puxar'; readonly id: string; readonly deX: number; readonly deY: number; andou: boolean }
  | { readonly t: 'folha'; readonly deX: number; readonly deY: number; readonly vista: Vista; andou: boolean }

interface FolhaDoFluxoProps {
  porta: Ref<PortaDaFolha>
  fluxo: Fluxo
  nomes: NomesDasCaixas
  jogo: NoJogo
  escolhida: string | null
  setaAberta: string | null
  /** A caixa cujo nome se está escrevendo. */
  editando: { readonly id: string; readonly como: ComoAbriu } | null
  /** A caixa que espera ser ligada a outra (a tecla L). */
  ligando: string | null
  editavel: boolean
  vistaInicial: Vista | null
  aoMudarVista: (vista: Vista) => void
  /** Tudo chegou ao lugar; estas setas não acharam caminho livre e passam atrás de uma caixa. */
  aoAssentar: (apertadas: readonly string[]) => void
  aoEscolher: (id: string | null) => void
  aoEscolherSeta: (id: string) => void
  /** Abre o nome; `comeco` = o que já se digitou, no lugar do nome de antes. */
  aoEditar: (id: string, comeco?: string) => void
  /** Em que passo do desfazer a folha está. */
  passoAgora: () => number
  /** O atalho apertado desde este passo era letra de um nome. */
  aoDesistirDosAtalhos: (antes: number) => void
  aoEscrever: (id: string, texto: string) => void
  aoFecharNome: (id: string, como: ComoFechou) => void
  aoMover: (id: string, ponto: Ponto, comTecla: boolean) => void
  aoLigar: (de: string, para: string) => void
  /** A próxima caixa, neste lugar; `null` = embaixo dela. */
  aoCriarDepois: (de: string, ponto: Ponto | null) => void
  /** Começa (ou desiste de) escolher a caixa a ligar. */
  aoPedirLigacao: (de: string | null) => void
  aoMarcar: (id: string) => void
  aoTrocarTipo: (id: string, tipo: TipoDeCaixa) => void
  aoApagar: (id: string) => void
  aoAndarNoHistorico: (para: 'antes' | 'depois') => void
  children?: ReactNode
}

interface SetaProps {
  id: string
  rotulo: string
  classe: string
}

const SetaNaFolha = memo(function SetaNaFolha({ id, classe }: Omit<SetaProps, 'rotulo'>) {
  return <path className={`fx-seta${classe}`} data-seta={id} />
})

const RotuloDaSeta = memo(function RotuloDaSeta({ id, rotulo, classe }: SetaProps) {
  return (
    <span className={`fx-rotulo${classe}`} data-rotulo={id} aria-hidden="true">
      <span>{rotulo}</span>
    </span>
  )
})

export function FolhaDoFluxo({ porta, fluxo, nomes, jogo, escolhida, setaAberta, editando, ligando, editavel, vistaInicial, aoMudarVista, aoAssentar, aoEscolher, aoEscolherSeta, aoEditar, passoAgora, aoDesistirDosAtalhos, aoEscrever, aoFecharNome, aoMover, aoLigar, aoCriarDepois, aoPedirLigacao, aoMarcar, aoTrocarTipo, aoApagar, aoAndarNoHistorico, children }: FolhaDoFluxoProps) {
  const folha = useRef<HTMLDivElement>(null)
  const mundo = useRef<HTMLDivElement>(null)
  const puxado = useRef<SVGPathElement>(null)
  const fantasma = useRef<HTMLDivElement>(null)
  const controle = useRef<ControleDaFolha | null>(null)
  const gesto = useRef<Gesto | null>(null)
  const digitacao = useRef<Digitacao>(null)
  digitacao.current ??= new Digitacao()
  /** O pedido veio do teclado: tudo muda na hora, sem movimento. */
  const peloTeclado = useRef(false)
  const enquadrar = useRef(false)
  const [noTab, setNoTab] = useState<string | null>(null)
  const avisarVista = useRef(aoMudarVista)
  avisarVista.current = aoMudarVista
  const avisarAssentou = useRef(aoAssentar)
  avisarAssentou.current = aoAssentar
  const { caixas, setas } = fluxo
  const lugares = useMemo(() => new Map(caixas.map(({ id, x, y }): [string, Ponto] => [id, { x, y }])), [caixas])
  const daVez = noTab !== null && lugares.has(noTab) ? noTab : (escolhida ?? caixas[0]?.id ?? null)

  const primeira = useRef(true)
  useLayoutEffect(() => {
    if (folha.current === null || mundo.current === null) return
    const novo = new ControleDaFolha(folha.current, mundo.current, (vista) => avisarVista.current(vista), (apertadas) => avisarAssentou.current(apertadas))
    controle.current = novo
    primeira.current = true
    return () => {
      novo.soltar()
      controle.current = null
    }
  }, [])

  const agoraId = jogo.agora?.id
  // O React desenhou: caixas e setas vão ao lugar antes de a tela pintar.
  useLayoutEffect(() => {
    const atual = controle.current
    if (atual === null) return
    atual.ligar(setas, lugares)
    // A primeira caixa fica no alto: é para baixo que o fluxo cresce.
    const tudo = () => {
      const [unica, outra] = lugares.values()
      return unica === undefined || outra !== undefined ? atual.vistaDeTudo(lugares) : atual.vistaPara([unica, { x: unica.x, y: unica.y + PASSO_DO_FLUXO.y * 2 }])
    }
    if (primeira.current) {
      primeira.current = false
      const inteira = tudo()
      const foco = lugares.get(agoraId ?? '') ?? [...lugares.values()].sort((a, b) => a.y - b.y)[0]
      atual.levar(lugares, atual.adaptar(vistaInicial) ?? (inteira.z >= TUDO_CABE || foco === undefined ? inteira : atual.vistaPara([foco], 0.8)), false)
      return
    }
    atual.levar(lugares, enquadrar.current ? tudo() : null, !peloTeclado.current)
    enquadrar.current = false
    peloTeclado.current = false
    // `vistaInicial` e onde o grupo está só valem na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setas, lugares])

  // A roda precisa de `passive: false` para não rolar a página: o React registra passiva.
  useEffect(() => {
    const caixa = folha.current
    if (caixa === null) return
    const aoRodar = (evento: WheelEvent) => {
      if (evento.target instanceof Element && evento.target.closest('[data-por-cima]') !== null) return
      evento.preventDefault()
      const { left, top } = caixa.getBoundingClientRect()
      const pixels = evento.deltaMode === 0 ? evento.deltaY : evento.deltaY * 32
      controle.current?.aproximar(Math.exp(-Math.max(-160, Math.min(160, pixels)) * 0.0018), { x: evento.clientX - left, y: evento.clientY - top })
    }
    caixa.addEventListener('wheel', aoRodar, { passive: false })
    return () => caixa.removeEventListener('wheel', aoRodar)
  }, [])

  const caixaNoDom = (id: string | null) => (id === null ? undefined : [...(mundo.current?.querySelectorAll<HTMLElement>('[data-caixa]') ?? [])].find((caixa) => caixa.dataset.caixa === id))
  const marcarAlvo = (id: string | null) => {
    for (const marcada of mundo.current?.querySelectorAll<HTMLElement>('.fx-caixa--alvo') ?? []) if (marcada.dataset.caixa !== id) marcada.classList.remove('fx-caixa--alvo')
    caixaNoDom(id)?.classList.add('fx-caixa--alvo')
  }
  const porFantasma = (ponto: Ponto | null) => {
    if (fantasma.current === null) return
    fantasma.current.hidden = ponto === null
    if (ponto !== null) fantasma.current.style.transform = `translate(${ponto.x}px, ${ponto.y}px)`
  }
  /** O fio que se estica da caixa ao ponteiro (ou à caixa debaixo dele). */
  const esticar = (de: string, ate: Ponto, alvo: string | null) => {
    const saida = controle.current?.pontoDe(de)
    const chegada = alvo === null ? undefined : controle.current?.pontoDe(alvo)
    marcarAlvo(alvo)
    if (saida === undefined) return
    const fim = chegada === undefined ? ate : { x: chegada.x, y: chegada.y - TAMANHO_DA_CAIXA.h / 2 }
    puxado.current?.setAttribute('d', `M${saida.x} ${saida.y + TAMANHO_DA_CAIXA.h / 2}L${fim.x} ${fim.y}`)
  }
  const largarFio = () => {
    marcarAlvo(null)
    porFantasma(null)
    puxado.current?.setAttribute('d', '')
  }
  const focar = useCallback((id: string) => {
    setNoTab(id)
    controle.current?.mostrar(id, FOLGA_DA_CAIXA)
    const caixa = [...(mundo.current?.querySelectorAll<HTMLElement>('[data-caixa]') ?? [])].find((uma) => uma.dataset.caixa === id)
    caixa?.querySelector<HTMLElement>('.fx-caixa__corpo')?.focus({ preventScroll: true })
  }, [])
  const verTudo = () => controle.current?.levar(new Map(), controle.current.vistaDeTudo(), true)

  // Escrever o nome: a caixa aparece inteira e do tamanho que se lê.
  const idDoNome = editando?.id
  useLayoutEffect(() => {
    const atual = controle.current
    const ponto = idDoNome === undefined ? undefined : atual?.pontoDe(idDoNome)
    if (atual === null || idDoNome === undefined || ponto === undefined) return
    if (atual.vistaDeAgora().z < LEGIVEL) atual.levar(new Map(), atual.vistaPara([ponto], 0.9), false)
    else atual.mostrar(idDoNome, FOLGA_DA_CAIXA)
  }, [idDoNome])

  useEffect(() => {
    // Pelo quadro, e não na hora: o último passo do ponteiro ainda pode estar esperando para esticar o fio.
    if (ligando === null) controle.current?.desenhar(largarFio)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ligando])

  useImperativeHandle(porta, () => ({
    verTudo,
    aproximar: (fator) => controle.current?.aproximar(fator),
    lugarEm: (x, y) => {
      const caixa = folha.current?.getBoundingClientRect()
      const dentro = caixa !== undefined && x >= caixa.left && x <= caixa.right && y >= caixa.top && y <= caixa.bottom
      return dentro ? (controle.current?.naParede(x, y) ?? null) : null
    },
    meio: () => {
      const caixa = folha.current?.getBoundingClientRect()
      return caixa === undefined || controle.current === null ? { x: 0, y: 0 } : controle.current.naParede(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2)
    },
    fantasma: porFantasma,
    focar,
    enquadrar: () => {
      enquadrar.current = true
    },
  }))

  const caixaDe = (alvo: EventTarget | null) => (alvo instanceof Element ? alvo.closest<HTMLElement>('[data-caixa]')?.dataset.caixa : undefined)

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    const atual = controle.current
    if (atual === null || evento.button > 1 || !evento.isPrimary || !(evento.target instanceof Element) || evento.target.closest('[data-por-cima]') !== null) return
    folha.current?.removeAttribute('data-teclado')
    const base = { deX: evento.clientX, deY: evento.clientY, andou: false }
    const id = caixaDe(evento.target)
    const ponto = id === undefined ? undefined : atual.pontoDe(id)
    if (id !== undefined && ligando === null && evento.target.closest('[data-puxar]') !== null) gesto.current = { t: 'puxar', id, ...base }
    else if (id !== undefined && ponto !== undefined && editavel && evento.button === 0) gesto.current = { t: 'caixa', id, ponto, z: atual.vistaDeAgora().z, ...base }
    else gesto.current = { t: 'folha', vista: atual.vistaDeAgora(), ...base }
    // Preso na própria caixa (ou no que está escrito na seta), e não na folha: é a quem prende o ponteiro que o navegador entrega os dois cliques.
    const quem = evento.target.closest('[data-puxar], [data-caixa], [data-rotulo]') ?? folha.current
    quem?.setPointerCapture(evento.pointerId)
  }

  const passarPorCima = (evento: PointerEvent<HTMLDivElement>) => {
    const atual = controle.current
    if (atual === null || evento.pointerType !== 'mouse') return
    const { clientX, clientY, target } = evento
    const naCaixa = caixaDe(target) !== undefined
    atual.desenhar(() => {
      const ponta = atual.naParede(clientX, clientY)
      if (ligando !== null) {
        const alvo = atual.caixaEm(ponta)
        esticar(ligando, ponta, alvo === ligando ? null : alvo)
        return
      }
      const seta = naCaixa ? null : atual.setaEm(ponta)
      folha.current?.toggleAttribute('data-na-seta', seta !== null)
      for (const caminho of mundo.current?.querySelectorAll<SVGPathElement>('.fx-seta--quente') ?? []) if (caminho.dataset.seta !== seta) caminho.classList.remove('fx-seta--quente')
      if (seta !== null) mundo.current?.querySelector(`[data-seta="${CSS.escape(seta)}"]`)?.classList.add('fx-seta--quente')
    })
  }

  const aoAndar = (evento: PointerEvent<HTMLDivElement>) => {
    const feito = gesto.current
    const atual = controle.current
    if (atual === null) return
    if (feito === null) {
      passarPorCima(evento)
      return
    }
    // O botão soltou onde a folha não viu (a caixa presa saiu da folha no meio do gesto).
    if (evento.buttons === 0) {
      largar(evento, true)
      return
    }
    const dx = evento.clientX - feito.deX
    const dy = evento.clientY - feito.deY
    if (!feito.andou) {
      if (Math.hypot(dx, dy) < FOLGA_DO_CLIQUE) return
      feito.andou = true
      folha.current?.setAttribute('data-gesto', feito.t)
      if (feito.t !== 'folha') caixaNoDom(feito.id)?.classList.add('fx-caixa--levada')
    }
    if (feito.t === 'caixa') atual.arrastar(feito.id, atual.comIma(feito.id, { x: feito.ponto.x + dx / feito.z, y: feito.ponto.y + dy / feito.z }))
    else if (feito.t === 'folha') atual.arrastarParede({ ...feito.vista, x: feito.vista.x + dx, y: feito.vista.y + dy })
    else {
      const ponta = atual.naParede(evento.clientX, evento.clientY)
      atual.desenhar(() => {
        const alvo = atual.caixaEm(ponta)
        esticar(feito.id, ponta, alvo === feito.id ? null : alvo)
        porFantasma(alvo === null ? { x: ponta.x, y: ponta.y + TAMANHO_DA_CAIXA.h / 2 } : null)
      })
    }
  }

  const largar = (evento: PointerEvent<HTMLDivElement>, desistiu: boolean) => {
    const feito = gesto.current
    const atual = controle.current
    if (feito === null || atual === null) return
    gesto.current = null
    folha.current?.removeAttribute('data-gesto')
    if (feito.t !== 'folha') caixaNoDom(feito.id)?.classList.remove('fx-caixa--levada')
    peloTeclado.current = false
    if (feito.t === 'caixa' && feito.andou) {
      const ponto = desistiu ? feito.ponto : atual.comIma(feito.id, { x: feito.ponto.x + (evento.clientX - feito.deX) / feito.z, y: feito.ponto.y + (evento.clientY - feito.deY) / feito.z })
      atual.arrastar(feito.id, ponto)
      setNoTab(feito.id)
      if (!desistiu) aoMover(feito.id, ponto, false)
      return
    }
    if (feito.t === 'puxar') {
      atual.desenhar(largarFio)
      if (desistiu) return
      const ponta = atual.naParede(evento.clientX, evento.clientY)
      const alvo = feito.andou ? atual.caixaEm(ponta) : null
      if (alvo !== null && alvo !== feito.id) aoLigar(feito.id, alvo)
      else if (alvo === null) aoCriarDepois(feito.id, feito.andou ? { x: ponta.x, y: ponta.y + TAMANHO_DA_CAIXA.h / 2 } : null)
      return
    }
    if (feito.andou || desistiu || evento.button !== 0) return
    // Foi um clique: numa caixa, numa seta ou na folha vazia.
    const ponta = atual.naParede(evento.clientX, evento.clientY)
    const id = feito.t === 'caixa' ? feito.id : atual.caixaEm(ponta, 0)
    if (id !== null) {
      setNoTab(id)
      if (ligando !== null) aoLigar(ligando, id)
      else {
        if (id === escolhida) digitacao.current?.clicouDeNovo(id, evento.timeStamp)
        aoEscolher(id)
      }
      return
    }
    if (ligando !== null) {
      aoPedirLigacao(null)
      return
    }
    const seta = evento.target instanceof Element ? (evento.target.closest<HTMLElement>('[data-rotulo]')?.dataset.rotulo ?? atual.setaEm(ponta)) : null
    if (seta !== null) aoEscolherSeta(seta)
    else aoEscolher(null)
  }

  // Enter e Espaço chegam como clique sem ponteiro (`detail` 0); o clique do ponteiro já foi tratado ao soltar.
  const aoClicar = (evento: MouseEvent<HTMLDivElement>) => {
    const id = caixaDe(evento.target)
    if (evento.detail !== 0 || id === undefined || (evento.target instanceof Element && evento.target.closest('[data-por-cima]') !== null)) return
    if (ligando !== null) aoLigar(ligando, id)
    else aoEscolher(id)
  }
  const aoClicarDuasVezes = (evento: MouseEvent<HTMLDivElement>) => {
    const id = caixaDe(evento.target)
    if (id !== undefined && editavel && evento.target instanceof Element && evento.target.closest('[data-puxar], [data-por-cima]') === null) aoEditar(id)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const atual = controle.current
    if (atual === null || evento.altKey || (evento.target instanceof Element && evento.target.closest('[data-por-cima]') !== null)) return
    folha.current?.setAttribute('data-teclado', '')
    const tecla = evento.key.toLowerCase()
    const id = caixaDe(evento.target)
    const caixa = id === undefined ? undefined : caixas.find((uma) => uma.id === id)
    const ponto = id === undefined ? undefined : atual.pontoDe(id)
    const seta = SETAS[evento.key]
    const fazer = (acao: () => void) => {
      evento.preventDefault()
      evento.stopPropagation()
      peloTeclado.current = true
      acao()
    }
    if (evento.ctrlKey || evento.metaKey) {
      if (editavel && (tecla === 'z' || tecla === 'y')) fazer(() => aoAndarNoHistorico(tecla === 'y' || evento.shiftKey ? 'depois' : 'antes'))
      return
    }
    if (tecla === '+' || tecla === '=') fazer(() => atual.aproximar(1.25))
    else if (tecla === '-') fazer(() => atual.aproximar(0.8))
    else if (tecla === '0') fazer(() => atual.levar(new Map(), atual.vistaDeTudo(), false))
    else if (evento.key === 'Escape') {
      if (ligando !== null) fazer(() => aoPedirLigacao(null))
      else if (escolhida !== null || setaAberta !== null) fazer(() => aoEscolher(null))
    } else if (id === undefined || caixa === undefined || ponto === undefined) return
    else if (seta !== undefined && evento.shiftKey && editavel)
      fazer(() => {
        aoMover(id, { x: ponto.x + seta[0] * PASSO_DO_TECLADO, y: ponto.y + seta[1] * PASSO_DO_TECLADO }, true)
        requestAnimationFrame(() => controle.current?.mostrar(id, FOLGA_DA_CAIXA))
      })
    else if (seta !== undefined)
      fazer(() => {
        const outra = atual.vizinho(id, seta[0], seta[1])
        if (outra === null) return
        focar(outra)
        const chegada = controle.current?.pontoDe(outra)
        if (ligando !== null && chegada !== undefined) esticar(ligando, chegada, outra === ligando ? null : outra)
        else if (escolhida !== null) aoEscolher(outra)
      })
    else if (!editavel || evento.repeat) return
    else if (evento.key === 'Enter' && ligando === null) fazer(() => aoEditar(id))
    else if (evento.key === 'Delete' || evento.key === 'Backspace') fazer(() => aoApagar(id))
    else {
      const atalho = atalhoDe(tecla, caixa)
      const nome = digitacao.current?.nome(id, evento, atalho !== null) ?? null
      if (nome !== null)
        fazer(() => {
          if (nome.voltarA !== null) aoDesistirDosAtalhos(nome.voltarA)
          aoEditar(id, nome.texto)
        })
      else if (atalho !== null) {
        digitacao.current?.valeuAtalho(id, evento, passoAgora())
        fazer(atalho)
      }
    }
  }
  /** Antes do campo: a letra que vem logo atrás do N ainda pode ser do nome da caixa de antes. */
  const aoTeclarNoCampo = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (!(evento.target instanceof HTMLTextAreaElement) || evento.altKey || evento.ctrlKey || evento.metaKey || evento.repeat) return
    const nome = digitacao.current?.noCampoNovo(evento) ?? null
    if (nome === null) return
    evento.preventDefault()
    evento.stopPropagation()
    peloTeclado.current = true
    if (nome.voltarA !== null) aoDesistirDosAtalhos(nome.voltarA)
    aoEditar(nome.id, nome.texto)
  }
  const atalhoDe = (tecla: string, { id, tipo }: CaixaDoFluxo): (() => void) | null => {
    if (tecla === 'n' && tipo !== 'fim') return () => aoCriarDepois(id, null)
    if (tecla === 'l' && tipo !== 'fim') return () => aoPedirLigacao(id)
    if (tecla === 'p') return () => aoMarcar(id)
    const novo = TIPOS_DE_CAIXA[Number(tecla) - 1]
    return novo === undefined ? null : () => aoTrocarTipo(id, novo)
  }

  const seguintes = useMemo(() => new Map(jogo.agora === undefined ? [] : jogo.seguintes.map(({ caixa, seta }) => [caixa.id, seta?.id])), [jogo])
  const noCaminho = (id: string): NoCaminho => (id === jogo.agora?.id ? 'agora' : jogo.passos.has(id) ? 'passou' : seguintes.has(id) ? 'seguinte' : jogo.apagadas.has(id) ? 'apagada' : null)
  const setasSeguintes = new Set(seguintes.values())
  const classeDaSeta = ({ id, de }: Fluxo['setas'][number]) => {
    const estado = jogo.setasAcesas.has(id) ? ' e-acesa' : setasSeguintes.has(id) ? ' e-seguinte' : jogo.passos.size > 0 && (jogo.apagadas.has(de) || jogo.passos.has(de)) ? ' e-apagada' : ''
    return `${estado}${id === setaAberta ? ' e-aberta' : ''}`
  }
  return (
    <div
      ref={folha}
      className="fx-folha"
      role="group"
      aria-label="Folha do fluxo. As setas andam pelas caixas, Enter ou começar a digitar escreve o nome, N cria a próxima, L liga a outra, P marca por onde o grupo passou."
      data-ligando={ligando === null ? undefined : ''}
      onPointerDown={aoApertar}
      onPointerMove={aoAndar}
      onPointerUp={(evento) => largar(evento, false)}
      onPointerCancel={(evento) => largar(evento, true)}
      onClick={aoClicar}
      onDoubleClick={aoClicarDuasVezes}
      onKeyDownCapture={aoTeclarNoCampo}
      onKeyDown={aoTeclar}
      onFocus={(evento) => {
        const id = caixaDe(evento.target)
        if (id !== undefined) setNoTab(id)
      }}
    >
      <div ref={mundo} className="fx-mundo">
        <svg className="fx-setas" aria-hidden="true" focusable="false">
          {setas.map((seta) => (
            <SetaNaFolha key={seta.id} id={seta.id} classe={classeDaSeta(seta)} />
          ))}
          <path ref={puxado} className="fx-puxado" />
        </svg>
        {setas.map((seta) => seta.rotulo.trim() !== '' && <RotuloDaSeta key={seta.id} id={seta.id} rotulo={seta.rotulo} classe={classeDaSeta(seta)} />)}
        {caixas.map((caixa) => {
          const nome = nomes.get(caixa.id)
          return (
            <CaixaNaFolha
              key={caixa.id}
              id={caixa.id}
              tipo={caixa.tipo}
              nome={nome?.nome ?? caixa.texto}
              texto={caixa.texto}
              passo={jogo.passos.get(caixa.id)}
              noCaminho={noCaminho(caixa.id)}
              ligada={caixa.cena !== undefined ? 'mapa' : (caixa.verbetes?.length ?? 0) > 0 ? 'verbete' : null}
              quebrada={nome?.quebrada ?? null}
              naLixeira={nome?.naLixeira ?? false}
              escolhida={caixa.id === escolhida}
              noTab={caixa.id === daVez}
              editando={caixa.id === idDoNome ? (editando?.como ?? null) : null}
              editavel={editavel}
              aoEscrever={aoEscrever}
              aoFecharNome={aoFecharNome}
            />
          )
        })}
        <div ref={fantasma} className="fx-fantasma" aria-hidden="true" hidden>
          Solte para criar aqui
        </div>
      </div>
      {children}
    </div>
  )
}
