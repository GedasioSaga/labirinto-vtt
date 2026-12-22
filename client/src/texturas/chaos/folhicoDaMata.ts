/**
 * FOLHIÇO DA MATA (22/12/2026): o chão de dentro da mata, coberto de folha morta miúda. O Chão de floresta de antes, na
 * escala de batalha, lê como um verde quase preto e liso. Como lê a 35% de zoom: um marrom quente e picado, com ferrugem e
 * vinho, que rareia em terra oliva.
 *
 * São três camadas: a velha, quase da cor da terra; a do meio; e poucas folhas novas por cima, as únicas de cor viva. Com
 * todas na mesma força o chão virava confete. O contraste está na COR, e não na luz: marrom, ferrugem e vinho têm quase a
 * mesma claridade, e a ficha lê por cima.
 */
import { fbm, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { CASAS, chaoComCoisas, emNinhos, entre, escolher, folhaSeca, formaDaPeca, ladosDoCaco, LUZ_X, LUZ_Y, PERFIS, soltas, type Coisa, type CorDoChao, type Sorte } from './_terraAreiaEMata'

interface Camada {
  readonly quantas: number
  readonly cores: readonly Rgb[]
  readonly alfa: readonly [number, number]
  readonly tamanho: readonly [number, number]
  readonly altura: number
  readonly forca: number
  readonly dobra: number
  readonly nervura: number
}

interface Mata {
  readonly semente: number
  readonly funda: Rgb
  readonly clara: Rgb
  readonly musgosa: Rgb
  readonly sombra: Rgb
  /** Da de baixo para a de cima. */
  readonly camadas: readonly Camada[]
  readonly gravetos: readonly Rgb[]
  readonly laminas: readonly Rgb[]
  readonly musgos: readonly Rgb[]
  /** O reflexo do céu na folha molhada. Ausente = chão seco. */
  readonly brilho?: Rgb
}

function folha(c: Camada, sorte: Sorte, x: number, y: number): Coisa {
  const { aberta, ...forma } = folhaSeca(sorte, entre(sorte, c.tamanho[0], c.tamanho[1]))
  return { ...forma, x, y, rumo: sorte() * Math.PI * 2, dobra: c.dobra * aberta * entre(sorte, 0.6, 1.2), nervura: c.nervura, altura: c.altura, forca: c.forca, alfa: entre(sorte, c.alfa[0], c.alfa[1]), cor: escolher(sorte, c.cores) }
}

function graveto(m: Mata, sorte: Sorte, x: number, y: number): Coisa {
  return { x, y, rumo: sorte() * Math.PI * 2, comprimento: entre(sorte, 0.22, 0.5), meiaLargura: entre(sorte, 0.008, 0.014), perfil: PERFIS.palha, curva: entre(sorte, -0.12, 0.12), quina: entre(sorte, -0.2, 0.2), vies: 0, dobra: 0.12, nervura: 0, altura: 0.018, forca: 0.45, alfa: 1, cor: escolher(sorte, m.gravetos) }
}

/** O musgo é uma almofada: uns gomos chatos embaixo e, em cima deles, os brotos miúdos. De bolinha solta lia como ervilha. */
function musgo(m: Mata, sorte: Sorte, x: number, y: number, perto: number, broto: boolean): Coisa {
  const raio = broto ? entre(sorte, 0.012, 0.024) : entre(sorte, 0.06, 0.11) * (0.6 + 0.5 * perto)
  return { x, y, alfa: broto ? 0.75 : 0.7, altura: broto ? 0.006 : 0.01, forca: broto ? 0.22 : 0.3, raio, lados: ladosDoCaco(sorte, 7, raio, 0.2), quinaGasta: raio * 0.8, relevo: broto ? 0.1 : 0.07, cor: escolher(sorte, m.musgos) }
}

/** Resto de lâmina de capim, ainda verde. */
function lamina(m: Mata, sorte: Sorte, x: number, y: number): Coisa {
  return { x, y, rumo: sorte() * Math.PI * 2, comprimento: entre(sorte, 0.16, 0.32), meiaLargura: entre(sorte, 0.011, 0.016), perfil: PERFIS.lanca, curva: entre(sorte, -0.35, 0.35), quina: 0, vies: 0, dobra: 0.1, nervura: 0, altura: 0.013, forca: 0.4, alfa: 0.95, cor: escolher(sorte, m.laminas) }
}

/** O fio de luz na folha molhada: fino, sem sombra, no rumo dela. */
function molhado(cor: Rgb, sorte: Sorte, x: number, y: number): Coisa {
  return { x, y, rumo: sorte() * Math.PI * 2, comprimento: entre(sorte, 0.05, 0.12), meiaLargura: entre(sorte, 0.007, 0.013), perfil: PERFIS.lasca, curva: entre(sorte, -0.3, 0.3), quina: 0, vies: 0, dobra: 0, nervura: 0, altura: 0, forca: 0, alfa: entre(sorte, 0.18, 0.5), cor }
}

const PASSO_DO_RELEVO = 0.0018

function mata(m: Mata): CorDoChao {
  const s = m.semente
  /** Onde a folha se junta: de 0 (ralo) a 1 (cheio). */
  const cheio = (u: number, v: number): number => passoSuave(-0.24, 0.2, fbm(u, v, 6, 2, s + 20))
  const tufosDeMusgo = { semente: s + 60, espaco: 1.35, fica: (_u: number, _v: number, sorteio: number) => sorteio < 0.75 }
  return chaoComCoisas({
    semente: s,
    grao: 0.03,
    sombra: m.sombra,
    fundo: (u, v) => {
      let c = misturar(m.funda, m.clara, passoSuave(-0.4, 0.4, fbm(u, v, 17, 3, s)))
      c = misturar(c, m.musgosa, 0.4 * passoSuave(0.05, 0.4, fbm(u, v, 14, 2, s + 2)))
      const subida = fbm(u, v, 44, 2, s + 3) - fbm(u + LUZ_X * PASSO_DO_RELEVO, v + LUZ_Y * PASSO_DO_RELEVO, 44, 2, s + 3)
      const f = 1 + Math.max(-0.07, Math.min(0.07, subida * 0.6))
      return [c[0] * f, c[1] * f, c[2] * f]
    },
    caidas: () => [
      ...m.camadas.flatMap((c, i) => soltas(s + 40 + i, c.quantas, (sorte, x, y) => (sorte() < 0.4 + 0.6 * cheio(x / CASAS, y / CASAS) ? folha(c, sorte, x, y) : null))),
      ...emNinhos({ ...tufosDeMusgo, quantas: [4, 4], raio: 0.13 }, (sorte, x, y, perto) => musgo(m, sorte, x, y, perto, false)),
      ...emNinhos({ ...tufosDeMusgo, quantas: [16, 14], raio: 0.2 }, (sorte, x, y, perto) => musgo(m, sorte, x, y, perto, true)),
      ...emNinhos({ semente: s + 65, espaco: 0.9, quantas: [1, 3], raio: 0.12, fica: (_u, _v, sorteio) => sorteio < 0.75 }, (sorte, x, y) => lamina(m, sorte, x, y)),
      ...soltas(s + 70, 60, (sorte, x, y) => graveto(m, sorte, x, y)),
      ...(m.brilho === undefined ? [] : soltas(s + 80, 2600, (sorte, x, y) => (sorte() < cheio(x / CASAS, y / CASAS) ? molhado(m.brilho ?? m.clara, sorte, x, y) : null))),
    ],
  })
}

const MARROM: Mata = {
  semente: 9711,
  funda: rgb('#5f553c'),
  clara: rgb('#776b4c'),
  musgosa: rgb('#6b6b44'),
  sombra: rgb('#3f3728'),
  camadas: [
    { quantas: 3400, cores: ['#61533c', '#685941', '#6d5c43', '#5c4f3a', '#705f48', '#6b6245'].map(rgb), alfa: [0.55, 0.85], tamanho: [0.12, 0.23], altura: 0, forca: 0, dobra: 0.06, nervura: 0.03 },
    { quantas: 3600, cores: ['#6d553b', '#775c40', '#7d5b42', '#694c43', '#726b47', '#7a6a4b', '#64503a'].map(rgb), alfa: [0.85, 1], tamanho: [0.11, 0.23], altura: 0.011, forca: 0.38, dobra: 0.1, nervura: 0.06 },
    { quantas: 950, cores: ['#8c5a3a', '#94623f', '#6f4745', '#784f49', '#8f7e58', '#98875f', '#855a3f', '#7c5d40'].map(rgb), alfa: [1, 1], tamanho: [0.12, 0.25], altura: 0.016, forca: 0.5, dobra: 0.14, nervura: 0.1 },
  ],
  gravetos: ['#5b4b38', '#87745a', '#6d5a44'].map(rgb),
  laminas: ['#6f8a4c', '#7f9a57'].map(rgb),
  musgos: ['#69713f', '#727a47', '#7b834e'].map(rgb),
}

/** O caminho pisado: a terra aparece, e a folha que sobrou está partida e chata. */
const RALO: Mata = {
  ...MARROM,
  semente: 9721,
  funda: rgb('#6a6044'),
  clara: rgb('#7d7150'),
  musgosa: rgb('#737349'),
  sombra: rgb('#4a4230'),
  camadas: [
    { quantas: 1900, cores: ['#695c43', '#6f6149', '#75664b', '#64573f', '#716849'].map(rgb), alfa: [0.4, 0.75], tamanho: [0.08, 0.19], altura: 0, forca: 0, dobra: 0.06, nervura: 0.03 },
    { quantas: 1250, cores: ['#6f583d', '#795e42', '#7e5d44', '#6f5147', '#766f4a'].map(rgb), alfa: [0.75, 1], tamanho: [0.08, 0.2], altura: 0.01, forca: 0.38, dobra: 0.1, nervura: 0.07 },
    { quantas: 330, cores: ['#8c5d3e', '#926443', '#724b47', '#978660', '#85603f'].map(rgb), alfa: [1, 1], tamanho: [0.1, 0.22], altura: 0.014, forca: 0.45, dobra: 0.13, nervura: 0.1 },
  ],
}
/** Depois da chuva: a folha amassada no chão, mais escura e mais viva, com um fio de céu em cima. */
const MOLHADO: Mata = {
  semente: 9731,
  funda: rgb('#3e3829'),
  clara: rgb('#514836'),
  musgosa: rgb('#495136'),
  sombra: rgb('#28241b'),
  camadas: [
    { quantas: 3800, cores: ['#473c2b', '#4d412f', '#514432', '#42382a', '#554733', '#4c4a32'].map(rgb), alfa: [0.5, 0.85], tamanho: [0.11, 0.22], altura: 0, forca: 0, dobra: 0.05, nervura: 0.04 },
    { quantas: 3600, cores: ['#563f2b', '#5f432e', '#66462f', '#543834', '#56502f', '#605036', '#4d3b2a'].map(rgb), alfa: [0.8, 1], tamanho: [0.11, 0.24], altura: 0.006, forca: 0.32, dobra: 0.07, nervura: 0.08 },
    { quantas: 950, cores: ['#744529', '#7b4c2d', '#5c3535', '#66403a', '#76663f', '#6a4a30'].map(rgb), alfa: [0.95, 1], tamanho: [0.12, 0.25], altura: 0.008, forca: 0.38, dobra: 0.09, nervura: 0.12 },
  ],
  gravetos: ['#3f3427', '#5f5140', '#4e4132'].map(rgb),
  laminas: ['#52703a', '#5f7d44'].map(rgb),
  musgos: ['#4f5b32', '#586538', '#616f3f'].map(rgb),
  brilho: rgb('#8f988f'),
}
/** De noite tudo puxa para o petróleo, e só o vinho e a palha ainda se separam. */
const NOITE: Mata = {
  semente: 9741,
  funda: rgb('#1f3c41'),
  clara: rgb('#2b4d50'),
  musgosa: rgb('#27504b'),
  sombra: rgb('#14292f'),
  camadas: [
    { quantas: 3800, cores: ['#24444a', '#28494c', '#2c4e50', '#213f46', '#2f5150', '#294b46'].map(rgb), alfa: [0.55, 0.85], tamanho: [0.11, 0.22], altura: 0, forca: 0, dobra: 0.07, nervura: 0.03 },
    { quantas: 3600, cores: ['#2f5354', '#335856', '#305058', '#3a4b57', '#355a53', '#3a5d5a', '#2c4d52'].map(rgb), alfa: [0.85, 1], tamanho: [0.11, 0.23], altura: 0.011, forca: 0.42, dobra: 0.11, nervura: 0.07 },
    { quantas: 850, cores: ['#42645f', '#476a64', '#495268', '#4f5870', '#567369', '#506c66'].map(rgb), alfa: [1, 1], tamanho: [0.12, 0.25], altura: 0.016, forca: 0.5, dobra: 0.14, nervura: 0.1 },
  ],
  gravetos: ['#1f3a40', '#4a6766', '#37545a'].map(rgb),
  laminas: ['#3c7a69', '#4a8a76'].map(rgb),
  musgos: ['#2c6055', '#33695b', '#3a7362'].map(rgb),
}

const NOME = 'Folhiço da mata'
const GRUPO = 'folhico-da-mata'

export const textura = formaDaPeca(GRUPO, NOME, 'folhico-da-mata', 'Cheio', mata(MARROM), { tom: [6, 2, -5], luz: 0.015, moita: [-9, -9, -8], broto: [5, 7, -1], meio: rgb('#6c5f44'), ralo: 0.7 })
export const ralo = formaDaPeca(GRUPO, NOME, 'folhico-da-mata-ralo', 'Ralo, de trilha', mata(RALO), { tom: [6, 2, -5], luz: 0.015, moita: [-10, -9, -8], broto: [6, 9, 0], meio: rgb('#72674a'), ralo: 0.7 })
export const molhadoDeChuva = formaDaPeca(GRUPO, NOME, 'folhico-da-mata-molhado', 'Molhado', mata(MOLHADO), { tom: [5, 1, -4], luz: 0.015, moita: [-7, -7, -6], broto: [2, 6, 1], meio: rgb('#4c4230'), ralo: 0.7 })
export const noite = formaDaPeca(GRUPO, NOME, 'folhico-da-mata-noite', 'De noite', mata(NOITE), { tom: [2, 3, 5], luz: 0.015, moita: [-5, -8, -7], broto: [2, 7, 3], meio: rgb('#29494d'), ralo: 0.65 })
