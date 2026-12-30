/** Os monumentos do império ORIENTAL: salões em fila sobre terraços brancos, telhado curvo de duas camadas, pátios fechados por galerias e o lago com o pavilhão. */
import { acampado, barraca, cais, campoSanto, espinha, legiao } from './obrasClassicas'
import type { Canteiro, Cor, NomeDaPecaDaObra, ObrasDoEstilo, PedidoDeCorpo, TomPedido } from './tiposDasObras'

const DOURADO = 'telhado'
const VERDE = 'nobre'
const CINZA: Cor = [116, 122, 126]
const AZUL = 'detalhe'
const BRANCO: Cor = [226, 222, 210]

/** Telhado curvo simples: galeria, muro com telha, casa de guarda. */
const curvo = (k: Canteiro, u: number, v: number, w: number, d: number, z: number, tom: TomPedido = CINZA, resto: PedidoDeCorpo = {}): void => k.corpo('curva', u, v, w, d, z, { aguas: 4, tom, cumeeira: k.tintas.cumeeira, sobe: 0.5, ...resto })
/** Salão de dois telhados, um por cima do outro. */
function salao(k: Canteiro, u: number, v: number, w: number, d: number, z: number, tom: TomPedido = DOURADO, resto: PedidoDeCorpo = {}): void {
  curvo(k, u, v, w, d, z * 0.62, tom, resto)
  curvo(k, u, v, w - Math.min(w, d) * 0.3, d - Math.min(w, d) * 0.32, z, tom, resto)
}
/** Terraço branco com a escadaria do meio. */
function terraco(k: Canteiro, u: number, v: number, w: number, d: number, z: number, escada = 7): void {
  k.corpo('plano', u, v, w, d, z, { tom: BRANCO })
  if (escada) k.corpo('escada', u, v + d / 2 + 0.9, escada, 2.4, z * 0.6, { tom: BRANCO, cumeeira: BRANCO })
}
/** Muro baixo com telha, a moldura de todo conjunto. */
const muro = (k: Canteiro, u: number, v: number, w: number, d: number, z = 3.4, tom: TomPedido = CINZA): void => curvo(k, u, v, w, d, z, tom, { aguas: 2, sobe: 0, fragil: true })
/** O portal de três vãos sem parede: só colunas e telhados. */
export function portalDeHonra(k: Canteiro, u: number, v: number, w: number, z = 7): void {
  k.fila(4, -w / 2 + 0.6, w / 2 - 0.6, (p) => k.corpo('coluna', u + p, v, 1, 1, z - 1, { f: 1, tom: 'coluna' }))
  k.dosLados((s) => curvo(k, u + s * w * 0.34, v, w * 0.36, 2, z - 0.6, DOURADO, { z0: 4.4 }))
  curvo(k, u, v, w * 0.42, 2.6, z + 1, DOURADO, { z0: 5 })
}
const PINHEIROS: readonly NomeDaPecaDaObra[] = ['pinheiro0', 'pinheiro1', 'pinheiro2', 'pinheiro3']
const COPAS: readonly NomeDaPecaDaObra[] = ['copa0', 'copa1', 'copa2']
const pinheiral = (k: Canteiro, pontos: readonly (readonly [u: number, v: number, raio?: number])[]): void => pontos.forEach(([u, v, r = 1.3], i) => k.arvore(u, v, r, PINHEIROS[i % 4]))

export const obrasOrientais: ObrasDoEstilo = {
  palacio(k) {
    k.piso('lajota', 0, 0, 84, 80)
    k.piso('marmore', 0, 19, 9, 46)
    k.dosLados((s) => {
      muro(k, s * 40, -1, 3.6, 74, 4.6, DOURADO)
      salao(k, s * 39.4, 37.6, 7.4, 7.4, 9)
      salao(k, s * 39.4, -37.6, 7.4, 7.4, 9)
      muro(k, s * 24, 38.4, 24, 3.2, 4.6, DOURADO)
      // Os salões de lado, de frente para o pátio de honra.
      salao(k, s * 30.4, 20, 9, 17, 7.6)
      salao(k, s * 30.4, 1, 9, 15, 8.4)
      salao(k, s * 27, -15, 13, 8, 7)
      salao(k, s * 27, -26, 13, 8, 7)
      muro(k, s * 19.4, -20.4, 2, 22)
      pinheiral(k, [[s * 34, -20.4, 1], [s * 21.4, -20.4, 1], [s * 35.6, 10.6, 1], [s * 24, 32, 1.2], [s * 34, 32, 1.2], [s * 14, 33.6, 1]])
      k.fila(4, 14, 32, (v) => k.peca('estatua', s * 5.8, v, 0, 0.75))
      k.estandarte(s * 12, 35.6, 10)
      k.estandarte(s * 16, 19, 10)
      // O riacho que corta o pátio, com a curva para o portão.
      k.piso('agua', s * 7.4, 26.6, 15, 3)
      k.piso('agua', s * 18.8, 25.2, 9, 3, { giro: -s * 0.32 })
    })
    k.fila(3, -6.4, 6.4, (u) => k.piso('marmore', u, 26.6, 3, 5, { inteiro: true }))
    salao(k, 0, 37, 24, 7.6, 12)
    // Os três salões do eixo, sobre os terraços brancos.
    terraco(k, 0, 3.4, 45, 25, 1.2, 10)
    terraco(k, 0, 3, 40, 21, 2.2, 0)
    terraco(k, 0, -17, 25, 24, 1.2, 0)
    terraco(k, 0, -17, 21, 23, 2.2, 0)
    salao(k, 0, 3, 34, 15, 15)
    salao(k, 0, -11.6, 9, 9, 10.6)
    salao(k, 0, -21.4, 19, 9.6, 12.6)
    k.dosLados((s) => k.corpo('coluna', s * 14, 13.4, 1.5, 1.5, 4, { f: 1, tom: 'ouro' }))
    // O jardim de trás.
    k.piso('grama', 0, -33.6, 60, 6.6)
    k.piso('lago', 0, -33.6, 26, 6.2, { bolhas: [[-5, 0, 7, 2.6], [5, 0.4, 7.4, 2.4]] })
    muro(k, 0, -38.4, 68, 3, 4.6, DOURADO)
    pinheiral(k, [[-24, -33], [-19, -35], [-15.4, -32], [16, -34.6], [20, -32.4], [25, -34.4], [0, -36]])
  },
  forum(k) {
    k.piso('marmore', 0, 0, 40, 38)
    k.dosLados((s) => {
      salao(k, s * 15.4, -1.4, 7, 19, 7, VERDE)
      salao(k, s * 14.4, 14, 7.4, 7.4, 11, VERDE)
      k.fila(4, -6, 9, (v) => k.peca('estatua', s * 8.4, v, 0, 0.75))
      k.arvore(s * 17.4, -15.4, 1.2)
      k.estandarte(s * 6.4, 15.4, 9)
    })
    terraco(k, 0, -11.4, 27, 13, 1.4, 6)
    salao(k, 0, -12, 23, 9.4, 11.6, VERDE)
    k.corpo('plano', 0, 4, 5.4, 5.4, 1.2, { f: 2, tom: BRANCO })
    k.corpo('cupula', 0, 4, 2.8, 2.8, 4, { f: 1, tom: [122, 132, 104], gomos: 6, cumeeira: k.tintas.ouro })
    portalDeHonra(k, 0, 17, 12)
  },
  templo(k) {
    k.piso('lajota', 0, 0, 26, 38)
    k.dosLados((s) => {
      k.piso('grama', s * 11, -1, 3.6, 34)
      k.fila(6, -16, 14, (v, i) => k.arvore(s * 11, v, 1.15, `pinheiro${i % 4}`))
      muro(k, s * 8.4, 17.6, 8, 2)
      k.corpo('coluna', s * 4, 9.4, 1.1, 1.1, 3, { f: 1, tom: [122, 132, 104] })
      k.estandarte(s * 6.4, 13.4, 8)
    })
    salao(k, 0, 16.6, 9, 4.4, 6.4, AZUL)
    // A torre de cinco telhados: cada um menor e mais alto que o de baixo.
    k.corpo('plano', 0, -5, 19, 19, 1.2, { f: 2, tom: BRANCO })
    k.corpo('plano', 0, -5, 16, 16, 2.2, { f: 2, tom: BRANCO })
    ;[13.4, 11.4, 9.4, 7.4, 5.4].forEach((l, i) => curvo(k, 0, -5, l, l, 5 + i * 3.4, AZUL, { f: 2, gomos: 8 }))
    k.corpo('coluna', 0, -5, 1.1, 1.1, 21.5, { f: 1, tom: 'ouro' })
    k.corpo('escada', 0, 4.6, 5, 2.6, 0.8, { tom: BRANCO, cumeeira: BRANCO })
  },
  termas(k) {
    k.piso('lajota', 0, 0, 40, 38)
    k.piso('grama', 0, 3.4, 36, 24)
    k.dosLados((s) => {
      k.piso('lago', s * 10.6, 6, 13, 12, { bolhas: [[0, -1, 5.4, 4], [s * 1.6, 2, 3.8, 3]] })
      salao(k, s * 16.4, -8, 6.4, 11, 6, VERDE)
      muro(k, s * 19, 4, 2, 27)
      pinheiral(k, [[s * 16, 13.4], [s * 5, 13.6, 1], [s * 16.6, 1.4, 1], [s * 4.4, 0.4, 0.9]])
      muro(k, s * 12, 18, 15, 2)
    })
    k.piso('lajota', 0, 5, 3.6, 26)
    k.piso('agua', 0, -3.4, 12, 6.4)
    terraco(k, 0, -13.4, 25, 10.4, 1, 0)
    salao(k, 0, -13.6, 21, 8, 9.4, VERDE)
    curvo(k, 0, 6, 4.6, 4.6, 6, VERDE, { f: 2 })
    salao(k, 0, 17.4, 8, 4, 6.4, VERDE)
  },
  arena(k) {
    k.piso('lajota', 0, 0, 41, 36)
    k.dosLados((s) => k.dosLados((t) => { salao(k, s * 17.4, t * 15.2, 5, 4.4, 5.6, CINZA); k.estandarte(s * 12.4, t * 14, 11) }))
    k.corpo('oval', 0, 0, 38, 33, 8, { f: 1, tom: [170, 128, 92], telhado: k.tintas.nobre, coberta: true, cumeeira: k.tintas.cumeeira, areia: [208, 188, 150] })
  },
  circo(k) {
    k.piso('lajota', 0, 0, 133, 36)
    k.corpo('pista', 0, -0.6, 131, 34, 6, { f: 3, tom: [176, 136, 98], telhado: k.tintas.nobre, coberta: true, cumeeira: k.tintas.cumeeira, areia: [206, 184, 144] })
    espinha(k, () => k.dosLados((s) => salao(k, s * 14, -0.6, 5, 2.8, 5, DOURADO, { z0: 1 })))
    k.fila(9, -48, 48, (u) => k.estandarte(u, -16, 9))
  },
  mercado(k) {
    k.piso('lajota', 0, 0, 40, 30)
    ;[-11.4, 0, 11.4].forEach((v, i) => {
      k.dosLados((s) => {
        curvo(k, s * 10.6, v, 17.6, 5.4, 5.4, CINZA, { aguas: 2 })
        if (i < 2) k.fila(4, 4.6, 16.6, (u, j) => barraca(k, s * u, v + 5.7, i * 4 + j + (s > 0 ? 2 : 0)))
      })
    })
    salao(k, 0, 0, 7, 7, 10, VERDE)
    portalDeHonra(k, 0, 13.4, 5, 6)
    k.dosLados((s) => k.estandarte(s * 19, 14, 7))
  },
  quartel(k) {
    acampado(k, (u, v, w, d) => curvo(k, u, v, w, d - 0.6, 4.8, CINZA, { aguas: 2 }), (u, v, w, d, z) => (Math.min(w, d) > 3 ? salao(k, u, v, w + 1, d + 1, z + 1, CINZA) : muro(k, u, v, w + (w < d ? 0.6 : 0), d + (w < d ? 0 : 0.6), z)))
    salao(k, 0, -11.4, 14, 8, 8, VERDE)
  },
  biblioteca(k) {
    k.piso('grama', 0, 0, 32, 26)
    k.piso('lajota', 0, -4, 28, 16)
    k.piso('agua', 0, 7.4, 13, 8, { f: 1 })
    k.piso('marmore', 0, 7.4, 2.4, 10, { inteiro: true })
    k.dosLados((s) => {
      muro(k, s * 15, 0, 2, 26)
      salao(k, s * 11.4, -2, 5, 9, 5.8, AZUL)
      pinheiral(k, [[s * 10.4, 9], [s * 12, 5.4, 1], [s * 8.4, 11.4, 1]])
      k.estandarte(s * 4, 2.4, 8)
    })
    terraco(k, 0, -6.4, 17.4, 11, 1.2, 4)
    salao(k, 0, -6.6, 14, 8, 11, AZUL)
    muro(k, 0, -12, 28, 2)
  },
  jardim(k) {
    k.piso('grama', 0, 0, 40, 38)
    k.piso('lago', 0, 0, 34, 31, { bolhas: [[-5, -3, 9.6, 8], [5.4, 3.4, 9, 7.4], [9.6, -7, 5, 4.4], [-10, 7, 4.6, 4]] })
    // A ilha com o pavilhão, e a ponte de tábua em zigue-zague até ela.
    k.piso('grama', 2.6, 0.6, 9, 8, { f: 1 })
    k.piso('madeira', 2.6, 8, 1.8, 7.4, { inteiro: true })
    k.piso('madeira', 5.4, 12.2, 7.2, 1.8, { inteiro: true })
    k.piso('madeira', 8.2, 15.6, 1.8, 5.4, { inteiro: true })
    curvo(k, 2.6, 0.4, 5.6, 5.6, 5.6, DOURADO, { f: 2 })
    curvo(k, 2.6, 0.4, 3.2, 3.2, 7.4, DOURADO, { f: 2 })
    salao(k, -12, -15, 11, 5.4, 6.4, VERDE)
    muro(k, 0, -18, 38, 1.8)
    k.dosLados((s) => muro(k, s * 19, 0, 1.8, 34))
    muro(k, -9, 18, 20, 1.8)
    muro(k, 15.6, 18, 8, 1.8)
    pinheiral(k, [[-15.4, -8], [-16.4, 0, 1.5], [-15, 13.4], [-9, 14.4, 1.5], [-3, 13, 1], [15.4, 12.4, 1.5], [16.6, 5], [15.6, -13.4, 1.5], [8, -14.4], [1.4, -13.4, 1.1], [0, -2, 0.9]])
    ;[[-13.4, 3.6], [-1.4, 10.4], [14, 1], [4.4, -11.4]].forEach(([u, v], i) => k.arvore(u, v, 1.5, COPAS[i % 3]))
    ;[[-6, 5.4], [11.4, 9.6], [6, -9.6]].forEach(([u, v], i) => k.peca('pedraDaPraia', u, v, i, 1))
  },
  porto(k) {
    cais(k)
    k.dosLados((s) => curvo(k, s * 11, -3.4, 14, 7.6, 5.8, CINZA, { aguas: 2 }))
    salao(k, 0, -3.4, 6, 6, 9, VERDE)
  },
  cemiterio(k) {
    campoSanto(k, (u, v) => { k.corpo('monte', u, v, 2.7, 2.7, 1.4, { f: 1, tom: 'chao' }); k.corpo('plano', u, v + 1.7, 0.9, 0.5, 1.4, { tom: BRANCO }) })
    k.corpo('monte', 0, -6.6, 10, 9, 3.4, { f: 1, tom: 'chao' })
    salao(k, 0, 0.4, 6, 3.6, 5, CINZA)
  },
  acampamento(k) {
    legiao(k, { tom: [198, 200, 186], listra: [120, 142, 158], w: 3.4, d: 4.2 })
  },
}
