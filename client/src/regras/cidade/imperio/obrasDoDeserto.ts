/** Os monumentos do império DO DESERTO: blocos de tijolo claro com parapeito, cúpulas douradas e azuis, portais altos, pátios com água reta e palmeira. */
import { acampado, arcoDoTriunfo, barraca, cais, campoSanto, espinha, legiao } from './obrasClassicas'
import type { Canteiro, ObrasDoEstilo, PedidoDeCorpo, TomPedido } from './tiposDasObras'

const TIJOLO = 'parede'
const AZUL = 'detalhe'

const bloco = (k: Canteiro, u: number, v: number, w: number, d: number, z: number, resto: PedidoDeCorpo = {}): void => k.corpo('terraco', u, v, w, d, z, { tom: TIJOLO, cumeeira: k.tintas.cumeeira, muro: 0.55, ...resto })
const cupula = (k: Canteiro, u: number, v: number, r: number, z: number, tom: TomPedido = 'ouro', gomos = 16): void => k.corpo('cupula', u, v, r * 2, r * 2, z, { f: 1, tom, gomos, cumeeira: k.tintas.coluna, anel: k.tintas.coluna })
/** A cúpula grande sobre o tambor de oito lados. */
function cupulaGrande(k: Canteiro, u: number, v: number, r: number, z: number, tom: TomPedido = 'ouro'): void {
  k.corpo('plano', u, v, r * 2 + 2, r * 2 + 2, z - 3.4, { f: 2, tom: TIJOLO })
  cupula(k, u, v, r, z, tom, 24)
}
const portal = (k: Canteiro, u: number, v: number, w: number, d: number, z: number, giro = 0): void => k.corpo('iwan', u, v, w, d, z, { giro, tom: TIJOLO, cumeeira: k.tintas.cumeeira, muro: 0.5, detalhe: k.tintas.detalhe })
function torre(k: Canteiro, u: number, v: number, r: number, z: number, tom: TomPedido = AZUL): void {
  k.corpo('coluna', u, v, r * 2, r * 2, z, { f: 1, tom: TIJOLO })
  cupula(k, u, v, r * 0.74, z + 2, tom, 10)
}
/** Fila de cupolinhas em cima de uma ala. */
function cupolinhas(k: Canteiro, u0: number, v0: number, u1: number, v1: number, z: number, r = 1.7): void {
  const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / (r * 3)))
  k.fila(n + 1, 0, 1, (t) => cupula(k, u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, r, z, 'coluna', 8))
}
/** O jardim em quatro partes: os dois canais em cruz e um canteiro em cada quarto. */
function quatroPartes(k: Canteiro, u: number, v: number, w: number, d: number, canal = 2): void {
  k.dosLados((s) => k.dosLados((t) => {
    const [gw, gd] = [w / 2 - canal / 2 - 1.2, d / 2 - canal / 2 - 1.2]
    const [gu, gv] = [u + s * (canal / 2 + 0.8 + gw / 2), v + t * (canal / 2 + 0.8 + gd / 2)]
    k.piso('canteiro', gu, gv, gw, gd)
    k.dosLados((a) => k.dosLados((b) => k.arvore(gu + a * gw * 0.3, gv + b * gd * 0.3, 1.25, k.q(Math.round(gu * 3 + gv * 7 + a * 2 + b)) < 0.7 ? 'palmeira0' : 'laranjeira')))
  }))
  k.piso('agua', u, v, w, canal)
  k.piso('agua', u, v, canal, d)
}

export const obrasDoDeserto: ObrasDoEstilo = {
  palacio(k) {
    // Os gramados regados em volta: do lado de fora deles é areia.
    k.piso('grama', 0, -46.4, 64, 10)
    k.dosLados((s) => { k.piso('grama', s * 48.6, 0, 11, 66); k.piso('grama', s * 24, 46.4, 30, 10) })
    k.piso('lajota', 0, 0, 84, 80)
    k.piso('mosaico', 0, 1.6, 60, 54)
    quatroPartes(k, 0, 3, 46, 42, 3)
    k.piso('agua', 0, 3, 10, 10, { f: 1 })
    k.dosLados((s) => {
      bloco(k, s * 26, 33.6, 31, 12, 8)
      cupolinhas(k, s * 14.4, 33.6, s * 35, 33.6, 9.4)
      bloco(k, s * 36, 0, 12, 54, 7.4)
      cupolinhas(k, s * 36, -22, s * 36, -9, 8.8)
      cupolinhas(k, s * 36, 9, s * 36, 22, 8.8)
      portal(k, s * 31.4, 1, 13, 7, 12, (s * Math.PI) / 2)
      bloco(k, s * 27, -33, 29, 13, 8)
      cupulaGrande(k, s * 25, -33, 4.6, 13.4, AZUL)
      torre(k, s * 38, 36, 3.8, 13)
      torre(k, s * 38, -36, 3.8, 13)
      torre(k, s * 11.4, 36.4, 2.4, 16, 'ouro')
      k.estandarte(s * 14, 38, 12)
      k.estandarte(s * 38, 14, 11)
      k.fila(4, -19, 25, (v) => k.arvore(s * 27, v, 1.4))
    })
    portal(k, 0, 34, 20, 12, 15)
    // A sala do trono no fundo do pátio, com a cúpula que se vê de toda a cidade.
    bloco(k, 0, -30, 27, 19, 11)
    portal(k, 0, -21.4, 13, 6, 14)
    cupulaGrande(k, 0, -31, 9, 21)
    k.dosLados((s) => cupula(k, s * 10.6, -36, 2.3, 13.4, 'ouro', 12))
    k.dosLados((s) => cupula(k, s * 10.6, -26, 2.3, 13.4, 'ouro', 12))
  },
  forum(k) {
    k.piso('mosaico', 0, 0, 40, 38)
    k.dosLados((s) => {
      bloco(k, s * 17.4, 0, 5, 38, 6)
      cupolinhas(k, s * 17.4, -15, s * 17.4, 15, 7.2, 1.4)
      torre(k, s * 8.4, -16, 1.6, 17)
      k.fila(4, -8, 10, (v) => k.arvore(s * 9.4, v, 1.3))
      k.estandarte(s * 6.4, 15, 9)
      bloco(k, s * 11, 17, 8, 4, 5.4)
    })
    bloco(k, 0, -15.6, 30, 6.6, 7)
    cupulaGrande(k, 0, -15, 4, 13)
    portal(k, 0, -12.6, 11, 4.4, 12.4)
    k.piso('agua', 0, 0, 9, 9)
    k.peca('chafariz', 0, 0, 0, 0.9)
    arcoDoTriunfo(k, 0, 17, 10, 3.4)
  },
  templo(k) {
    k.piso('lajota', 0, 0, 26, 38)
    // A torre de degraus: cada andar recua, com a escadaria subindo pela frente.
    ;[[24, 3], [19.4, 6], [14.8, 9], [10.2, 12]].forEach(([l, z], i) => {
      k.corpo('plano', 0, -6, l, l, z, { tom: i % 2 ? 'muro' : TIJOLO, ameias: i < 3 })
      if (i < 3) k.corpo('escada', 0, -6 + l / 2 - 1.1, 4.4, 2.6, z + 0.6, { tom: 'coluna', cumeeira: k.tintas.coluna })
    })
    k.corpo('escada', 0, 9.4, 4.4, 7, 1.6, { tom: 'coluna', cumeeira: k.tintas.coluna })
    k.dosLados((s) => {
      k.corpo('escada', s * 6.4, 7.4, 8.4, 2.6, 1.4, { tom: 'coluna', cumeeira: k.tintas.coluna, giro: 0 })
      k.piso('canteiro', s * 9, 14.4, 5.4, 7)
      k.arvore(s * 9, 12.6, 1.3)
      k.arvore(s * 9, 16.4, 1.3)
      k.estandarte(s * 5, 16.4, 8)
    })
    k.corpo('plano', 0, -6, 6, 6, 14.6, { tom: AZUL })
    cupula(k, 0, -6, 2.3, 17)
  },
  termas(k) {
    k.piso('mosaico', 0, 0, 40, 38)
    bloco(k, 0, -8.4, 38, 20, 6.4)
    cupulaGrande(k, 0, -8.4, 6, 12, AZUL)
    k.dosLados((s) => {
      ;[[9.6, -13.6], [9.6, -3.4], [15.4, -13.6], [15.4, -3.4], [15.4, -8.5]].forEach(([u, v]) => cupula(k, s * u, v, 2.1, 8.2, 'coluna', 8))
      bloco(k, s * 17.4, 10, 5, 17, 5)
      k.piso('agua', s * 9.6, 10.4, 7, 10)
      k.fila(3, 5, 16, (v) => k.arvore(s * 14, v, 1.2))
      k.arvore(s * 4.6, 5.4, 1.2)
    })
    portal(k, 0, 1.4, 10, 5, 10)
    k.piso('agua', 0, 11.4, 5, 5, { f: 1 })
    k.dosLados((s) => k.estandarte(s * 6.6, 3, 9))
  },
  arena(k) {
    k.piso('lajota', 0, 0, 41, 36)
    k.dosLados((s) => k.dosLados((t) => { k.arvore(s * 18, t * 15.4, 1.3); k.arvore(s * 15, t * 16.6, 1.1); k.estandarte(s * 12, t * 13.4, 12) }))
    k.corpo('oval', 0, 0, 39, 34, 10, { f: 1, tom: TIJOLO, cumeeira: k.tintas.coluna, areia: [216, 188, 138] })
  },
  circo(k) {
    k.piso('lajota', 0, 0, 133, 36)
    k.corpo('pista', 0, -0.6, 131, 34, 6.4, { f: 3, tom: TIJOLO, cumeeira: k.tintas.coluna, areia: [214, 184, 134] })
    espinha(k, () => k.dosLados((s) => cupula(k, s * 14, -0.6, 1.4, 4, 'ouro', 8)))
    k.dosLados((s) => { torre(k, 64, s * 15.4, 1.9, 12, 'ouro') })
    k.fila(7, -44, 44, (u) => k.estandarte(u, -16, 9))
  },
  mercado(k) {
    // O bazar: a malha de cupolinhas das lojas, com as ruas cobertas em cruz.
    k.piso('lajota', 0, 0, 40, 30)
    bloco(k, 0, -1, 37, 25, 5)
    k.fila(6, -15, 15, (u) => k.fila(4, -10.4, 8.4, (v) => { if (Math.abs(u) > 3) cupula(k, u, v, 1.75, 6.6, 'coluna', 8) }))
    k.corpo('abobada', 0, -1, 4.4, 26, 7, { tom: 'telhado', cumeeira: k.tintas.coluna })
    k.corpo('abobada', 0, -1, 38, 4, 7, { tom: 'telhado', cumeeira: k.tintas.coluna })
    cupulaGrande(k, 0, -1, 3.8, 11, AZUL)
    portal(k, 0, 12, 8, 3.6, 9.4)
    k.dosLados((s) => { k.fila(4, 6.6, 17.4, (u, i) => barraca(k, s * u, 13.4, i + (s > 0 ? 2 : 0))); k.estandarte(s * 5.6, 14, 8) })
  },
  quartel(k) {
    acampado(k, (u, v, w, d) => { bloco(k, u, v, w, d, 4.8); cupolinhas(k, u - w * 0.28, v, u + w * 0.28, v, 5.8, 1.2) }, (u, v, w, d, z) => (Math.min(w, d) > 3 ? k.corpo('terraco', u, v, w + 0.6, d + 0.6, z, { f: 1, tom: 'muro', cumeeira: k.tintas.cumeeira, ameias: true }) : k.corpo('plano', u, v, w, d, z, { tom: 'muro', ameias: true })))
    bloco(k, 0, -11.4, 14, 9, 7)
    cupula(k, 0, -11.4, 3.2, 10)
  },
  biblioteca(k) {
    k.piso('mosaico', 0, 0, 32, 26)
    k.piso('agua', 0, 7.4, 4, 9)
    k.dosLados((s) => {
      bloco(k, s * 13, 2, 6, 21, 5.6)
      cupolinhas(k, s * 13, -4, s * 13, 9, 6.8, 1.4)
      k.piso('canteiro', s * 6.4, 7.4, 5.4, 8.4)
      k.arvore(s * 6.4, 5, 1.2)
      k.arvore(s * 6.4, 10, 1.2)
      torre(k, s * 8, -1.6, 1.3, 14)
      k.estandarte(s * 5, 1.4, 9)
    })
    bloco(k, 0, -7.4, 25, 10.4, 7)
    cupulaGrande(k, 0, -7, 5, 13.4, AZUL)
    portal(k, 0, -1.4, 8, 4, 10.4)
  },
  jardim(k) {
    k.piso('mosaico', 0, 0, 40, 38)
    quatroPartes(k, 0, 0, 37, 35, 3)
    k.dosLados((s) => k.dosLados((t) => { torre(k, s * 18.4, t * 17.4, 1.5, 7, 'ouro') }))
    k.piso('lajota', 0, 0, 10, 10, { inteiro: true })
    k.piso('agua', 0, 0, 9.4, 9.4)
    k.corpo('terraco', 0, 0, 6.6, 6.6, 5, { f: 2, tom: TIJOLO, cumeeira: k.tintas.cumeeira })
    cupula(k, 0, 0, 2.5, 7.4)
  },
  porto(k) {
    cais(k)
    k.dosLados((s) => { bloco(k, s * 11, -3.6, 14, 7.4, 5.4); cupolinhas(k, s * 7, -3.6, s * 15, -3.6, 6.6, 1.3) })
    bloco(k, 0, -3.6, 5.4, 5.4, 8)
    cupula(k, 0, -3.6, 1.9, 10)
  },
  cemiterio(k) {
    campoSanto(k, (u, v) => { k.corpo('plano', u, v, 2.6, 2.6, 1.8, { tom: TIJOLO }); cupula(k, u, v, 1, 3, 'coluna', 6) })
    bloco(k, 0, -6.4, 8.4, 8.4, 5)
    cupula(k, 0, -6.4, 3.2, 8.4, AZUL)
  },
  acampamento(k) {
    legiao(k, { tom: [150, 116, 96], listra: [216, 200, 168], w: 4, d: 4.4 })
  },
}
