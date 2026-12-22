/**
 * PEDRINHA SOLTA (22/12/2026): uma, duas ou três pedras miúdas, com as lascas delas ao lado. É o que tira o vazio do chão
 * aberto: vai uma a cada 3 a 10 casas. Como lê a 25% de zoom: um ou dois pontos claros de pé escuro.
 *
 * É a mesma pedra por contorno da grande, com cinco a sete lados e três tons só: o tampo, a faceta clara em cima à
 * esquerda e a face escura embaixo. A sombrinha é pintada aqui, como nas outras peças rentes, e a pedrinha fica por baixo
 * da sombra dos móveis.
 *
 * O que não deu certo: com o tampo claro como o da grande, de longe ela virava um ponto branco; por isso o tom é mais
 * baixo. O capim nascido ao lado da pedra lia como estrelinha solta: ele nasce debaixo dela.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira, porMoitas, type Moita } from './_capimETufos'
import { sorteioDaPeca } from './_folha'
import { ARDOSIA, ARENITO, fazerPedra, girarPonto, GRANITO, TERRA, texturaDaPedraSolta, tracoQueAfina, type Canto, type EscadaDaPedra } from './_pedrasSoltas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 0.6
/** Os verdes do tufo de capim, um pouco mais apagados: miúdo assim, o verde cheio passava do teto de saturação. */
const VERDES: readonly Rgb[] = ['#486f48', '#55804e', '#688f57', '#7da063', '#94ae75', '#a7bd86'].map(rgb)

/** Os feitios, de raio 1: os cantos no sentido do relógio na tela, e quanto a saia de cada lado é mais larga. */
const FEITIOS = {
  cinco: [[1, 0.12, 1.1], [0.36, 0.8, 0.8], [-0.62, 0.72, 1.2], [-1, -0.16, 0.8], [-0.16, -0.86, 1]],
  seis: [[0.98, -0.24, 0.8], [0.82, 0.52, 1.2], [0.04, 0.88, 0.8], [-0.8, 0.56, 1.1], [-0.96, -0.3, 0.8], [-0.12, -0.9, 1.1]],
  comprida: [[1.24, 0.08, 1], [0.62, 0.58, 0.8], [-0.46, 0.62, 1.2], [-1.2, 0.22, 0.8], [-0.92, -0.4, 1.1], [0.32, -0.6, 0.8]],
  quadrada: [[0.92, -0.62, 0.8], [0.88, 0.56, 1.2], [-0.14, 0.86, 0.8], [-0.9, 0.52, 1.1], [-0.82, -0.62, 0.8], [0.1, -0.82, 1.1]],
  seixo: [[1.16, 0.12], [0.6, 0.74], [-0.24, 0.86], [-0.94, 0.5], [-1.04, -0.2], [-0.5, -0.7], [0.3, -0.62], [0.94, -0.46]],
  metade: [[0.5, -0.84, 0.5], [0.3, -0.3, 0.45], [0.52, 0.16, 0.5], [0.22, 0.86, 1.1], [-0.62, 0.72, 0.9], [-0.98, -0.02, 1], [-0.56, -0.8, 1]],
  cunha: [[1.16, 0.26, 1], [-0.1, 0.84, 1.2], [-0.96, 0.36, 0.8], [-0.62, -0.56, 1.1], [0.42, -0.7, 0.8]],
  lasca: [[1.05, 0.02], [0.1, 0.56], [-0.9, 0.3], [-0.5, -0.46]],
} as const satisfies Record<string, readonly Canto[]>

/** Uma pedra do desenho: o feitio, o lugar e o raio (px), quanto ela vira (graus) e a altura em relação ao raio. */
type Posta = readonly [feitio: keyof typeof FEITIOS, x: number, y: number, raio: number, vira: number, alto?: number]

/** De baixo para cima. */
const DESENHOS: readonly (readonly Posta[])[] = [
  // Sozinha, com duas lascas.
  [['lasca', 11, 8.5, 2.3, 30], ['lasca', 6.5, 12.4, 1.6, 200], ['seis', -1.5, -1.5, 10.4, 0]],
  // Par encostado.
  [['lasca', 1, 12.6, 1.8, 80], ['cinco', 9, 5, 6, 20], ['quadrada', -4.5, -2.5, 9, 0]],
  // Par afastado.
  [['lasca', 1.5, 9.5, 1.9, 140], ['cinco', -8, -4.5, 6.8, 0], ['seis', 9.4, 3.6, 5.2, 50]],
  // Trio em triângulo.
  [['quadrada', 1.6, -8.8, 5, 10], ['seis', -7.4, 4, 6.6, 30], ['cinco', 7.6, 6, 5.4, 190]],
  // Seixo rolado, com o veio.
  [['lasca', 11.6, 7.2, 1.7, 40], ['seixo', -0.8, -0.6, 9.8, 0, 0.8]],
  // Lasca comprida, com migalhas.
  [['lasca', 9.6, 8.6, 2.2, 10], ['lasca', -10.6, 7.6, 1.6, 100], ['comprida', -0.5, -1.5, 9.4, 0]],
  // Chata, partida em duas.
  [['lasca', 2.4, 11.8, 1.7, 60], ['metade', 7.2, 1.4, 8.2, 184, 0.6], ['metade', -4.6, -0.8, 9.8, 0, 0.6]],
  // Cunha e a pequena dela.
  [['seis', -9.4, 5.6, 4.4, 0], ['lasca', 2.6, 12, 1.8, 0], ['cunha', 3, -2.4, 9, 0]],
]

/** Abaixo deste raio (px) a pedra é lasca: quina mais viva e quase sem grão. */
const RAIO_DA_LASCA = 3

/** O veio claro perto de uma ponta do seixo, de raio 1: torto, ele lia como rachadura; com dois ou três, a pedra lia como pão. */
const VEIO: readonly Ponto[] = [[0.3, -0.92], [0.52, -0.42], [0.55, 0.08], [0.34, 0.86]]

function porVeio(c: ContextoDoCarimbo, cena: Cena, pedra: Forma, x: number, y: number, raio: number, escada: EscadaDaPedra): void {
  const dentro: Forma = { b: pedra.b, d: (px, py) => pedra.d(px, py) + 0.8 }
  const linha = VEIO.map(([a, b]): Ponto => {
    const [gx, gy] = girarPonto(c.giro, a * raio, b * raio)
    return [x + gx, y + gy]
  })
  cena.partes.push(c.peca(dentroDe(tracoQueAfina(linha, 0.8, 0.5), dentro), { classe: 'liso', rgb: escada[4] }, { bisel: 0, contorno: 0, alfa: 0.45, suave: 0.7, semente: 60 }))
}

/** O capim que nasce debaixo da pedra maior de cada desenho: para que lado (graus), quanto sai dela (px) e quanto abre. */
const CAPINS: readonly (readonly (readonly [rumo: number, sai: number, abre: number])[])[] = [
  [[128, 6, 1.7], [-70, 4, 1.3]],
  [[150, 6, 1.7], [-50, 4, 1.4]],
  [[115, 7, 2], [-120, 4, 1.4]],
  [[140, 6.5, 2], [-60, 4, 1.6]],
  [[125, 5, 1.5], [20, 4, 1.3]],
  [[100, 6, 1.6], [-100, 4.5, 1.4]],
  [[160, 5, 1.7], [60, 4, 1.4]],
  [[120, 6, 1.8], [-30, 4, 1.4]],
]
/** Até onde o capim vai, em px do meio: 1 px para dentro do quadro. */
const RAIO_DO_QUADRO = (CASAS * 56) / 2 - 1
/** De que ponto da pedra o capim nasce, em fração do raio dela: o pé tem de ficar embaixo da pedra. */
const PE_DO_CAPIM = 0.55

function porCapim(c: ContextoDoCarimbo, cena: Cena, pedra: Posta): void {
  const [, lx, ly, raio] = pedra
  const moitas = CAPINS[c.semente % CAPINS.length].map(([graus, sai, abre]): Moita => {
    const r = (graus * Math.PI) / 180
    const [x, y] = girarPonto(c.giro, lx + Math.cos(r) * raio * PE_DO_CAPIM, ly + Math.sin(r) * raio * PE_DO_CAPIM)
    return { x, y, raio: raio * (0.9 - PE_DO_CAPIM) + sai, laminas: 9, rumo: c.giro + r, abre }
  })
  porMoitas(c, cena, VERDES, moitas, (x, y, r) => ateABeira(x, y, r, RAIO_DO_QUADRO))
}

function pedrinha(id: string, nome: string, escada: EscadaDaPedra, comCapim = false): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x45, 0x43, 0x40]
    const sorte = sorteioDaPeca(c.semente, 8400)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    if (comCapim) porCapim(c, cena, desenho.reduce((a, b) => (b[3] > a[3] ? b : a)))
    desenho.forEach(([feitio, lx, ly, raio, vira, alto = 0.85], k) => {
      const [x, y] = girarPonto(c.giro, lx, ly)
      const miuda = raio < RAIO_DA_LASCA
      const liso = feitio === 'seixo'
      const pronta = fazerPedra(
        {
          x,
          y,
          cantos: FEITIOS[feitio].map(([a, b, s]: Canto): Canto => [a * raio, b * raio, s]),
          giro: c.giro + (vira * Math.PI) / 180,
          alto: raio * alto,
          saia: raio * (liso ? 0.66 : 0.46),
          redondo: liso ? 0.5 : 0.24,
          macio: raio * (liso ? 0.11 : 0.022),
          pende: [0.04, 0.03],
          // Uma face larga no tampo do seixo: toda redonda, a pedra lisa lia como ovo.
          quebras: liso ? [[-24, raio * 0.2, 0.3]] : undefined,
          treme: Math.min(0.55, raio * 0.05),
          numero: c.semente * 5 + k + 11,
        },
        miuda ? 0.3 : 0.45,
      )
      cena.sombras.push(contato(pronta.forma, 0.24), { forma: pronta.forma, z: raio * alto * 0.7, forca: 0.28, suave: 0.8 + raio * 0.08 })
      cena.partes.push(
        c.peca(pronta.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, {
          bisel: Math.min(1.1, raio * 0.18),
          contorno: 0.16,
          tom: 0.86 + 0.09 * sorte(k, 1),
          semente: 1 + k * 7,
          textura: texturaDaPedraSolta(pronta, escada, { grao: miuda ? 0.15 : 0.35, fio: 0.12, pe: 0.12 }),
          projeta: { dist: 0.8 + raio * 0.12, forca: 0.32, suave: 1.1 },
        }),
      )
      if (liso) porVeio(c, cena, pronta.forma, x, y, raio, escada)
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

export const carimbo = pedrinha('pedra-miuda', 'Pedrinha solta', GRANITO)
export const ardosia = pedrinha('pedra-miuda-ardosia', 'Pedrinha de ardósia', ARDOSIA)
export const terra = pedrinha('pedra-miuda-terra', 'Pedrinha de terra', TERRA)
export const areia = pedrinha('pedra-miuda-areia', 'Pedrinha de arenito', ARENITO)
/** Com capim no pé: é irmã, e não um dos oito desenhos, para não nascer capim em cima de piso de laje. */
export const capim = pedrinha('pedra-miuda-capim', 'Pedrinha com capim', GRANITO, true)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, ...ARENITO, ...VERDES]
