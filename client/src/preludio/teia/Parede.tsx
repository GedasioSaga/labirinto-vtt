import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, type Ref } from 'react'
import { anelEmVolta } from '../../lib/preparo/anelDaTeia'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { FioNaParede, RostoDaTeia } from '../../lib/preparo/teia'
import { ControleDaParede, type Vista } from './controleDaParede'
import { Fio } from './Fio'
import { Rosto } from './Rosto'

/**
 * A PAREDE: os rostos, os fios e os gestos. Arrastar um rosto o põe em outro
 * lugar; puxar pelo nó de latão estica um fio até outro rosto; clicar traz os
 * ligados para perto e escurece o resto; arrastar o fundo anda; a roda
 * aproxima. No teclado: setas andam pelos rostos, Enter escolhe, Shift+setas
 * movem, L liga, + e − aproximam, 0 mostra tudo, Esc volta.
 */

/** Antes disto o aperto é clique, e não arrasto. */
const FOLGA_DO_CLIQUE = 4
const PASSO_DO_TECLADO = 24
const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }

export interface PortaDaParede {
  verTudo(): void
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
  | { readonly t: 'rosto'; readonly id: string; readonly deX: number; readonly deY: number; readonly ponto: Ponto; readonly z: number; andou: boolean }
  | { readonly t: 'puxar'; readonly id: string; readonly deX: number; readonly deY: number; alvo: string | null; andou: boolean }
  | { readonly t: 'parede'; readonly deX: number; readonly deY: number; readonly vista: Vista; andou: boolean }

interface ParedeProps {
  porta: Ref<PortaDaParede>
  rostos: readonly RostoDaTeia[]
  fios: readonly FioNaParede[]
  lugares: ReadonlyMap<string, Ponto>
  /** Os que a busca e os filtros deixam acesos; `null` = todos. */
  acesos: ReadonlySet<string> | null
  /** O rosto escolhido: os ligados a ele vêm para perto. */
  escolhido: string | null
  fioAberto: string | null
  /** O fio que espera a pergunta ser respondida. */
  esperando: { readonly de: string; readonly para: string } | null
  editavel: boolean
  vistaInicial: Vista | null
  aoMudarVista: (vista: Vista) => void
  aoEscolher: (id: string | null) => void
  aoEscolherFio: (id: string) => void
  aoMover: (id: string, ponto: Ponto) => void
  aoPuxar: (de: string, para: string) => void
  /** Sem com quem: o nó clicado, ou a tecla L. */
  aoLigar: (id: string) => void
  aoDesfazer: () => void
  children?: ReactNode
}

export function Parede({ porta, rostos, fios, lugares, acesos, escolhido, fioAberto, esperando, editavel, vistaInicial, aoMudarVista, aoEscolher, aoEscolherFio, aoMover, aoPuxar, aoLigar, aoDesfazer, children }: ParedeProps) {
  const parede = useRef<HTMLDivElement>(null)
  const mundo = useRef<HTMLDivElement>(null)
  const puxado = useRef<SVGPathElement>(null)
  const dica = useRef<HTMLDivElement>(null)
  const controle = useRef<ControleDaParede | null>(null)
  const gesto = useRef<Gesto | null>(null)
  /** Escolheu pelo teclado: tudo muda na hora, sem movimento. */
  const peloTeclado = useRef(false)
  const vistaDeAntes = useRef<Vista | null>(null)
  const [noTab, setNoTab] = useState<string | null>(null)
  const avisarVista = useRef(aoMudarVista)
  avisarVista.current = aoMudarVista

  const daVez = noTab !== null && rostos.some((rosto) => rosto.id === noTab) ? noTab : (escolhido ?? rostos[0]?.id ?? null)

  /** Os fios do escolhido e quem está na outra ponta, em ordem de rumo: cada um vai para o lado do anel em que já estava. */
  const perto = useMemo(() => {
    const ligados = new Set<string>()
    const dele = escolhido === null ? [] : fios.filter((fio) => fio.de === escolhido || fio.para === escolhido)
    for (const fio of dele) ligados.add(fio.de === escolhido ? fio.para : fio.de)
    return { ids: ligados, fios: dele }
  }, [fios, escolhido])

  const primeira = useRef(true)
  useLayoutEffect(() => {
    if (parede.current === null || mundo.current === null) return
    const novo = new ControleDaParede(parede.current, mundo.current, (vista) => avisarVista.current(vista))
    controle.current = novo
    // Controle novo não sabe a vista nem os lugares: a próxima arrumação é a de quem abre (o modo estrito do React monta duas vezes).
    primeira.current = true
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
    const destinos = new Map(lugares)
    let vista: Vista | null = null
    const centro = escolhido === null ? undefined : lugares.get(escolhido)
    if (escolhido !== null && centro !== undefined) {
      const rumo = (id: string) => {
        const { x, y } = lugares.get(id) ?? centro
        return (Math.atan2(y - centro.y, x - centro.x) + Math.PI * 2.5) % (Math.PI * 2)
      }
      const anel = anelEmVolta(centro, [...perto.ids].sort((a, b) => rumo(a) - rumo(b) || (a < b ? -1 : 1)))
      for (const [id, ponto] of anel) destinos.set(id, ponto)
      vistaDeAntes.current ??= agora.vistaDeAgora()
      vista = agora.vistaPara([centro, ...anel.values()])
    } else if (vistaDeAntes.current !== null) {
      vista = vistaDeAntes.current
      vistaDeAntes.current = null
    }
    if (primeira.current) {
      primeira.current = false
      agora.levar(destinos, vista ?? vistaInicial ?? agora.vistaPara(lugares.values(), 1, 0.4), false)
      if (escolhido !== null) vistaDeAntes.current = vistaInicial ?? agora.vistaPara(lugares.values(), 1, 0.4)
      return
    }
    agora.levar(destinos, vista, !peloTeclado.current)
    peloTeclado.current = false
    // `vistaInicial` só vale na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fios, lugares, rostos, escolhido, perto])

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
  const verTudo = () => controle.current?.levar(new Map(), controle.current.vistaPara(controle.current.todosOsPontos()), true)

  useImperativeHandle(porta, () => ({
    verTudo,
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

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    const agora = controle.current
    if (agora === null || evento.button > 1 || !evento.isPrimary || !(evento.target instanceof Element) || evento.target.closest('[data-por-cima]') !== null) return
    esconderDica()
    parede.current?.removeAttribute('data-teclado')
    const base = { deX: evento.clientX, deY: evento.clientY, andou: false }
    const id = evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto
    const ponto = id === undefined ? undefined : agora.pontoDe(id)
    if (id !== undefined && evento.target.closest('[data-puxar]') !== null) gesto.current = { t: 'puxar', id, alvo: null, ...base }
    // Com um rosto escolhido os lugares são emprestados: arrastar anda a parede, e não troca o lugar de ninguém.
    else if (id !== undefined && ponto !== undefined && editavel && escolhido === null && evento.button === 0) gesto.current = { t: 'rosto', id, ponto, z: agora.vistaDeAgora().z, ...base }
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
      if (atual.t !== 'parede') rostoNoDom(atual.id)?.classList.add('tp-rosto--levado')
    }
    if (atual.t === 'rosto') agora.arrastarRosto(atual.id, { x: atual.ponto.x + dx / atual.z, y: atual.ponto.y + dy / atual.z })
    else if (atual.t === 'parede') agora.arrastarParede({ ...atual.vista, x: atual.vista.x + dx, y: atual.vista.y + dy })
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

  const largar = (evento: PointerEvent<HTMLDivElement>, desistiu: boolean) => {
    const atual = gesto.current
    const agora = controle.current
    if (atual === null || agora === null) return
    gesto.current = null
    parede.current?.removeAttribute('data-gesto')
    marcarAlvo(null)
    if (atual.t !== 'parede') rostoNoDom(atual.id)?.classList.remove('tp-rosto--levado')
    if (atual.t === 'rosto' && atual.andou) {
      const ponto = { x: atual.ponto.x + (evento.clientX - atual.deX) / atual.z, y: atual.ponto.y + (evento.clientY - atual.deY) / atual.z }
      if (desistiu) agora.arrastarRosto(atual.id, atual.ponto)
      else {
        agora.arrastarRosto(atual.id, ponto)
        setNoTab(atual.id)
        aoMover(atual.id, ponto)
      }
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
    // Foi um clique: num rosto, num fio ou na parede vazia.
    peloTeclado.current = false
    const id = atual.t === 'rosto' ? atual.id : agora.rostoEm(agora.naParede(evento.clientX, evento.clientY), 0)
    if (id !== null) {
      setNoTab(id)
      aoEscolher(id === escolhido ? null : id)
      return
    }
    const fio = agora.fioEm(agora.naParede(evento.clientX, evento.clientY))
    if (fio !== null) aoEscolherFio(fio)
    else aoEscolher(null)
  }

  // Enter e Espaço num rosto chegam como clique sem ponteiro (`detail` 0); o clique do ponteiro já foi tratado ao soltar.
  const aoClicar = (evento: MouseEvent<HTMLDivElement>) => {
    const id = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto : undefined
    if (evento.detail !== 0 || id === undefined) return
    peloTeclado.current = true
    aoEscolher(id === escolhido ? null : id)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const agora = controle.current
    if (agora === null || evento.altKey || (evento.target instanceof Element && evento.target.closest('[data-por-cima]') !== null)) return
    parede.current?.setAttribute('data-teclado', '')
    const feita = () => {
      evento.preventDefault()
      evento.stopPropagation()
    }
    if ((evento.ctrlKey || evento.metaKey) && !evento.shiftKey && evento.key.toLowerCase() === 'z') {
      feita()
      peloTeclado.current = true
      aoDesfazer()
      return
    }
    if (evento.ctrlKey || evento.metaKey) return
    const seta = SETAS[evento.key]
    const id = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-rosto]')?.dataset.rosto : undefined
    if (seta !== undefined && id !== undefined) {
      feita()
      const ponto = agora.pontoDe(id)
      if (evento.shiftKey && editavel && escolhido === null && ponto !== undefined) {
        peloTeclado.current = true
        aoMover(id, { x: ponto.x + seta[0] * PASSO_DO_TECLADO, y: ponto.y + seta[1] * PASSO_DO_TECLADO })
        agora.mostrar(id)
        return
      }
      const outro = agora.vizinho(id, seta[0], seta[1])
      if (outro !== null) focar(outro)
    } else if (evento.key === 'Escape') {
      if (escolhido === null && fioAberto === null) return
      feita()
      peloTeclado.current = true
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
      agora.levar(new Map(), agora.vistaPara(agora.todosOsPontos()), false)
    }
  }

  const temEscolhido = escolhido !== null && rostos.some((rosto) => rosto.id === escolhido)
  return (
    <div
      ref={parede}
      className="tp-parede"
      role="group"
      aria-label="Parede da Teia. As setas andam pelos rostos, Enter traz os ligados para perto, L liga a outro, Shift com seta move."
      onPointerDown={aoApertar}
      onPointerMove={aoAndar}
      onPointerUp={(evento) => largar(evento, false)}
      onPointerCancel={(evento) => largar(evento, true)}
      onPointerLeave={esconderDica}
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
          <Rosto key={rosto.id} rosto={rosto} noTab={rosto.id === daVez} perto={temEscolhido && (rosto.id === escolhido || perto.ids.has(rosto.id))} escolhido={rosto.id === escolhido} apagado={acesos !== null && !acesos.has(rosto.id)} puxavel={editavel} />
        ))}
        <div className={`tp-veu${temEscolhido ? ' tp-veu--fechado' : ''}`} aria-hidden="true" />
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
      <div ref={dica} className="tp-dica" role="presentation" hidden />
      {children}
    </div>
  )
}
