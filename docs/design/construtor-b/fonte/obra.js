/**
 * A OBRA: o rascunho de um gesto. Pega um pedaço do estado, sabe responder "cabe aqui?" sem andar pela cidade inteira, e no
 * fim devolve um estado novo. Nada aqui muda o estado de onde saiu.
 */
import { campoDoEstado, aguaEm } from '../../cidades/fonte/agua.js'
import { caixaDosPontos, comprimento, distanciaAoTrecho, distanciaDoRetangulo, pontoMaisPerto, retangulosSeTocam } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { Grade, alargar, cantosDe, longeDoRetangulo, naVolta, portaDe, tocam } from './geometria.js'
import { USOS, areaDoPonto, raioDoObjeto } from './modelo.js'

export const FOLGA_DA_RUA = 0.12
export const FOLGA_DO_MURO = 0.9
/** A porta a mais que isto da beira da rua já não dá para ela. */
export const LONGE_DA_RUA = 3.7
const PERTO = 14
/** Quanto de seco a casa pede; no porto ela chega mais perto. */
const SECO = { porto: 1.1 }
const SECO_COMUM = 2.4

const caixasDasLinhas = new WeakMap()
export function caixaDaLinha(linha) {
  let c = caixasDasLinhas.get(linha)
  if (!c) caixasDasLinhas.set(linha, (c = caixaDosPontos(linha)))
  return c
}
export const ehNaAgua = (rua) => rua.feitio === 'quebramar' || rua.feitio === 'pier'
const deChao = (o) => o.peca === 'patio'

export class Obra {
  /** `volta`: quanto em redor da caixa a obra conhece. Nada se põe fora disso: lá ela não sabe o que está de pé. */
  constructor(estado, caixa, volta = PERTO) {
    this.estado = estado
    this.caixa = caixa
    this.conhece = alargar(caixa, volta - 8)
    this.campo = campoDoEstado(estado)
    this.proximo = estado.proximo
    this.tiradas = new Set()
    this.donos = new Map()
    /** Praça e templo que já ganharam as coisas deles: o que ele tirar de lá não volta sozinho. */
    this.montadas = new Set()
    this.novas = { casas: [], objetos: [], ruas: [] }
    this.casas = new Grade()
    this.objetos = new Grade()
    this.trechos = new Grade()
    this.muros = new Grade()
    this.vazios = new Grade()
    const [x0, y0, x1, y1] = alargar(caixa, volta)
    for (const c of estado.casas) if (c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1) this.indicarCasa(c)
    for (const o of estado.objetos) if (o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) this.indicarObjeto(o)
    this.daqui = alargar(this.conhece, 10)
    for (const r of estado.ruas) this.indicarRua(r)
    for (const m of estado.muros) this.indicarMuro(m)
    for (const v of estado.vazios) if (v.x > x0 && v.x < x1 && v.y > y0 && v.y < y1) this.vazios.por(caixaDosPontos(cantosDe(v)), v)
  }

  id() { const n = this.proximo; this.proximo += 1; return n }
  sabe(x, y) { return x > this.conhece[0] && x < this.conhece[2] && y > this.conhece[1] && y < this.conhece[3] }
  viva(coisa) { return !this.tiradas.has(coisa) }
  indicarCasa(c) { this.casas.por(caixaDosPontos(cantosDe(c)), c) }
  indicarObjeto(o) { const r = raioDoObjeto(o); this.objetos.por([o.x - r, o.y - r, o.x + r, o.y + r], o) }
  indicarRua(rua) {
    if (ehNaAgua(rua)) return
    const linha = linhaDaRua(rua)
    const { daqui } = this
    const l = caixaDaLinha(linha)
    if (l[0] - rua.largura > daqui[2] || l[2] + rua.largura < daqui[0] || l[1] - rua.largura > daqui[3] || l[3] + rua.largura < daqui[1]) return
    for (let i = 1; i < linha.length; i += 1) { const c = caixaDosPontos([linha[i - 1], linha[i]], rua.largura / 2); if (tocam(c, daqui)) this.trechos.por(c, { a: linha[i - 1], b: linha[i], r: rua.largura / 2, rua }) }
  }
  indicarMuro(m) {
    const linha = m.fechada ? [...m.p, m.p[0]] : m.p
    for (let i = 1; i < linha.length; i += 1) {
      const c = caixaDosPontos([linha[i - 1], linha[i]], m.largura / 2 + 1)
      if (tocam(c, this.daqui)) this.muros.por(c, { a: linha[i - 1], b: linha[i], r: m.largura / 2, muro: m })
    }
  }

  porCasa(c) { this.novas.casas.push(c); this.indicarCasa(c); return c }
  porObjeto(o) { this.novas.objetos.push(o); this.indicarObjeto(o); return o }
  porRua(r) { this.novas.ruas.push(r); this.indicarRua(r); return r }
  tirar(coisa) { this.tiradas.add(coisa) }
  trocar(velha, nova, tipo) {
    this.tirar(velha)
    if (tipo === 'casa') this.porCasa(nova)
    else if (tipo === 'objeto') this.porObjeto(nova)
    else this.porRua(nova)
    return nova
  }

  /** A área deste ponto, lembrada por meio quadrado: a mesma pergunta volta milhares de vezes num gesto. */
  dono(x, y) {
    const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
    const q = j * 8192 + i
    let a = this.donos.get(q)
    if (a === undefined) this.donos.set(q, (a = areaDoPonto(this.estado, i / 2 + 0.25, j / 2 + 0.25)))
    return a
  }
  molhado(x, y, seco) { return this.campo ? aguaEm(this.campo, x, y) > -seco : false }
  todasAsRuas() { return [...this.estado.ruas.filter((r) => this.viva(r)), ...this.novas.ruas.filter((r) => this.viva(r))] }

  /**
   * Cabe um retângulo aqui? `area`: a casa nasce sozinha e tem de ficar dentro dela, longe do que ele esvaziou e do que ele
   * pôs. Sem `area`, a casa é dele: só não pode encostar no que está de pé (`sobre`: passa por cima do que nasceu sozinho).
   */
  cabe(r, { area = null, folga = 0.05, menos = null, sobre = false, seco } = {}) {
    const { x, y, w, d } = r
    const { largura, altura } = this.estado
    const raio = comprimento(w, d) / 2
    if (x < raio || y < raio || x > largura - raio || y > altura - raio) return false
    const P = cantosDe(r)
    const pede = seco ?? (area && SECO[area.uso]) ?? (sobre || !area ? 0.8 : SECO_COMUM)
    if (this.campo && aguaEm(this.campo, x, y) > -raio - pede) for (let e = 0; e < 4; e += 1) {
      const [a, b] = [P[e], P[(e + 1) % 4]]
      if (this.molhado(a[0], a[1], pede) || this.molhado((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, pede)) return false
    }
    const [x0, y0, x1, y1] = [x - raio - 1, y - raio - 1, x + raio + 1, y + raio + 1]
    // A pergunta mais barata que mais reprova vem primeiro: já tem casa aqui?
    if (this.casas.perto(x0, y0, x1, y1, (c) => c !== r && this.viva(c) && !(menos && menos.has(c.id)) && !(sobre && !c.mao && !c.tranca) && comprimento(c.x - x, c.y - y) < raio + comprimento(c.w, c.d) / 2 && retangulosSeTocam(P, cantosDe(c), folga))) return false
    if (area) for (const [px, py] of P) {
      const dela = this.dono(px, py)
      if (!dela || (dela.id !== area.id && (USOS[dela.uso].semCasa || dela.uso === 'plantacao' || area.uso === 'plantacao' || (dela.pai ?? dela.id) !== (area.pai ?? area.id)))) return false
    }
    if (this.trechos.perto(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (s) => this.viva(s.rua) && !(menos && s.rua.dona && menos.has(s.rua.dona)) && !(sobre && s.rua.dona) && distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < raio + s.r + FOLGA_DA_RUA && distanciaDoRetangulo(P, s.a, s.b) < s.r + FOLGA_DA_RUA)) return false
    if (this.muros.perto(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < raio + s.r + FOLGA_DO_MURO && distanciaDoRetangulo(P, s.a, s.b) < s.r + FOLGA_DO_MURO)) return false
    if (this.objetos.perto(x0, y0, x1, y1, (o) => o.mao && this.viva(o) && !deChao(o) && !(menos && menos.has(o.id)) && (o.w ? retangulosSeTocam(P, cantosDe(o)) : longeDoRetangulo(o.x, o.y, r) < raioDoObjeto(o) * 0.7))) return false
    if (area && this.vazios.perto(x0, y0, x1, y1, (v) => retangulosSeTocam(P, cantosDe(v), -0.3))) return false
    return true
  }

  /** Cabe uma peça redonda (árvore, barril)? A copa pode passar um pouco por cima do telhado e da beira da rua. */
  cabeRoda(x, y, raio, { alta = false, menos = null, sobre = false, naPraca = false } = {}) {
    const { largura, altura } = this.estado
    if (x < 0.5 || y < 0.5 || x > largura - 0.5 || y > altura - 0.5) return false
    if (this.molhado(x, y, raio * 0.6)) return false
    const corpo = alta ? raio * 0.72 : raio
    if (!naPraca && this.trechos.perto(x - raio, y - raio, x + raio, y + raio, (s) => this.viva(s.rua) && distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r + corpo * 0.8)) return false
    if (this.casas.perto(x - raio, y - raio, x + raio, y + raio, (c) => this.viva(c) && !(menos && menos.has(c.id)) && longeDoRetangulo(x, y, c) < corpo)) return false
    if (this.muros.perto(x - raio, y - raio, x + raio, y + raio, (s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r + corpo * 0.8)) return false
    return !this.objetos.perto(x - raio, y - raio, x + raio, y + raio, (o) => this.viva(o) && !deChao(o) && !(menos && menos.has(o.id)) && !(sobre && !o.mao) && (o.w ? longeDoRetangulo(x, y, o) < corpo : comprimento(o.x - x, o.y - y) < (raioDoObjeto(o) + raio) * 0.8))
  }

  /** O trecho de rua mais perto de um ponto, a até `longe` da beira: `{ x, y, d, rua, rumo }`. */
  ruaPerto(x, y, longe, serve = () => true) {
    let melhor = null
    this.trechos.perto(x - longe - 4, y - longe - 4, x + longe + 4, y + longe + 4, (s) => {
      if (!this.viva(s.rua) || !serve(s.rua)) return false
      const p = pontoMaisPerto([s.a, s.b], x, y)
      const d = p.d - s.r
      if (d <= longe && (!melhor || d < melhor.d)) melhor = { x: p.x, y: p.y, d, r: s.r, rua: s.rua, rumo: Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) }
      return false
    })
    return melhor
  }

  /** A rua desta linha, com meia largura `r`, não passa por cima de casa que é dele nem do templo. */
  linhaLivre(linha, r) {
    return linha.every((b, i) => i === 0 || !this.casas.perto(...caixaDosPontos([linha[i - 1], b], r), (c) => (c.mao || c.tranca || c.especial) && this.viva(c) && distanciaDoRetangulo(cantosDe(c), linha[i - 1], b) < r))
  }
  temRua(c) {
    const [x, y] = portaDe(c)
    // O caminho da casa dele pode sair pelos fundos: num templo, isso é longe da porta.
    const v = 8 + (c.mao || c.tranca || c.especial ? Math.max(c.w, c.d) : 0)
    return this.trechos.perto(x - v, y - v, x + v, y + v, (s) => this.viva(s.rua) && (s.rua.dona === c.id || s.rua.dona === undefined) && (s.rua.dona === c.id || distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r + LONGE_DA_RUA))
  }

  /** A casa solta perto de uma rua vira de frente para ela e encosta na calçada. */
  ima(r, { alcance = 5, recuo = 0.7 } = {}) {
    const p = this.ruaPerto(r.x, r.y, r.d / 2 + alcance, (rua) => rua.dona === undefined)
    if (!p) return null
    const lado = (r.x - p.x) * -Math.sin(p.rumo) + (r.y - p.y) * Math.cos(p.rumo) >= 0 ? 1 : -1
    const f = lado * (p.r + recuo + r.d / 2)
    return { ...r, x: p.x - Math.sin(p.rumo) * f, y: p.y + Math.cos(p.rumo) * f, giro: naVolta(p.rumo + (lado > 0 ? Math.PI : 0)) }
  }

  /** O lugar livre mais perto para algo dele que ficou no caminho. */
  lugarPerto(r, opcoes = {}, longe = 46) {
    for (let v = 0; v <= longe; v += v < 8 ? 0.8 : 1.6) {
      const n = v === 0 ? 1 : Math.max(8, Math.round((v * 6.28) / 2))
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * Math.PI * 2 + v
        const aqui = { ...r, x: r.x + Math.cos(a) * v, y: r.y + Math.sin(a) * v }
        if (this.sabe(aqui.x, aqui.y) && this.cabe(aqui, opcoes)) return aqui
      }
    }
    return null
  }
  lugarDaRodaPerto(o, raio, opcoes, longe = 30) {
    for (let v = 0; v <= longe; v += 0.8) {
      const n = v === 0 ? 1 : Math.max(8, Math.round((v * 6.28) / 1.6))
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * Math.PI * 2 + v
        const [x, y] = [o.x + Math.cos(a) * v, o.y + Math.sin(a) * v]
        if (this.sabe(x, y) && this.cabeRoda(x, y, raio, opcoes)) return { ...o, x, y }
      }
    }
    return null
  }

  pronta() {
    const { estado, tiradas, novas } = this
    const lista = (velhas, mais) => {
      const ficam = tiradas.size ? velhas.filter((c) => !tiradas.has(c)) : velhas
      const chegam = tiradas.size ? mais.filter((c) => !tiradas.has(c)) : mais
      return ficam.length === velhas.length && !chegam.length ? velhas : [...ficam, ...chegam]
    }
    return { ...estado, ...(this.montadas.size ? { areas: estado.areas.map((a) => (this.montadas.has(a.id) ? { ...a, montada: true } : a)) } : null), proximo: this.proximo, casas: lista(estado.casas, novas.casas), objetos: lista(estado.objetos, novas.objetos), ruas: lista(estado.ruas, novas.ruas) }
  }
}
