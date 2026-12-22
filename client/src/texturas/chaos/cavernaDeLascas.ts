/**
 * PISO DE CAVERNA DE LASCAS (22/12/2026): pedra partida cobrindo o chão. Lascas chatas e angulosas, encaixadas sem ordem e
 * um tom mais claras que o fundo; miúdas e apertadas onde o teto caiu, e uma ou outra laje grande onde se anda. É o chão da
 * mina, do desmoronamento, do cânion (laranja) e do topo do morro (clara).
 *
 * COMO LÊ A 25% DE ZOOM: moitas de cascalho claro com caminhos lisos no meio. O liso desenha por onde se passa.
 *
 * DUAS COISAS SEPARAM PEDRA DE VIDRO E DE MOSAICO, e as duas já aconteceram aqui: ponta fina e tampo liso liam como caco de
 * vidro, e lasca toda do mesmo porte, como ladrilho. Por isso a ponta fina vem quebrada, o tampo tem áspero e uma quina
 * lascada, e o tamanho vai de grão a laje de meia casa sem degrau.
 *
 * A cor própria é pouca, de propósito: o chão recebe a luz colorida da cena sem brigar com ela.
 */
import { rgb, type Rgb } from '../ruido'
import { sorteador } from '../espalhar'
import { aguada, entre, ladosDe, mancha, noLadrilho, partir, rugaEm, vezes, type Caco, type Ponto, type Sorte } from './_chaoDeCaverna'
import { chaoVelho, formaDaPeca, limitar, LUZ_X, LUZ_Y, MACIO, porPlaca, puxar, type CorDoChao, type Peca } from './_pisosGastos'

interface Pedreira {
  readonly semente: number
  /** O chão pisado, quase liso, e o fundo entre as lascas. */
  readonly liso: Rgb
  readonly fundo: Rgb
  readonly clara: Rgb
  readonly lascas: readonly Rgb[]
  readonly sombra: Rgb
}

/** Quanto a sombra anda, em casas: a lasca é chata. */
const ALTURA = 0.016
/** Pontas mais finas que isto (o cosseno do ângulo) vêm quebradas. */
const PONTA_FINA = 0.35
/** Abaixo deste porte a lasca é grão: o áspero do tampo e a ponta quebrada não aparecem, e a conta deles sim. */
const GRAUDA = 0.7

/** O jeito de cada lasca: o tom, para onde o tampo pende e a quina que lascou por cima. */
interface Jeito {
  readonly tom: Rgb
  readonly pende: Ponto
  readonly quina: readonly [nx: number, ny: number, longe: number, luz: number]
  readonly alfa: number
  readonly porte: number
}

/** A lasca no chão: chata, um tom mais clara que o fundo, com o fio de sombra do lado de baixo e da direita. */
function assentar(c: Caco, contorno: readonly Ponto[], j: Jeito, sombra: Rgb): Peca {
  const lados = ladosDe(contorno, 0)
  const olha = lados.map((l) => l[0] * LUZ_X + l[1] * LUZ_Y)
  const altura = ALTURA * j.porte
  const macio = MACIO + altura * 0.5
  const [nx, ny, longe, degrau] = j.quina
  const aspera = j.porte > GRAUDA ? 0.09 : 0
  return porPlaca({ x: c.x, y: c.y, raio: c.raio, lados }, altura + macio / 2, altura, (tela, q, dx, dy, s1, _s2, k1, _k2, cai) => {
    const i = q * 3
    const cobre = limitar(0.5 - s1 / MACIO, 0, 1) * j.alfa
    if (cobre < 1) {
      const s = limitar(0.5 - cai / macio, 0, 1) * 0.8 * j.alfa
      if (s > 0) puxar(tela, i, sombra[0], sombra[1], sombra[2], s)
      if (cobre <= 0) return
    }
    let luz = 1 + j.pende[0] * dx + j.pende[1] * dy + degrau * limitar(0.5 + (nx * dx + ny * dy - longe) / MACIO, 0, 1)
    if (aspera > 0) luz += rugaEm(c.x + dx, c.y + dy) * aspera
    if (s1 > -0.014) luz += (olha[k1] > 0 ? 0.07 : 0.05) * olha[k1]
    puxar(tela, i, j.tom[0] * luz, j.tom[1] * luz, j.tom[2] * luz, cobre)
  })
}

/** O porte da lasca: 1 é a de um quinto de casa. A graúda é mais alta e faz mais sombra. */
const porteDe = (c: Caco): number => limitar(Math.sqrt(c.area) / 0.2, 0.55, 1.3)

/** O contorno girado um nada e encolhido, com as pontas finas quebradas: a lasca se soltou do lugar em que rachou. */
function soltar(c: Caco, vao: number, giro: number): Ponto[] {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const encolhe = Math.max(0.5, 1 - vao / Math.sqrt(c.area))
  const solto = c.contorno.map(([x, y]): Ponto => [(x * co - y * si) * encolhe, (x * si + y * co) * encolhe])
  if (porteDe(c) < GRAUDA) return solto
  return solto.flatMap((p, i): Ponto[] => {
    const [a, b] = [solto[(i + solto.length - 1) % solto.length], solto[(i + 1) % solto.length]]
    const [la, lb] = [Math.hypot(a[0] - p[0], a[1] - p[1]), Math.hypot(b[0] - p[0], b[1] - p[1])]
    // O corte às vezes deixa dois cantos no mesmo lugar: sem ângulo não há ponta, e a conta daria um lado sem rumo.
    if (la < 1e-6 || lb < 1e-6) return [p]
    const abre = ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (la * lb)
    if (abre < PONTA_FINA) return [p]
    const corta = Math.min(la, lb) * 0.45 * abre
    return [[p[0] + ((a[0] - p[0]) / la) * corta, p[1] + ((a[1] - p[1]) / la) * corta], [p[0] + ((b[0] - p[0]) / lb) * corta, p[1] + ((b[1] - p[1]) / lb) * corta]]
  })
}

function lascar(p: Pedreira): readonly Peca[] {
  // De 0, o caminho liso, a 1, o meio da moita. É o mesmo ruído da lavagem escura do fundo: o vão entre as lascas é fundo.
  const cheio = mancha(8, 2, p.semente, -0.3, 0.22)
  const { cacos } = partir(p.semente + 30, 1.1, 2, (x, y) => 0.5 - 0.38 * cheio(x, y))
  const sorte: Sorte = sorteador(p.semente + 40)
  return cacos.flatMap((c) => {
    const k = cheio(noLadrilho(c.x), noLadrilho(c.y))
    const qual = sorte()
    const lado = Math.sqrt(c.area)
    const giro = entre(sorte, -0.2, 0.2)
    const vao = entre(sorte, 0.004, 0.02) + 0.05 * lado * sorte()
    const cor = p.lascas[Math.floor(sorte() * p.lascas.length)]
    const pende: Ponto = [entre(sorte, -0.16, 0.16), entre(sorte, -0.16, 0.16)]
    const rumo = entre(sorte, 0, Math.PI * 2)
    const lascada = sorte() < 0.55 ? entre(sorte, 0.05, 0.1) * (Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y) : 0
    // Falta lasca até no meio da moita: todas no lugar dão mosaico.
    if (qual > 0.13 + 0.73 * k) return []
    const quina: Jeito['quina'] = [Math.cos(rumo), Math.sin(rumo), lado * entre(sorte, 0.12, 0.34), lascada]
    const jeito: Jeito = { tom: vezes(cor, entre(sorte, 0.96, 1.04)), pende, quina, alfa: 0.8 + 0.2 * k, porte: porteDe(c) }
    return [assentar(c, soltar(c, vao, giro), jeito, p.sombra)]
  })
}

const chaoDeLascas = (p: Pedreira): CorDoChao =>
  chaoVelho({
    semente: p.semente,
    grao: 0.02,
    fundo: aguada({
      semente: p.semente,
      base: p.liso,
      pincel: 0.05,
      aspero: 0.035,
      lavagens: [
        { cor: p.fundo, nuvens: 8, oitavas: 2, de: -0.3, ate: 0.22, forca: 0.85, rumo: 0 },
        { cor: p.clara, nuvens: 5, oitavas: 3, de: 0.05, ate: 0.2, forca: 0.5, rumo: -1 },
      ],
    }),
    pecas: () => lascar(p),
  })

const AZULADA: Pedreira = { semente: 7704, liso: rgb('#58626f'), fundo: rgb('#4a5463'), clara: rgb('#626c79'), lascas: ['#5e6979', '#677282', '#6f7a8a'].map(rgb), sombra: rgb('#38414e') }
const CINZA: Pedreira = { semente: 8014, liso: rgb('#626260'), fundo: rgb('#545452'), clara: rgb('#6c6c69'), lascas: ['#696966', '#747370', '#7e7d79'].map(rgb), sombra: rgb('#3e3e3d') }
const TERRA: Pedreira = { semente: 7524, liso: rgb('#655545'), fundo: rgb('#554638'), clara: rgb('#706050'), lascas: ['#6d5d4c', '#7a6956', '#867461'].map(rgb), sombra: rgb('#3e3329') }
const LARANJA: Pedreira = { semente: 7934, liso: rgb('#a3704c'), fundo: rgb('#8e5d3e'), clara: rgb('#ae7c57'), lascas: ['#aa7651', '#b6825b', '#c08d66'].map(rgb), sombra: rgb('#734930') }
const CLARA: Pedreira = { semente: 7844, liso: rgb('#a9a597'), fundo: rgb('#9b9789'), clara: rgb('#b4b0a2'), lascas: ['#aeaa9d', '#b7b3a6', '#bfbbae'].map(rgb), sombra: rgb('#827e72') }

const NOME = 'Caverna de lascas'
const GRUPO = 'caverna-de-lascas'
/** O `ralo` apaga moita inteira pelo lugar no mapa: as do ladrilho voltariam a cada oito casas. */
const VIDA = { luz: 0.02, moita: [-7, -7, -7], broto: [6, 6, 6], ralo: 0.32 } as const

export const textura = formaDaPeca(GRUPO, NOME, 'caverna-de-lascas', 'Azul-acinzentada', chaoDeLascas(AZULADA), { ...VIDA, tom: [-3, 1, 4], meio: rgb('#5a6473') })
export const cinza = formaDaPeca(GRUPO, NOME, 'caverna-de-lascas-cinza', 'Cinza', chaoDeLascas(CINZA), { ...VIDA, tom: [2, 0, -3], meio: rgb('#656563') })
export const terra = formaDaPeca(GRUPO, NOME, 'caverna-de-lascas-terra', 'Terra', chaoDeLascas(TERRA), { ...VIDA, tom: [4, 0, -4], meio: rgb('#685848') })
export const laranja = formaDaPeca(GRUPO, NOME, 'caverna-de-lascas-laranja', 'Laranja', chaoDeLascas(LARANJA), { ...VIDA, tom: [5, -2, -5], moita: [-10, -9, -7], meio: rgb('#a5734f') })
export const clara = formaDaPeca(GRUPO, NOME, 'caverna-de-lascas-clara', 'Clara', chaoDeLascas(CLARA), { ...VIDA, tom: [3, 1, -4], moita: [-10, -10, -10], meio: rgb('#aba799') })
