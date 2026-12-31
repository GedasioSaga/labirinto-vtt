/**
 * A VITRINE: cada coisa no seu nicho, com luz e plaqueta, em prateleiras com nome e em páginas. É a mesma nas duas telas; quem manda diz o
 * que há em cada plaqueta.
 */
import { VITRINE, grade, pagina, type GradeDaVitrine, type LugarNaVitrine } from '../../regras/loja/grade'
import { VITRINE_Y } from '../arte/cenarios'
import type { MovelDaVitrine } from '../arte/cenarios'
import type { Fotos } from './fotos'
import { SAI } from './movimento'
import { animar, botao, el, icone, trocar, type Filhos } from './pecas'
import type { CoisaNoPalco, JeitoDeExpor } from './pedidos'

const MEIO = 1200
/** A foto passa um pouco da beira da tábua, para a coisa pisar nela. */
const PISA = 7
const ENTRE_PAGINAS_MS = 260
const TUDO = 'tudo'

interface Miolo {
  chave: unknown
  fazer: () => Filhos
}
export interface PecaDaVitrine {
  id: string
  coisa: CoisaNoPalco
  expor?: JeitoDeExpor
  destaque: boolean
  prateleira: string
  estado: 'livre' | 'fora'
  tom?: string
  rotulo: string
  escolhida?: boolean
  plaqueta: Miolo
  marca: Miolo
}
interface Prateleira {
  id: string
  nome: string
}
export interface MostraDaVitrine {
  prateleiras: readonly Prateleira[]
  /** Na ordem da vitrine. */
  pecas: readonly PecaDaVitrine[]
  porPagina: number
  /** O que aparece quando não há nada. */
  convite: Miolo
  /** O que mais vai na aba da prateleira. `campo` toma o lugar do nome enquanto ele é escrito. */
  aba?: (s: Prateleira) => Miolo & { campo?: () => Filhos }
  maisAbas?: () => Filhos
  /** Com uma prateleira só, as abas não aparecem. */
  soComVarias?: boolean
}
/** Entre quais coisas, e em que prateleira, cairia uma coisa solta ali. `fresta`: onde acender. */
export interface OndeCai {
  prateleira?: string
  antesDe?: string
  fresta?: { x: number; y: number; h: number }
}
interface Nicho {
  no: HTMLDivElement
  quadro: HTMLCanvasElement
  peca: HTMLButtonElement
  plaqueta: HTMLDivElement
  marca: HTMLDivElement
  lugar: LugarNaVitrine | null
}
interface Posta extends GradeDaVitrine {
  lista: PecaDaVitrine[]
  coisas: PecaDaVitrine[]
  todas: readonly PecaDaVitrine[]
  quantas: number
  porPagina: number
}
export interface Vitrine {
  no: HTMLDivElement
  abas: HTMLDivElement
  folhas: HTMLDivElement
  mostrar(mostra: MostraDaVitrine): void
  ondeCai(p: { x: number; y: number }): OndeCai | null
  mostrarFresta(onde: OndeCai | null): void
  nichoDe(id: string): { no: HTMLElement; quadro: HTMLCanvasElement; peca: HTMLElement } | null
  /** A prateleira aberta, ou nada quando se vê tudo. */
  aberta(): string | undefined
  abrir(prateleira: string): void
  /** Abre a página em que a coisa está, sem sair do que se via quando dá. */
  achar(id: string): void
  /** As da página, na ordem em que aparecem. */
  naPagina(): string[]
  movel(): MovelDaVitrine
  /** O tamanho da janela mudou: os nichos se refazem no tamanho novo. */
  refazer(): void
}

interface OndeVive {
  fotos: Fotos
  calmo: () => boolean
  /** Pontos da tela por ponto do palco. */
  escala: () => number
  nitidez: () => number
  /** A página ou a prateleira mudou: é hora de repintar. */
  aoVirar: () => void
}

export function criarVitrine({ fotos, calmo, escala, nitidez, aoVirar }: OndeVive): Vitrine {
  const no = el('div', { class: 'vitrine', attr: { role: 'group', 'aria-label': 'Vitrine' } })
  const abas = el('div', { class: 'prateleiras' })
  const folhas = el('div', { class: 'folhas' })
  const vazia = el('div', { class: 'vitrine__vazia' })
  const fresta = el('i', { class: 'vitrine__fresta', attr: { hidden: true } })
  no.append(vazia, fresta)
  const nichos = new Map<string, Nicho>()
  let ver = { prateleira: TUDO, pagina: 0 }
  let posta: Posta = { lista: [], coisas: [], todas: [], quantas: 1, porPagina: 1, lugares: [], linhas: 2, altura: VITRINE.h / 2, tabua: 50, comNome: true }
  let folhaNaTela = ''
  let virouEm = 0

  function virar(para: Partial<typeof ver>): void {
    ver = { ...ver, ...para }
    aoVirar()
  }
  no.addEventListener('wheel', (e) => {
    if (posta.quantas < 2 || (e.target instanceof Element && e.target.closest('[data-roda]') !== null)) return
    e.preventDefault()
    if (performance.now() - virouEm < ENTRE_PAGINAS_MS) return
    virouEm = performance.now()
    virar({ pagina: Math.min(posta.quantas - 1, Math.max(0, ver.pagina + Math.sign(e.deltaY))) })
  }, { passive: false })

  function novoNicho(id: string): Nicho {
    const quadro = el('canvas', { class: 'foto-da-coisa', attr: { 'aria-hidden': 'true' } })
    const peca = botao({ class: 'peca', k: `peca-${id}` }, quadro)
    const [plaqueta, marca] = [el('div', { class: 'plaqueta' }), el('div', { class: 'nicho__marca' })]
    return { no: el('div', { class: 'nicho', attr: { 'data-m': id } }, el('i', { class: 'nicho__luz' }), peca, plaqueta, marca), quadro, peca, plaqueta, marca, lugar: null }
  }
  /** Leva o nicho ao lugar. Quem mudou de lugar desliza; quem acabou de chegar pousa. */
  function assentar(n: Nicho, m: PecaDaVitrine, l: LugarNaVitrine, { tabua, comNome }: GradeDaVitrine, anima: boolean, vez: number): void {
    const antes = n.lugar
    n.lugar = l
    const grande = l.grande === true
    Object.assign(n.no.style, { left: `${MEIO + l.x}px`, top: `${VITRINE_Y + l.y}px`, width: `${l.w}px`, height: `${l.h}px` })
    n.no.style.setProperty('--tabua', `${tabua}px`)
    n.no.dataset.grande = String(grande)
    n.no.dataset.comNome = String(comNome || grande)
    const w = Math.round(l.w * (grande ? 0.9 : 0.97))
    const h = Math.round(l.h - tabua + PISA - (grande ? 14 : 4))
    fotos.mostrar(n.quadro, m.coisa, w, h, { jeito: m.expor, e: nitidez(), aoPintar: (luz) => n.no.style.setProperty('--luz', String(Math.min(1, Math.max(0.3, 1.05 - luz)))) })
    if (!anima || calmo()) return
    if (antes === null) animar(n.no, [{ opacity: 0, transform: 'translateY(-12px) scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 210, delay: Math.min(vez * 24, 300), easing: SAI, fill: 'backwards' })
    else if (Math.abs(antes.x - l.x) + Math.abs(antes.y - l.y) > 1) animar(n.no, [{ transform: `translate(${antes.x - l.x}px, ${antes.y - l.y}px) scale(${antes.w / l.w})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 220, easing: SAI })
  }

  const umaAba = (id: string, nome: string, mais?: ReturnType<NonNullable<MostraDaVitrine['aba']>>): HTMLSpanElement =>
    el('span', { class: 'aba-loja', attr: { 'data-prateleira': id, 'data-ativa': id === ver.prateleira } },
      mais?.campo?.() ?? botao({ class: 'aba-loja__nome', k: `aba-${id}`, attr: { 'aria-pressed': id === ver.prateleira }, aoClicar: () => virar({ prateleira: id, pagina: 0 }) }, nome), mais?.fazer())

  function mostrar({ prateleiras, pecas, porPagina, convite, aba, maisAbas, soComVarias = false }: MostraDaVitrine): void {
    if (ver.prateleira !== TUDO && !prateleiras.some((s) => s.id === ver.prateleira)) ver = { prateleira: TUDO, pagina: 0 }
    const ordem = new Map(prateleiras.map((s, i) => [s.id, i]))
    const lista = ver.prateleira === TUDO ? [...pecas].sort((a, b) => (ordem.get(a.prateleira) ?? 0) - (ordem.get(b.prateleira) ?? 0)) : pecas.filter((m) => m.prateleira === ver.prateleira)
    const { quantas, vale, coisas } = pagina(lista, ver.pagina, porPagina)
    ver.pagina = vale
    const g = grade(coisas.map((m) => m.destaque), escala())
    posta = { lista, coisas, quantas, todas: pecas, porPagina, ...g }
    const folha = `${ver.prateleira}|${vale}`
    const mesmaFolha = folha === folhaNaTela
    folhaNaTela = folha
    const vivas = new Set(coisas.map((m) => m.id))
    for (const [id, n] of nichos) if (!vivas.has(id)) {
      n.no.remove()
      nichos.delete(id)
    }
    let chegam = 0
    coisas.forEach((m, i) => {
      const havia = nichos.get(m.id)
      const n = havia ?? novoNicho(m.id)
      if (havia === undefined) nichos.set(m.id, n)
      // A ordem no código é a dos lugares: é por ela que a tecla Tab anda.
      if (no.children[i] !== n.no) no.insertBefore(n.no, no.children[i] ?? null)
      assentar(n, m, g.lugares[i], g, mesmaFolha, havia === undefined ? chegam++ : 0)
      n.no.dataset.estado = m.estado
      n.no.dataset.tom = m.tom ?? ''
      n.no.dataset.escolhida = String(m.escolhida === true)
      n.peca.setAttribute('aria-label', m.rotulo)
      trocar(n.plaqueta, m.plaqueta.chave, m.plaqueta.fazer)
      trocar(n.marca, m.marca.chave, m.marca.fazer)
    })
    if (!mesmaFolha && !calmo()) animar(no, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })
    vazia.hidden = coisas.length > 0
    trocar(vazia, coisas.length > 0 ? null : [convite.chave], coisas.length > 0 ? () => null : convite.fazer)
    abas.hidden = soComVarias && prateleiras.length < 2
    trocar(abas, [ver.prateleira, prateleiras, abas.hidden, prateleiras.map((s) => aba?.(s).chave)], () => abas.hidden ? null : [umaAba(TUDO, 'Tudo'), prateleiras.map((s) => umaAba(s.id, s.nome, aba?.(s))), maisAbas?.()])
    trocar(folhas, [quantas, vale], () => quantas < 2 ? null : [
      botao({ class: 'folhas__seta folhas__seta--volta', k: 'folha-volta', attr: { 'aria-label': 'Página anterior', disabled: vale === 0 }, aoClicar: () => virar({ pagina: vale - 1 }) }, icone('seta')),
      el('span', { texto: `${vale + 1} de ${quantas}` }),
      botao({ class: 'folhas__seta', k: 'folha-vai', attr: { 'aria-label': 'Próxima página', disabled: vale === quantas - 1 }, aoClicar: () => virar({ pagina: vale + 1 }) }, icone('seta'))])
  }

  const aberta = (): string | undefined => (ver.prateleira === TUDO ? undefined : ver.prateleira)
  return {
    no, abas, folhas, mostrar, aberta,
    abrir: (prateleira) => virar({ prateleira, pagina: 0 }),
    ondeCai(p) {
      if (Math.abs(p.x - MEIO) > 790 || p.y < 78 || p.y > VITRINE_Y + VITRINE.h + 6) return null
      const longe = (l: LugarNaVitrine): number => Math.hypot(Math.max(MEIO + l.x - p.x, 0, p.x - MEIO - l.x - l.w), Math.max(VITRINE_Y + l.y - p.y, 0, p.y - VITRINE_Y - l.y - l.h) * 1.6)
      let i = -1
      posta.lugares.forEach((l, k) => {
        if (i < 0 || longe(l) < longe(posta.lugares[i])) i = k
      })
      if (i < 0) return { prateleira: aberta() }
      const l = posta.lugares[i]
      const depois = p.x > MEIO + l.x + l.w / 2
      const viz = posta.coisas[i]
      const prox: PecaDaVitrine | undefined = posta.lista[posta.lista.indexOf(viz) + (depois ? 1 : 0)]
      return { prateleira: viz.prateleira, antesDe: prox?.prateleira === viz.prateleira ? prox.id : undefined, fresta: { x: MEIO + l.x + (depois ? l.w : 0), y: VITRINE_Y + l.y, h: l.h - posta.tabua } }
    },
    mostrarFresta(onde) {
      const ali = onde?.fresta
      fresta.hidden = ali === undefined
      if (ali === undefined) return
      fresta.style.transform = `translate(${ali.x - 3}px, ${ali.y + 6}px)`
      fresta.style.height = `${ali.h}px`
    },
    nichoDe: (id) => nichos.get(id) ?? null,
    achar(id) {
      const i = posta.lista.findIndex((m) => m.id === id)
      const m = posta.todas.find((x) => x.id === id)
      if (m === undefined || nichos.has(id)) return
      const daCasa = posta.todas.filter((x) => x.prateleira === m.prateleira)
      virar({ prateleira: i >= 0 ? ver.prateleira : m.prateleira, pagina: Math.floor((i >= 0 ? i : daCasa.indexOf(m)) / posta.porPagina) })
    },
    naPagina: () => posta.coisas.map((m) => m.id),
    movel: () => ({ linhas: posta.linhas, altura: posta.altura, tabua: posta.tabua }),
    refazer() {
      for (const n of nichos.values()) n.no.remove()
      nichos.clear()
      folhaNaTela = ''
    },
  }
}
