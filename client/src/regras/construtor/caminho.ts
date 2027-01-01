/** O CAMINHO DE TERRA da porta até a rua, para a casa que ele pôs longe dela. Reto quando dá; senão, contornando o que há. */
import { comprimento, distanciaAoTrecho, distanciaDoRetangulo, type Caixa, type Ponto } from '../cidade/contas'
import { aguaEm, type CampoDoMar } from '../cidade/mar/campo'
import { pontosCurtos, type Indice } from './indice'
import { cantosDaCasa, portaDaCasa } from './lugares'
import type { Casa, Segmento, Terreno } from './tipos'

/** Uma casa no índice, com o terreno dela medido. */
export interface CasaNoIndice {
  readonly id: number
  readonly P: Terreno
  readonly casa: Casa
}

/** O que a busca pergunta à cidade. */
interface ChaoDaCidade {
  readonly mesa: { readonly largura: number; readonly altura: number }
  readonly ruas: Indice<Segmento>
  readonly muros: Indice<Segmento>
  readonly casas: Indice<CasaNoIndice>
  campo(): CampoDoMar
  trechoLivre(a: Ponto, b: Ponto, casa: number): boolean
}

export interface CaminhoDaCasa {
  readonly rua: number
  readonly linha: readonly Ponto[]
}

/** Mais longe que o último, a casa fica sem rua e a ficha dela diz. */
const ALCANCES = [26, 70]
/** Até onde se procura a rua em linha reta, e quantos lugares dela se tentam. */
const [ALCANCE_RETO, TENTATIVAS] = [24, 12]
const VIZINHOS: readonly (readonly [dx: number, dy: number, custo: number])[] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]
/** Meia largura do caminho mais a folga dele para o muro e para a casa dos outros. */
const FOLGA_DO_CAMINHO = 1.1

const emVolta = ([x, y]: Ponto, f: number): Caixa => [x - f, y - f, x + f, y + f]

export function caminhoAteARua(cidade: ChaoDaCidade, casa: Casa): CaminhoDaCasa | null {
  const porta = portaDaCasa(casa)
  const reto = oMaisReto(cidade, casa, porta)
  if (reto !== null) return reto
  for (const alcance of ALCANCES) {
    if (cidade.ruas.perto(emVolta(porta, alcance)).length === 0) continue
    const achado = contornando(cidade, casa, porta, alcance)
    if (achado !== null) return achado
  }
  return null
}

function oMaisReto(cidade: ChaoDaCidade, casa: Casa, porta: Ponto): CaminhoDaCasa | null {
  const [px, py] = porta
  const perto: { readonly longe: number; readonly rua: number; readonly p: Ponto }[] = []
  for (const s of cidade.ruas.perto(emVolta(porta, ALCANCE_RETO))) {
    const [dx, dy] = [s.b[0] - s.a[0], s.b[1] - s.a[1]]
    const t = Math.max(0, Math.min(1, ((px - s.a[0]) * dx + (py - s.a[1]) * dy) / (dx * dx + dy * dy || 1)))
    const p: Ponto = [s.a[0] + dx * t, s.a[1] + dy * t]
    perto.push({ longe: comprimento(p[0] - px, p[1] - py), rua: s.id, p })
  }
  perto.sort((a, b) => a.longe - b.longe)
  for (const { rua, p } of perto.slice(0, TENTATIVAS)) if (cidade.trechoLivre(porta, p, casa.id)) return { rua, linha: pontosCurtos([porta, p]) }
  return null
}

/** Busca de casa em casa da grade, com o chão perguntado só onde ela passa. */
function contornando(cidade: ChaoDaCidade, casa: Casa, porta: Ponto, alcance: number): CaminhoDaCasa | null {
  const [x0, y0] = [Math.floor(porta[0]) - alcance, Math.floor(porta[1]) - alcance]
  const L = alcance * 2 + 1
  const custo = new Float32Array(L * L).fill(Infinity)
  const veio = new Int32Array(L * L).fill(-1)
  const campo = cidade.campo()
  const meu = cantosDaCasa(casa)
  const livre = (x: number, y: number): boolean => {
    if (x < 1 || y < 1 || x > cidade.mesa.largura - 1 || y > cidade.mesa.altura - 1 || aguaEm(campo, x, y) > -0.6) return false
    const caixa = emVolta([x, y], 1)
    if (cidade.muros.perto(caixa).some((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r + FOLGA_DO_CAMINHO)) return false
    if (distanciaDoRetangulo(meu, [x, y], [x, y]) < 0.5) return false
    return cidade.casas.perto(caixa).every((o) => o.id === casa.id || distanciaDoRetangulo(o.P, [x, y], [x, y]) > FOLGA_DO_CAMINHO)
  }
  const ruaEm = (x: number, y: number): number => cidade.ruas.perto([x, y, x, y]).find((s) => distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) <= s.r)?.id ?? 0
  const meio = (q: number): Ponto => [x0 + (q % L) + 0.5, y0 + Math.floor(q / L) + 0.5]
  const comeco = alcance * L + alcance
  custo[comeco] = 0
  const baldes: (number[] | undefined)[] = [[comeco]]
  for (let b = 0; b < baldes.length; b += 1) {
    for (const q of baldes[b] ?? []) {
      if (custo[q] < b - 0.01 || custo[q] >= b + 1) continue
      const rua = q === comeco ? 0 : ruaEm(...meio(q))
      if (rua !== 0) return emLinha(cidade, casa, rua, [porta, ...deVolta(veio, q, comeco).map(meio)])
      const [i, j] = [q % L, Math.floor(q / L)]
      for (const [dx, dy, c] of VIZINHOS) {
        const [u, v] = [i + dx, j + dy]
        if (u < 0 || v < 0 || u >= L || v >= L) continue
        const k = v * L + u
        const novo = custo[q] + c
        if (novo >= custo[k] || !(ruaEm(...meio(k)) !== 0 || livre(...meio(k)))) continue
        custo[k] = novo
        veio[k] = q
        const balde = Math.floor(novo)
        const lista = baldes[balde]
        if (lista === undefined) baldes[balde] = [k]
        else lista.push(k)
      }
    }
  }
  return null
}

/** Os passos da busca, do primeiro depois da porta até `q`. */
function deVolta(veio: Int32Array, q: number, comeco: number): number[] {
  const passos: number[] = []
  for (let k = q; k !== comeco && k >= 0; k = veio[k]) passos.push(k)
  return passos.reverse()
}

/** Corta as quinas que a malha pôs: de cada ponto, vai direto ao mais longe que se alcança. */
function emLinha(cidade: ChaoDaCidade, casa: Casa, rua: number, p: readonly Ponto[]): CaminhoDaCasa | null {
  const linha: Ponto[] = [p[0]]
  for (let i = 0; i < p.length - 1;) {
    let j = p.length - 1
    while (j > i + 1 && !cidade.trechoLivre(p[i], p[j], casa.id)) j -= 1
    if (j === i + 1 && !cidade.trechoLivre(p[i], p[j], casa.id)) return null
    linha.push(p[j])
    i = j
  }
  return { rua, linha: pontosCurtos(linha) }
}
