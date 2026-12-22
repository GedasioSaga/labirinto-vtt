/**
 * TERRA BATIDA (22/12/2026): o chão de caminho e de terreiro, socado de tanto passar gente. A Terra de antes é um castanho
 * manchado, sem nada caído em cima. Como lê a 35% de zoom: um bege calmo, com um cisco escuro que se junta em ninhos.
 *
 * O cisco vem em NINHOS, com vão limpo entre eles: folha partida, palha quebrada, lasca e pedrisco, quase tudo um tom mais
 * escuro que o chão e um pouco mais claro. A mancha larga não mora no ladrilho, que a repetia a cada 8 casas: é a vida do
 * chão.
 */
import { fbm, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { CASAS, chaoComCoisas, emNinhos, entre, escolher, folhaSeca, formaDaPeca, ladosDoCaco, LUZ_X, LUZ_Y, PERFIS, soltas, type Coisa, type CorDoChao, type Sorte } from './_terraAreiaEMata'

interface Terreiro {
  readonly semente: number
  /** O chão: a mancha funda, a clara e a que puxa para o quente. */
  readonly funda: Rgb
  readonly clara: Rgb
  readonly quente: Rgb
  readonly sombra: Rgb
  /** O cisco: a folha e a lasca, a palha e o grão claro. */
  readonly folhas: readonly Rgb[]
  readonly palhas: readonly Rgb[]
  readonly graos: readonly Rgb[]
  readonly pedra: Rgb
  /** Quanto do cisco e das pedrinhas fica (1 = o chão cheio). */
  readonly cheio: number
  readonly pedras: number
  /** O pó de gelo, em manchas ralas. Ausente = terra sem geada. */
  readonly geada?: Rgb
}

/** Um cisco: `porte` é o tamanho dele no ninho, de 0 (o farelo da beira) a 1 (a folha do meio). */
function cisco(t: Terreiro, sorte: Sorte, x: number, y: number, porte: number): Coisa {
  const qual = sorte()
  const base = { x, y, rumo: sorte() * Math.PI * 2, alfa: entre(sorte, 0.75, 0.95), altura: 0.01, forca: 0.3, nervura: 0.05 }
  if (qual < 0.36) {
    const { aberta, ...forma } = folhaSeca(sorte, entre(sorte, 0.08, 0.13) + 0.1 * porte * sorte())
    return { ...base, ...forma, dobra: 0.09 * aberta, cor: escolher(sorte, t.folhas) }
  }
  if (qual < 0.62) return { ...base, perfil: PERFIS.palha, comprimento: entre(sorte, 0.07, 0.15) + 0.09 * porte * sorte(), meiaLargura: entre(sorte, 0.0075, 0.0105), curva: entre(sorte, -0.2, 0.2), quina: entre(sorte, -0.38, 0.38), vies: 0, dobra: 0.04, cor: escolher(sorte, t.palhas) }
  if (qual < 0.78) return { ...base, perfil: PERFIS.lasca, comprimento: entre(sorte, 0.05, 0.13), meiaLargura: entre(sorte, 0.01, 0.02), curva: entre(sorte, -0.2, 0.2), quina: entre(sorte, -0.3, 0.3), vies: entre(sorte, -0.8, 0.8), dobra: 0.08, cor: escolher(sorte, t.folhas) }
  const raio = entre(sorte, 0.014, 0.034)
  return { ...base, raio, lados: ladosDoCaco(sorte, 5, raio, 0.35), quinaGasta: 0.014, relevo: 0.12, cor: escolher(sorte, t.graos) }
}

/** Os cristais da geada. */
const CRISTAIS = ['#ccd2d6', '#dadee0', '#bcc4ca'].map(rgb)

/** O grão de terra solta, que a 64 px por casa é um ponto só: é ele que separa a terra da areia. */
function farelo(cores: readonly Rgb[], sorte: Sorte, x: number, y: number): Coisa {
  const raio = entre(sorte, 0.008, 0.016)
  return { x, y, alfa: entre(sorte, 0.3, 0.65), altura: 0.006, forca: 0.15, raio, lados: ladosDoCaco(sorte, 4, raio, 0.3), quinaGasta: 0.01, relevo: 0.08, cor: escolher(sorte, cores) }
}

/** A pedrinha cinza, uma a cada duas casas mais ou menos. */
function pedrinha(t: Terreiro, sorte: Sorte, x: number, y: number): Coisa {
  const raio = entre(sorte, 0.045, 0.085)
  const tom = entre(sorte, 0.95, 1.05)
  return { x, y, alfa: 1, altura: 0.02, forca: 0.45, raio, lados: ladosDoCaco(sorte, 6, raio, 0.3), quinaGasta: 0.024, relevo: 0.18, cor: [t.pedra[0] * tom, t.pedra[1] * tom, t.pedra[2] * tom] }
}

/** A distância, no ladrilho, em que o relevo é medido, e quanto ele clareia e escurece. */
const PASSO_DO_RELEVO = 0.0018
const RELEVO = { forca: 0.42, teto: 0.03 } as const

function batida(t: Terreiro): CorDoChao {
  const s = t.semente
  /** Onde o vento e o pé juntam o cisco: de 0 (limpo) a 1. */
  const juntado = (u: number, v: number): number => passoSuave(-0.22, 0.22, fbm(u, v, 6, 2, s + 20))
  const gelado = (u: number, v: number): number => passoSuave(-0.05, 0.42, fbm(u, v, 19, 3, s + 6))
  return chaoComCoisas({
    semente: s,
    grao: 0.02,
    sombra: t.sombra,
    fundo: (u, v) => {
      // Mancha de menos de uma casa, e fraca: a maior, no ladrilho, desenhava o mesmo bicho a cada 8 casas.
      const mancha = fbm(u, v, 13, 3, s) + fbm(u, v, 29, 2, s + 1) * 0.5
      const c = misturar(misturar(t.funda, t.clara, passoSuave(-0.55, 0.55, mancha)), t.quente, 0.45 * passoSuave(0.02, 0.4, fbm(u, v, 16, 2, s + 2)))
      // O chão socado: a subida do ruído na direção da luz, quase nada. Só a cor, sem ela, lia como papelão.
      const subida = fbm(u, v, 30, 2, s + 3) - fbm(u + LUZ_X * PASSO_DO_RELEVO, v + LUZ_Y * PASSO_DO_RELEVO, 30, 2, s + 3)
      const f = 1 + Math.max(-RELEVO.teto, Math.min(RELEVO.teto, subida * RELEVO.forca))
      const seca: Rgb = [c[0] * f, c[1] * f, c[2] * f]
      return t.geada === undefined ? seca : misturar(seca, t.geada, 0.2 * gelado(u, v))
    },
    caidas: () => [
      ...soltas(s + 30, 900, (sorte, x, y) => farelo(t.graos, sorte, x, y)),
      ...(t.geada === undefined ? [] : soltas(s + 35, 9000, (sorte, x, y) => (sorte() < gelado(x / CASAS, y / CASAS) ** 0.7 ? farelo(CRISTAIS, sorte, x, y) : null))),
      ...soltas(s + 40, Math.round(230 * t.cheio), (sorte, x, y) => cisco(t, sorte, x, y, sorte() * 0.5)),
      ...emNinhos({ semente: s + 50, espaco: 0.52, quantas: [4, 11], raio: 0.32, fica: (u, v, sorteio) => sorteio < t.cheio * (0.25 + 0.75 * juntado(u, v)) }, (sorte, x, y, perto) => cisco(t, sorte, x, y, perto)),
      ...emNinhos({ semente: s + 60, espaco: 1.15, quantas: [1, 2], raio: 0.16, fica: (_u, _v, sorteio) => sorteio < t.pedras }, (sorte, x, y) => pedrinha(t, sorte, x, y)),
    ],
  })
}

const CLARA: Terreiro = {
  semente: 9811,
  funda: rgb('#b9a37b'),
  clara: rgb('#cab58c'),
  quente: rgb('#c6a87b'),
  sombra: rgb('#8a7352'),
  folhas: ['#8f7450', '#977c58', '#856b4a', '#9c7650', '#a0865f'].map(rgb),
  palhas: ['#917852', '#a38a60', '#dccba4', '#d5c196'].map(rgb),
  graos: ['#8f7a5b', '#a79170', '#d8c7a2'].map(rgb),
  pedra: rgb('#a89d87'),
  cheio: 1,
  pedras: 1,
}
/** O miolo da trilha: o mesmo chão, varrido de tanto passar pé. Casa com a de cisco no mesmo mapa. */
const LISA: Terreiro = { ...CLARA, semente: 9831, cheio: 0.13, pedras: 0.35 }
const OCRE: Terreiro = {
  semente: 9841,
  funda: rgb('#ab9354'),
  clara: rgb('#c0a96a'),
  quente: rgb('#bd9a59'),
  sombra: rgb('#7c6a3c'),
  folhas: ['#84713e', '#8e7944', '#7a683a', '#957843', '#998650'].map(rgb),
  palhas: ['#88743f', '#9b884e', '#d2c38c', '#cab97d'].map(rgb),
  graos: ['#867442', '#9f8d56', '#cdbd86'].map(rgb),
  pedra: rgb('#9f9678'),
  cheio: 1,
  pedras: 1,
}
/** A trilha de dentro da mata: úmida e escura. */
const ESCURA: Terreiro = {
  semente: 9851,
  funda: rgb('#6f6353'),
  clara: rgb('#857866'),
  quente: rgb('#806c57'),
  sombra: rgb('#453b31'),
  folhas: ['#5a4e42', '#5f4f3d', '#544739', '#6b5341', '#655843'].map(rgb),
  palhas: ['#5c5043', '#6a5c4b', '#a08e74', '#93836a'].map(rgb),
  graos: ['#584c40', '#6b5f4f', '#968973', '#66693f'].map(rgb),
  pedra: rgb('#8a8274'),
  cheio: 1.1,
  pedras: 1,
}
const FRIA: Terreiro = {
  semente: 9861,
  funda: rgb('#87827b'),
  clara: rgb('#9a958d'),
  quente: rgb('#959391'),
  sombra: rgb('#5a585a'),
  folhas: ['#6c655f', '#746b64', '#625b57', '#7b6b61', '#77716a'].map(rgb),
  palhas: ['#716b64', '#837c73', '#bab6ad', '#aeaaa2'].map(rgb),
  graos: ['#6a6560', '#7d7872', '#bfc2c5'].map(rgb),
  pedra: rgb('#8b8d91'),
  cheio: 0.85,
  pedras: 1,
  geada: rgb('#c3c9ce'),
}

const NOME = 'Terra batida'
const GRUPO = 'terra-batida'

export const textura = formaDaPeca(GRUPO, NOME, 'terra-batida', 'Com cisco', batida(CLARA), { tom: [6, 2, -5], luz: 0.015, moita: [-13, -12, -11], broto: [10, 9, 6], meio: rgb('#c0aa81'), ralo: 0.75 })
export const lisa = formaDaPeca(GRUPO, NOME, 'terra-batida-lisa', 'Lisa', batida(LISA), { tom: [6, 2, -5], luz: 0.015, moita: [-12, -11, -10], broto: [10, 9, 6], meio: rgb('#c1ab82'), ralo: 0.8 })
export const ocre = formaDaPeca(GRUPO, NOME, 'terra-batida-ocre', 'Ocre', batida(OCRE), { tom: [6, 2, -4], luz: 0.015, moita: [-12, -12, -9], broto: [10, 8, 4], meio: rgb('#b59d60'), ralo: 0.8 })
export const escura = formaDaPeca(GRUPO, NOME, 'terra-batida-escura', 'Escura, de mata', batida(ESCURA), { tom: [5, 1, -4], luz: 0.015, moita: [-11, -10, -8], broto: [5, 7, 1], meio: rgb('#796d5c'), ralo: 0.8 })
export const fria = formaDaPeca(GRUPO, NOME, 'terra-batida-fria', 'Fria, de inverno', batida(FRIA), { tom: [3, 1, -2], luz: 0.015, moita: [-10, -9, -7], broto: [15, 20, 25], meio: rgb('#928e89'), ralo: 0.8 })
