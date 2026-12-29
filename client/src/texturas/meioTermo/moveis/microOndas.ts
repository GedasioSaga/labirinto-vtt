/**
 * MICRO-ONDAS visto de cima (lote M4 da Cidade viva, 28/12/2026): a caixa clara com as grelhas do ar atrás e a frente deitada para
 * trás, com o vidro escuro à esquerda e o painel de teclas à direita. Fica em cima da bancada, como a Máquina de café.
 *
 * Como lê de longe: uma caixa branca com um vidro preto e o relógio verde. Material: nenhum. Aberto e ligado moram em
 * `versoes/microOndasVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { porTela, VERDE_LED, type Conteudo } from './apoioDosAparelhos'
import { BRANCO_GELO, entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { naPegada } from './apoioDaCasaEDoHospital'
import { caixa } from './formas'

const ALTO = 15
const VIDRO_ESCURO: Rgb = [0x46, 0x4c, 0x50]

/** A frente: o que se vê pelo vidro, o puxador e o painel. */
export const frenteCom = (vidro: Conteudo): Conteudo => (u, v, s) => {
  tinta(s, BRANCO_GELO)
  if (u > 0.74) {
    if (entre(v, 0.7, 0.92) && entre(u, 0.79, 0.95)) { tinta(s, [0x3e, 0x48, 0x44]); if (entre(v, 0.76, 0.86) && naRepeticao(u - 0.8, 0.05) < 0.032) { tinta(s, VERDE_LED); s[4] = 0.7 } }
    else if (entre(v, 0.12, 0.62) && naRepeticao(v - 0.12, 0.17) < 0.11 && naRepeticao(u - 0.79, 0.06) < 0.04 && u < 0.96) tinta(s, [0x9a, 0xa2, 0xa6])
    return
  }
  if (entre(u, 0.69, 0.725)) { tinta(s, [0x8c, 0x94, 0x98]); return }
  if (entre(u, 0.04, 0.66) && entre(v, 0.12, 0.9)) vidro((u - 0.04) / 0.62, (v - 0.12) / 0.78, s)
}

export const vidroApagado: Conteudo = (u, v, s) => {
  tinta(s, VIDRO_ESCURO)
  if (entre(u + v * 0.3, 0.66, 0.8)) s[3] += 0.14
}

/** A caixa de `y0` ao vidro em `y1`. */
export function porForno(o: Obra, a: number, b: number, y1: number, frente: Conteudo): void {
  o.sombra(caixa(-a + 1, -b + 1, a - 1, y1, 1.6), ALTO, 0.2)
  o.bloco(caixa(-a + 1, -b + 0.8, a - 1, y1 - 10, 1.6), 0.6, ALTO, BRANCO_GELO, 1, {
    bisel: 1.4, contorno: 0.36, pincel: (x, y, s, _z, topo) => { if (topo && y < -b + 6.4 && y > -b + 3 && Math.abs(x) < a - 5 && naRepeticao(x, 2.6) < 1.1) s[3] -= 0.26 },
  })
  const { f, k } = o.pilha()
  porTela(f, { x0: -a + 1, x1: a - 1, y: y1, z0: 0.6, z1: ALTO, recuo: 11, espessura: 2.4, moldura: 0.5, corpo: BRANCO_GELO, mostra: frente, semente: 10 }, k)
}

export const montarMicroOndas = naPegada(0.55, 0.45, (o, a, b) => porForno(o, a, b, b - 0.8, frenteCom(vidroApagado)))
