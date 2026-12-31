/** Os monumentos do império CLÁSSICO: mármore, telha de barro, pórticos e cúpulas, simétricos no eixo da entrada. */
import type { Canteiro, Cor, ObrasDoEstilo, PedidoDeCorpo, TomPedido } from './tiposDasObras'

const PATIO = 'marmore'

/** Salão de telha; `nobre` é o vermelho mais claro das obras do palácio. */
const salao = (k: Canteiro, u: number, v: number, w: number, d: number, z: number, resto: PedidoDeCorpo = {}): void => k.corpo('telha', u, v, w, d, z, { aguas: 4, cumeeira: k.tintas.cumeeira, ...resto })
/** Galeria aberta: a colunata do lado de dentro e a meia-água por cima. `para`: 0 = +v, 1 = -u, 2 = -v, 3 = +u. */
function galeria(k: Canteiro, u: number, v: number, w: number, d: number, para: 0 | 1 | 2 | 3, z = 4.6): void {
  const [su, sv] = [[0, 1], [-1, 0], [0, -1], [1, 0]][para]
  k.piso('lajota', u + su * 0.9, v + sv * 0.9, w + Math.abs(su) * 1.8, d + Math.abs(sv) * 1.8, { tom: 'coluna' })
  const [mu, mv] = [su * (w / 2 + 0.55), sv * (d / 2 + 0.55)]
  if (su) k.colunas(u + mu, v - d / 2 + 0.6, u + mu, v + d / 2 - 0.6, z - 0.4)
  else k.colunas(u - w / 2 + 0.6, v + mv, u + w / 2 - 0.6, v + mv, z - 0.4)
  k.corpo('telha', u, v, w, d, z, { aguas: 1, cai: para, cumeeira: k.tintas.cumeeira, fragil: true })
}
/** O frontão com seis colunas e a escadaria na frente. */
function portico(k: Canteiro, u: number, v: number, w: number, d: number, z: number): void {
  k.piso('lajota', u, v + d / 2 + 0.9, w + 2, 3.6, { tom: 'coluna' })
  k.corpo('escada', u, v + d / 2 + 2, w + 1, 2, 0.5, { tom: 'coluna', cumeeira: k.tintas.cumeeira })
  k.colunas(u - w / 2 + 0.7, v + d / 2 + 0.5, u + w / 2 - 0.7, v + d / 2 + 0.5, z - 0.6, 2.6, 0.62)
  k.corpo('telha', u, v, w, d, z, { aguas: 2, tom: 'nobre', cumeeira: k.tintas.cumeeira })
  k.corpo('plano', u, v + d / 2 - 0.4, w + 0.6, 0.9, z + 0.3, { tom: 'coluna' })
}
function cupula(k: Canteiro, u: number, v: number, r: number, z: number, tom: TomPedido = 'ouro'): void {
  k.corpo('plano', u, v, r * 2 + 1.8, r * 2 + 1.8, z - 2.6, { f: 2, tom: 'parede' })
  k.corpo('cupula', u, v, r * 2, r * 2, z, { f: 1, tom, gomos: 16, cumeeira: k.tintas.coluna, anel: k.tintas.coluna })
}
const canteiros = (k: Canteiro, us: readonly number[], vs: readonly number[], lado: number): void => us.forEach((u) => vs.forEach((v) => k.piso('parterre', u, v, lado, lado)))

export const obrasClassicas: ObrasDoEstilo = {
  palacio(k) {
    k.piso('lajota', 0, 0, 84, 80)
    k.piso(PATIO, 0, 28.5, 15, 29)
    k.dosLados((s) => {
      k.piso('grama', s * 21, 27.5, 25, 23)
      canteiros(k, [s * 14.6, s * 27.4], [21.6, 33.4], 10)
      k.fila(5, 17, 38, (v) => k.peca('estatua', s * 6.6, v, 0, 0.85))
      k.fila(6, 17, 38, (v) => k.arvore(s * 21, v, 1.1))
      galeria(k, s * 38.6, 24, 5, 32, s > 0 ? 1 : 3)
      galeria(k, s * 23, 38.4, 26, 3.2, 2, 4.2)
      // As alas de trás abraçam dois pátios, um de cada lado da aula.
      salao(k, s * 36, -16, 11, 32, 7)
      k.piso('grama', s * 19, -15, 22, 26)
      k.piso('agua', s * 19, -15, 6.5, 15)
      k.piso('parterre', s * 19, -26.3, 6, 6)
      k.piso('parterre', s * 19, -3.7, 6, 6)
      k.fila(6, -25, -5, (v) => { k.arvore(s * 14, v, 0.95); k.arvore(s * 24, v, 0.95) })
      salao(k, s * 34, 5, 15, 15, 10, { tom: 'nobre' })
      salao(k, s * 35, -34, 14, 12, 10, { tom: 'nobre' })
      k.estandarte(s * 34, 5, 12)
      k.estandarte(s * 9.5, 15.5, 10)
    })
    k.peca('chafariz', 0, 27, 0, 1.1)
    salao(k, 0, 4.5, 54, 13, 8)
    salao(k, 0, -35, 58, 9.5, 7.6)
    // A sala do trono, com a ponta redonda no fundo.
    k.corpo('cupula', 0, -27.8, 12, 12, 7.8, { f: 1, tom: 'telhado', gomos: 14, cumeeira: k.tintas.cumeeira })
    salao(k, 0, -14.5, 14, 26, 9.6, { aguas: 2, tom: 'nobre' })
    portico(k, 0, 12.4, 17, 7, 9.6)
    cupula(k, 0, 2.5, 8.6, 16)
  },
  forum(k) {
    k.piso(PATIO, 0, 0, 40, 38)
    k.dosLados((s) => {
      galeria(k, s * 17.4, 1.4, 5, 31, s > 0 ? 1 : 3)
      k.fila(4, -3, 13, (v) => k.peca('estatua', s * 11.4, v, 0, 0.8))
      k.corpo('plano', s * 5.6, 3.5, 3, 5, 1, { tom: 'coluna' })
      k.peca('estatua', s * 5.6, 3.5, 0, 0.9)
      k.estandarte(s * 7.4, 16.4, 8)
      // As lojas nas pontas, de cada lado do arco da entrada.
      salao(k, s * 14.5, 17.1, 10, 3.6, 4.2, { aguas: 2 })
    })
    // A basílica: naves baixas em volta e a nave alta no meio.
    k.piso('lajota', 0, -12, 32, 13, { tom: 'coluna' })
    k.colunas(-14.6, -6.4, 14.6, -6.4, 5)
    salao(k, 0, -12.4, 31, 11, 5.4)
    salao(k, 0, -12.4, 25, 5, 8.6, { aguas: 2, tom: 'nobre' })
    // A coluna da vitória, com a sombra comprida no meio da praça.
    k.corpo('plano', 0, 4.4, 5, 5, 1.6, { tom: 'coluna' })
    k.corpo('coluna', 0, 4.4, 2.4, 2.4, 15, { f: 1, tom: 'coluna' })
    k.corpo('coluna', 0, 4.4, 1.2, 1.2, 16.5, { f: 1, tom: 'ouro' })
    arcoDoTriunfo(k, 0, 16.6, 11, 3.6)
  },
  templo(k) {
    k.piso('lajota', 0, 0, 26, 38)
    k.dosLados((s) => {
      k.piso('grama', s * 11.2, -3, 3.4, 30)
      k.fila(7, -16, 10, (v) => k.arvore(s * 11.2, v, 1.05))
      k.peca('estatua', s * 7.4, 14.6)
      k.estandarte(s * 10.4, 15, 8)
    })
    k.corpo('plano', 0, -3.4, 18.6, 30, 1.8, { tom: 'coluna' })
    k.corpo('escada', 0, 12.6, 12, 3.6, 1, { tom: 'coluna', cumeeira: k.tintas.cumeeira })
    const [a, b0, b1] = [8.4, -17.4, 10.6]
    k.colunas(-a, b0, -a, b1, 7.4, 2.5, 0.6)
    k.colunas(a, b0, a, b1, 7.4, 2.5, 0.6)
    k.colunas(-a + 2.4, b0, a - 2.4, b0, 7.4, 2.4, 0.6)
    k.colunas(-a + 2.4, b1, a - 2.4, b1, 7.4, 2.4, 0.6)
    k.corpo('telha', 0, -3.4, 14.6, 26, 9, { aguas: 2, tom: 'nobre', cumeeira: k.tintas.coluna })
    k.dosLados((s) => k.corpo('plano', 0, -3.4 + s * 12.7, 15.4, 1, 9.3, { tom: 'coluna' }))
    k.corpo('plano', 0, 16.6, 3.4, 2, 1.3, { tom: 'coluna' })
  },
  termas(k) {
    k.piso('lajota', 0, 0, 40, 38)
    k.dosLados((s) => {
      // O pátio de exercício de cada lado, com a colunata em volta.
      k.piso('areia', s * 13, 6.6, 11, 19)
      galeria(k, s * 17.8, 6.6, 3.6, 21, s > 0 ? 1 : 3, 4.4)
      k.dosLados((t) => galeria(k, s * 12, 6.6 + t * 10.6, 9, 2.6, t > 0 ? 2 : 0, 4.2))
      k.arvore(s * 13, 6.6, 1.3)
      salao(k, s * 14.4, -8.6, 10, 9, 6.4)
      k.piso('agua', s * 13.4, -15.8, 8.4, 5)
      k.arvore(s * 18.4, -16, 1.2)
      k.arvore(s * 7.6, -17, 1.2)
      salao(k, s * 6.6, -10, 5, 7, 7.4, { aguas: 2 })
    })
    k.piso('agua', 0, 11.4, 13, 9.6)
    k.dosLados((s) => k.colunas(s * 7.4, 6, s * 7.4, 16.6, 4, 2.6, 0.45))
    salao(k, 0, 17.4, 13, 2.8, 4.4, { aguas: 2 })
    k.corpo('abobada', 0, 0, 22, 9.4, 10, { tom: 'parede', cumeeira: k.tintas.coluna })
    k.corpo('abobada', 0, -6.8, 9, 5, 8, { tom: 'parede', cumeeira: k.tintas.coluna })
    cupula(k, 0, -13, 5, 12, 'nobre')
  },
  arena(k) {
    k.piso('lajota', 0, 0, 41, 36)
    k.dosLados((s) => k.dosLados((t) => { k.peca('estatua', s * 18.4, t * 15.6); k.arvore(s * 15.6, t * 16.4, 1); k.estandarte(s * 12, t * 13.4, 12) }))
    k.corpo('oval', 0, 0, 39, 34, 10, { f: 1, tom: 'parede', cumeeira: k.tintas.coluna, areia: [214, 190, 146] })
  },
  circo(k) {
    k.piso('lajota', 0, 0, 133, 36)
    k.corpo('pista', 0, -0.6, 131, 34, 7, { f: 3, tom: 'parede', cumeeira: k.tintas.coluna, areia: [214, 188, 142] })
    espinha(k, () => k.dosLados((s) => { k.corpo('telha', s * 14, -0.6, 4, 2.6, 4, { aguas: 2, z0: 1, cumeeira: k.tintas.coluna, tom: 'nobre' }) }))
    k.fila(7, -44, 44, (u) => k.estandarte(u, -16, 9))
  },
  mercado(k) {
    k.piso('lajota', 0, 0, 40, 30)
    k.dosLados((s) => {
      salao(k, 0, s * 12, 38, 5, 4.4, { aguas: 2 })
      k.colunas(-18, s * 9, 18, s * 9, 3.6, 3, 0.4)
      k.fila(6, -15, 15, (u, i) => barraca(k, u, s * 7.4, i + (s > 0 ? 3 : 0)))
      salao(k, s * 17.6, 0, 4.4, 11, 6.6, { aguas: 2 })
      k.estandarte(s * 19, 13.6, 7)
    })
    k.corpo('abobada', 0, 0, 31, 10, 8, { tom: 'parede', cumeeira: k.tintas.coluna })
    cupula(k, 0, 0, 3.8, 10.4, 'nobre')
  },
  quartel(k) {
    acampado(k, (u, v, w, d) => salao(k, u, v, w, d, 4.6, { aguas: 2 }), (u, v, w, d, z) => k.corpo('plano', u, v, w, d, z, { tom: 'muro', ameias: true }))
    salao(k, 0, -11.4, 14, 9, 6.4)
    k.colunas(-6.4, -6, 6.4, -6, 4.4, 2.5)
  },
  biblioteca(k) {
    k.piso('lajota', 0, 0, 32, 26)
    k.dosLados((s) => {
      canteiros(k, [s * 11], [7.6], 8)
      k.arvore(s * 5.4, 10.8, 1)
      k.arvore(s * 15, 3, 1)
      salao(k, s * 11, -5, 9, 14, 6)
      k.estandarte(s * 5.6, 4.4, 8)
    })
    k.piso('agua', 0, 8.4, 5, 7)
    salao(k, 0, -9, 14, 6, 6.6, { aguas: 2 })
    portico(k, 0, -0.6, 10, 5.4, 7.4)
    cupula(k, 0, -5.4, 5.4, 11.4)
  },
  jardim(k) {
    k.piso('grama', 0, 0, 40, 38)
    k.piso(PATIO, 0, 0, 4.4, 38)
    k.piso(PATIO, 0, 0, 40, 4.4)
    k.dosLados((s) => k.dosLados((t) => {
      canteiros(k, [s * 7.6, s * 16.2], [t * 7.4, t * 15.4], 7.4)
      k.fila(4, 4, 18, (v) => k.arvore(s * 11.9, t * v, 1))
      k.peca('estatua', s * 3.2, t * 3.4, 0, 0.9)
    }))
    k.piso('agua', 0, 0, 11, 11, { f: 1 })
    k.peca('chafariz', 0, 0, 0, 1.1)
    k.dosLados((s) => k.piso('agua', 0, s * 12.6, 3, 9))
    k.corpo('pergola', 0, -17.4, 34, 2.6, 2.6, { tom: 'coluna' })
  },
  porto(k) {
    cais(k)
    k.dosLados((s) => salao(k, s * 11, -3.6, 14, 7.4, 5.6, { aguas: 2 }))
    k.corpo('plano', 0, -3.6, 5, 5, 7, { tom: 'parede', ameias: true })
    salao(k, 0, -3.6, 4, 4, 9, { tom: 'nobre' })
  },
  cemiterio(k) {
    campoSanto(k)
    k.piso('lajota', 0, -6.4, 9.6, 9.6, { tom: 'coluna' })
    k.corpo('plano', 0, -6.4, 7.6, 7.6, 4, { tom: 'parede' })
    k.corpo('cupula', 0, -6.4, 5.6, 5.6, 6.4, { f: 1, tom: 'nobre', gomos: 12, cumeeira: k.tintas.coluna, anel: k.tintas.coluna })
  },
  acampamento(k) {
    legiao(k, { tom: [206, 192, 162], w: 3.2, d: 4.4 })
  },
}

// ---------------------------------------------------------------- partes que os três estilos dividem

/** Arco do triunfo: três vãos, a rua passa por baixo. */
export function arcoDoTriunfo(k: Canteiro, u: number, v: number, w: number, d: number, z = 8.4): void {
  k.fila(4, -w / 2 + 0.8, w / 2 - 0.8, (p) => k.corpo('plano', u + p, v, 1.5, d, z - 0.4, { tom: 'parede' }))
  k.corpo('plano', u, v, w, d, z, { z0: 5, tom: 'coluna' })
  k.corpo('plano', u, v, w * 0.46, d * 0.62, z + 1.4, { z0: 5, tom: 'coluna' })
  k.corpo('coluna', u, v, 1.3, 1.3, z + 3, { f: 1, z0: z, tom: 'ouro' })
}

export function barraca(k: Canteiro, u: number, v: number, i: number): void {
  const cores = [[196, 120, 92], [206, 176, 112], [126, 150, 132], [176, 112, 118], [218, 204, 172]]
  k.corpo('lona', u, v, 3, 2.1, 2.2, { aguas: 2, tom: cores[i % 5], listra: i % 2 ? [226, 214, 188] : undefined, cumeeira: [232, 222, 200], fragil: true })
}

/** O meio da pista: a mureta comprida, as metas nas pontas e o obelisco. */
export function espinha(k: Canteiro, enfeites: () => void): void {
  k.corpo('plano', 0, -0.6, 78, 3, 1.2, { tom: 'coluna' })
  k.dosLados((s) => {
    k.corpo('plano', s * 41, -0.6, 3.4, 3.4, 1.4, { f: 1, tom: 'coluna' })
    ;[[0, -0.8], [-0.7, 0.5], [0.7, 0.5]].forEach(([a, b]) => k.corpo('coluna', s * 41 + a, -0.6 + b, 1, 1, 4.4, { f: 1, tom: 'ouro' }))
    k.corpo('plano', s * 26, -0.6, 7, 1.8, 1.5, { z0: 1, tom: [102, 158, 164] })
    k.fila(3, 6, 20, (u) => k.corpo('coluna', s * (u + 14), -0.6, 1, 1, 5, { f: 1, tom: 'coluna' }))
  })
  k.corpo('plano', 0, -0.6, 2, 2, 13, { tom: 'detalhe' })
  k.corpo('plano', 0, -0.6, 1, 1, 14.5, { tom: 'ouro' })
  enfeites()
}

/** Quartel: muro com torres, alojamentos dos dois lados e o pátio de treino no meio. */
export function acampado(k: Canteiro, alojamento: (u: number, v: number, w: number, d: number) => void, muro: (u: number, v: number, w: number, d: number, z: number) => void): void {
  k.piso('lajota', 0, 0, 40, 38)
  k.piso('terra', 0, 5.4, 15, 23)
  k.dosLados((s) => {
    muro(s * 19.2, 0, 1.6, 38, 4.4)
    k.fila(3, -14, 12, (v) => { alojamento(s * 13, v, 9, 6.6); k.piso('terra', s * 13, v + 5, 9, 2) })
    muro(s * 12, 18.2, 16, 1.6, 4.4)
    muro(s * 4.2, 17.4, 3.6, 3.6, 7)
    k.dosLados((t) => { muro(s * 18, t * 17, 4, 4, 6.4); k.estandarte(s * 18, t * 17, 8.6) })
    // Alvos e lanças no pátio.
    k.fila(3, -2, 8, (v) => k.peca('troncos0', s * 6, v, 0, 0.7))
    k.fila(3, 0, 12, (v) => k.corpo('coluna', s * 3.4, v, 0.9, 0.9, 2.4, { f: 1, tom: [150, 110, 76] }))
  })
  muro(0, -18.2, 36, 1.6, 4.4)
  k.estandarte(0, -4.6, 10)
}

/** O chão do porto: laje, caixas, sacos e os guindastes na beira. */
const CARGA = ['caixas', 'sacos', 'barril'] as const // três nomes de peça, e não textos quaisquer
export function cais(k: Canteiro): void {
  k.piso('lajota', 0, 0, 38, 16)
  k.dosLados((s) => {
    k.peca('guindaste', s * 10, 5.6, 0, 0.62)
    k.fila(3, 4, 7.6, (u, i) => k.peca(CARGA[i], s * u, 4.6 + (i % 2) * 1.4, 0, 0.9))
    k.peca('caixas', s * 16.4, 4.8)
    k.peca('barril', s * 17.4, 6.4)
    k.estandarte(s * 18, 7, 7)
  })
}

export function campoSanto(k: Canteiro, lapide: ((u: number, v: number) => void) | null = null): void {
  k.piso('grama', 0, 0, 34, 26)
  k.piso('lajota', 0, 5, 3, 16)
  const muro = (u: number, v: number, w: number, d: number): void => k.corpo('plano', u, v, w, d, 2, { tom: 'muro', fragil: true })
  k.dosLados((s) => {
    muro(s * 16.6, 0, 0.8, 26)
    muro(s * 9.6, 12.6, 14.6, 0.8)
    k.fila(4, -9, 9.6, (v, i) => k.fila(4, 4, 14, (u, j) => {
      if (v < -2 && u < 7) return
      if (k.q(i * 7 + j + (s > 0 ? 40 : 80)) < 0.14) return k.arvore(s * u, v, 1)
      if (lapide) lapide(s * u, v)
      else k.corpo('plano', s * u, v, 1.3, 2.4, 1 + k.q(i + j * 9) * 0.6, { tom: 'coluna' })
    }))
    k.fila(6, -11, 11, (v) => k.arvore(s * 15.2, v, 1.05))
  })
  muro(0, -12.6, 34, 0.8)
}

/** Acampamento da legião: paliçada, duas ruas em cruz, barracas em fila e a do general no meio. */
export function legiao(k: Canteiro, { tom, listra, w, d, redonda = false }: { readonly tom: Cor; readonly listra?: Cor; readonly w: number; readonly d: number; readonly redonda?: boolean }): void {
  k.piso('terra', 0, 0, 40, 34)
  k.dosLados((s) => {
    k.dosLados((t) => {
      k.corpo('plano', s * 11.4, t * 16.4, 17, 0.9, 2.6, { tom: [138, 106, 74], ameias: true, fragil: true })
      k.corpo('plano', s * 19.4, t * 9.6, 0.9, 14.4, 2.6, { tom: [138, 106, 74], ameias: true, fragil: true })
      k.corpo('plano', s * 19, t * 16, 2.6, 2.6, 5, { tom: [156, 122, 86], ameias: true })
      k.fila(3, 5, 15.4, (u) => k.fila(2, 5.6, 12, (v) => k.corpo(redonda ? 'cupula' : 'lona', s * u, t * v, w, d, 2.6, { f: redonda ? 1 : 0, aguas: 2, gomos: 8, tom, listra, cumeeira: [236, 228, 206] })))
      k.estandarte(s * 3, t * 3.6, 6)
    })
    k.peca('troncos0', s * 8, 0, 0, 0.8)
    k.peca('carroca', s * 13.6, 0)
  })
  k.corpo('lona', 0, 0, 7.4, 5.6, 4, { aguas: 4, tom: 'detalhe', cumeeira: k.tintas.ouro })
}
