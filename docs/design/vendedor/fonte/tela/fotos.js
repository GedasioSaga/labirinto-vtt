// AS IMAGENS NA PÁGINA. Quem quer uma pede aqui e recebe na hora um quadro, que se preenche quando o pintor de fundo termina. O que já foi
// pintado fica guardado e aparece sem esperar. São dois pintores: um para o lugar, outro para as coisas, para um não segurar o outro.
import { el } from './nucleo.js'

const GUARDA = 420
const codigo = URL.createObjectURL(new Blob([document.getElementById('pintor').textContent], { type: 'text/javascript' }))
function abrirPintor() {
  const pedidos = new Map()
  const fundo = new Worker(codigo)
  let ultimo = 0
  fundo.onmessage = ({ data }) => { pedidos.get(data.id)(data); pedidos.delete(data.id) }
  return (pedido) => new Promise((fim) => { pedidos.set(++ultimo, fim); fundo.postMessage({ ...pedido, id: ultimo }) })
}
const [doLugar, dasCoisas] = [abrirPintor(), abrirPintor()]
export const pintarLugar = doLugar

const prontas = new Map()
let nitidez = 1
/** Quantos pontos de verdade valem um da régua do palco. Mudou o tamanho da janela, tudo se pinta de novo. */
export function mudarNitidez(k) { nitidez = k; for (const f of prontas.values()) f.pronta.close(); prontas.clear() }

/** Guarda uma imagem de fora pelo nome. Devolve se ela abriu. */
export async function guardarImagem(nome, blob) {
  const [{ serve }] = await Promise.all([dasCoisas, doLugar].map((p) => p({ faz: 'guardar', nome, blob })))
  return serve
}

function preencher(c, { pronta, luz }, aoPintar) {
  c.width = pronta.width; c.height = pronta.height
  c.getContext('2d').drawImage(pronta, 0, 0)
  aoPintar?.(luz)
}
/**
 * Mostra a coisa no quadro `c`, com `w` x `h` da régua. O que estava nele fica até a pintura nova chegar, então crescer não pisca.
 * `fora`: o quadro está fora do palco (colunas do mestre), e mede em pontos da tela.
 */
export function mostrarNoQuadro(c, coisa, w, h, { modo = 'vitrine', jeito = 'sozinho', fora = false, aoPintar } = {}) {
  const e = fora ? Math.min(2, devicePixelRatio || 1) : nitidez
  const [pw, ph] = [Math.max(8, Math.round(w * e)), Math.max(8, Math.round(h * e))]
  const chave = [coisa.imagem ?? `sem|${coisa.nome}|${coisa.tipo}`, modo, jeito, pw, ph].join('|')
  if (c.chave === chave) return
  Object.assign(c, { chave, larg: w, alt: h })
  c.style.width = `${w}px`; c.style.height = `${h}px`
  const tem = prontas.get(chave)
  if (tem) { preencher(c, tem, aoPintar); return }
  dasCoisas({ faz: 'foto', imagem: coisa.imagem, nome: coisa.nome, tipo: coisa.tipo, jeito, modo, w: pw, h: ph, e }).then((feita) => {
    if (prontas.has(chave)) feita.pronta.close()
    else {
      if (prontas.size >= GUARDA) { const [velha, f] = prontas.entries().next().value; f.pronta.close(); prontas.delete(velha) }
      prontas.set(chave, feita)
    }
    if (c.chave === chave) preencher(c, prontas.get(chave), aoPintar)
  })
}
export function foto(coisa, w, h = w, opcoes = {}) {
  const c = el('canvas', { class: 'foto', 'aria-hidden': 'true' })
  mostrarNoQuadro(c, coisa, w, h, opcoes)
  return c
}
/** Uma cópia do que já está pintado, para voar ou ir na mão sem esperar. */
export function copia(de) {
  const c = el('canvas', { class: 'foto', 'aria-hidden': 'true' })
  Object.assign(c, { width: Math.max(1, de.width), height: Math.max(1, de.height), larg: de.larg, alt: de.alt })
  c.style.width = `${de.larg}px`; c.style.height = `${de.alt}px`
  c.getContext('2d').drawImage(de, 0, 0)
  return c
}
export const naTela = (canvas, folha) => canvas.getContext('bitmaprenderer').transferFromImageBitmap(folha)
/** Uma pintura do lugar (miniatura, peça da balança) num quadro próprio. */
export function pintura(pedido, classe, w, h, e = Math.min(2, devicePixelRatio || 1)) {
  const c = el('canvas', { class: classe, 'aria-hidden': 'true' })
  c.style.width = `${w}px`; c.style.height = `${h}px`
  doLugar({ ...pedido, w: Math.round(w * e), h: Math.round(h * e), e }).then(({ pronta }) => naTela(c, pronta))
  return c
}
