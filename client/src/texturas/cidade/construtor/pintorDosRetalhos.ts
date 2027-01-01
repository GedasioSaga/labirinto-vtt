/**
 * O PINTOR DOS RETALHOS: a praça, a plantação e o caminho de terra que o mestre desenhou (`regras/cidade/retalho.ts`), com as tintas do
 * protótipo aprovado. Todos os do mesmo chão entram juntos numa conta só de distância até a beira: entre um retalho e o vizinho não há emenda.
 */
import { caixaDosPontos, dentroDoContorno, distanciaAoTrecho, entre, mistura, suave } from '../../../regras/cidade/contas'
import type { ChaoDoRetalho, RetalhoDoChao } from '../../../regras/cidade/retalho'
import type { ChaoDaRua } from '../../../regras/cidade/ruas'
import type { Azulejo } from '../pintor'
import { BEIRA_NITIDA, LUZ_DO_CHAO, type FerramentasDosFundos } from '../pintorDosFundos'

type Tinta = readonly [r: number, g: number, b: number]
type Lavoura = Exclude<ChaoDoRetalho, 'praca' | 'terra'>
const TINTAS_DA_LAVOURA: Readonly<Record<Lavoura, readonly [claro: Tinta, escuro: Tinta]>> = {
  trigo: [[186, 162, 102], [158, 136, 84]], verdura: [[130, 154, 92], [112, 138, 80]], arada: [[150, 122, 90], [130, 102, 72]], pasto: [[146, 164, 100], [132, 152, 92]],
}
/** A plantação embaixo, a praça por cima de tudo. */
const ORDEM: readonly ChaoDoRetalho[] = ['pasto', 'arada', 'verdura', 'trigo', 'terra', 'praca']
/** Até onde da beira se mede, em casas: mais para dentro nada muda. */
const ALCANCE = 1.7
const FORA = 9

interface Ferramentas extends Pick<FerramentasDosFundos, 'cadaPixel' | 'por' | 'ruido' | 'pedaco' | 'branco' | 'porLaje'> {
  readonly lado: number
}
export type PintorDosRetalhos = (T: Azulejo, retalhos: readonly RetalhoDoChao[]) => void

export function criarPintorDosRetalhos({ lado, cadaPixel, por, ruido, pedaco, branco, porLaje }: Ferramentas): PintorDosRetalhos {
  const ateABeira = new Float32Array(lado * lado)
  const dentro = new Uint8Array(lado * lado)

  /** Em cada pixel, a distância até a beira de verdade (o corte não conta) e se ele está em algum retalho. */
  function medir(T: Azulejo, retalhos: readonly RetalhoDoChao[]): void {
    ateABeira.fill(FORA)
    dentro.fill(0)
    for (const { p, cortes } of retalhos) {
      cadaPixel(T, caixaDosPontos(p), (q, x, y) => { if (dentroDoContorno(p, x, y)) dentro[q] = 1 })
      for (let k = 0; k < p.length; k += 1) {
        if (cortes[k]) continue
        const [a, b] = [p[k], p[(k + 1) % p.length]]
        cadaPixel(T, caixaDosPontos([a, b], ALCANCE), (q, x, y) => {
          const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
          if (d < ateABeira[q]) ateABeira[q] = d
        })
      }
    }
  }
  /** Negativa por dentro, como a das ruas. */
  const distancia = (q: number): number => (dentro[q] === 1 ? -Math.min(ateABeira[q], ALCANCE) : ateABeira[q])

  function pintarPedra(T: Azulejo, qual: ChaoDaRua): void {
    const nitido = Math.max(T.passo * 0.7, BEIRA_NITIDA)
    const deTerra = qual === 'terra-batida'
    const tinta = branco() ? null : pedaco(qual, T)
    cadaPixel(T, T.caixa, (q, x, y) => {
      if (distancia(q) > 0.8) return
      const d = distancia(q) + ruido(x * 1.1, y * 1.1) * (deTerra ? 0.42 : 0.16) + ruido(x * 5, y * 5) * 0.1
      const cobre = deTerra ? 0.8 * (1 - suave(-nitido, nitido + 0.28, d)) : 1 - suave(-nitido, nitido, d)
      if (cobre <= 0) return
      if (tinta === null) {
        porLaje(q, x, y, d, T.passo, !deTerra, cobre)
        return
      }
      const luz = LUZ_DO_CHAO[qual] * (1 - 0.2 * suave(-0.38, -0.02, d)) * (1 + 0.05 * suave(0.5, 1.6, -d)) * (1 + ruido(x * 0.6, y * 0.6) * 0.09)
      const o = q * 4
      por(q, tinta[o] * luz + 3, tinta[o + 1] * luz, tinta[o + 2] * luz - 4, cobre)
    })
  }

  /** As leiras vão no giro de cada plantação: duas do mesmo trigo podem andar para lados diferentes. */
  function pintarLavoura(T: Azulejo, qual: Lavoura, giro: number): void {
    const [claro, escuro] = TINTAS_DA_LAVOURA[qual]
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    cadaPixel(T, T.caixa, (q, x, y) => {
      if (distancia(q) > 0.8) return
      const a = suave(-0.1, 0.35, -distancia(q) + ruido(x * 0.9, y * 0.9) * 0.5)
      if (a <= 0) return
      // De longe as leiras viram um tom só: sem isto elas cintilam.
      const leira = (0.5 + 0.5 * Math.cos((x * co + y * si) * 7.4 + ruido(x, y) * 1.5)) * entre(1.4 - T.passo * 3, 0, 1) + 0.5 * entre(T.passo * 3 - 0.4, 0, 1)
      const luz = 0.97 + ruido(x * 0.4, y * 0.4) * 0.16 + ruido(x * 5, y * 5) * 0.12
      por(q, mistura(escuro[0], claro[0], leira) * luz, mistura(escuro[1], claro[1], leira) * luz, mistura(escuro[2], claro[2], leira) * luz, a * 0.92)
    })
  }

  return (T, retalhos) => {
    for (const qual of ORDEM) {
      const deste = retalhos.filter((r) => r.qual === qual)
      const giros = new Set(deste.map((r) => r.giro))
      for (const giro of giros) {
        medir(T, deste.filter((r) => r.giro === giro))
        if (qual === 'praca' || qual === 'terra') pintarPedra(T, qual === 'praca' ? 'lajotas' : 'terra-batida')
        else pintarLavoura(T, qual, giro)
      }
    }
  }
}
