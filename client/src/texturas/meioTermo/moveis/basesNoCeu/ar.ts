/**
 * O QUE PASSA NO CÉU (30/12/2026, bases no céu): a nuvem solta, que atravessa a pegada dela e some nas pontas, e o bando de pássaros que
 * voa em círculo lá longe. Nenhum dos dois tem pé: não fazem sombra no chão nem barram a passagem.
 */
import { fbm, misturar, passoSuave, type Rgb } from '../../../ruido'
import type { AnimacaoDoMovel } from '../../../../lib/mobilia/animadores'
import type { Obra } from '../apoioDaLoja'
import type { ContextoDoMovel } from '../contexto'
import { rgbDe } from '../dirigiveis/apoio'
import { caixa, elipseGirada, poligono, uniao, type Ponto } from '../formas'
import { naMedida, type PecaDaVersao, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { sorte, VOLTA } from './apoio'

const NUVEM = naMedida(6, 3)

interface JeitoDaNuvem {
  readonly luz: Rgb
  readonly sombra: Rgb
  /** O claro dela no auge. */
  readonly alfa: number
  /** Quanto o monte é alto (1) ou uma faixa rente (0). */
  readonly fofa: number
}
const JEITOS: Readonly<Record<string, JeitoDaNuvem>> = {
  branca: { luz: [0xf6, 0xf4, 0xee], sombra: [0xa8, 0xb8, 0xcc], alfa: 0.94, fofa: 1 },
  daNoite: { luz: [0x8e, 0xa0, 0xc4], sombra: [0x34, 0x42, 0x62], alfa: 0.92, fofa: 1 },
  carregada: { luz: [0x9a, 0x9c, 0xa6], sombra: [0x44, 0x4a, 0x58], alfa: 0.95, fofa: 1 },
  rente: { luz: [0xe6, 0xec, 0xf2], sombra: [0xb4, 0xc6, 0xd8], alfa: 0.6, fofa: 0.2 },
}

/** Os montes da nuvem `qual`: meio e raio, em partes da meia pegada, espalhados numa faixa mais grossa no meio. */
function montesDaNuvem(qual: number, a: number, b: number, fofa: number): readonly (readonly [number, number, number])[] {
  const quantos = Math.max(6, Math.round((a / b) * 5))
  return Array.from({ length: quantos }, (_, i) => {
    const n = 5700 + qual * 100 + i * 3
    const u = (i / (quantos - 1)) * 2 - 1
    const grosso = 1 - 0.62 * u * u
    return [u * a * 0.62 + (sorte(n) - 0.5) * a * 0.12, (sorte(n + 1) - 0.5) * b * 0.5 * grosso, b * (0.26 + 0.34 * grosso * (0.6 + 0.4 * sorte(n + 2))) * (0.7 + 0.3 * fofa)] as const
  })
}

const umaNuvem = (jeito: JeitoDaNuvem, qual: number) => (o: Obra, a: number, b: number, { m }: ContextoDoMovel): void => {
  const montes = montesDaNuvem(qual, a, b, jeito.fofa)
  const oy = qual === 0 ? -b * 0.12 : b * 0.14
  const achata = 1 + 0.9 * (1 - jeito.fofa)
  /** O corpo da nuvem no ponto: os montes somados, que se emendam sem costura, sem a beira desmanchada. */
  const corpo = (x: number, y: number): number => {
    let soma = 0
    for (const [mx, my, r] of montes) {
      const d = ((x - mx) ** 2 + ((y - my) * achata) ** 2) / (r * r * 1.5)
      if (d < 1) soma += (1 - d) * (1 - d)
    }
    return soma
  }
  const luz = misturar(jeito.luz, rgbDe(m.nuvem), 0.35)
  o.chapa(caixa(-a, -b, a, b), 4, luz, 2 + qual, { camada: 3 + qual, contorno: 0, bisel: 0, pincel: (x, y0, s) => {
    const y = y0 - oy
    const d = corpo(x, y)
    if (d <= 0) {
      s[5] = 0
      return
    }
    const naBeira = (1 - passoSuave(0.86, 1, Math.abs(x) / a)) * (1 - passoSuave(0.8, 1, Math.abs(y0) / b))
    s[5] = jeito.alfa * passoSuave(0.1, 0.5, d + Math.min(1, d * 5) * (0.42 * fbm(x / 520 + 0.5, y / 520 + 0.5, 11, 4, 5790 + qual) + 0.24 * fbm(x / 520 + 0.5, y / 520 + 0.5, 34, 2, 5792))) * naBeira
    if (s[5] <= 0) return
    // A luz vem de cima à esquerda: o lado de lá do monte fica na sombra.
    const lado = corpo(x + b * 0.13, y + b * 0.17) - corpo(x - b * 0.13, y - b * 0.17)
    const claro = 0.56 + 0.62 * Math.max(-1, Math.min(1, lado)) + 0.34 * fbm(x / 520 + 0.2, y / 520 + 0.7, 15, 4, 5795)
    const [r, g, z] = misturar(jeito.sombra, luz, Math.max(0, Math.min(1, claro)))
    s[0] = r
    s[1] = g
    s[2] = z
  } })
}

/** As duas nuvens da peça atravessam a pegada, meia volta uma da outra: quando uma some, a outra está no meio. */
const passaPelaPegada = (parte: number): AnimacaoDoMovel => ({ animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: 42_000, curso: { x: 0.44, y: 0, parte } })

const nuvem = (jeito: JeitoDaNuvem): VersaoDaMaquina => {
  const pecas = [0, 1].map((i): PecaDaVersao => ({ desenhar: umaNuvem(jeito, i), animacao: passaPelaPegada(i / 2), efeito: 'nuvem' }))
  const versao = NUVEM.versao(() => undefined, { pecas })
  return { ...versao, mexe: versao.mexe === null ? null : { ...versao.mexe, pecas: versao.mexe.pecas.map((p) => ({ ...p, escala: 'pegada' as const })) } }
}
export const nuvemSolta: VersoesDaMaquina = Object.fromEntries(Object.entries(JEITOS).map(([id, jeito]) => [id, nuvem(jeito)]))

const BANDO = naMedida(4, 3)

/** Um pássaro visto de cima, de bico para a direita: as asas em V aberto, o corpo e o rabo. `abre` = quanto as asas estão abertas. */
function porPassaro(o: Obra, x: number, y: number, ang: number, k: number, abre: number, cor: Rgb, ponta: Rgb, n: number): void {
  const q = o.em(x, y, ang)
  for (const lado of [-1, 1]) {
    const asa: Ponto[] = [[2 * k, 0], [3.4 * k, lado * 4 * k * abre], [-0.4 * k, lado * 10 * k * abre], [-5.4 * k, lado * 13.4 * k * abre], [-2.4 * k, lado * 6.4 * k * abre], [-2.2 * k, 0]]
    q.chapa(poligono(asa), 20, cor, n, { camada: 4, contorno: 0.5, bisel: 0.7, pincel: (_x, py, s) => { const t = passoSuave(8.4 * k * abre, 11 * k * abre, Math.abs(py)); s[0] += (ponta[0] - s[0]) * t; s[1] += (ponta[1] - s[1]) * t; s[2] += (ponta[2] - s[2]) * t } })
  }
  q.chapa(uniao(elipseGirada(0.6 * k, 0, 4.6 * k, 1.7 * k, 0), poligono([[-3 * k, -0.8 * k], [-6.6 * k, -1.9 * k], [-6.6 * k, 1.9 * k], [-3 * k, 0.8 * k]])), 21, cor, n + 1, { camada: 4, contorno: 0.46, bisel: 0.9 })
}

interface JeitoDoBando {
  readonly cor: Rgb
  readonly ponta: Rgb
  readonly quantos: number
  readonly k: number
}
const BANDOS: Readonly<Record<string, JeitoDoBando>> = {
  gaivotas: { cor: [0xe2, 0xe2, 0xdc], ponta: [0x4c, 0x50, 0x58], quantos: 7, k: 1.25 },
  escuros: { cor: [0x3e, 0x42, 0x4e], ponta: [0x2a, 0x2c, 0x34], quantos: 7, k: 1.2 },
  revoada: { cor: [0x5a, 0x5c, 0x66], ponta: [0x36, 0x38, 0x42], quantos: 18, k: 0.72 },
}

/** Os de um rumo: cada um no raio dele, de frente para onde a roda anda. */
const roda = ({ cor, ponta, quantos, k }: JeitoDoBando, qual: 0 | 1, sentido: 1 | -1) => (o: Obra): void => {
  for (let i = qual; i < quantos; i += 2) {
    const n = 5800 + i * 5 + quantos
    const a = (i / quantos + 0.09 * sorte(n)) * VOLTA * 0.72
    const r = (qual === 0 ? 62 : 42) + (sorte(n + 1) - 0.5) * 20
    porPassaro(o, Math.cos(a) * r, Math.sin(a) * r, a + (sentido * Math.PI) / 2, k * (0.86 + 0.28 * sorte(n + 2)), 0.8 + 0.34 * sorte(n + 3), cor, ponta, 10 + i * 3)
  }
}
const bando = (jeito: JeitoDoBando): VersaoDaMaquina => BANDO.versao(() => undefined, { pecas: [{ desenhar: roda(jeito, 0, 1), animacao: BANDO.gira(0, 0, 26) }, { desenhar: roda(jeito, 1, 1), animacao: BANDO.gira(0, 0, 19) }] })
export const passarosLonge: VersoesDaMaquina = Object.fromEntries(Object.entries(BANDOS).map(([id, jeito]) => [id, bando(jeito)]))
