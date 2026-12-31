// A VITRINE: cada coisa no seu nicho, com luz e plaqueta, em prateleiras com nome e em páginas. É a mesma nas duas telas; quem manda diz o
// que há em cada plaqueta.
import { VITRINE, grade, pagina } from '../conta/grade.js'
import { VITRINE_Y } from '../arte/cenarios.js'
import { botao, el, icone, trocar } from './nucleo.js'
import { mostrarNoQuadro } from './fotos.js'

const MEIO = 1200
/** A foto passa um pouco da beira da tábua, para a coisa pisar nela. */
const PISA = 7
const ENTRE_PAGINAS = 260
const SAI = 'cubic-bezier(0.23, 1, 0.32, 1)'
const TUDO = 'tudo'

/** `escala()`: pontos da tela por ponto do palco. `aoVirar`: a página ou a prateleira mudou, é hora de repintar. */
export function criarVitrine(nucleo, escala, aoVirar) {
  const no = el('div', { class: 'vitrine', role: 'group', 'aria-label': 'Vitrine' })
  const abas = el('div', { class: 'prateleiras' })
  const folhas = el('div', { class: 'folhas' })
  const vazia = el('div', { class: 'vitrine__vazia' })
  const fresta = el('i', { class: 'vitrine__fresta', hidden: true })
  no.append(vazia, fresta)
  const nichos = new Map()
  let ver = { prateleira: TUDO, pagina: 0 }
  let posta = { lista: [], coisas: [], todas: [], lugares: [], linhas: 2, altura: VITRINE.h / 2, tabua: 50 }
  let folhaNaTela = ''

  function virar(para) { ver = { ...ver, ...para }; aoVirar() }
  let virouEm = 0
  no.addEventListener('wheel', (e) => {
    if (e.target.closest('[data-roda]') || posta.quantas < 2) return
    e.preventDefault()
    if (performance.now() - virouEm < ENTRE_PAGINAS) return
    virouEm = performance.now()
    virar({ pagina: Math.min(posta.quantas - 1, Math.max(0, ver.pagina + Math.sign(e.deltaY))) })
  }, { passive: false })

  function novoNicho(m) {
    const quadro = el('canvas', { class: 'foto', 'aria-hidden': 'true' })
    const n = el('div', { class: 'nicho', 'data-m': m.id }, el('i', { class: 'nicho__luz' }), el('button', { type: 'button', class: 'peca', k: `peca-${m.id}` }, quadro), el('div', { class: 'plaqueta' }), el('div', { class: 'nicho__marca' }))
    n.quadro = quadro
    return n
  }
  /** Leva o nicho ao lugar. Quem mudou de lugar desliza; quem acabou de chegar pousa. */
  function assentar(n, m, l, { tabua, comNome }, anima, vez) {
    const antes = n.lugar
    n.lugar = l
    Object.assign(n.style, { left: `${MEIO + l.x}px`, top: `${VITRINE_Y + l.y}px`, width: `${l.w}px`, height: `${l.h}px` })
    n.style.setProperty('--tabua', `${tabua}px`)
    n.dataset.grande = !!l.grande
    n.dataset.comNome = comNome || !!l.grande
    const w = Math.round(l.w * (l.grande ? 0.9 : 0.97))
    const h = Math.round(l.h - tabua + PISA - (l.grande ? 14 : 4))
    mostrarNoQuadro(n.quadro, m.coisa, w, h, { jeito: m.expor, aoPintar: (luz) => n.style.setProperty('--luz', String(Math.min(1, Math.max(0.3, 1.05 - luz)))) })
    if (!anima || nucleo.calmo) return
    if (!antes) n.animate([{ opacity: 0, transform: 'translateY(-12px) scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 210, delay: Math.min(vez * 24, 300), easing: SAI, fill: 'backwards' })
    else if (Math.abs(antes.x - l.x) + Math.abs(antes.y - l.y) > 1) n.animate([{ transform: `translate(${antes.x - l.x}px, ${antes.y - l.y}px) scale(${antes.w / l.w})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 220, easing: SAI })
  }

  /**
   * `prateleiras`: { id, nome }. `pecas`: { id, coisa, expor, destaque, prateleira, estado, tom, rotulo, escolhida, plaqueta, marca }, na
   * ordem da vitrine; `plaqueta` e `marca` são { chave, fazer }. `convite`: { chave, fazer } de quando não há nada. `aba(s)`: o que mais vai
   * na aba, { chave, fazer, campo? }; `campo` toma o lugar do nome enquanto ele é escrito. `soComVarias`: com uma prateleira só, as abas não aparecem.
   */
  function mostrar({ prateleiras, pecas, porPagina, convite, aba, maisAbas, soComVarias }) {
    if (ver.prateleira !== TUDO && !prateleiras.some((s) => s.id === ver.prateleira)) ver = { prateleira: TUDO, pagina: 0 }
    const ordem = new Map(prateleiras.map((s, i) => [s.id, i]))
    const lista = ver.prateleira === TUDO ? [...pecas].sort((a, b) => ordem.get(a.prateleira) - ordem.get(b.prateleira)) : pecas.filter((m) => m.prateleira === ver.prateleira)
    const { quantas, vale, coisas } = pagina(lista, ver.pagina, porPagina)
    ver.pagina = vale
    const g = grade(coisas.map((m) => m.destaque), escala())
    posta = { lista, coisas, quantas, todas: pecas, porPagina, ...g }
    const folha = `${nucleo.tela}|${ver.prateleira}|${vale}`
    const mesmaFolha = folha === folhaNaTela
    folhaNaTela = folha
    const vivas = new Set(coisas.map((m) => m.id))
    for (const [id, n] of nichos) if (!vivas.has(id)) { n.remove(); nichos.delete(id) }
    let chegam = 0
    coisas.forEach((m, i) => {
      let n = nichos.get(m.id)
      const nova = !n
      if (nova) { n = novoNicho(m); nichos.set(m.id, n) }
      // A ordem no código é a dos lugares: é por ela que a tecla Tab anda.
      if (no.children[i] !== n) no.insertBefore(n, no.children[i] ?? null)
      assentar(n, m, g.lugares[i], g, mesmaFolha, nova ? chegam++ : 0)
      n.dataset.estado = m.estado
      n.dataset.tom = m.tom ?? ''
      n.dataset.escolhida = !!m.escolhida
      n.querySelector('.peca').setAttribute('aria-label', m.rotulo)
      trocar(n.querySelector('.plaqueta'), m.plaqueta.chave, m.plaqueta.fazer)
      trocar(n.querySelector('.nicho__marca'), m.marca.chave, m.marca.fazer)
    })
    if (!mesmaFolha && !nucleo.calmo) no.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' })
    vazia.hidden = coisas.length > 0
    trocar(vazia, coisas.length ? null : convite.chave, coisas.length ? () => null : convite.fazer)
    abas.hidden = soComVarias && prateleiras.length < 2
    trocar(abas, [ver.prateleira, prateleiras, abas.hidden, prateleiras.map((s) => aba?.(s).chave), nucleo.tela], () => abas.hidden ? null : [
      umaAba(TUDO, 'Tudo'), prateleiras.map((s) => umaAba(s.id, s.nome, aba?.(s))), maisAbas?.()])
    trocar(folhas, [quantas, vale], () => quantas < 2 ? null : [
      botao({ class: 'folhas__seta folhas__seta--volta', k: 'folha-volta', 'aria-label': 'Página anterior', disabled: vale === 0, ao: { click: () => virar({ pagina: vale - 1 }) } }, icone('seta')),
      el('span', { texto: `${vale + 1} de ${quantas}` }),
      botao({ class: 'folhas__seta', k: 'folha-vai', 'aria-label': 'Próxima página', disabled: vale === quantas - 1, ao: { click: () => virar({ pagina: vale + 1 }) } }, icone('seta'))])
  }
  const umaAba = (id, nome, mais) => el('span', { class: 'aba-loja', 'data-prateleira': id, 'data-ativa': id === ver.prateleira },
    mais?.campo?.() ?? botao({ class: 'aba-loja__nome', k: `aba-${id}`, 'aria-pressed': id === ver.prateleira, ao: { click: () => virar({ prateleira: id, pagina: 0 }) } }, nome), mais?.fazer())

  /** Onde cairia uma coisa solta em `p`, na régua do palco: entre quais, em que prateleira. */
  function ondeCai(p) {
    if (Math.abs(p.x - MEIO) > 790 || p.y < 78 || p.y > VITRINE_Y + VITRINE.h + 6) return null
    const casa = ver.prateleira === TUDO ? undefined : ver.prateleira
    const longe = (l) => Math.hypot(Math.max(MEIO + l.x - p.x, 0, p.x - MEIO - l.x - l.w), Math.max(VITRINE_Y + l.y - p.y, 0, p.y - VITRINE_Y - l.y - l.h) * 1.6)
    let i = -1
    posta.lugares.forEach((l, k) => { if (i < 0 || longe(l) < longe(posta.lugares[i])) i = k })
    if (i < 0) return { prateleira: casa }
    const l = posta.lugares[i]
    const depois = p.x > MEIO + l.x + l.w / 2
    const viz = posta.coisas[i]
    const prox = posta.lista[posta.lista.indexOf(viz) + (depois ? 1 : 0)]
    return { prateleira: viz.prateleira, antesDe: prox?.prateleira === viz.prateleira ? prox.id : undefined, x: MEIO + l.x + (depois ? l.w : 0), y: VITRINE_Y + l.y, h: l.h - posta.tabua }
  }
  function mostrarFresta(onde) {
    fresta.hidden = !onde || onde.x === undefined
    if (!fresta.hidden) { fresta.style.transform = `translate(${onde.x - 3}px, ${onde.y + 6}px)`; fresta.style.height = `${onde.h}px` }
  }
  return {
    no, abas, folhas, mostrar, ondeCai, mostrarFresta, virar,
    nichoDe: (id) => nichos.get(id) ?? null,
    /** A prateleira aberta, ou nada quando se vê tudo. */
    aberta: () => (ver.prateleira === TUDO ? undefined : ver.prateleira),
    /** Abre a página em que a coisa está, sem sair do que se via quando dá. */
    achar(id) {
      const i = posta.lista.findIndex((m) => m.id === id)
      const naVista = i >= 0
      const m = posta.todas.find((x) => x.id === id)
      if (!m || nichos.has(id)) return
      virar({ prateleira: naVista ? ver.prateleira : m.prateleira, pagina: Math.floor((naVista ? i : posta.todas.filter((x) => x.prateleira === m.prateleira).indexOf(m)) / posta.porPagina) })
    },
    /** As da página, na ordem em que aparecem. */
    naPagina: () => posta.coisas.map((m) => m.id),
    movel: () => ({ linhas: posta.linhas, altura: posta.altura, tabua: posta.tabua }),
    /** O tamanho da janela mudou: os nichos se refazem no tamanho novo. */
    refazer() { for (const n of nichos.values()) n.remove(); nichos.clear(); folhaNaTela = '' },
  }
}
