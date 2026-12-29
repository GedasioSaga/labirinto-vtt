/**
 * AJUDANTE DA CASA E DO HOSPITAL DE HOJE (lotes M4 e M5 da Cidade viva, 28/12/2026): o que as dezoito peças dividem por cima da
 * OBRA de `apoioDaLoja.ts`, com que todas são desenhadas em fatias. Aqui ficam as cores claras do hospital, o rodízio, a bolsa de
 * soro, o tubo, a fileira de livros e os dois sinais que usamos no lugar da cruz vermelha, que é protegida: a PÍLULA de duas cores
 * para o remédio e a GOTA verde para o socorro.
 *
 * Medidas e referências em `docs/planos/cidade-viva/lote-M4/LISTA.md` e `lote-M5/LISTA.md`.
 */
import type { Rgb } from '../../ruido'
import { ACO, ARAME, comObra, embalagem, naRepeticao, PRETO_DE_PLASTICO, sorteado, tinta, type DaFatia, type Obra, type Pincel } from './apoioDaLoja'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { cadeia, caixa, capsula, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { alturas } from './pilhaDeFatias'

/** O aço pintado de branco do hospital e o plástico claro da casa. */
export const ESMALTE: Rgb = [0xd6, 0xda, 0xd8]
export const LENCOL_BRANCO: Rgb = [0xe4, 0xe0, 0xd4]
export const PANO_CIRURGICO: Rgb = [0x7e, 0xa6, 0x9c]
export const VIDRO: Rgb = [0xa6, 0xc4, 0xbe]
export const VERMELHO_DE_SOCORRO: Rgb = [0xb0, 0x5a, 0x4e]
export const SANGUE: Rgb = [0x8c, 0x48, 0x42]
export const SORO: Rgb = [0xc4, 0xd8, 0xdc]
export const BORRACHA: Rgb = [0x4c, 0x4e, 0x50]
const VERDE_DO_SOCORRO: Rgb = [0x6c, 0xa0, 0x78]

/** O montador da peça de `largura` por `altura` casas; a versão de outro tamanho traz a pegada dela. */
export const naPegada = (largura: number, altura: number, desenhar: (o: Obra, a: number, b: number, c: ContextoDoMovel) => void): MontarMovel =>
  (c, cena) => comObra(c, cena, [(largura * G) / 2, (altura * G) / 2], (o, a, b) => desenhar(o, a, b, c))

/** O pano que não está liso: morros e vales largos, na força `quanto`. */
export const amassado = (quanto: number, dx = 0): Pincel => (x, y, s) => {
  s[3] += (ruido((x + dx) * 0.13, y * 0.11) + 0.5 * ruido((x + dx) * 0.3, y * 0.24)) * quanto
}

/** O matelassê do colchão: os losangos costurados. */
export const matelasse = (passo: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const perto = Math.min(naRepeticao(x + y, passo), naRepeticao(x - y, passo))
  s[3] += perto < 1 ? -0.13 : 0.04 * Math.min(1, perto / 5)
}

/** Um rodízio: a rodinha preta de lado e o garfo em cima. */
export function porRodizio(o: Obra, x: number, y: number, n: number, r = 2.3): void {
  o.bloco(caixa(x - 1.4, y - r, x + 1.4, y + r, 1), 0, r * 1.7, BORRACHA, n)
}

/** A base de cinco pés com rodinhas e o mastro, dos suportes do hospital. */
export function porBaseDeCinco(o: Obra, raio: number, alto: number, n: number): void {
  for (let i = 0; i < 5; i += 1) {
    const ang = Math.PI / 2 + (i * 2 * Math.PI) / 5
    const [x, y] = [Math.cos(ang) * raio, Math.sin(ang) * raio]
    o.sombra(capsula(0, 0, x, y, 1.3), 4, 0.2)
    o.bloco(elipse(x, y, 2, 2), 0, 3, BORRACHA, n + i)
    o.bloco(capsula(0, 0, x, y, 1.3), 3, 5, ACO, n + 5 + i, { camada: 1 })
  }
  o.sombra(elipse(0, 0, 1.6, 1.6), alto, 0.24)
  o.bloco(elipse(0, 0, 2.8, 2.8), 3, 8, ACO, n + 10)
  o.bloco(elipse(0, 0, 1.4, 1.4), 8, alto, ARAME, n + 11)
}

/** A bolsa pendurada, com o líquido até a linha `cheia` (de 0 a 1), o rótulo de riscos e a boca do tubo embaixo. */
export function porBolsa(o: Obra, x: number, y: number, z: number, liquido: Rgb, n: number, cheia = 0.7): void {
  const [mx, alto] = [6.4, 16]
  o.chapa(capsula(x, y - 2.6, x, y + 0.4, 0.8), z - 0.3, ARAME, n, { camada: 3 })
  o.bloco(caixa(x - mx, y, x + mx, y + alto, 2.8), z - 1.4, z + 1.4, [0xd4, 0xde, 0xde], n + 1, {
    camada: 4, bisel: 1.8, contorno: 0.36,
    pincel: (px, py, s) => {
      const desce = (py - y) / alto
      if (desce > 1 - cheia && Math.abs(px - x) < mx - 1) tinta(s, liquido)
      if (desce > 0.36 && desce < 0.7 && Math.abs(px - x) < 3.9) {
        tinta(s, [0xe6, 0xe4, 0xda])
        if (naRepeticao(py - y, 1.7) < 0.6) tinta(s, [0x86, 0x90, 0x98])
      }
      if (Math.abs(px - x + mx * 0.66) < 0.6) s[3] += 0.16
    },
  })
  o.bloco(caixa(x - 1.1, y + alto, x + 1.1, y + alto + 2.4, 0.6), z - 1, z + 0.6, [0x9c, 0xb0, 0xc0], n + 2, { camada: 4 })
}

/** O tubo fino, solto por cima do que houver embaixo. */
export function porTubo(o: Obra, pontos: readonly Ponto[], z: number, n: number, cor: Rgb = [0xc2, 0xd0, 0xd2], camada = 4): void {
  o.chapa(cadeia(pontos, 0.75), z, cor, n, { camada, contorno: 0.3 })
}

/** O sinal do remédio: a pílula de duas cores, deitada em `ang`. */
export function porPilula(o: Obra, x: number, y: number, z: number, n: number, ang: number, meia = 5, camada = 3): void {
  const r = meia * 0.42
  o.em(x, y, ang).chapa(capsula(-meia + r, 0, meia - r, 0, r), z, [0xe6, 0xe2, 0xd6], n, {
    camada, bisel: 1.2, contorno: 0.4, pincel: (px, _py, s) => { if (px > 0) tinta(s, [0x6c, 0x94, 0xa8]); if (Math.abs(px) < 0.35) s[3] -= 0.2 },
  })
}

const gota = (x: number, y: number, r: number): Forma => uniao(elipse(x, y + r * 0.4, r, r), poligono([[x, y - r * 1.7], [x + r * 0.86, y - r * 0.1], [x - r * 0.86, y - r * 0.1]]))
/** O sinal do socorro: a gota verde. */
export function porGota(o: Obra, x: number, y: number, z: number, n: number, r = 3.4, camada = 3): void {
  o.chapa(gota(x, y, r), z, VERDE_DO_SOCORRO, n, { camada, bisel: 1, contorno: 0.34, pincel: (px, py, s) => { if (Math.hypot(px - x + r * 0.34, py - y - r * 0.1) < r * 0.26) s[3] += 0.28 } })
}

/** A cor da lombada que cai em `x`: livros de largura e altura desiguais, sempre os mesmos. `null` = o vão por cima do livro. */
export function lombada(x: number, semente: number, z = 0, alto = 13): Rgb | null {
  const passo = 3.1
  const i = Math.floor(x / passo)
  if (naRepeticao(x, passo) < 0.42) return [0x5c, 0x50, 0x46]
  const n = i * 7 + semente * 131
  if (z > alto * (0.68 + 0.32 * sorteado(n + 3))) return null
  return Math.abs(z - alto * 0.5) < 0.7 && sorteado(n + 5) > 0.5 ? [0xd8, 0xce, 0xb4] : embalagem(n)
}

/** Um cilindro ou cúpula de pé: o raio em cada altura vem de `raio(t)`, `t` de 0 (embaixo) a 1. */
export function porTorneado(o: Obra, x: number, y: number, [z0, z1]: Ponto, raio: (t: number) => number, cor: Rgb | MaterialDaPeca, n: number, q: DaFatia = {}): void {
  for (const z of alturas(z0, z1, 1)) {
    const r = Math.max(0.6, raio((z - z0) / (z1 - z0)))
    const naBeira = z >= z1 - 1e-6 || z <= z0 + 1e-6
    // A luz vem da esquerda e de cima: ela é da volta, e não de cada fatia, senão a cúpula sai em degraus.
    const volta: Pincel = (px, py, s) => { const [t, u] = [(px - x) / r, (py - y) / r]; s[3] -= 0.13 * t + 0.09 * u + 0.5 * Math.max(0, Math.abs(t) - 0.74) }
    o.chapa(elipse(x, y, r, r), z, cor, n, { camada: 1, bisel: 0, contorno: naBeira ? 0.3 : 0, pincel: volta, ...q })
  }
}

/** Uma almofada: a caixa macia de cantos redondos, com a costura na beira. */
export function porAlmofada(o: Obra, forma: Forma, z0: number, z1: number, cor: Rgb | MaterialDaPeca, n: number, q: DaFatia = {}): void {
  o.bloco(forma, z0, z1, cor, n, { bisel: 3.4, contorno: 0.3, frente: 0.82, ...q })
}

/** A seringa usada, largada. */
export function porSeringa(o: Obra, x: number, y: number, z: number, ang: number, n: number, camada = 3): void {
  const s = o.em(x, y, ang)
  s.chapa(capsula(3.4, 0, 6.6, 0, 0.35), z, ARAME, n, { camada })
  s.chapa(caixa(-3, -1.1, 3.6, 1.1, 0.5), z + 0.2, [0xd8, 0xe0, 0xe0], n + 1, { camada, pincel: (px, _py, t) => { if (px < -0.4) tinta(t, [0xb8, 0x74, 0x6a]) } })
  s.chapa(uniao(capsula(-6.4, 0, -3, 0, 0.5), capsula(-6.4, -1.3, -6.4, 1.3, 0.5)), z + 0.1, PRETO_DE_PLASTICO, n + 2, { camada })
}
