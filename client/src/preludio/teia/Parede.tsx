import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { semCobrir, type CaixaDoRosto } from '../../lib/preparo/semCobrir'
import type { FioNaParede, RostoDaTeia } from '../../lib/preparo/teia'
import { BordaQueAnda } from '../parede/bordaQueAnda'
import { ComoMover } from './ComoMover'
import { ControleDaParede, type Vista } from './controleDaParede'
import { Fio } from './Fio'
import { Rosto } from './Rosto'

/**
 * A PAREDE: os rostos, os fios e os gestos. Arrastar um rosto o põe em outro
 * lugar, sempre; puxar pelo nó de latão estica um fio até outro rosto; clicar
 * acende as ligações dele, e ninguém sai do lugar; arrastar o fundo anda; a roda
 * aproxima. Com Shift, os ligados vão junto; Shift no vazio é o laço, e no rosto
 * marca mais um: arrastar um marcado leva todos. No teclado: as setas movem o
 * rosto em foco (Shift leva os ligados, Ctrl anda para outro rosto), Enter
 * escolhe, L liga, + e − aproximam, 0 mostra tudo, Esc volta ou larga o que está
 * na mão.
 */

/** Antes disto o aperto é clique, e não arrasto. */
const FOLGA_DO_CLIQUE = 4
const PASSO_DO_TECLADO = 24
/** Fora da parede, em cima da coluna ao lado, o rosto na mão sumiria: ele para na beirada. */
const BEIRADA = 10
/** O mais longe que o "Ver tudo" vai para achar quem foi levado para muito longe. */
const VER_TUDO_ATE = 0.03
/** A faixa da dica e dos botões de aproximar. */
const PE_DA_PAREDE = 40
const NINGUEM: ReadonlySet<string> = new Set()
const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

/** O que a parede mostra depois de uma mudança: `achar` chega perto de quem se procurou, `mostrar` só anda se ele ficou fora da vista, `enquadrar` põe todos na tela. */
export interface Olhar {
  readonly t: 'achar' | 'mostrar' | 'enquadrar'
  readonly ids: readonly string[]
  /** A vista a que se volta antes. */
  readonly de?: Vista
  /** Foi pela tecla: na hora, sem movimento. */
  readonly naHora?: boolean
}

function vistaDoOlhar(controle: ControleDaParede, { t, ids, de }: Olhar, lugares: ReadonlyMap<string, Ponto>): Vista | null {
  const pontos = ids.flatMap((id) => lugares.get(id) ?? [])
  const [primeiro] = pontos
  if (primeiro === undefined) return de ?? null
  if (t === 'enquadrar') return controle.vistaPara(pontos, 1, VER_TUDO_ATE)
  const base = de ?? controle.vistaDeAgora()
  if (t === 'achar') return controle.vistaAchando(primeiro, base) ?? de ?? null
  return (pontos.some((ponto) => controle.vistaCom(ponto, undefined, base) === null) ? null : controle.vistaCom(primeiro, undefined, base)) ?? de ?? null
}

export interface PortaDaParede {
  verTudo(): void
  vista(): Vista | null
  aproximar(fator: number): void
  /** O lugar na parede debaixo deste ponto da tela; `null` = fora dela. */
  lugarEm(clientX: number, clientY: number): Ponto | null
  rostoEm(clientX: number, clientY: number): string | null
  /** Acende (ou apaga, com `null`) o rosto que receberia o que se está arrastando. */
  marcarAlvo(id: string | null): void
  meio(): Ponto
  focar(id: string): void
}

type Gesto =
  /** `pegos`: quanto cada um está longe do ponteiro; `eram`: de onde saíram. */
  | { readonly t: 'rosto'; readonly id: string; readonly comLigados: boolean; readonly deX: number; readonly deY: number; readonly moldura: DOMRect; readonly borda: BordaQueAnda; ponteiro: Ponto; pegos: ReadonlyMap<string, Ponto>; eram: ReadonlyMap<string, Ponto>; andou: boolean }
  /** Um rosto que agora não pode sair do lugar. */
  | { readonly t: 'parado'; readonly id: string; readonly deX: number; readonly deY: number; andou: boolean }
  | { readonly t: 'laco'; readonly deX: number; readonly deY: number; readonly canto: Ponto; readonly caixas: ReadonlyMap<string, CaixaDoRosto>; pegou: ReadonlySet<string>; andou: boolean }
  | { readonly t: 'puxar'; readonly id: string; readonly deX: number; readonly deY: number; alvo: string | null; andou: boolean }
  | { readonly t: 'parede'; readonly deX: number; readonly deY: number; readonly vista: Vista; andou: boolean }

interface ParedeProps {
  porta: Ref<PortaDaParede>
  rostos: readonly RostoDaTeia[]
  fios: readonly FioNaParede[]
  /** Onde cada um aparece: o lugar dele, ou o emprestado enquanto está junto em volta de alguém. */
  lugares: ReadonlyMap<string, Ponto>
  /** Os que a busca e os filtros deixam acesos; `null` = todos. */
  acesos: ReadonlySet<string> | null
  /** O rosto escolhido: as ligações dele ficam acesas. */
  escolhido: string | null
  /** Os ligados estão em volta dele, por cima de quem mora ali. */
  juntos: boolean
  olhar: Olhar | null
  fioAberto: string | null
  /** O fio que espera a pergunta ser respondida. */
  esperando: { readonly de: string; readonly para: string } | null
  editavel: boolean
  /** A dica de como mover cabe agora (nada mais flutua no pé da parede). */
  comDica: boolean
  vistaInicial: Vista | null
  aoMudarVista: (vista: Vista) => void
  aoEscolher: (id: string | null) => void
  aoEscolherFio: (id: string) => void
  aoMover: (mudanca: ReadonlyMap<string, Ponto>, junto?: string) => void
  /** Tentou arrastar com a parede parada. */
  aoRecusar: () => void
  aoPuxar: (de: string, para: string) => void
  /** Sem com quem: o nó clicado, ou a tecla L. */
  aoLigar: (id: string) => void
  children?: ReactNode
}

export function Parede({ porta, rostos, fios, lugares, acesos, escolhido, juntos, olhar, fioAberto, esperando, editavel, comDica, vistaInicial, aoMudarVista, aoEscolher, aoEscolherFio, aoMover, aoRecusar, aoPuxar, aoLigar, children }: ParedeProps) {
  const parede = useRef<HTMLDivElement>(null)
  const mundo = useRef<HTMLDivElement>(null)
  const puxado = useRef<SVGPathElement>(null)
  const dica = useRef<HTMLDivElement>(null)
  const laco = useRef<HTMLDivElement>(null)
  const controle = useRef<ControleDaParede | null>(null)
  const gesto = useRef<Gesto | null>(null)
  /** Escolheu pelo teclado: tudo muda na hora, sem movimento. */
  const peloTeclado = useRef(false)
  const olhado = useRef<Olhar | null>(null)
  const [noTab, setNoTab] = useState<string | null>(null)
  const [marcadosAntes, setMarcados] = useState(NINGUEM)
  const avisarVista = useRef(aoMudarVista)
  avisarVista.current = aoMudarVista

  const daVez = noTab !== null && rostos.some((rosto) => rosto.id === noTab) ? noTab : (escolhido ?? rostos[0]?.id ?? null)

  /** Os fios do escolhido e quem está na outra ponta. */
  const perto = useMemo(() => {
    const ligados = new Set<string>()
    const dele = escolhido === null ? [] : fios.filter((fio) => fio.de === escolhido || fio.para === escolhido)
    for (const fio of dele) ligados.add(fio.de === escolhido ? fio.para : fio.de)
    return { ids: ligados, fios: dele }
  }, [fios, escolhido])

  /** Os marcados que estão na parede agora: a campanha pode ter mudado, e na visão da jogadora ninguém se move. */
  const marcados = useMemo(() => (editavel && marcadosAntes.size > 0 ? new Set(rostos.map((rosto) => rosto.id).filter((id) => marcadosAntes.has(id))) : NINGUEM), [editavel, marcadosAntes, rostos])

  const primeira = useRef(true)
  useLayoutEffect(() => {
    if (parede.current === null || mundo.current === null) return
    const novo = new ControleDaParede(parede.current, mundo.current, (vista) => avisarVista.current(vista), undefined, PE_DA_PAREDE)
    controle.current = novo
    // Controle novo não sabe a vista nem os lugares: a próxima arrumação é a de quem abre (o modo estrito do React monta duas vezes).
    primeira.current = true
    olhado.current = null
    return () => {
      novo.soltar()
      controle.current = null
    }
  }, [])

  // O React desenhou: rostos e fios vão ao lugar antes de a tela pintar.
  useLayoutEffect(() => {
    const agora = controle.current
    if (agora === null) return
    agora.ligar(fios, lugares)
    const novo = olhar === olhado.current ? null : olhar
    olhado.current = olhar
    // A outra janela moveu alguém no meio de um arrasto daqui: quem está na mão fica nela.
    const naMao = gesto.current?.t === 'rosto' && gesto.current.andou ? gesto.current.pegos : null
    const destinos = naMao === null ? lugares : new Map([...lugares].filter(([id]) => !naMao.has(id)))
    if (primeira.current) {
      primeira.current = false
      agora.levar(destinos, agora.adaptar(vistaInicial) ?? agora.vistaPara(lugares.values(), 1, 0.4), false)
      if (novo !== null) agora.levar(new Map(), vistaDoOlhar(agora, novo, lugares), false)
      return
    }
    agora.levar(destinos, novo === null ? null : vistaDoOlhar(agora, novo, lugares), !peloTeclado.current && novo?.naHora !== true)
    peloTeclado.current = false
    // `vistaInicial` só vale na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fios, lugares, rostos, escolhido, olhar])

  // O fio que espera resposta fica esticado entre os dois enquanto a pergunta está aberta.
  useLayoutEffect(() => {
    const caminho = puxado.current
    const de = esperando === null ? undefined : controle.current?.pontoDe(esperando.de)
    const para = esperando === null ? undefined : controle.current?.pontoDe(esperando.para)
    if (caminho === null || gesto.current?.t === 'puxar') return
    caminho.setAttribute('d', de === undefined || para === undefined ? '' : `M${de.x} ${de.y}L${para.x} ${para.y}`)
  }, [esperando, lugares, escolhido])

  // A roda precisa de `passive: false` para não rolar a página: o React registra passiva.
  useEffect(() => {
    const caixa = parede.current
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

  const rostoNoDom = (id: string | null) => (id === null ? undefined : [...(mundo.current?.querySelectorAll<HTMLElement>('[data-rosto]') ?? [])].find((rosto) => rosto.dataset.rosto === id))
  const marcarAlvo = (id: string | null) => {
    for (const marcado of mundo.current?.querySelectorAll('.tp-rosto--alvo') ?? []) if ((marcado as HTMLElement).dataset.rosto !== id) marcado.classList.remove('tp-rosto--alvo')
    rostoNoDom(id)?.classList.add('tp-rosto--alvo')
  }
  const focar = (id: string) => {
    setNoTab(id)
    controle.current?.mostrar(id)
    rostoNoDom(id)?.focus({ preventScroll: true })
  }
  /** O fio debaixo do ponteiro fica mais grosso e diz a frase inteira. */
  const fioQuente = useRef<string | null>(null)
  const esquentar = (id: string | null) => {
    if (fioQuente.current === id) return
    fioQuente.current = id
    for (const caminho of mundo.current?.querySelectorAll<SVGPathElement>('[data-fio]') ?? []) caminho.classList.toggle('tp-fio--quente', id !== null && caminho.dataset.fio === id)
    parede.current?.toggleAttribute('data-no-fio', id !== null)
  }
  const esconderDica = () => {
    if (dica.current !== null) dica.current.hidden = true
    esquentar(null)
  }
  const verTudo = () => controle.current?.levar(new Map(), controle.current.vistaPara(controle.current.todosOsPontos(), 1, VER_TUDO_ATE), true)

  useImperativeHandle(porta, () => ({
    verTudo,
    vista: () => controle.current?.vistaDeAgora() ?? null,
    aproximar: (fator) => controle.current?.aproximar(fator),
    lugarEm: (x, y) => {
      const caixa = parede.current?.getBoundingClientRect()
      const dentro = caixa !== undefined && x >= caixa.left && x <= caixa.right && y >= caixa.top && y <= caixa.bottom
      return dentro ? (controle.current?.naParede(x, y) ?? null) : null
    },
    rostoEm: (x, y) => (controle.current === null ? null : controle.current.rostoEm(controle.current.naParede(x, y))),
    marcarAlvo,
    meio: () => {
      const caixa = parede.current?.getBoundingClientRect()
      return caixa === undefined || controle.current === null ? { x: 0, y: 0 } : controle.current.naParede(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2)
    },
    focar,
  }))

  /** Quem anda quando se arrasta este: ele, ou todos os marcados se ele é um; com Shift, também os ligados a ele. */
  const quemVai = (id: string, comLigados: boolean): string[] => {
    const vao = new Set([id, ...(marcados.has(id) ? marcados : [])])
    if (comLigados) for (const fio of fios) if (fio.de === id || fio.para === id) vao.add(fio.de === id ? fio.para : fio.de)
    return [...vao]
  }
  /** Marca ou desmarca. Quem estava escolhido entra na conta: era ele e mais este. */
  const marcar = (id: string) => {
    const novos = new Set(marcados.size === 0 && escolhido !== null && escolhido !== id ? [escolhido] : marcados)
    if (!novos.delete(id)) novos.add(id)
    setMarcados(novos)
    if (escolhido !== null) aoEscolher(null)
  }

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    const agora = controle.current
    if (agora === null || evento.button > 1 || !evento.isPrimary || !(evento.target instanceof Element) || evento.target.closest('[data-por-cima]') !== null) return
    esconderDica()
    parede.current?.removeAttribute('data-teclado')
    const base = { deX: evento.clientX, deY: evento.clientY, andou: false }
    const id = evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto
    if (id !== undefined && evento.target.closest('[data-puxar]') !== null) gesto.current = { t: 'puxar', id, alvo: null, ...base }
    else if (id !== undefined && evento.button === 0) gesto.current = editavel ? { t: 'rosto', id, comLigados: evento.shiftKey, moldura: evento.currentTarget.getBoundingClientRect(), borda: new BordaQueAnda(), ponteiro: { x: evento.clientX, y: evento.clientY }, pegos: new Map(), eram: new Map(), ...base } : { t: 'parado', id, ...base }
    else if (evento.shiftKey && editavel && evento.button === 0) gesto.current = { t: 'laco', canto: agora.naParede(evento.clientX, evento.clientY), caixas: agora.caixas(), pegou: NINGUEM, ...base }
    else gesto.current = { t: 'parede', vista: agora.vistaDeAgora(), ...base }
    parede.current?.setPointerCapture(evento.pointerId)
  }

  const passarPorCima = (evento: PointerEvent<HTMLDivElement>) => {
    const agora = controle.current
    const caixa = dica.current
    if (agora === null || caixa === null || evento.pointerType !== 'mouse') return
    const { clientX, clientY, target } = evento
    const livre = target instanceof Element && target.closest('[data-rosto], [data-por-cima]') === null
    agora.desenhar(() => {
      const id = livre ? agora.fioEm(agora.naParede(clientX, clientY)) : null
      const fio = id === null ? undefined : fios.find((cada) => cada.id === id)
      if (fio === undefined || parede.current === null) {
        esconderDica()
        return
      }
      esquentar(id)
      const nome = (de: string) => rostos.find((rosto) => rosto.id === de)?.nome ?? ''
      const { left, top } = parede.current.getBoundingClientRect()
      caixa.textContent = `${nome(fio.de)} ${fio.tipo} ${nome(fio.para)}${fio.segredo ? ' (secreta)' : ''}`
      caixa.style.transform = `translate(${clientX - left + 14}px, ${clientY - top + 16}px)`
      caixa.hidden = false
    })
  }

  /** O arrasto começou: quem vai junto, e onde cada um está em relação ao ponteiro. */
  const pegar = (atual: Extract<Gesto, { t: 'rosto' }>, agora: ControleDaParede) => {
    agora.parar()
    const ponta = agora.naParede(atual.deX, atual.deY)
    atual.eram = new Map(
      quemVai(atual.id, atual.comLigados).flatMap((id) => {
        const ponto = agora.pontoDe(id)
        return ponto === undefined ? [] : [[id, ponto] as const]
      }),
    )
    atual.pegos = new Map([...atual.eram].map(([id, { x, y }]) => [id, { x: x - ponta.x, y: y - ponta.y }]))
    for (const id of atual.pegos.keys()) rostoNoDom(id)?.toggleAttribute('data-levado', true)
  }
  /** O laço vai do canto em que começou até o ponteiro, e acende quem já pegou. Quem a busca ou o filtro apagou não entra. */
  const estenderLaco = (atual: Extract<Gesto, { t: 'laco' }>, agora: ControleDaParede, x: number, y: number) => {
    const caixa = laco.current
    if (caixa === null || parede.current === null) return
    const { left, top } = parede.current.getBoundingClientRect()
    caixa.style.transform = `translate(${Math.min(x, atual.deX) - left}px, ${Math.min(y, atual.deY) - top}px)`
    caixa.style.width = `${Math.abs(x - atual.deX)}px`
    caixa.style.height = `${Math.abs(y - atual.deY)}px`
    const pegos = agora.rostosEntre(atual.canto, agora.naParede(x, y), atual.caixas)
    atual.pegou = acesos === null ? pegos : new Set([...pegos].filter((id) => acesos.has(id)))
    for (const rosto of mundo.current?.querySelectorAll<HTMLElement>('[data-rosto]') ?? []) rosto.toggleAttribute('data-no-laco', atual.pegou.has(rosto.dataset.rosto ?? ''))
  }
  const debaixoDoPonteiro = ({ ponteiro, moldura, pegos }: Extract<Gesto, { t: 'rosto' }>, agora: ControleDaParede): Map<string, Ponto> => {
    const dentro = (onde: number, de: number, ate: number) => Math.max(de + BEIRADA, Math.min(ate - BEIRADA, onde))
    const ponta = agora.naParede(dentro(ponteiro.x, moldura.left, moldura.right), dentro(ponteiro.y, moldura.top, moldura.bottom), moldura)
    return new Map([...pegos].map(([id, { x, y }]) => [id, { x: ponta.x + x, y: ponta.y + y }]))
  }
  /** Uma vez por quadro. Perto da borda a parede anda mesmo com o ponteiro parado, e quem está na mão continua debaixo dele. */
  const levarNaMao = () => {
    const atual = gesto.current
    const agora = controle.current
    if (agora === null || atual?.t !== 'rosto') return
    const anda = atual.borda.passo(atual.ponteiro, atual.moldura, performance.now())
    if (anda !== null && (anda.x !== 0 || anda.y !== 0)) agora.andar(anda)
    agora.moverJuntos(debaixoDoPonteiro(atual, agora))
    if (anda !== null) agora.desenhar(levarNaMao)
  }

  const aoAndar = (evento: PointerEvent<HTMLDivElement>) => {
    const atual = gesto.current
    const agora = controle.current
    if (agora === null) return
    if (atual === null) {
      passarPorCima(evento)
      return
    }
    const dx = evento.clientX - atual.deX
    const dy = evento.clientY - atual.deY
    if (!atual.andou) {
      if (Math.hypot(dx, dy) < FOLGA_DO_CLIQUE) return
      atual.andou = true
      parede.current?.setAttribute('data-gesto', atual.t)
      if (atual.t === 'rosto') pegar(atual, agora)
      else if (atual.t === 'puxar') rostoNoDom(atual.id)?.toggleAttribute('data-levado', true)
      else if (atual.t === 'parado') aoRecusar()
    }
    if (atual.t === 'parado') return
    if (atual.t === 'rosto') {
      atual.ponteiro = { x: evento.clientX, y: evento.clientY }
      agora.desenhar(levarNaMao)
    } else if (atual.t === 'laco') {
      const { clientX, clientY } = evento
      agora.desenhar(() => estenderLaco(atual, agora, clientX, clientY))
    } else if (atual.t === 'parede') agora.arrastarParede({ ...atual.vista, x: atual.vista.x + dx, y: atual.vista.y + dy })
    else {
      const ponta = agora.naParede(evento.clientX, evento.clientY)
      agora.desenhar(() => {
        const de = agora.pontoDe(atual.id)
        const alvo = agora.rostoEm(ponta)
        atual.alvo = alvo === atual.id ? null : alvo
        marcarAlvo(atual.alvo)
        const fim = (atual.alvo === null ? undefined : agora.pontoDe(atual.alvo)) ?? ponta
        if (de !== undefined) puxado.current?.setAttribute('d', `M${de.x} ${de.y}L${fim.x} ${fim.y}`)
      })
    }
  }

  const largar = (evento: Pick<PointerEvent, 'clientX' | 'clientY' | 'button' | 'shiftKey'>, desistiu: boolean) => {
    const atual = gesto.current
    const agora = controle.current
    if (atual === null || agora === null) return
    gesto.current = null
    parede.current?.removeAttribute('data-gesto')
    marcarAlvo(null)
    for (const levado of mundo.current?.querySelectorAll('[data-levado]') ?? []) levado.removeAttribute('data-levado')
    if (atual.t === 'rosto' && atual.andou) {
      peloTeclado.current = false
      // O quadro que ainda não desenhou não pode pôr o rosto de volta na mão.
      agora.desenhar(() => undefined)
      if (desistiu) {
        agora.levar(atual.eram, null, false)
        return
      }
      atual.ponteiro = { x: evento.clientX, y: evento.clientY }
      const largados = debaixoDoPonteiro(atual, agora)
      agora.moverJuntos(largados)
      setNoTab(atual.id)
      // Levou outro: a marcação era de quem ficou.
      if (!marcados.has(atual.id)) setMarcados(NINGUEM)
      aoMover(semCobrir(largados, agora.ondeEstao(), agora.caixas()))
      return
    }
    if (atual.t === 'laco' && atual.andou) {
      agora.desenhar(() => undefined)
      if (!desistiu) estenderLaco(atual, agora, evento.clientX, evento.clientY)
      for (const rosto of mundo.current?.querySelectorAll('[data-no-laco]') ?? []) rosto.removeAttribute('data-no-laco')
      if (desistiu || atual.pegou.size === 0) return
      setMarcados(new Set([...marcados, ...atual.pegou]))
      // O escolhido escurece os outros, e o que importa agora são os marcados.
      if (escolhido !== null) aoEscolher(null)
      return
    }
    if (atual.t === 'puxar') {
      const alvo = atual.andou && !desistiu ? agora.rostoEm(agora.naParede(evento.clientX, evento.clientY)) : null
      if (alvo !== null && alvo !== atual.id) aoPuxar(atual.id, alvo)
      else {
        agora.desenhar(() => puxado.current?.setAttribute('d', ''))
        if (!atual.andou) aoLigar(atual.id)
      }
      return
    }
    if (atual.andou || desistiu || evento.button !== 0) return
    // Foi um clique: num rosto, num fio ou na parede vazia. Com Shift, no vazio, foi um laço que não saiu do lugar.
    peloTeclado.current = false
    if (atual.t === 'laco') return
    const id = atual.t === 'rosto' || atual.t === 'parado' ? atual.id : agora.rostoEm(agora.naParede(evento.clientX, evento.clientY), 0)
    if (id !== null) {
      setNoTab(id)
      if (evento.shiftKey && editavel) marcar(id)
      else {
        setMarcados(NINGUEM)
        aoEscolher(id === escolhido ? null : id)
      }
      return
    }
    const fio = agora.fioEm(agora.naParede(evento.clientX, evento.clientY))
    if (fio !== null) aoEscolherFio(fio)
    else {
      setMarcados(NINGUEM)
      aoEscolher(null)
    }
  }

  // Esc com algo na mão larga e devolve, antes de qualquer outro Esc da página.
  const desistir = useRef(() => undefined as void)
  desistir.current = () => largar({ clientX: 0, clientY: 0, button: 0, shiftKey: false }, true)
  useEffect(() => {
    const aoTeclarNaPagina = (evento: globalThis.KeyboardEvent) => {
      const atual = gesto.current
      if (evento.key !== 'Escape' || atual === null || !atual.andou || atual.t === 'parede' || atual.t === 'parado') return
      evento.preventDefault()
      evento.stopPropagation()
      desistir.current()
    }
    window.addEventListener('keydown', aoTeclarNaPagina, true)
    return () => window.removeEventListener('keydown', aoTeclarNaPagina, true)
  }, [])

  // Enter e Espaço num rosto chegam como clique sem ponteiro (`detail` 0); o clique do ponteiro já foi tratado ao soltar.
  const aoClicar = (evento: MouseEvent<HTMLDivElement>) => {
    const id = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto : undefined
    if (evento.detail !== 0 || id === undefined) return
    peloTeclado.current = true
    if (evento.shiftKey && editavel) marcar(id)
    else {
      setMarcados(NINGUEM)
      aoEscolher(id === escolhido ? null : id)
    }
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const agora = controle.current
    if (agora === null || evento.altKey || (evento.target instanceof Element && evento.target.closest('[data-por-cima]') !== null)) return
    const feita = () => {
      evento.preventDefault()
      evento.stopPropagation()
    }
    const seta = SETAS[evento.key]
    const comCtrl = evento.ctrlKey || evento.metaKey
    // Shift sozinho, ou um Ctrl+Z, é de quem está com a mão no mouse: a dica e o movimento continuam os dele.
    if (evento.key === 'Shift' || evento.key === 'Control' || (comCtrl && seta === undefined)) return
    parede.current?.setAttribute('data-teclado', '')
    const id = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto : undefined
    if (seta !== undefined && id !== undefined) {
      feita()
      if (editavel && !comCtrl) {
        const passo = { x: seta[0] * PASSO_DO_TECLADO, y: seta[1] * PASSO_DO_TECLADO }
        const vao = new Map(
          quemVai(id, evento.shiftKey).flatMap((cada) => {
            const ponto = lugares.get(cada)
            return ponto === undefined ? [] : [[cada, { x: ponto.x + passo.x, y: ponto.y + passo.y }] as const]
          }),
        )
        peloTeclado.current = true
        if (!marcados.has(id)) setMarcados(NINGUEM)
        // Setas seguidas nos mesmos rostos são um gesto só para o desfazer.
        aoMover(semCobrir(vao, agora.ondeEstao(), agora.caixas(), passo), `setas ${[...vao.keys()].join(' ')}`)
        return
      }
      const outro = agora.vizinho(id, seta[0], seta[1])
      if (outro !== null) focar(outro)
    } else if (evento.key === 'Escape') {
      if (escolhido === null && fioAberto === null && marcados.size === 0) return
      feita()
      peloTeclado.current = true
      setMarcados(NINGUEM)
      aoEscolher(null)
    } else if (evento.key.toLowerCase() === 'l' && id !== undefined && editavel) {
      feita()
      aoLigar(id)
    } else if (evento.key === '+' || evento.key === '=') {
      feita()
      agora.aproximar(1.25)
    } else if (evento.key === '-') {
      feita()
      agora.aproximar(0.8)
    } else if (evento.key === '0') {
      feita()
      agora.levar(new Map(), agora.vistaPara(agora.todosOsPontos(), 1, VER_TUDO_ATE), false)
    }
  }

  const temEscolhido = escolhido !== null && rostos.some((rosto) => rosto.id === escolhido)
  return (
    <div
      ref={parede}
      className="tp-parede"
      data-editavel={editavel ? '' : undefined}
      role="group"
      aria-label={`Parede da Teia. ${editavel ? 'As setas movem o rosto, com Shift levam também os ligados, com Ctrl andam para outro rosto. Enter mostra as ligações dele, Shift com Enter marca, L liga a outro.' : 'As setas andam pelos rostos, Enter mostra as ligações dele.'}`}
      onPointerDown={aoApertar}
      onPointerMove={aoAndar}
      onPointerUp={(evento) => largar(evento, false)}
      onPointerCancel={(evento) => largar(evento, true)}
      onPointerLeave={esconderDica}
      // O retrato é uma imagem, e o navegador a levaria embora no meio do arrasto, cancelando o gesto.
      onDragStart={(evento) => evento.preventDefault()}
      onClick={aoClicar}
      onKeyDown={aoTeclar}
      onFocus={(evento) => {
        const id = evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto
        if (id !== undefined) setNoTab(id)
      }}
    >
      <div ref={mundo} className="tp-mundo">
        <svg className="tp-fios" aria-hidden="true" focusable="false">
          {fios.map((fio) => (
            <Fio key={fio.id} fio={fio} aberto={fioAberto === fio.id} apagado={acesos !== null && !(acesos.has(fio.de) && acesos.has(fio.para))} />
          ))}
        </svg>
        {rostos.map((rosto) => (
          <Rosto key={rosto.id} rosto={rosto} noTab={rosto.id === daVez} perto={temEscolhido && (rosto.id === escolhido || perto.ids.has(rosto.id))} escolhido={rosto.id === escolhido} marcado={marcados.has(rosto.id)} apagado={acesos !== null && !acesos.has(rosto.id)} puxavel={editavel} />
        ))}
        <div className={`tp-veu${temEscolhido ? (juntos ? ' tp-veu--juntos' : ' tp-veu--fechado') : ''}`} aria-hidden="true" />
        <svg className="tp-fios tp-fios--perto" aria-hidden="true" focusable="false">
          {temEscolhido && perto.fios.map((fio) => <Fio key={fio.id} fio={fio} aberto={fioAberto === fio.id} apagado={false} />)}
          <path ref={puxado} className="tp-puxado" />
        </svg>
        {temEscolhido &&
          perto.fios.map((fio) => (
            <span key={fio.id} className={`tp-rotulo tp-cor--${fio.cor}`} data-rotulo={fio.id} aria-hidden="true">
              {fio.tipo}
              <svg viewBox="0 0 10 10" focusable="false">
                <path d="M2 1.5 8 5 2 8.5z" />
              </svg>
            </span>
          ))}
      </div>
      <div ref={laco} className="tp-laco" aria-hidden="true" />
      <div ref={dica} className="tp-dica" role="presentation" hidden />
      {comDica && <ComoMover marcados={marcados.size} juntos={juntos} />}
      {children}
    </div>
  )
}
