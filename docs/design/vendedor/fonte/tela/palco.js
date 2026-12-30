// O PALCO: a loja desenhada, ele atrás do balcão e a mercadoria no lugar. É o mesmo nas duas telas; quem manda diz só o que mostrar.
import { PALCO, lugaresDe, pintarBalcao, pintarParede } from '../arte/cenarios.js'
import { CARAS, pintarVendedor } from '../arte/vendedor.js'
import { noCanvas } from '../arte/pena.js'
import { sortearAparencia } from '../conta/aparencia.js'
import { misturar, sorteio } from '../conta/sorteio.js'
import { criarVivo } from './vivo.js'
import { criarMovimento } from './movimento.js'
import { FOLGA, foto, mudarNitidez } from './fotos.js'
import { el, trocar } from './nucleo.js'

const LARG = PALCO.dir - PALCO.esq
/** O que precisa caber na largura: do armário da esquerda ao da direita. */
const UTIL = 1660
/** Onde a bandeja aceita o que ela solta, e onde cada coisa pousa nela. */
export const BANDEJA = { x: -300, y: 636, w: 740, h: 230 }
const NA_BANDEJA = { x0: -206, x1: 346, y: 788, lado: 112, passo: 128 }
/** Quem já está sentado no leilão antes de o primeiro lote abrir. */
export const PLATEIA = { dono: null, historico: [], compradores: [0, 1, 2].map((i) => ({ id: `comprador${i}`, nome: '', fora: false })) }
/** O que sai de debaixo do balcão fica no tampo, do lado esquerdo. */
const NO_TAMPO = { x0: -752, largura: 392, passo: 158, y: 782, s: 1.02 }

/** Pede a pintura ao pintor de fundo. Se o navegador não deixar abrir um, pinta aqui mesmo, no próximo quadro. */
function criarPintor() {
  const pedidos = new Map()
  let ultimo = 0
  const aqui = (passos, w, h, matriz, fim) => requestAnimationFrame(() => {
    const folha = new OffscreenCanvas(w, h)
    const ctx = folha.getContext('2d')
    ctx.setTransform(...matriz)
    noCanvas(ctx, passos, true)
    fim(folha.transferToImageBitmap())
  })
  let fundo = null
  try { fundo = new Worker(URL.createObjectURL(new Blob([document.getElementById('pintor').textContent], { type: 'text/javascript' }))) } catch { return aqui }
  fundo.onmessage = ({ data: { id, pronta } }) => { pedidos.get(id).fim(pronta); pedidos.delete(id) }
  fundo.onerror = () => { fundo = null; for (const p of pedidos.values()) aqui(...p.pedido, p.fim); pedidos.clear() }
  return (passos, w, h, matriz, fim) => {
    if (!fundo) { aqui(passos, w, h, matriz, fim); return }
    pedidos.set(++ultimo, { pedido: [passos, w, h, matriz], fim })
    fundo.postMessage({ id: ultimo, passos, w, h, matriz })
  }
}

export function criarPalco(nucleo, som) {
  const tela = (nome) => el('canvas', { class: `camada ${nome}`, 'aria-hidden': 'true' })
  const [parede, corpo, balcao, bracos] = [tela('parede'), tela('corpo'), tela('balcao'), tela('bracos')]
  const estante = el('div', { class: 'estante' })
  const plateia = el('div', { class: 'plateia' })
  const placa = el('div', { class: 'placa' })
  const recado = el('div', { class: 'jornal' })
  const penumbra = el('div', { class: 'penumbra' })
  const tampo = el('div', { class: 'tampo' })
  const bandeja = el('div', { class: 'bandeja', role: 'group', 'aria-label': 'Bandeja' })
  const vela = el('div', { class: 'vela', 'aria-hidden': 'true' }, el('div', { class: 'vela__luz' }), el('div', { class: 'vela__cano' }, el('div', { class: 'vela__corpo' }, el('i', { class: 'vela__cera' }), el('i', { class: 'vela__pavio' }), el('i', { class: 'vela__chama' }))), el('i', { class: 'vela__prato' }))
  const balao = el('div', { class: 'balao', role: 'status', 'aria-live': 'polite' })
  const frente = el('div', { class: 'frente' })
  const voo = el('div', { class: 'voo', 'aria-hidden': 'true' })
  const ele = el('div', { class: 'ele' }, corpo)
  const eleNaFrente = el('div', { class: 'ele' }, bracos)
  const cena = el('div', { class: 'cena' }, parede, plateia, estante, placa, recado, penumbra, ele, balcao, eleNaFrente, tampo, bandeja, vela, balao, frente, voo)
  const no = el('div', { class: 'palco' }, cena)
  let k = 1
  let medida = ''
  let pintado = ''
  const pintor = criarPintor()
  const vivo = criarVivo(corpo, bracos, nucleo)
  const movimento = criarMovimento(voo, nucleo, () => k)

  function ajustar() {
    const { clientWidth: w, clientHeight: h } = no
    if (w === 0 || h === 0) return
    const alto = no.dataset.corte ? Number(no.dataset.corte) : PALCO.alto
    k = Math.min(h / alto, w / UTIL)
    const puxa = nucleo.lista && nucleo.tela === 'jogadora' ? 430 : 0
    const x = w / 2 + PALCO.esq * k + puxa * k
    cena.style.transform = `translate(${x}px, ${h - alto * k}px) scale(${k})`
    // Onde a janela começa, na régua do palco: a lista encosta ali em qualquer largura.
    cena.style.setProperty('--beira', String(Math.floor(-x / k)))
    const fino = k * Math.min(2, devicePixelRatio || 1)
    if (medida === fino.toFixed(3)) return
    medida = fino.toFixed(3)
    mudarNitidez(fino)
    vivo.medir(fino)
    pintado = ''
    for (const x of cena.querySelectorAll('[data-s]')) delete x.dataset.s
    for (const x of estante.children) x.remove()
    nucleo.avisar()
  }
  new ResizeObserver(ajustar).observe(no)

  /** A parede e o balcão. Chegam um instante depois das mercadorias: o fundo escurece e a loja acende. */
  function pintarLugar(tipo, semente) {
    const chave = `${tipo}|${semente}|${medida}`
    if (pintado === chave || medida === '') return
    pintado = chave
    const e = Number(medida)
    const [w, h1, h2] = [LARG, 660, PALCO.alto - PALCO.tampo + 8].map((x) => Math.round(x * fino()))
    parede.style.opacity = '0'
    pintor(pintarParede(tipo, semente), w, h1, [e, 0, 0, e, -PALCO.esq * e, 0], (folha) => {
      if (pintado !== chave) return
      naTela(parede, folha)
      parede.style.opacity = '1'
    })
    pintor(pintarBalcao(tipo, semente), w, h2, [e, 0, 0, e, -PALCO.esq * e, -(PALCO.tampo - 4) * e], (folha) => { if (pintado === chave) naTela(balcao, folha) })
  }
  const fino = () => Number(medida)
  const naTela = (canvas, folha) => canvas.getContext('bitmaprenderer').transferFromImageBitmap(folha)

  /** Uma peça da prateleira: botão de verdade, com a foto e a etiqueta. */
  function novaPeca(m, l) {
    const lado = (100 + 2 * FOLGA) * l.s
    const b = el('button', { type: 'button', class: 'peca', style: { left: `${l.x - PALCO.esq - 58 * l.s}px`, top: `${l.y - 104 * l.s}px`, width: `${116 * l.s}px`, height: `${106 * l.s}px` } },
      el('span', { class: 'peca__foto', style: { left: `${(58 - 50 - FOLGA) * l.s}px`, top: `${(104 - 97 - FOLGA) * l.s}px` } }, foto(m.item, lado, { copias: m.resta })), el('span', { class: 'peca__marca' }), el('span', { class: 'etiqueta' }))
    b.dataset.m = m.id
    return b
  }
  /**
   * A mercadoria no lugar. Cada uma: `{ id, item, nome, resta, estado, etiqueta, marca, rotulo, noTampo }`; `etiqueta` e `marca` são nós.
   */
  function arrumar(tipo, pecas) {
    const naParede = pecas.filter((m) => !m.noTampo)
    const lugares = lugaresDe(tipo, naParede.length)
    const vivas = new Set(pecas.map((m) => m.id))
    for (const x of [...estante.children, ...tampo.querySelectorAll('.peca')]) if (!vivas.has(x.dataset.m)) x.remove()
    let i = 0
    let j = 0
    const passo = Math.min(NO_TAMPO.passo, NO_TAMPO.largura / Math.max(1, pecas.length - naParede.length - 1))
    for (const m of pecas) {
      const l = m.noTampo ? { x: NO_TAMPO.x0 + passo * j++, y: NO_TAMPO.y, s: NO_TAMPO.s } : lugares[i++]
      const lugar = JSON.stringify([m.item, l, Math.min(2, m.resta)])
      let b = cena.querySelector(`.peca[data-m="${m.id}"]`)
      if (b && b.dataset.lugar !== lugar) { b.remove(); b = null }
      if (!b) { b = novaPeca(m, l); b.dataset.lugar = lugar }
      // A ordem no código é a ordem dos lugares: é por ela que a tecla Tab anda.
      const [pai, vez] = m.noTampo ? [tampo, j - 1] : [estante, i - 1]
      if (pai.children[vez] !== b) pai.insertBefore(b, pai.children[vez] ?? null)
      b.dataset.estado = m.estado
      b.setAttribute('aria-label', m.rotulo)
      trocar(b.querySelector('.etiqueta'), m.etiqueta.chave, m.etiqueta.fazer)
      b.querySelector('.etiqueta').dataset.tom = m.etiqueta.tom ?? ''
      trocar(b.querySelector('.peca__marca'), m.marca?.chave ?? null, m.marca?.fazer ?? (() => null))
    }
  }
  /** O que está na bandeja, do lado que leva e do lado que entrega. */
  function servir(leva, entrega, fazer) {
    const todas = [...leva.map((x) => ({ ...x, lado: 'leva', id: x.m })), ...entrega.map((x) => ({ ...x, lado: 'entrega', id: x.v }))]
    trocar(bandeja, [todas, fazer.vazia, medida], () => {
      if (todas.length === 0) return el('p', { class: 'bandeja__vazia', texto: fazer.vazia })
      // Tudo no meio; quando ela leva e entrega ao mesmo tempo, um vão separa os dois montes.
      const vao = leva.length && entrega.length ? 0.6 : 0
      const passo = Math.min(NA_BANDEJA.passo, (NA_BANDEJA.x1 - NA_BANDEJA.x0) / Math.max(1, todas.length - 1 + vao))
      const comeco = (NA_BANDEJA.x0 + NA_BANDEJA.x1 - (todas.length - 1 + vao) * passo) / 2
      return todas.map((x, i) => {
        const deitado = comeco + (i + (x.lado === 'leva' ? 0 : vao)) * passo
        return fazer.peca(x, { left: `${deitado - PALCO.esq - NA_BANDEJA.lado / 2}px`, top: `${NA_BANDEJA.y - NA_BANDEJA.lado}px`, width: `${NA_BANDEJA.lado}px`, height: `${NA_BANDEJA.lado}px` }, foto(x.item, NA_BANDEJA.lado * 1.2))
      })
    })
  }
  /** No leilão o pano mostra só o lote da vez. */
  function mostrarLote(lote) {
    bandeja.hidden = lote === null
    if (lote) servir([{ ...lote, n: 1 }], [], { vazia: '', peca: (_, lugar, f) => el('div', { class: 'posta posta--lote', style: lugar }, f) })
  }
  /** A vela: quanto ainda há de cera (0 a 1) e se está acesa. Só `transform`, para poder andar a cada quadro. */
  const cera = vela.querySelector('.vela__corpo')
  function acender(acesa, resta) {
    vela.dataset.acesa = acesa
    cera.style.transform = `translateY(${(1 - resta) * 112}px)`
  }
  /** A fala dele. A mesma fala não aparece duas vezes. */
  let falaNaTela = null
  function dizer(f) {
    const chave = f ? `${f.vez}|${f.texto}` : ''
    if (falaNaTela === chave) return
    const primeira = falaNaTela === null
    falaNaTela = chave
    balao.dataset.cheio = f !== null
    if (!f) return
    balao.textContent = f.texto
    if (primeira) return
    vivo.falar(f.texto)
    balao.animate(nucleo.calmo ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(6px) scale(0.97)' }, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
  }
  /** Os outros compradores do leilão, atrás da grade. */
  function sentar(leilao, semente) {
    const lista = leilao?.compradores ?? []
    // Antes do primeiro lance já tem gente sentada; o nome aparece quando o lote abre.
    trocar(plateia, [lista.map((c) => [c.id, c.nome]), medida], () => lista.map((c, i) => {
      const e = Number(medida)
      const t = el('canvas', { 'aria-hidden': 'true' })
      t.width = Math.round(190 * e); t.height = Math.round(260 * e)
      const ctx = t.getContext('2d')
      const r = sorteio(misturar(semente, i, 'plateia'))
      const cara = sortearAparencia(r, ['taverna', 'joalheiro', 'viajante', 'livraria'][Math.floor(r() * 4)])
      ctx.setTransform(e * 0.44, 0, 0, e * 0.44, 95 * e, 256 * e)
      noCanvas(ctx, pintarVendedor(cara, CARAS.neutro, 'corpo'))
      return el('div', { class: 'comprador', 'data-id': c.id, style: { left: `${-846 + i * 192 - PALCO.esq}px` } }, el('span', { class: 'comprador__placa' }), t, el('span', { class: 'comprador__nome', texto: c.nome }))
    }))
    for (const c of lista) {
      const x = plateia.querySelector(`[data-id="${c.id}"]`)
      const ultimo = leilao.historico.filter((h) => h.nome === c.nome).at(-1)
      x.dataset.ergue = leilao.dono === c.nome
      x.dataset.fora = c.fora
      trocar(x.querySelector('.comprador__placa'), ultimo?.valor ?? null, () => document.createTextNode(ultimo ? String(ultimo.valor) : ''))
    }
  }
  function nomear(loja, noticias) {
    trocar(placa, [loja.nome, loja.oficio, loja.vendedor.nome], () => [el('strong', { texto: loja.nome }), el('span', { texto: loja.vendedor.nome })])
    recado.hidden = noticias.length === 0
    trocar(recado, noticias, () => noticias.map((n) => el('p', {}, el('b', { texto: n.nome }), ` ${n.texto}`)))
  }

  return { no, cena, estante, tampo, bandeja, balao, frente, voo, vela, ele, vivo, movimento, som, ajustar, pintarLugar, arrumar, servir, mostrarLote, acender, dizer, sentar, nomear, escala: () => k, quadro: (t) => vivo.quadro(t) }
}
