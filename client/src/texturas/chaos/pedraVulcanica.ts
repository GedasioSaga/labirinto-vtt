/**
 * PEDRA VULCÂNICA (22/12/2026): lava velha e fria. Pedra lisa, de cinza-lilás a rosa-arroxeado, picotada de rachinhas em Y
 * que quase fecham uma plaquinha, com furinhos de bolha aqui e ali. É a encosta do vulcão, o templo queimado e a margem da
 * lava; a quente vai na beira do basalto com brasa, a calma no meio do salão. Sem brasa: a lava é outra peça.
 *
 * COMO LÊ A 25% DE ZOOM: rocha arroxeada com manchas de vinho e um picote miúdo e escuro. Nenhuma placa grande: é o que a
 * separa da terra rachada.
 *
 * O vermelho é pouco e escuro, e a mancha é pincelada em diagonal: clara, viva e redonda, ela lia como carne.
 */
import { rgb, type Rgb } from '../ruido'
import { espalhar, sorteador } from '../espalhar'
import { aguada, entre, furinho, mancha, meioTom, noLadrilho, nodoa, partir, pintarTrinca, tingir, trincar, vezes, type Lavagem, type TintaDaTrinca } from './_chaoDeCaverna'
import { CASAS, chaoVelho, formaDaPeca, type CorDoChao } from './_pisosGastos'

interface Lava {
  readonly semente: number
  readonly base: Rgb
  readonly lavagens: readonly Lavagem[]
  readonly racha: Rgb
  /** Quanto do chão está picotado: soma no ruído que junta as rachas. */
  readonly picotada: number
  /** Quantos furos tentam nascer no ladrilho; só vingam os que caem numa moita. */
  readonly furos: number
  /** As cores das nódoas redondas, uma de cada vez; sem cor, sem nódoa. */
  readonly nodoas: readonly Rgb[]
}

const vulcanica = (p: Lava): CorDoChao => {
  const tinta: TintaDaTrinca = { raiz: p.racha, ponta: meioTom(p.racha, p.base), beico: vezes(p.base, 1.2), alfa: 0.95, acende: 0.5, longe: 0.014 }
  const picote = mancha(5, 2, p.semente + 60, -0.3 - p.picotada, 0.2 - p.picotada)
  return chaoVelho({
    semente: p.semente,
    grao: 0.02,
    fundo: aguada({ semente: p.semente, base: p.base, pincel: 0.1, aspero: 0.035, lavagens: p.lavagens }),
    pecas: () => {
      const { cacos, juntas } = partir(p.semente + 30, 1.9, 1, () => 0.68)
      const sorte = sorteador(p.semente + 50)
      const tons = cacos.flatMap((c) => {
        const luz = entre(sorte, -1, 1)
        return Math.abs(luz) < 0.3 ? [] : [tingir(c, 1 + luz * 0.04 * picote(noLadrilho(c.x), noLadrilho(c.y)))]
      })
      const furado = mancha(6, 2, p.semente + 70, 0.02, 0.2)
      const furos = Array.from({ length: p.furos }, () => {
        const [x, y, raio, rumo, sorteio] = [sorte() * CASAS, sorte() * CASAS, 0.01 + 0.032 * sorte() ** 2, entre(sorte, -0.6, 0.6), sorte()]
        return sorteio < furado(x, y) ? [furinho(x, y, raio, rumo, tinta.ponta, tinta.beico)] : []
      }).flat()
      const lugares = p.nodoas.length === 0 ? [] : espalhar({ semente: p.semente + 80, dardos: 1400, grade: 8, raio: () => 0.35 / CASAS, fica: () => true, distanciaMinima: () => 0.62 / CASAS }).pontos
      const nodoas = lugares.map((n, i) => nodoa(n.x * CASAS, n.y * CASAS, entre(sorte, 0.13, 0.36), p.nodoas[i % p.nodoas.length], entre(sorte, 0.3, 0.8), sorte))
      const rachas = trincar(juntas, { semente: p.semente + 40, folga: 0.2, quanto: picote, inteiras: 34, grossura: 0.015, braco: [0.18, 0.6], lados: [0.85, 0.65], abre: 0.3, quina: 0.5 })
      return [...tons, ...nodoas, ...furos, ...rachas.flatMap((t) => pintarTrinca(t, tinta))]
    },
  })
}

const LAVADA: readonly Lavagem[] = [
  { cor: rgb('#876f75'), nuvens: 4, oitavas: 3, de: -0.14, ate: 0.16, forca: 0.6, rumo: 1 },
  { cor: rgb('#6d636b'), nuvens: 5, oitavas: 3, de: 0, ate: 0.24, forca: 0.4, rumo: 1 },
  { cor: rgb('#8b8188'), nuvens: 5, oitavas: 3, de: 0.02, ate: 0.22, forca: 0.4, rumo: -1 },
]
const PICOTADA: Lava = { semente: 7501, base: rgb('#7d737c'), lavagens: LAVADA, racha: rgb('#43363c'), picotada: 0.1, furos: 700, nodoas: [] }
const CALMA: Lava = { ...PICOTADA, semente: 7511, picotada: -0.26, furos: 250 }
const CHOCOLATE: Lava = {
  semente: 7624,
  base: rgb('#6e574c'),
  lavagens: [
    { cor: rgb('#7a6154'), nuvens: 4, oitavas: 3, de: -0.08, ate: 0.14, forca: 0.7, rumo: 1 },
    { cor: rgb('#624c42'), nuvens: 5, oitavas: 3, de: 0.02, ate: 0.2, forca: 0.5, rumo: -1 },
  ],
  racha: rgb('#3a2a24'),
  picotada: 0,
  furos: 500,
  nodoas: ['#836a5b', '#543f36', '#7c6456', '#5b463c'].map(rgb),
}
const QUENTE: Lava = {
  semente: 7738,
  base: rgb('#a1674d'),
  lavagens: [
    { cor: rgb('#ae724f'), nuvens: 4, oitavas: 3, de: -0.12, ate: 0.18, forca: 0.6, rumo: 1 },
    { cor: rgb('#8f5644'), nuvens: 5, oitavas: 3, de: 0, ate: 0.24, forca: 0.42, rumo: 1 },
    { cor: rgb('#b78461'), nuvens: 5, oitavas: 3, de: 0.04, ate: 0.22, forca: 0.4, rumo: -1 },
  ],
  racha: rgb('#5c3327'),
  picotada: 0.1,
  furos: 700,
  nodoas: [],
}

const NOME = 'Pedra vulcânica'
const GRUPO = 'pedra-vulcanica'
/**
 * A mancha de vinho sai daqui, pelo lugar no mapa: dentro do ladrilho ela voltaria a cada oito casas. Ela puxa para a ameixa,
 * e não para o vermelho: vermelha, vista de longe, lia como sangue no chão.
 */
const VINHO = { tom: [3, -2, -2], luz: 0.02, moita: [-18, -22, -19], broto: [5, 3, 5], ralo: 0.7 } as const

export const textura = formaDaPeca(GRUPO, NOME, 'pedra-vulcanica', 'Picotada', vulcanica(PICOTADA), { ...VINHO, meio: rgb('#80717a') })
export const calma = formaDaPeca(GRUPO, NOME, 'pedra-vulcanica-calma', 'Calma', vulcanica(CALMA), { ...VINHO, meio: rgb('#80717a') })
export const chocolate = formaDaPeca(GRUPO, NOME, 'pedra-vulcanica-chocolate', 'Chocolate', vulcanica(CHOCOLATE), { ...VINHO, tom: [3, 0, -3], moita: [-11, -11, -9], broto: [7, 5, 3], meio: rgb('#6f584d') })
export const quente = formaDaPeca(GRUPO, NOME, 'pedra-vulcanica-quente', 'Quente', vulcanica(QUENTE), { ...VINHO, tom: [5, 0, -5], moita: [9, -4, -13], broto: [-15, -15, -9], meio: rgb('#a3694e') })
