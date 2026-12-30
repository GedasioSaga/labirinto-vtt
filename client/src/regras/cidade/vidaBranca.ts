/**
 * A VIDA DA CIDADE BRANCA (P46): no lugar da horta e do puxado de madeira, os anexos brancos que enchem os vãos, a flor caindo do
 * muro, o arco e a escadaria nos becos e as árvores do sul. Como no quintal, cada coisa nasce do lugar dela. Pura.
 */
import type { BairroDoMapa, CasaLeve } from '../../types/mapa/cidade'
import type { EstiloBranco } from '../../types/mapa/estiloDaCidade'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from './blocoDoQuintal'
import { ehDaPraca } from './becos'
import { Blocos, CASA, LIVRE, RUA, caixaDosPontos, caixasSeTocam, cantosDoRetangulo, comprimento, curto, medirLinha, mistura, naMalha, sorte, type Malha, type Ponto } from './contas'
import { BAIRRO, CASAS_COMUNS, MODELO, MODELOS, X, Y, lugarDaCasa } from './modelos'
import { caixaDaRua, type CenaDaCidade } from './terreno'

/** Acima disto a cidade tem um anexo por casa em vez de quatro: é o que segura 10.000 casas lisas. */
const CASAS_DEMAIS = 4000
const FLORES: readonly NomeDaPecaDoQuintal[] = ['moitaFlor0', 'moitaFlor1', 'moitaFlor2']
/** Rua mais larga que isto não leva arco, e mais larga que a outra não vira escada, em casas. */
const [LARGA_PARA_O_ARCO, LARGA_PARA_A_ESCADA] = [3.2, 2.8]
const ENTRE_OS_ARCOS = 5.5
const PASSO_DOS_VAOS = 2.3
/** Do vão até a casa que diz o rumo dele. */
const CASA_POR_PERTO = 9

/** As ajudas do quintal do bairro (`quintal.ts`). */
export interface ChaoDoBairro {
  readonly M: Malha
  readonly pecas: PecaDoQuintal[]
  readonly livre: (x: number, y: number) => boolean
  readonly cabeRetangulo: (x: number, y: number, giro: number, w: number, d: number) => boolean
  readonly reservar: (P: readonly Ponto[]) => void
}

export function vidaBranca(cena: CenaDaCidade, bairro: BairroDoMapa, estilo: EstiloBranco, { M, pecas, livre, cabeRetangulo, reservar }: ChaoDoBairro): void {
  const cheia = cena.casas.length > CASAS_DEMAIS
  const caixa = caixaDosPontos(bairro.contorno)
  const anexo = (x: number, y: number, giro: number, w: number, d: number, h: number): void => {
    pecas.push({ tipo: 'anexo', x: curto(x), y: curto(y), giro, frente: w, fundo: d, jeito: Math.floor(h * 1000) })
    reservar(cantosDoRetangulo(x, y, giro, w, d))
  }

  /** O arco vai de parede a parede; a escadaria enche o beco num trecho curto. */
  const becos = (): void => {
    for (const r of cena.ruas) {
      if (r.obra?.feitio !== undefined || ehDaPraca(r) || r.largura > LARGA_PARA_O_ARCO || !caixasSeTocam(caixaDaRua(r), caixa)) continue
      const medida = medirLinha(r.linha)
      for (let s = 3; s < medida.total - 3; s += ENTRE_OS_ARCOS) {
        const [x, y] = medida.em(s)
        const h = sorte(151, Math.round(x * 4), Math.round(y * 4))
        // Fora deste bairro a malha não é de rua: cada arco nasce uma vez só, e nunca na ponte.
        if (h > 0.5 || naMalha(M, x, y) !== RUA) continue
        const [a, b] = [medida.em(s - 0.6), medida.em(s + 0.6)]
        const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
        const [nx, ny] = [-Math.sin(rumo), Math.cos(rumo)]
        const parede = (lado: number): number => {
          for (let t = r.largura / 2; t < r.largura / 2 + 1.5; t += 0.25) if (naMalha(M, x + nx * t * lado, y + ny * t * lado) === CASA) return t + 0.3
          return 0
        }
        if (h < 0.2) {
          const [de, ate] = [parede(1), parede(-1)]
          // O meio do arco é o meio entre as duas paredes, e não o da rua.
          if (de > 0 && ate > 0) pecas.push({ tipo: 'arco', x: curto(x + (nx * (de - ate)) / 2), y: curto(y + (ny * (de - ate)) / 2), giro: rumo + Math.PI / 2, comp: de + ate, larga: 1.1 + h * 3 })
        } else if (h > 0.26 && r.largura < LARGA_PARA_A_ESCADA) {
          const meia = 1.1 + (h - 0.26) * 5
          const [p, q] = [medida.em(Math.max(0, s - meia)), medida.em(Math.min(medida.total, s + meia))]
          pecas.push({ tipo: 'escada', x: curto((p[0] + q[0]) / 2), y: curto((p[1] + q[1]) / 2), giro: Math.atan2(q[1] - p[1], q[0] - p[0]), comp: comprimento(q[0] - p[0], q[1] - p[1]), larga: r.largura * 0.94 })
        }
      }
    }
  }

  const emVolta = (casa: CasaLeve): void => {
    const { x, y, giro, modelo } = lugarDaCasa(casa)
    const [w, d] = MODELOS[modelo]
    const q = (k: number): number => sorte(152, Math.round(x * 8), Math.round(y * 8), k)
    const ate = (u: number, v: number): Ponto => [x + u * Math.cos(giro) - v * Math.sin(giro), y + u * Math.sin(giro) + v * Math.cos(giro)]
    let postos = 0
    let fundo = 0
    for (const [k, [a, b]] of LUGARES_DO_ANEXO.entries()) {
      if (postos >= (cheia ? 1 : 5)) break
      const atras = b <= -1
      // A segunda fila só nasce encostada na primeira.
      if (q(k) > 0.92 || (b < -1 && fundo === 0)) continue
      for (const t of [1, 0.72, 0.5]) {
        const pw = atras ? mistura(1.7, w * 0.56, q(10 + k)) * (0.6 + t * 0.4) : mistura(1.5, 3.2, q(20 + k)) * t
        const pd = atras ? mistura(1.6, 3.6, q(20 + k)) * t : mistura(2, d * 0.7, q(10 + k)) * (0.6 + t * 0.4)
        const [px, py] = ate(atras ? a * w : a * (w / 2 + pw / 2 + 0.05), atras ? -(d / 2 + pd / 2 + 0.05 + (b < -1 ? fundo : 0)) : b * d)
        if (!cabeRetangulo(px, py, giro, pw - 0.1, pd - 0.35)) continue
        anexo(px, py, giro, pw, pd, q(30 + k))
        if (b === -1) fundo = Math.max(fundo, pd)
        postos += 1
        break
      }
    }
    // A trepadeira pega na quina ou na beira da parede e cai para a rua.
    for (let k = 0; k < (modelo >= CASAS_COMUNS ? 0 : cheia ? 1 : 3); k += 1) {
      if (q(40 + k) > estilo.flores * 0.95) continue
      const lado = Math.floor(q(50 + k) * 4)
      const f = (q(60 + k) - 0.5) * 0.8
      const naParede = (sai: number): Ponto => (lado < 2 ? ate(f * w, (lado === 1 ? 1 : -1) * (d / 2 + sai)) : ate((lado === 2 ? 1 : -1) * (w / 2 + sai), f * d))
      const fora = naParede(0.7)
      if (!livre(...fora) && naMalha(M, ...fora) !== RUA) continue
      const [px, py] = naParede(0)
      pecas.push({ tipo: 'objeto', peca: FLORES[Math.floor(q(70 + k) * FLORES.length)], x: curto(px), y: curto(py), giro: 0, tam: curto(mistura(0.6, 1.05, q(80 + k))) })
    }
  }

  /** O que ainda sobrou dentro do bairro vira casinha branca, no rumo da casa mais perto; um vão em cada cinco fica de quintal. */
  const encherVaos = (): void => {
    const perto = new Blocos<ReturnType<typeof lugarDaCasa>>(12)
    for (const c of cena.casas) if (c[X] > caixa[0] - CASA_POR_PERTO && c[X] < caixa[2] + CASA_POR_PERTO && c[Y] > caixa[1] - CASA_POR_PERTO && c[Y] < caixa[3] + CASA_POR_PERTO) perto.por(caixaDosPontos([[c[X], c[Y]]], CASA_POR_PERTO), lugarDaCasa(c))
    for (let j = Math.ceil(caixa[1] / PASSO_DOS_VAOS); j * PASSO_DOS_VAOS < caixa[3]; j += 1) {
      for (let i = Math.ceil(caixa[0] / PASSO_DOS_VAOS); i * PASSO_DOS_VAOS < caixa[2]; i += 1) {
        const [x, y] = [i * PASSO_DOS_VAOS, j * PASSO_DOS_VAOS]
        const q = (k: number): number => sorte(154, Math.round(x * 4), Math.round(y * 4), k)
        if (naMalha(M, x, y) !== LIVRE || q(0) < 0.2) continue
        let giro: number | null = null
        let longe = CASA_POR_PERTO
        for (const v of perto.perto([x, y, x, y])) {
          const d = comprimento(v.x - x, v.y - y)
          if (d < longe) [longe, giro] = [d, v.giro]
        }
        if (giro === null) continue
        for (const t of [1, 0.75, 0.52]) {
          const [w, d] = [mistura(3.4, 5.4, q(1)) * t, mistura(3, 4.6, q(2)) * t]
          if (!cabeRetangulo(x, y, giro, w + 0.1, d + 0.1)) continue
          anexo(x, y, giro, w, d, q(3))
          break
        }
      }
    }
  }

  becos()
  for (const casa of cena.casas) if (casa[BAIRRO] === bairro.id) emVolta(casa)
  if (!cheia) encherVaos()
}

/** Dois atrás e um de cada lado, em parte da frente e do fundo da casa; depois a segunda fila de trás. */
const LUGARES_DO_ANEXO: readonly (readonly [a: number, b: number])[] = [[-0.28, -1], [0.3, -1], [-1, 0.05], [1, -0.1], [-0.1, -1.9], [0.34, -1.9]]

/** A árvore deste ponto: oliveira, pinheiro de copa larga ou palmeira. `null` = a copa de sempre. */
export function arvoreDoSul(estilo: EstiloBranco, x: number, y: number, raio: number): PecaDoQuintal | null {
  const h = sorte(153, Math.round(x * 4), Math.round(y * 4))
  const parte = 0.35 + estilo.palmeiras * 0.65
  if (h > parte) return null
  const t = h / parte
  const arvore = (peca: NomeDaPecaDoQuintal, tam: number): PecaDoQuintal => ({ tipo: 'objeto', peca, x: curto(x), y: curto(y), giro: 0, tam: curto(tam) })
  if (raio > 1.5 && t < 0.4) return arvore(Math.floor(t * 5) % 2 === 0 ? 'copaManso0' : 'copaManso1', Math.min(1.1, (raio * 2) / 4.6))
  if (t < 0.7) return arvore(Math.floor(t * 10) % 2 === 0 ? 'copaOliva0' : 'copaOliva1', Math.min(1.15, (raio * 2) / 2.9))
  return arvore(Math.floor(t * 20) % 2 === 0 ? 'palmeira0' : 'palmeira1', mistura(0.75, 1.1, raio / 2.5))
}
