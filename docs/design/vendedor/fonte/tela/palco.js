// O PALCO: o lugar, o móvel com a vitrine e o balcão com as coisas que respondem a ela. É o mesmo nas duas telas; quem manda diz só o que
// mostrar. Tudo mede na régua dele (1080 de altura) e encolhe junto com a janela.
import { PALCO } from '../arte/cenarios.js'
import { ABRE_O_PONTEIRO, PECAS } from '../arte/balanca.js'
import { letras } from '../conta/grade.js'
import { criarMovimento } from './movimento.js'
import { foto, mudarNitidez, naTela, pintarLugar, pintura } from './fotos.js'
import { criarVitrine } from './vitrine.js'
import { botao, el, icone, trocar } from './nucleo.js'

const LARG = PALCO.dir - PALCO.esq
const ALTO_DA_PAREDE = 700
/** O pedaço da largura que o móvel pinta, com a sombra dele. */
const MOVEL = { x: -840, w: 1680 }
/** O que precisa caber na largura: na tela dela, o lugar dos dois lados; na do mestre, a vitrine o maior possível. */
const UTIL = { jogadora: 1900, mestre: 1752 }
/** Quanto da altura aparece na tela do mestre: a loja sem a faixa dela. */
const CORTE_DO_MESTRE = PALCO.beira + 4
/** Onde a bandeja aceita o que ela solta, e onde cada coisa pousa nela. */
export const BANDEJA = { x: -430, y: 622, w: 860, h: 240 }
const NA_BANDEJA = { x0: -262, x1: 262, y: 792, lado: 108, passo: 122 }
/** O travessão pende até aqui, em graus, e o prato fica a esta distância do meio. */
const PENDE_ATE = 11
const BRACO = 242
/** A mola da balança: passa um pouco do lugar e volta, como balança de verdade. */
const MOLA = { puxa: 130, freia: 13 }
const COISAS_NO_PRATO = 3

export function criarPalco(nucleo, som) {
  const tela = (nome) => el('canvas', { class: `camada ${nome}`, 'aria-hidden': 'true' })
  const [parede, movel, balcao] = [tela('parede'), tela('movel'), tela('balcao')]
  const placa = el('div', { class: 'placa' })
  const recado = el('div', { class: 'jornal' })
  const penumbra = el('div', { class: 'penumbra' })
  const bandeja = el('div', { class: 'bandeja', role: 'group', 'aria-label': 'Bandeja' })
  const bilhete = el('div', { class: 'bilhete', role: 'status', 'aria-live': 'polite' })
  const vela = el('div', { class: 'vela', 'aria-hidden': 'true' }, el('div', { class: 'vela__luz' }), el('div', { class: 'vela__cano' }, el('div', { class: 'vela__corpo' }, el('i', { class: 'vela__cera' }), el('i', { class: 'vela__pavio' }), el('i', { class: 'vela__chama' }))), el('i', { class: 'vela__prato' }))
  const lote = el('div', { class: 'lote' })
  const plaquinhas = el('div', { class: 'plaquinhas' })
  const etiqueta = el('div', { class: 'etiqueta' })
  const carimbo = el('div', { class: 'carimbo', role: 'status' })
  const frente = el('div', { class: 'frente' })
  const voo = el('div', { class: 'voo', 'aria-hidden': 'true' })
  const sineta = botao({ class: 'sineta', k: 'sineta', 'aria-label': 'Tocar a sineta', title: 'Tocar a sineta: o mestre fica sabendo', ao: { click: () => { tocarSineta(); nucleo.avisar([], { t: 'tocar', quem: nucleo.quem }) } } })
  const [pratoDeMoedas, pratoDeCoisas] = [el('div', { class: 'prato prato--moedas' }, el('div', { class: 'prato__pilha' })), el('div', { class: 'prato prato--coisas' }, el('div', { class: 'prato__pilha' }))]
  const [travessao, ponteiro] = [el('div', { class: 'travessao' }), el('div', { class: 'ponteiro' })]
  const pe = el('div', { class: 'balanca__pe' })
  const balanca = el('div', { class: 'balanca', 'aria-hidden': 'true' }, pratoDeMoedas, pratoDeCoisas, pe, ponteiro, travessao)
  let k = 1
  let medida = ''
  let pintado = {}
  const vitrine = criarVitrine(nucleo, () => k, () => nucleo.avisar())
  const cena = el('div', { class: 'cena' }, parede, recado, movel, placa, vitrine.no, vitrine.abas, vitrine.folhas, penumbra, balcao, bandeja, sineta, bilhete, balanca, etiqueta, plaquinhas, lote, vela, carimbo, frente, voo)
  const no = el('div', { class: 'palco' }, cena)
  const movimento = criarMovimento(voo, nucleo, () => k)

  function ajustar() {
    const { clientWidth: w, clientHeight: h } = no
    if (w === 0 || h === 0) return
    const doMestre = nucleo.tela === 'mestre'
    const alto = doMestre ? CORTE_DO_MESTRE : PALCO.alto
    k = Math.min(h / alto, w / UTIL[nucleo.tela])
    const x = w / 2 + PALCO.esq * k
    cena.style.transform = `translate(${x}px, ${h - alto * k}px) scale(${k})`
    // Um ponto da tela, na régua do palco: por ele o que é de mexer não encolhe junto com a loja.
    cena.style.setProperty('--ponto', `${(1 / k).toFixed(3)}px`)
    const { nome, preco } = letras(k)
    cena.style.setProperty('--letra-nome', `${nome}px`)
    cena.style.setProperty('--letra-preco', `${preco}px`)
    const fino = (k * Math.min(2, devicePixelRatio || 1)).toFixed(3)
    if (medida === fino) return
    medida = fino
    mudarNitidez(Number(fino))
    pintado = {}
    vitrine.refazer()
    for (const x of cena.querySelectorAll('[data-s]')) delete x.dataset.s
    pintarPecas()
    nucleo.avisar()
  }
  new ResizeObserver(ajustar).observe(no)

  /** A balança e a sineta, no tamanho da vez. */
  function pintarPecas() {
    const e = Number(medida)
    const peca = (nome) => pintura({ faz: 'peca', nome }, 'peca-do-balcao', PECAS[nome].w, PECAS[nome].h, e)
    for (const [onde, nome] of [[pe, 'pe'], [ponteiro, 'ponteiro'], [travessao, 'travessao'], [sineta, 'sineta']]) onde.replaceChildren(peca(nome))
    for (const p of [pratoDeMoedas, pratoDeCoisas]) { p.querySelector('.peca-do-balcao')?.remove(); p.prepend(peca('prato')) }
  }
  /** Pede uma pintura só quando ela mudou, e mostra se ainda for a da vez. */
  function camada(nome, canvas, pedido) {
    const chave = JSON.stringify(pedido)
    if (pintado[nome] === chave) return
    pintado[nome] = chave
    pintarLugar(pedido).then(({ pronta }) => { if (pintado[nome] === chave) { naTela(canvas, pronta); canvas.dataset.pronta = '' } else pronta.close() })
  }
  /** O lugar em volta da vitrine. Chamar depois de `vitrine.mostrar`: as tábuas ficam onde a grade manda. */
  function vestir({ cenario, fundo }) {
    if (medida === '') return
    const e = Number(medida)
    const semente = nucleo.mundo.semente
    const em = (x) => Math.round(x * e)
    camada('parede', parede, { faz: 'parede', lugar: cenario, semente, fundo, w: em(LARG), h: em(ALTO_DA_PAREDE), e })
    camada('movel', movel, { faz: 'movel', lugar: cenario, ...vitrine.movel(), vazado: fundo !== null, w: em(MOVEL.w), h: em(ALTO_DA_PAREDE), e, x: MOVEL.x })
    camada('balcao', balcao, { faz: 'balcao', lugar: cenario, semente, w: em(LARG), h: em(PALCO.alto - PALCO.tampo + 4), e, y: PALCO.tampo - 4 })
    cena.dataset.cenario = cenario
  }

  // ---------------------------------------------------------------- o balcão
  /** O que está na bandeja, do lado que leva e do lado que entrega. `peca` devolve o botão de cada uma. */
  function servir(leva, entrega, { vazia, peca }) {
    const todas = [...leva.map((x) => ({ ...x, lado: 'leva', id: x.m })), ...entrega.map((x) => ({ ...x, lado: 'entrega', id: x.v }))]
    trocar(bandeja, [todas, vazia, medida, nucleo.tela], () => {
      if (todas.length === 0) return el('p', { class: 'bandeja__vazia', texto: vazia })
      // Tudo no meio; quando ela leva e entrega ao mesmo tempo, um vão separa os dois montes.
      const vao = leva.length && entrega.length ? 0.6 : 0
      const passo = Math.min(NA_BANDEJA.passo, (NA_BANDEJA.x1 - NA_BANDEJA.x0) / Math.max(1, todas.length - 1 + vao))
      const comeco = (NA_BANDEJA.x0 + NA_BANDEJA.x1 - (todas.length - 1 + vao) * passo) / 2
      return todas.map((x, i) => {
        const cx = comeco + (i + (x.lado === 'leva' ? 0 : vao)) * passo
        return peca(x, { left: `${cx - PALCO.esq - NA_BANDEJA.lado / 2}px`, top: `${NA_BANDEJA.y - NA_BANDEJA.lado}px`, width: `${NA_BANDEJA.lado}px`, height: `${NA_BANDEJA.lado}px` }, foto(x, NA_BANDEJA.lado, NA_BANDEJA.lado, { modo: 'livre' }))
      })
    })
  }
  /** A vela: quanto ainda há de cera (0 a 1) e se está acesa. Só `transform`, para poder andar a cada quadro. */
  const cera = vela.querySelector('.vela__corpo')
  function acender(acesa, resta) {
    vela.dataset.acesa = acesa
    cera.style.transform = `translateY(${(1 - resta) * 112}px)`
  }
  /** O bilhete da loja. O mesmo bilhete não aparece duas vezes. */
  let bilheteNaTela = null
  function escrever(b) {
    const chave = b ? `${b.vez}|${b.texto}` : ''
    if (bilheteNaTela === chave) return
    const primeiro = bilheteNaTela === null
    bilheteNaTela = chave
    bilhete.dataset.cheio = b !== null
    if (!b) return
    bilhete.textContent = b.texto
    if (primeiro) return
    bilhete.animate(nucleo.calmo ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(-10px) rotate(-3.5deg)' }, { opacity: 1, transform: 'rotate(-1.4deg)' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }
  function tocarSineta() {
    som.tocar('sineta')
    if (!nucleo.calmo) sineta.firstChild?.animate([0, -9, 7, -4, 2, 0].map((g) => ({ transform: `rotate(${g}deg)` })), { duration: 460, easing: 'ease-out' })
  }

  // ---------------------------------------------------------------- a balança
  const pende = { alvo: 0, onde: 0, vai: 0 }
  function porBalanca() {
    const graus = pende.onde * PENDE_ATE
    const desce = Math.sin((graus * Math.PI) / 180) * BRACO
    travessao.style.transform = `rotate(${graus.toFixed(2)}deg)`
    ponteiro.style.transform = `rotate(${(pende.onde * ABRE_O_PONTEIRO).toFixed(2)}deg)`
    pratoDeMoedas.style.transform = `translateY(${(-desce).toFixed(1)}px)`
    pratoDeCoisas.style.transform = `translateY(${desce.toFixed(1)}px)`
  }
  /** `peso`: de -1 (as moedas pesam mais) a 1 (a coisa pesa mais). `moedas`: quantas ela pôs. `coisas`: o que está em jogo. */
  function pesar({ peso, moedas, coisas }) {
    pende.alvo = peso
    if (nucleo.calmo) { pende.onde = peso; pende.vai = 0; porBalanca() }
    const n = moedas < 1 ? 0 : Math.min(15, Math.max(1, Math.round(Math.sqrt(moedas) * 1.25)))
    trocar(pratoDeMoedas.lastChild, n, () => Array.from({ length: n }, (_, i) => {
      // Uma pilha: a de baixo mais larga, cada fileira por cima da outra.
      const linha = i < 6 ? 0 : i < 11 ? 1 : 2
      const [de, cabem] = [[0, 6], [6, 5], [11, 4]][linha]
      return el('i', { class: 'moeda', style: { left: `${115 + (i - de - (Math.min(cabem, n - de) - 1) / 2) * 27 - 17}px`, bottom: `${linha * 15}px` } })
    }))
    trocar(pratoDeCoisas.lastChild, [coisas, medida], () => {
      const vistas = coisas.slice(0, COISAS_NO_PRATO)
      const lado = [168, 122, 98][vistas.length - 1]
      return [vistas.map((c, i) => { const f = foto(c, lado, lado, { modo: 'livre' }); f.style.left = `${115 + (i - (vistas.length - 1) / 2) * lado * 0.68 - lado / 2}px`; return f }), coisas.length > COISAS_NO_PRATO && el('span', { class: 'prato__mais', texto: `e mais ${coisas.length - COISAS_NO_PRATO}` })]
    })
  }
  /** A etiqueta da loja: o preço de agora e os de antes, riscados. Quando muda, ela vira. */
  let naEtiqueta = null
  function etiquetar(e) {
    const chave = e ? JSON.stringify(e) : null
    if (chave === naEtiqueta) return
    const virar = naEtiqueta !== null && e !== null && !nucleo.calmo
    naEtiqueta = chave
    const escrita = () => etiqueta.replaceChildren(...(e ? [el('span', { texto: e.rotulo }), el('p', {}, e.antes.slice(-3).map((x) => el('s', { texto: String(x) }))), el('strong', { texto: String(e.valor) }), ...(e.final ? [el('em', { texto: 'último preço' })] : [])] : []))
    if (!virar) { escrita(); return }
    etiqueta.animate([{ transform: 'rotate(3deg) scaleX(1)' }, { transform: 'rotate(3deg) scaleX(0.04)' }], { duration: 110, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }).onfinish = () => {
      escrita()
      etiqueta.animate([{ transform: 'rotate(3deg) scaleX(0.04)' }, { transform: 'rotate(3deg) scaleX(1)' }], { duration: 170, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    }
  }
  let noCarimbo = null
  /** `texto`: Fechado, Vendido, Hoje não; ou nada. */
  function carimbar(texto, tom = 'bom') {
    if (noCarimbo === texto) return
    noCarimbo = texto
    carimbo.textContent = texto ?? ''
    carimbo.dataset.tom = tom
    if (!texto) return
    som.tocar('carimbo')
    carimbo.animate(nucleo.calmo ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'rotate(-7deg) scale(1.55)' }, { opacity: 1, transform: 'rotate(-7deg) scale(0.97)', offset: 0.75 }, { opacity: 1, transform: 'rotate(-7deg)' }], { duration: 190, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' })
  }

  // ---------------------------------------------------------------- o lance
  /** O lote sozinho na luz, e uma plaquinha para cada comprador. `null` guarda tudo. */
  function leiloar(l) {
    trocar(lote, [l && [l.m, l.imagem], medida], () => l && [el('i', { class: 'lote__luz' }), foto(l, 330, 330, { modo: 'livre' })])
    trocar(plaquinhas, l ? l.compradores.map((c) => c.id) : null, () => l && l.compradores.map((c, i) => el('div', { class: 'plaquinha', 'data-id': c.id, style: { left: `${[-690, -520, -350][i] - PALCO.esq}px` } }, el('b'), el('span', { texto: c.nome }))))
    for (const c of l?.compradores ?? []) {
      const p = plaquinhas.querySelector(`[data-id="${c.id}"]`)
      p.dataset.ergue = l.dono === c.nome
      p.dataset.fora = c.fora
      p.querySelector('b').textContent = String(l.historico.filter((h) => h.nome === c.nome).at(-1)?.valor ?? '')
    }
  }

  // ---------------------------------------------------------------- a placa e as notícias
  function nomear({ nome, dono }, noticias) {
    placa.hidden = nome === '' && dono.nome === '' && dono.imagem === null
    trocar(placa, [nome, dono, medida], () => [
      dono.imagem !== null && el('div', { class: 'placa__imagem' }, foto({ imagem: dono.imagem, nome: dono.nome, tipo: 'curiosidade' }, 104, 104, { modo: 'mini' })),
      nome !== '' && el('strong', { texto: nome }), dono.nome !== '' && el('span', { texto: dono.nome })])
    recado.hidden = noticias.length === 0
    trocar(recado, noticias, () => [el('b', { class: 'jornal__topo', texto: 'Notícias' }), noticias.map((n) => el('p', {}, el('b', { texto: n.nome }), ` ${n.texto}`))])
  }

  let antes = 0
  function quadro(agora) {
    const s = Math.min(0.032, (agora - antes) / 1000)
    antes = agora
    if (nucleo.calmo || (Math.abs(pende.alvo - pende.onde) < 0.002 && Math.abs(pende.vai) < 0.01)) return
    pende.vai += ((pende.alvo - pende.onde) * MOLA.puxa - pende.vai * MOLA.freia) * s
    pende.onde += pende.vai * s
    porBalanca()
  }
  return { no, cena, vitrine, bandeja, frente, voo, movimento, som, pende, ajustar, vestir, servir, acender, escrever, tocarSineta, pesar, etiquetar, carimbar, leiloar, nomear, quadro, escala: () => k }
}
