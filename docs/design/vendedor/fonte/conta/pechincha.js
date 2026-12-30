// A PECHINCHA. Um valor na mesa, um segredo (até onde ele vai) e uma vela que encurta. Serve para os dois lados: quando ela compra, o
// pedido dele desce; quando ela vende, a oferta dele sobe. Aqui tudo se mede em "quanto falta até o segredo", e os dois lados viram um.
import { JEITOS } from './tipos.js'
import { entre, chance, limitar } from './sorteio.js'

/** Abaixo disto o humor dele não aguenta mais nada. */
const NO_LIMITE = 12

/**
 * `etiqueta`: por onde ele começa. `segredo`: o último valor que aceita. `lado`: 'compra' ou 'venda' (dela).
 * `defeito`: o que ela já achou olhando de perto. `quantas`: quantas unidades estão em jogo.
 */
export function abrirPechincha({ lado, etiqueta, segredo, jeito, humor, vela, quantas, defeito }) {
  const pacienciaMax = vela === null ? null : Math.max(2, vela + JEITOS[jeito].paciencia)
  return {
    lado, etiqueta, segredo, jeito, humor, quantas, defeito, pacienciaMax, paciencia: pacienciaMax,
    pedido: etiqueta, oferta: null, rodada: 0, usou: {}, marcas: [], insultos: 0, forcou: 0, ultima: false, fim: null, valor: null,
  }
}

const melhorParaEle = (n, a, b) => (n.lado === 'compra' ? a >= b : a <= b)
const distancia = (n, a, b) => (n.lado === 'compra' ? a - b : b - a)

function gastar(n, quanto) {
  if (n.paciencia === null) return
  n.paciencia = Math.max(0, n.paciencia - quanto)
  if (n.paciencia === 0) n.ultima = true
}
function magoar(n, quanto) { n.humor = limitar(n.humor - quanto, 0, 100) }
function agradar(n, quanto) { n.humor = limitar(n.humor + quanto, 0, 100) }
function fechar(n, fim, valor = null) { n.fim = fim; n.valor = valor }
/** Anda o pedido dele na direção dela, sem passar do segredo e sempre em moeda inteira. */
function andar(n, quanto) {
  const passo = Math.max(0, Math.round(quanto))
  n.pedido = n.lado === 'compra' ? Math.max(n.segredo, n.pedido - passo) : Math.min(n.segredo, n.pedido + passo)
}

/** Quanto a oferta dela ofende: 1 ou mais é insulto. Só usa o que ela também vê (o primeiro preço), e o jeito dele. */
export const audacia = (n, valor) => Math.max(0, distancia(n, n.etiqueta, valor) / Math.max(1, n.etiqueta)) / JEITOS[n.jeito].aguenta

/** Uma oferta dela. Devolve o que ele sentiu: 'aceita', 'contra', 'insulto', 'forca', 'ultima' ou 'perdeu'. Muda o próprio `n`. */
export function oferecer(n, valor, r) {
  const j = JEITOS[n.jeito]
  n.marcas.push({ de: 'ela', valor })
  if (melhorParaEle(n, valor, n.pedido)) { n.oferta = valor; fechar(n, 'aceito', n.pedido); return 'aceita' }
  if (n.ultima) {
    // A palavra final já foi dita: insistir encerra.
    n.oferta = valor
    if (melhorParaEle(n, valor, n.segredo) && distancia(n, n.pedido, valor) <= Math.max(1, n.etiqueta * 0.02)) { fechar(n, 'aceito', valor); return 'aceita' }
    fechar(n, 'perdeu'); return 'perdeu'
  }
  const repetiu = n.oferta !== null && !melhorParaEle(n, valor, n.oferta + (n.lado === 'compra' ? 1 : -1))
  n.rodada++
  if (audacia(n, valor) >= 1) {
    n.oferta = valor
    n.insultos++
    magoar(n, j.magoa)
    gastar(n, 2)
    // O insulto faz o preço voltar atrás: metade do que ele já tinha cedido.
    n.pedido = Math.round((n.pedido + n.etiqueta) / 2)
    if (n.insultos >= 2 || n.humor <= NO_LIMITE || !chance(r, j.perdoa + 0.25)) { fechar(n, 'perdeu'); return 'perdeu' }
    n.marcas.push({ de: 'ele', valor: n.pedido })
    return 'insulto'
  }
  if (repetiu) {
    n.oferta = valor
    n.forcou++
    magoar(n, j.magoa * 0.55)
    gastar(n, 2)
    if (n.humor <= NO_LIMITE || (n.forcou >= 2 && !chance(r, j.perdoa * 0.5))) { fechar(n, 'perdeu'); return 'perdeu' }
    return n.ultima ? 'ultima' : 'forca'
  }
  n.oferta = valor
  const falta = distancia(n, n.pedido, n.segredo)
  // Perto do segredo ele aceita na hora; com o humor bom e a conversa andada, aceita mais longe.
  const aceita = falta * (0.12 + 0.1 * Math.min(3, n.rodada) + 0.25 * (n.humor / 100))
  if (melhorParaEle(n, valor, n.segredo) && distancia(n, n.pedido, valor) <= aceita) { fechar(n, 'aceito', valor); return 'aceita' }
  const alvo = melhorParaEle(n, valor, n.segredo) ? valor : n.segredo
  const cede = j.cede * (0.7 + 0.6 * (n.humor / 100)) * entre(r, 0.88, 1.12)
  andar(n, Math.max(1, distancia(n, n.pedido, alvo) * cede))
  magoar(n, 7 * audacia(n, valor))
  gastar(n, 1)
  if (melhorParaEle(n, valor, n.pedido)) { fechar(n, 'aceito', valor); return 'aceita' }
  n.marcas.push({ de: 'ele', valor: n.pedido })
  if (n.ultima && n.humor <= NO_LIMITE + 10) { fechar(n, 'perdeu'); return 'perdeu' }
  return n.ultima ? 'ultima' : 'contra'
}

/** Afrouxa o segredo, sem nunca passar do limite que os preços da loja contam. */
function afrouxar(n, fracao, limite) {
  const novo = n.lado === 'compra' ? n.segredo - n.etiqueta * fracao : n.segredo + n.etiqueta * fracao
  n.segredo = n.lado === 'compra' ? Math.max(limite, Math.ceil(novo)) : Math.min(limite, Math.floor(novo))
}

/** O que ela diz. `limite`: até onde o segredo pode ir. Cada fala vale uma vez. */
export function dizer(n, fala, limite, r) {
  const j = JEITOS[n.jeito]
  const vez = (n.usou[fala] = (n.usou[fala] ?? 0) + 1)
  if (vez > 1 && fala !== 'blefe') { magoar(n, 8); return 'repetiu' }
  if (fala === 'elogio') {
    agradar(n, j.elogio)
    afrouxar(n, j.elogio / 600, limite)
    if (j.elogio < 10) return 'elogioFrio'
    andar(n, distancia(n, n.pedido, n.segredo) * 0.12)
    return 'elogio'
  }
  if (fala === 'defeito') {
    if (n.defeito === null) { magoar(n, 20); gastar(n, 1); return 'defeitoFalso' }
    magoar(n, n.jeito === 'orgulhoso' ? 10 : 2)
    afrouxar(n, 0.05, limite)
    andar(n, n.etiqueta * 0.05)
    return 'defeito'
  }
  if (fala === 'lote') {
    if (n.quantas < 2) return 'loteFalso'
    afrouxar(n, 0.015 * Math.min(4, n.quantas), limite)
    andar(n, n.etiqueta * 0.012 * Math.min(4, n.quantas))
    agradar(n, 5)
    return 'lote'
  }
  // Blefar que vai embora: cedo demais ele não acredita.
  if (vez > 1) { fechar(n, 'perdeu'); return 'perdeu' }
  if (chance(r, limitar(j.blefe + (n.rodada === 0 ? -0.25 : 0.1), 0, 0.95))) {
    andar(n, distancia(n, n.pedido, n.segredo) * 0.45)
    return 'blefe'
  }
  magoar(n, 8)
  gastar(n, 1)
  return 'blefeFalso'
}

/** Ela pega o preço que ele pediu. */
export function aceitarPedido(n) { fechar(n, 'aceito', n.pedido) }
/** Ela larga a conversa: a etiqueta continua valendo. */
export function largar(n) { fechar(n, 'largou') }

/** O dado no lugar da conversa. Passou, desce; passou longe, desce quase tudo; falhou feio, ele fecha a cara. */
export function porPericia(n, dado, bonus, dificuldade) {
  const margem = dado + bonus - dificuldade
  const tudo = distancia(n, n.etiqueta, n.segredo)
  if (dado === 1 || margem <= -8) { magoar(n, 30); fechar(n, 'largou'); return 'periciaRuim' }
  if (margem < 0) { magoar(n, 6); fechar(n, 'largou'); return 'periciaFraca' }
  const parte = dado === 20 ? 1 : limitar(0.45 + margem * 0.06, 0.45, 0.95)
  andar(n, tudo * parte)
  fechar(n, 'aceito', n.pedido)
  return dado === 20 ? 'periciaOtima' : 'periciaBoa'
}

/** A cara dele em uma palavra. É tudo o que sai para ela: o número do humor fica com o mestre. */
export function caraDele(humor, jeito) {
  if (humor >= 72) return 'contente'
  if (humor >= 44) return jeito === 'apressado' ? 'pressa' : jeito === 'orgulhoso' ? 'orgulho' : 'neutro'
  if (humor >= 24) return jeito === 'medroso' ? 'medo' : 'desconfiado'
  return 'ofendido'
}

/** A cara enquanto ela arrasta o valor, antes de falar. Só com o que está à vista: o pedido dele e o da etiqueta. */
export function caraDaOferta(n, valor, jeito) {
  if (melhorParaEle(n, valor, n.pedido)) return 'contente'
  const longe = distancia(n, n.etiqueta, valor) / Math.max(1, n.etiqueta)
  if (longe < 0.1) return 'neutro'
  if (longe < 0.2) return 'pensando'
  if (longe < 0.32) return jeito === 'medroso' ? 'medo' : 'desconfiado'
  return 'ofendido'
}
