/**
 * O RELEVO: o dado inteiro do mapa (alturas em números por área, com material e jeito de beira) e os gestos do mestre.
 * Puro, imutável e com semente, sem tela: na próxima fatia vira `client/src/regras/relevo/`.
 *
 * 1 de altura = 1 quadrado = 1,5 m. Todo gesto devolve `{ estado, id, avisos, saiu }`; se nada mudou, `estado` é o mesmo.
 */
import { comprimento, curto, distanciaAoTrecho, enxugar, sorte } from './contas.js'
import { linhaDoRio } from './agua.js'
import { alturasDosAndares, degrausDaMontanha, degrausDoPenhasco } from './montanha.js'
import { FUNDO, MATERIAIS, TETO, celulaEm, malhaDoEstado, pisavel } from './malha.js'
import { PONTES, encaixarPonte, lancesNaLinha, lugarLivre, pisoDaPonte } from './passagens.js'

export * from './malha.js'
export * from './montanha.js'
export * from './passagens.js'
export { LAGO, RIO, linhaDoRio } from './agua.js'

export const METROS_POR_ALTURA = 1.5
export const HORAS = ['manha', 'dia', 'tarde', 'noite']
export const MONTANHA_PADRAO = { altura: 9, andares: 3, irregular: 0.5, beira: 'rochosa', material: 'grama', trilha: true }
export const PENHASCO_PADRAO = { altura: 5, fundo: 14, beira: 'rochosa', material: 'grama' }
export const RAIO_DA_MONTANHA = [5, 40]
const TRACO_MINIMO = 3

export function criarEstado(largura = 72, altura = 54, semente = 1) {
  return { largura, altura, semente, proximo: 1, chao: 'grama', formas: [], fichas: [], pecas: [], neveAcimaDe: null, hora: 'dia', nevoa: 0, enfeites: true }
}

const nada = (estado, ...avisos) => ({ estado, id: null, avisos, saiu: [] })

/** Põe a forma nova por cima das outras. */
function juntar(estado, ...formas) {
  let { proximo } = estado
  const novas = formas.map((f) => ({ id: proximo++, ...f }))
  return assentar({ ...estado, proximo, formas: [...estado.formas, ...novas] }, novas[novas.length - 1].id)
}

const NOMES = { escada: ['escada', 'escadas'], rampa: ['rampa', 'rampas'], ponte: ['ponte', 'pontes'], rio: ['rio', 'rios'], lago: ['lago', 'lagos'], peca: ['objeto', 'objetos'] }

/**
 * O que perdeu o apoio sai no mesmo gesto, e o recado conta. A ficha nunca some: vai para o lugar livre mais perto.
 */
export function assentar(estado, id = null, avisos = []) {
  const saiu = []
  let atual = estado
  for (;;) {
    const M = malhaDoEstado(atual)
    if (!M.semApoio.length) break
    for (const f of atual.formas) if (M.semApoio.includes(f.id)) saiu.push(f.tipo === 'passagem' ? f.que : f.tipo)
    atual = { ...atual, formas: atual.formas.filter((f) => !M.semApoio.includes(f.id)) }
  }
  const M = malhaDoEstado(atual)
  const pecas = atual.pecas.filter((p) => pisavel(M, celulaEm(M, p.x, p.y)) && !M.pass[celulaEm(M, p.x, p.y)])
  for (let k = pecas.length; k < atual.pecas.length; k += 1) saiu.push('peca')
  const fichas = atual.fichas.map((f) => assentarFicha(M, f))
  const mexeu = pecas.length !== atual.pecas.length || fichas.some((f, i) => f !== atual.fichas[i])
  if (mexeu) {
    const antes = atual
    atual = { ...atual, pecas, fichas }
    guardarMalha(antes, atual)
  }
  const conta = {}
  for (const s of saiu) conta[s] = (conta[s] || 0) + 1
  const frases = Object.entries(conta).map(([s, n]) => `${n} ${NOMES[s][n === 1 ? 0 : 1]} ${n === 1 ? 'perdeu o apoio e saiu' : 'perderam o apoio e saíram'}.`)
  return { estado: atual, id, avisos: [...avisos, ...frases], saiu }
}

function assentarFicha(M, f) {
  if (f.camada !== 'chao') {
    const p = M.pontes.find((v) => v.id === f.camada)
    if (p && pisoDaPonte(p, f.x, f.y, 0.3) !== null) return f
  } else if (pisavel(M, celulaEm(M, f.x, f.y))) return f
  return { ...f, ...lugarLivre(M, f.x, f.y) }
}

/** Ficha e enfeite não mexem em altura nenhuma: a malha é a mesma e não precisa de outra conta. */
const malhas = new WeakMap()
function guardarMalha(antes, depois) {
  malhas.set(depois, malhaDe(antes))
}
/** A malha do estado, reaproveitada quando só ficha, objeto, hora ou névoa mudou. */
export function malhaDe(estado) {
  return malhas.get(estado) || malhaDoEstado(estado)
}

// ---------------------------------------------------------------- os gestos

export function porMontanha(estado, { x, y, raio, semente, ...escolhas }) {
  const r = Math.max(RAIO_DA_MONTANHA[0], Math.min(RAIO_DA_MONTANHA[1], raio))
  return comContaDeAndares(juntar(estado, { tipo: 'montanha', x: curto(x), y: curto(y), raio: curto(r), ...MONTANHA_PADRAO, ...escolhas, semente }))
}

/** Se não couberam todos os andares, o recado diz quantos couberam. */
function comContaDeAndares(r) {
  const f = r.estado.formas.find((v) => v.id === r.id)
  if (!f || f.tipo !== 'montanha') return r
  const [pediu, coube] = [alturasDosAndares(f).length, degrausDaMontanha(f).coube]
  if (coube < pediu) r.avisos.unshift(`Só ${coube === 1 ? 'coube 1 andar' : `couberam ${coube} andares`} dos ${pediu}: puxe a montanha maior.`)
  return r
}

export function porPenhasco(estado, traco, escolhas = {}) {
  const linha = enxugar(traco, 0.35).map((p) => p.map(curto))
  if (linha.length < 2 || medida(linha) < TRACO_MINIMO) return nada(estado, 'Puxe um traço mais comprido para o penhasco.')
  return juntar(estado, { tipo: 'penhasco', linha, lado: ladoDeCima(linha), ...PENHASCO_PADRAO, ...escolhas })
}

/** O lado alto começa em cima na tela, puxe da esquerda ou da direita. */
export function ladoDeCima(linha) {
  const [dx, dy] = [linha[linha.length - 1][0] - linha[0][0], linha[linha.length - 1][1] - linha[0][1]]
  return Math.abs(dx) > Math.abs(dy) * 0.3 ? (dx > 0 ? 1 : -1) : dy > 0 ? -1 : 1
}

const medida = (linha) => linha.reduce((s, p, i) => (i ? s + comprimento(p[0] - linha[i - 1][0], p[1] - linha[i - 1][1]) : 0), 0)

/** As células que um pincel redondo toca ao longo de um traço, cada uma uma vez só. */
export function celulasDoTraco(estado, traco, tamanho) {
  const r = tamanho / 2
  const [L, A] = [estado.largura * 2, estado.altura * 2]
  const o = new Set()
  traco.forEach(([bx, by], k) => {
    const [ax, ay] = traco[Math.max(0, k - 1)]
    const [x0, x1] = [Math.min(ax, bx) - r, Math.max(ax, bx) + r]
    const [y0, y1] = [Math.min(ay, by) - r, Math.max(ay, by) + r]
    for (let j = Math.max(0, Math.floor(y0 * 2)); j < Math.min(A, y1 * 2); j += 1) {
      for (let i = Math.max(0, Math.floor(x0 * 2)); i < Math.min(L, x1 * 2); i += 1) {
        if (distanciaAoTrecho((i + 0.5) / 2, (j + 0.5) / 2, ax, ay, bx, by) <= r) o.add(j * L + i)
      }
    }
  })
  return [...o].sort((a, b) => a - b)
}

export function passarPincel(estado, traco, { tamanho, degrau, desce }) {
  const celulas = celulasDoTraco(estado, traco, tamanho)
  const M = malhaDe(estado)
  const sobe = desce ? -degrau : degrau
  if (!celulas.some((q) => (desce ? M.H[q] > FUNDO : M.H[q] < TETO))) return nada(estado, desce ? 'Aqui já é o mais fundo (-5).' : 'Aqui já é o mais alto (+20).')
  return juntar(estado, { tipo: 'pincel', sobe, celulas })
}

export function pintar(estado, traco, { tamanho, material }) {
  const celulas = celulasDoTraco(estado, traco, tamanho)
  const M = malhaDe(estado)
  if (celulas.every((q) => M.mat[q] === MATERIAIS.indexOf(material))) return nada(estado)
  return juntar(estado, { tipo: 'tinta', material, celulas })
}

export function porRio(estado, traco, { largura }) {
  const linha = enxugar(traco, 0.35).map((p) => p.map(curto))
  if (linha.length < 2 || medida(linha) < TRACO_MINIMO) return nada(estado, 'Puxe um traço mais comprido para o rio.')
  const r = juntar(estado, { tipo: 'rio', linha, largura })
  const quedas = quedasDoRio(malhaDe(r.estado), r.id).length
  if (r.estado.formas.some((f) => f.id === r.id)) r.avisos.unshift(quedas ? `Rio com ${quedas === 1 ? '1 cachoeira' : `${quedas} cachoeiras`}.` : 'Rio pronto.')
  return { ...r, bom: r.saiu.length === 0 }
}

/** Onde o rio cai: `[{ x, y, dx, dy, queda, nivel }]`, com a direção da corrente. */
export function quedasDoRio(M, id = null) {
  const o = []
  for (const rio of M.rios) {
    if (id !== null && rio.id !== id) continue
    rio.curso.forEach((p, i) => {
      const a = rio.curso[i - 1]
      if (!a || a.nivel === p.nivel) return
      const longe = rio.curso[Math.min(rio.curso.length - 1, i + 3)]
      const perto = rio.curso[Math.max(0, i - 3)]
      const l = comprimento(longe.x - perto.x, longe.y - perto.y) || 1
      o.push({ x: (a.x + p.x) / 2, y: (a.y + p.y) / 2, dx: (longe.x - perto.x) / l, dy: (longe.y - perto.y) / l, queda: a.nivel - p.nivel, nivel: p.nivel, largura: rio.largura })
    })
  }
  return o
}

export function porLago(estado, traco, { tamanho }) {
  const M = malhaDe(estado)
  const comeco = celulaEm(M, ...traco[0])
  if (!pisavel(M, comeco) || M.pass[comeco]) return nada(estado, 'O lago começa num chão plano: clique dentro de um andar.')
  const celulas = celulasDoTraco(estado, traco, tamanho).filter((q) => M.H[q] === M.H[comeco] && !M.face[q] && !M.agua[q] && !M.pass[q])
  if (celulas.length < 12) return nada(estado, 'Pouco espaço para um lago aqui.')
  return juntar(estado, { tipo: 'lago', celulas: [comeco, ...celulas.filter((q) => q !== comeco)] })
}

const RECUSAS = {
  curta: 'Puxe um traço mais comprido.',
  mesmoAndar: 'Os dois lados estão no mesmo andar: puxe de um andar baixo até um alto.',
  espaco: 'Não cabe aqui: falta chão plano no pé ou no topo.',
  agua: 'Há água no caminho.',
  semTopo: 'A ponte precisa de chão de pé firme nas duas pontas.',
  comprida: { pedra: `A ponte de pedra vai até ${PONTES.pedra.vao} quadrados. A de corda vai mais longe.`, corda: `A ponte de corda vai até ${PONTES.corda.vao} quadrados.` },
  desnivel: { pedra: 'Uma ponta está alta demais em relação à outra. A de corda aguenta um pouco mais.', corda: 'Uma ponta está alta demais em relação à outra.' },
  tapada: 'Há rocha no meio do caminho da ponte.',
  semVao: 'A ponte precisa passar por cima de um vão.',
}
const dizerRecusa = (r, tipo) => (typeof RECUSAS[r] === 'string' ? RECUSAS[r] : RECUSAS[r][tipo])

const comSinal = (v) => (v > 0 ? `+${v}` : String(v))

/** O recado da escada que nasceu pela metade: quantas couberam, qual falta e o que fazer. `null` se está inteira. */
function dizerFaltas({ lances, faltou }, tipo) {
  if (!faltou.length) return null
  // Um traço que sobe, desce e sobe de novo pode cruzar o mesmo par de andares mais de uma vez.
  const quais = [...new Set(faltou.map((f) => `a do andar ${comSinal(f.de)} ao ${comSinal(f.para)}`))]
  const lista = quais.length > 1 ? `${quais.slice(0, -1).join(', ')} e ${quais[quais.length - 1]}` : quais[0]
  const saida = tipo === 'rampa' ? 'Tente a escada: ela ocupa metade do chão.' : 'Puxe a que falta em outro ponto da beira.'
  return `${lances.length === 1 ? 'Coube 1' : `Couberam ${lances.length}`} das ${lances.length + faltou.length} ${NOMES[tipo][1]}: ${quais.length === 1 ? 'falta' : 'faltam'} ${lista}. ${saida}`
}

/**
 * Como a passagem ficaria se ele soltasse agora: `{ faixas, faltou, recusa, aviso }`. `recusa` é o motivo de não caber
 * nada; `aviso`, o que falta quando só uma parte cabe.
 */
export function preverPassagem(estado, p0, p1, { tipo, largura }) {
  const M = malhaDe(estado)
  if (tipo === 'pedra' || tipo === 'corda') {
    const { ponte, recusa } = encaixarPonte(M, p0, p1, tipo)
    return { faixas: recusa ? [] : [ponte], faltou: [], recusa: recusa ? dizerRecusa(recusa, tipo) : null, aviso: null }
  }
  const r = lancesNaLinha(M, p0, p1, largura, tipo)
  if (r.recusa) return { faixas: [], faltou: [], recusa: dizerRecusa(r.recusa, tipo), aviso: null }
  return { faixas: r.lances.map((l) => ({ ...l, largura })), faltou: r.faltou, recusa: null, aviso: dizerFaltas(r, tipo) }
}

export function porPassagem(estado, p0, p1, { tipo, largura = 2 }) {
  const M = malhaDe(estado)
  if (tipo === 'pedra' || tipo === 'corda') {
    const { ponte, recusa } = encaixarPonte(M, p0, p1, tipo)
    if (recusa) return nada(estado, dizerRecusa(recusa, tipo))
    return juntar(estado, { ...ponte, tipo: 'ponte', que: tipo, a: ponte.a.map(curto), b: ponte.b.map(curto) })
  }
  const pedida = lancesNaLinha(M, p0, p1, largura, tipo)
  if (pedida.recusa) return nada(estado, dizerRecusa(pedida.recusa, tipo))
  const r = juntar(estado, ...pedida.lances.map((l) => ({ ...l, tipo: 'passagem', que: tipo })))
  const falta = dizerFaltas(pedida, tipo)
  return falta ? { ...r, avisos: [falta, ...r.avisos], pelaMetade: true } : r
}

// ---------------------------------------------------------------- mexer no que já existe

export function mudarForma(estado, id, muda) {
  const f = estado.formas.find((v) => v.id === id)
  if (!f || Object.entries(muda).every(([k, v]) => f[k] === v)) return nada(estado)
  return comContaDeAndares(assentar({ ...estado, formas: estado.formas.map((v) => (v === f ? { ...f, ...muda } : v)) }, id))
}

export const sortearDeNovo = (estado, id, semente) => mudarForma(estado, id, { semente })

export function mudarMapa(estado, muda) {
  if (Object.entries(muda).every(([k, v]) => estado[k] === v)) return nada(estado)
  const novo = { ...estado, ...muda }
  if (!('neveAcimaDe' in muda)) guardarMalha(estado, novo)
  return { estado: novo, id: null, avisos: [], saiu: [] }
}

export function apagar(estado, coisa) {
  if (coisa.tipo === 'ficha') return nada(estado, 'A ficha não se apaga: arraste para outro lugar.')
  if (coisa.tipo === 'peca') {
    const novo = { ...estado, pecas: estado.pecas.filter((p) => p.id !== coisa.id) }
    guardarMalha(estado, novo)
    return { estado: novo, id: null, avisos: [], saiu: [] }
  }
  return assentar({ ...estado, formas: estado.formas.filter((f) => f.id !== coisa.id) })
}

/** Leva uma ficha (ou um objeto) para onde o mestre soltou; `null` quando ali não dá para ficar. */
export function levar(estado, coisa, x, y) {
  const M = malhaDe(estado)
  const lista = coisa.tipo === 'peca' ? 'pecas' : 'fichas'
  const [cx, cy] = coisa.tipo === 'peca' ? [curto(x), curto(y)] : [Math.floor(x) + 0.5, Math.floor(y) + 0.5]
  let onde = null
  if (coisa.tipo === 'ficha') {
    const p = M.pontes.find((v) => pisoDaPonte(v, cx, cy, 0.2) !== null)
    if (pisavel(M, celulaEm(M, cx, cy))) onde = { x: cx, y: cy, camada: 'chao' }
    // Em cima da ponte, quando o chão de baixo não serve ou quando o mestre pediu a ponte.
    if (p && (!onde || coisa.naPonte)) onde = { x: cx, y: cy, camada: p.id }
  } else if (pisavel(M, celulaEm(M, cx, cy)) && !M.pass[celulaEm(M, cx, cy)]) onde = { x: cx, y: cy }
  if (!onde) return nada(estado, 'Aqui não dá para ficar de pé.')
  const novo = { ...estado, [lista]: estado[lista].map((v) => (v.id === coisa.id ? { ...v, ...onde } : v)) }
  guardarMalha(estado, novo)
  return { estado: novo, id: null, avisos: [], saiu: [] }
}

/** A ficha onde ela parou depois de andar pela tela da jogadora. */
export function guardarFicha(estado, ficha) {
  const novo = { ...estado, fichas: estado.fichas.map((f) => (f.id === ficha.id ? ficha : f)) }
  guardarMalha(estado, novo)
  return { estado: novo, id: null, avisos: [], saiu: [] }
}

export function porFicha(estado, x, y, resto) {
  return { ...estado, proximo: estado.proximo + 1, fichas: [...estado.fichas, { id: estado.proximo, ...lugarLivre(malhaDe(estado), x, y), ...resto }] }
}
export function porPeca(estado, peca, x, y, giro = 0) {
  return { ...estado, proximo: estado.proximo + 1, pecas: [...estado.pecas, { id: estado.proximo, peca, x, y, giro }] }
}

/** O que há num ponto do mapa, do mais solto ao mais preso: ficha, objeto, ponte, passagem, água, montanha. */
export function noPonto(estado, x, y, { pinceis = false } = {}) {
  const M = malhaDe(estado)
  const q = celulaEm(M, x, y)
  if (q < 0) return null
  const ficha = estado.fichas.find((f) => comprimento(f.x - x, f.y - y) < 0.6)
  if (ficha) return { tipo: 'ficha', id: ficha.id }
  const peca = [...estado.pecas].reverse().find((p) => comprimento(p.x - x, p.y - y) < 0.8)
  if (peca) return { tipo: 'peca', id: peca.id }
  const ponte = M.pontes.find((p) => pisoDaPonte(p, x, y, 0.1) !== null)
  if (ponte) return { tipo: 'ponte', id: ponte.id }
  if (M.pass[q]) {
    const p = M.passagens[M.pass[q] - 1]
    return { tipo: p.daMontanha ? 'montanha' : 'passagem', id: p.id }
  }
  if (M.agua[q]) {
    const lago = estado.formas.find((f) => f.tipo === 'lago' && f.celulas.includes(q))
    if (lago && M.agua[q] === 2) return { tipo: 'lago', id: lago.id }
    const rio = estado.formas.find((f) => f.tipo === 'rio' && linhaDoRio(f).some(([a, b]) => comprimento(a - x, b - y) <= f.largura / 2 + 0.6))
    if (rio) return { tipo: 'rio', id: rio.id }
  }
  // A face é da montanha de quem ela desce: vale a célula alta de onde ela saiu.
  const onde = M.face[q] ? M.origem[q] : q
  for (const f of [...estado.formas].reverse()) {
    if (f.tipo === 'montanha' || f.tipo === 'penhasco') {
      const d = f.tipo === 'montanha' ? degrausDaMontanha(f) : degrausDoPenhasco(f)
      const [i, j] = [(onde % M.L) - d.i0, Math.floor(onde / M.L) - d.j0]
      if (i >= 0 && j >= 0 && i < d.L && j < d.A && d.degrau[j * d.L + i]) return { tipo: f.tipo, id: f.id }
    } else if (pinceis && f.tipo === 'pincel' && f.celulas.includes(onde)) return { tipo: 'pincel', id: f.id }
  }
  return null
}

/** Semente que ainda não saiu neste mapa. */
export const outraSemente = (estado, vez) => Math.floor(sorte(estado.semente, estado.proximo, vez, 4242) * 1e6)
