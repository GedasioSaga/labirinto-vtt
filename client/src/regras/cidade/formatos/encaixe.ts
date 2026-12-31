/** ONDE O MONUMENTO DA CAPITAL SE ENCAIXA (P66): rente à rua mais perto e de frente para ela, no maior tamanho que cabe. Puro. */
import type { MonumentoDoMapa, TipoDoMonumento } from '../../../types/mapa/imperio'
import { Blocos, caixaDosPontos, comprimento, curto, distanciaAoTrecho, distanciaDoRetangulo, retangulosSeTocam, type Cantos, type Ponto } from '../contas'
import { ESCALAS, MONUMENTOS } from '../imperio/monumentos'
import { cantosDoMonumento } from '../imperio/obstaculos'
import { aguaEm, type CampoDoMar } from '../mar/campo'
import { linhaDaMuralha, type CenaDaCidade } from '../terreno'

/** A até tantas casas do lugar pedido ele ainda serve, medido de passo em passo. */
const ALCANCE = 16
const PASSO = 0.4
/** Entre a porta e a beira da rua, e o máximo que ainda é estar de frente para ela. */
const [NA_BEIRA, ATE_A_RUA] = [0.6, 1.8]
const ENTRE_OBRAS = 0.4
const DO_MURO = 0.3
const DA_AGUA = 0.6

interface Trecho {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
  readonly rua: string
}
export interface ChaoDuro {
  readonly ruas: Blocos<Trecho>
  readonly muros: Blocos<Trecho>
  readonly campo: CampoDoMar | null
  readonly largura: number
  readonly altura: number
}

/** As ruas e os muros em blocos: cada monumento pergunta por centenas de lugares. */
export function chaoDuro({ ruas, muralhas = [], terreno }: CenaDaCidade, campo: CampoDoMar | null): ChaoDuro {
  const chao = { ruas: new Blocos<Trecho>(24), muros: new Blocos<Trecho>(24), campo, largura: terreno?.largura ?? Infinity, altura: terreno?.altura ?? Infinity }
  const riscar = (blocos: Blocos<Trecho>, linha: readonly Ponto[], r: number, rua: string): void => { for (let i = 1; i < linha.length; i += 1) blocos.por(caixaDosPontos([linha[i - 1], linha[i]], r + 1), { a: linha[i - 1], b: linha[i], r, rua }) }
  for (const r of ruas) riscar(chao.ruas, r.linha, r.largura / 2, r.id)
  for (const m of muralhas) riscar(chao.muros, linhaDaMuralha(m), m.largura / 2 + DO_MURO, '')
  return chao
}

function cabeAqui({ ruas, muros, campo, largura, altura }: ChaoDuro, m: MonumentoDoMapa, outros: readonly Cantos[]): boolean {
  const P = cantosDoMonumento(m)
  if (P.some(([x, y]) => x < 1 || y < 1 || x > largura - 1 || y > altura - 1)) return false
  const caixa = caixaDosPontos(P, 1)
  // Primeiro a caixa: a maior parte das ruas do bloco passa longe, e a conta certa é cara.
  const rente = ({ a, b, r }: Trecho): boolean => Math.min(a[0], b[0]) - r < caixa[2] && Math.max(a[0], b[0]) + r > caixa[0] && Math.min(a[1], b[1]) - r < caixa[3] && Math.max(a[1], b[1]) + r > caixa[1]
  if (ruas.perto(caixa).some((s) => rente(s) && distanciaDoRetangulo(P, s.a, s.b) < s.r + 0.05)) return false
  if (muros.perto(caixa).some((s) => rente(s) && distanciaDoRetangulo(P, s.a, s.b) < s.r)) return false
  if (outros.some((o) => retangulosSeTocam(P, o, ENTRE_OBRAS))) return false
  if (campo !== null) {
    const n = Math.ceil(Math.max(m.w, m.d) / 3)
    for (let e = 0; e < 4; e += 1) {
      const [a, b] = [P[e], P[(e + 1) % 4]]
      for (let k = 0; k < n; k += 1) if (aguaEm(campo, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) > -DA_AGUA) return false
    }
    if (aguaEm(campo, m.x, m.y) > 0) return false
  }
  const [fx, fy] = [-Math.sin(m.giro) * 0.1, Math.cos(m.giro) * 0.1]
  const frente: Cantos = [P[3], P[2], [P[2][0] + fx, P[2][1] + fy], [P[3][0] + fx, P[3][1] + fy]]
  return ruas.perto(caixaDosPontos(frente, 3)).some((s) => distanciaDoRetangulo(frente, s.a, s.b) - s.r < ATE_A_RUA)
}

/** O lugar que serve mais perto de `x, y`; `null` = não cabe ali em tamanho nenhum. */
export function encaixarMonumento(chao: ChaoDuro, monumentos: readonly MonumentoDoMapa[], id: number, tipo: TipoDoMonumento, [x, y]: Ponto): MonumentoDoMapa | null {
  const outros = monumentos.map((o) => cantosDoMonumento(o))
  const cheio = MONUMENTOS[tipo]
  // De cada rua por perto só interessa o pedaço que passa mais rente a ele.
  const alcance = ALCANCE + cheio.d / 2 + 6
  const deCada = new Map<string, Trecho & { readonly longe: number }>()
  for (const s of chao.ruas.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
    const longe = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1])
    if (longe < alcance && longe < (deCada.get(s.rua)?.longe ?? Infinity)) deCada.set(s.rua, { ...s, longe })
  }
  for (const escala of ESCALAS) {
    const [w, d] = [curto(cheio.w * escala), curto(cheio.d * escala)]
    const lugares: { readonly custo: number; readonly m: MonumentoDoMapa }[] = []
    for (const { a, b, r } of deCada.values()) {
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      if (l < 0.2) continue
      const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
      const lado = (x - a[0]) * -uy + (y - a[1]) * ux >= 0 ? 1 : -1
      const [nx, ny] = [-uy * lado, ux * lado]
      const giro = Math.round(Math.atan2(nx, -ny) * 1000) / 1000
      const ao = (x - a[0]) * ux + (y - a[1]) * uy
      const fora = r + NA_BEIRA + d / 2
      for (let k = -ALCANCE; k <= ALCANCE; k += PASSO) {
        const [px, py] = [a[0] + ux * (ao + k) + nx * fora, a[1] + uy * (ao + k) + ny * fora]
        const custo = comprimento(px - x, py - y)
        if (custo <= ALCANCE + cheio.d / 4) lugares.push({ custo, m: { id, tipo, x: curto(px), y: curto(py), giro, w, d } })
      }
    }
    lugares.sort((um, outro) => um.custo - outro.custo)
    const serve = lugares.find(({ m }) => cabeAqui(chao, m, outros))
    if (serve !== undefined) return serve.m
  }
  return null
}
