/**
 * AJUDANTE DA FAMÍLIA "APARELHOS" (lote M9 da Cidade viva, 28/12/2026): o que os aparelhos eletrônicos dividem. O principal é a
 * TELA (`porTela`): um painel em pé, deitado para trás o bastante para se VER o que ela mostra também de cima; na 3/4 ela aparece
 * inteira. O que a tela mostra são só blocos e linhas: nenhuma palavra, nenhum logotipo, nenhum rosto.
 *
 * Tudo é desenhado em fatias (`pilhaDeFatias.ts`), como os veículos. As medidas são em px do protótipo antes da escala `k`.
 * A tela acesa não pega a luz da cena (`s[4]`); a apagada tem só o reflexo da janela.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { GRAFITE, PAPEL_BRANCO, TINTA_AZULADA } from './apoioDaDelegacia'
import { lisa } from './apoioDasReferencias'
import { bloco } from './apoioDosBlocos'
import type { ContextoDoMovel } from './contexto'
import { caixa, capsula, elipse, type Forma, type Ponto } from './formas'
import { contato, type Cena, type Textura } from './motor'
import { alturas, novoFatiador, sombraNoAr, type Fatiador } from './pilhaDeFatias'

export const PLASTICO_ESCURO: Rgb = [0x4a, 0x4c, 0x4e]
/** A moldura das telas: um tom acima do vidro apagado, senão a tela desligada vira uma chapa preta. */
export const MOLDURA: Rgb = [0x62, 0x66, 0x6a]
export const PLASTICO_CLARO: Rgb = [0xce, 0xca, 0xbe]
export const ALUMINIO: Rgb = [0xb2, 0xb6, 0xb8]
const TELA_APAGADA: Rgb = [0x3e, 0x44, 0x4a]
export const VERDE_LED: Rgb = [0x8e, 0xd0, 0x8a]
export const AMBAR_LED: Rgb = [0xe2, 0xb0, 0x62]
export const VERMELHO_LED: Rgb = [0xd8, 0x74, 0x62]

/** O que a tela mostra no ponto `u` (esquerda para a direita) e `v` (de baixo para cima), de 0 a 1. */
export type Conteudo = (u: number, v: number, s: Float32Array) => void

const cor = (s: Float32Array, [r, g, b]: Rgb, aceso = 0.85): void => {
  s[0] = r
  s[1] = g
  s[2] = b
  s[4] = aceso
}
const dentro = (v: number, a: number, b: number): boolean => v >= a && v <= b

/** Apagada: o vidro escuro com o reflexo da janela, em duas faixas de viés. */
export const telaApagada: Conteudo = (u, v, s) => {
  cor(s, TELA_APAGADA, 0)
  const vies = u + v * 0.35
  if (dentro(vies, 0.62, 0.78) || dentro(vies, 0.84, 0.88)) s[3] += 0.12
}

const BARRAS: readonly Rgb[] = [[0xc6, 0xc6, 0xc2], [0xc6, 0xbe, 0x6e], [0x72, 0xb8, 0xb8], [0x78, 0xb4, 0x74], [0xb4, 0x78, 0xb0], [0xbe, 0x6a, 0x5e], [0x5e, 0x70, 0xac]]
/** Sem sinal: as barras de cor, com a faixa escura embaixo. */
export const semSinal: Conteudo = (u, v, s) => {
  if (v < 0.24) cor(s, u < 0.3 || u > 0.72 ? [0x4a, 0x50, 0x5c] : [0x9a, 0x9e, 0xa0])
  else cor(s, BARRAS[Math.min(6, Math.floor(u * 7))] ?? [0xc6, 0xc6, 0xc2])
}

/** O jornal: o cenário azul, um vulto sem rosto na bancada, a tarja embaixo e o quadro com o gráfico ao lado. */
export const jornal: Conteudo = (u, v, s) => {
  cor(s, v > 0.62 ? [0x7e, 0xa2, 0xc4] : [0x68, 0x8c, 0xb2])
  if (Math.hypot((u - 0.3) * 1.75, v - 0.66) < 0.14 || (Math.abs(u - 0.3) < 0.15 + (0.52 - v) * 0.16 && dentro(v, 0.2, 0.53))) cor(s, [0x46, 0x52, 0x66])
  if (dentro(u, 0.56, 0.93) && dentro(v, 0.42, 0.88)) {
    cor(s, [0xd4, 0xdc, 0xdc])
    const barra = Math.floor((u - 0.59) / 0.08)
    if (barra >= 0 && barra < 4 && ((u - 0.59) / 0.08) % 1 < 0.68 && dentro(v, 0.47, 0.55 + ([0.06, 0.14, 0.1, 0.26][barra] ?? 0))) cor(s, [0xb8, 0x74, 0x5e])
  }
  if (v < 0.24) cor(s, u < 0.16 ? [0xc0, 0x6c, 0x58] : [0xe0, 0xdc, 0xce])
  if (dentro(u, 0.21, 0.86) && (dentro(v, 0.15, 0.185) || (u < 0.66 && dentro(v, 0.06, 0.095)))) cor(s, [0x6e, 0x76, 0x84])
}

/** A mesa de trabalho do computador: o fundo, duas janelas com linhas, a barra embaixo. */
export const janelas: Conteudo = (u, v, s) => {
  cor(s, v > 0.5 ? [0x78, 0xa0, 0xac] : [0x6a, 0x92, 0xa4])
  if (v < 0.09) cor(s, dentro(u, 0.03, 0.09) || dentro(u, 0.13, 0.19) || dentro(u, 0.23, 0.29) ? [0xd8, 0xd2, 0xbe] : [0x4a, 0x5a, 0x6c])
  if (dentro(u, 0.08, 0.58) && dentro(v, 0.2, 0.9)) {
    cor(s, v > 0.8 ? [0x5a, 0x78, 0x9e] : [0xe2, 0xe2, 0xda])
    const linha = Math.floor((v - 0.24) / 0.11)
    if (v < 0.78 && ((v - 0.24) / 0.11) % 1 < 0.42 && linha >= 0 && dentro(u, 0.12, 0.54 - ((linha * 7) % 5) * 0.05)) cor(s, [0x8c, 0x94, 0x9e])
  }
  if (dentro(u, 0.64, 0.95) && dentro(v, 0.36, 0.82)) {
    cor(s, v > 0.74 ? [0xa8, 0x72, 0x5e] : [0xe6, 0xdc, 0xc6])
    if (dentro(u, 0.68, 0.91) && dentro(v, 0.42, 0.68)) cor(s, v < 0.5 + Math.abs(u - 0.8) * 0.8 ? [0x86, 0xa0, 0x80] : [0xa8, 0xc0, 0xce])
  }
}

/** Fora do ar: a tela escura com o aviso, um bloco âmbar e duas linhas. */
export const foraDoAr: Conteudo = (u, v, s) => {
  cor(s, [0x46, 0x4c, 0x5a], 0.5)
  if (Math.abs(u - 0.5) < (0.86 - v) * 0.42 && dentro(v, 0.46, 0.86)) cor(s, [0xe2, 0xb0, 0x62])
  if (dentro(u, 0.475, 0.525) && (dentro(v, 0.58, 0.74) || dentro(v, 0.5, 0.545))) cor(s, [0x5a, 0x50, 0x46])
  if ((dentro(v, 0.27, 0.34) && dentro(u, 0.16, 0.84)) || (dentro(v, 0.14, 0.2) && dentro(u, 0.28, 0.72))) cor(s, [0xb6, 0xba, 0xc0])
}

/** O menu do caixa: o cabeçalho e os botões dos dois lados. */
export const menuDoCaixa: Conteudo = (u, v, s) => {
  cor(s, [0x7c, 0xa8, 0xc0])
  if (v > 0.8) cor(s, [0x4e, 0x6e, 0x96])
  const linha = ((v - 0.08) / 0.24) % 1
  if (dentro(v, 0.08, 0.78) && linha < 0.66 && (dentro(u, 0.06, 0.42) || dentro(u, 0.58, 0.94))) cor(s, [0xe2, 0xe2, 0xd6])
}

/** Uma câmera de vigia: o corredor, a rua, a porta ou o pátio, em cinza esverdeado, com o risco da hora no canto. */
export function daCamera(qual: number): Conteudo {
  return (u, v, s) => {
    const cena = qual % 4
    cor(s, [0x86, 0x98, 0x92])
    if (cena === 0) {
      // O corredor em perspectiva, com a porta no fundo.
      const fundo = Math.max(Math.abs(u - 0.5) * 1.1, Math.abs(v - 0.56) * 1.3)
      cor(s, fundo < 0.15 ? [0x5a, 0x6a, 0x68] : v < 0.56 - Math.abs(u - 0.5) * 0.8 ? [0xa6, 0xb4, 0xaa] : [0x78, 0x8a, 0x86])
    } else if (cena === 1) {
      // A rua com um carro.
      cor(s, dentro(v, 0.24, 0.66) ? [0x6c, 0x78, 0x78] : [0xa2, 0xb0, 0xa4])
      if (dentro(v, 0.43, 0.47) && (u * 6) % 1 < 0.55) cor(s, [0xc6, 0xcc, 0xc0])
      if (dentro(u, 0.42, 0.72) && dentro(v, 0.28, 0.41)) cor(s, [0xcc, 0xd2, 0xc6])
    } else if (cena === 2) {
      // A porta, com um vulto parado.
      if (dentro(u, 0.54, 0.8) && dentro(v, 0.14, 0.82)) cor(s, [0x5c, 0x6a, 0x68])
      if (v < 0.14) cor(s, [0x6e, 0x7c, 0x78])
      if (Math.hypot((u - 0.32) * 1.5, v - 0.64) < 0.09 || (Math.abs(u - 0.32) < 0.085 && dentro(v, 0.14, 0.55))) cor(s, [0x46, 0x50, 0x52])
    } else {
      // O pátio com as vagas.
      if ((u * 5) % 1 < 0.1 && v < 0.7) cor(s, [0xbe, 0xc8, 0xbc])
      if (v > 0.7) cor(s, [0x62, 0x72, 0x72])
    }
    if (dentro(u, 0.06, 0.34) && dentro(v, 0.88, 0.94)) cor(s, [0xd2, 0xd8, 0xcc])
  }
}

/** Uma folha em branco, ou com linhas, no lugar da tela: o papel em pé na bandeja da impressora. */
export const papelEmPe: Conteudo = (_u, _v, s) => cor(s, PAPEL_BRANCO, 0)

export interface Tela {
  readonly x0: number
  readonly x1: number
  /** A beira de baixo da tela, na altura `z0`, e quanto ela deita para trás até `z1`. */
  readonly y: number
  readonly z0: number
  readonly z1: number
  readonly recuo: number
  readonly espessura: number
  readonly moldura: number
  readonly corpo: Rgb
  readonly mostra: Conteudo
  /** O queixo: a moldura de baixo, quando é mais larga que as outras. */
  readonly queixo?: number
  readonly semente: number
}

/** O painel em pé, com a moldura e o que ele mostra. */
export function porTela(f: Fatiador, t: Tela, k: number): void {
  const { moldura: m, queixo = m, recuo } = t
  const alto = t.z1 - t.z0
  const passo = 1
  // O tanto de cada fatia que se vê de cima; na 3/4 a mesma faixa aparece mais alta e a conta para no passo dela.
  const visivel = (recuo * passo) / alto
  // Mais fina que isto, a fatia deixaria ver o chão por trás na 3/4.
  const grossa = Math.max(t.espessura, visivel + 1.5 * passo)
  for (const z of alturas(t.z0 * k, t.z1 * k, passo * k)) {
    const alturaDaqui = z / k - t.z0
    const frente = t.y - (recuo * alturaDaqui) / alto
    const topo = z >= t.z1 * k - 1e-6
    const tex: Textura = (_u, _v, x, y, _p, s) => {
      const [px, paraTras] = [x / k, frente - y / k]
      if (topo || paraTras > visivel + 1.6) return
      const h = alturaDaqui + (Math.min(paraTras, visivel) / Math.max(visivel, 1e-6)) * passo
      const [u, v] = [(px - t.x0 - m) / (t.x1 - t.x0 - 2 * m), (h - queixo) / (alto - queixo - m)]
      if (u < 0 || u > 1 || v < 0 || v > 1) return
      s[3] = 0
      t.mostra(u, v, s)
    }
    f.fatia(1, z, caixa(t.x0 * k, (frente - grossa) * k, t.x1 * k, frente * k, 0.5 * k), { classe: 'liso', rgb: t.corpo }, topo ? { tabua: 0, bisel: 0.5 * k, contorno: 0.3, semente: t.semente } : lisa(0.96, tex, t.semente + 1))
  }
}

/** O teclado: a chapa e as fileiras de teclas, com a barra de espaço. */
export function porTeclado(f: Fatiador, [x0, y0, x1, y1]: readonly [number, number, number, number], z: number, k: number, chapa: Rgb, tecla: Rgb, semente: number): void {
  const teclas: Textura = (_u, _v, x, y, _p, s) => {
    const [px, py] = [x / k - x0 - 1, y / k - y0 - 0.9]
    const [w, h] = [x1 - x0 - 2, y1 - y0 - 1.8]
    if (px < 0 || py < 0 || px > w || py > h) return
    const fileira = Math.floor((py / h) * 4)
    const vaoY = ((py / h) * 4) % 1 > 0.78
    const passoX = 2.3
    const espaco = fileira === 3 && px > w * 0.26 && px < w * 0.68
    if (vaoY || (!espaco && ((px + fileira * 0.6) / passoX) % 1 > 0.78)) return
    s[0] = tecla[0]
    s[1] = tecla[1]
    s[2] = tecla[2]
    s[3] += 0.05
  }
  bloco(f, caixa(x0 * k, y0 * k, x1 * k, y1 * k, 1 * k), z * k, (z + 1.8) * k, chapa, k, semente, teclas)
}

/** O mouse, com o risco dos dois botões. */
export function porMouse(f: Fatiador, x: number, y: number, k: number, corpo: Rgb, semente: number): void {
  bloco(f, elipse(x * k, y * k, 2.3 * k, 3.4 * k), 0.4 * k, 2.6 * k, corpo, k, semente, (_u, _v, px, py, _p, s) => {
    if (Math.abs(px / k - x) < 0.35 && py / k < y - 0.4) s[3] -= 0.22
  })
}

/** Uma luzinha do painel: apagada não brilha. */
export function porLed(f: Fatiador, x: number, y: number, z: number, raio: number, rgb: Rgb, aceso: boolean, k: number, semente: number): void {
  f.fatia(2, z * k, elipse(x * k, y * k, raio * k, raio * k), { classe: 'liso', rgb: aceso ? rgb : GRAFITE }, { tabua: 0, bisel: 0, contorno: 0.16, textura: aceso ? (_u, _v, _x, _y, _p, s) => { s[4] = 0.9 } : undefined, semente })
}

/** Uma folha solta em fatia: branca, com `linhas` escritas. */
export function folhaNaPilha(f: Fatiador, [x0, y0, x1, y1]: readonly [number, number, number, number], z: number, linhas: number, k: number, semente: number): void {
  const passo = (y1 - y0 - 1.6) / Math.max(1, linhas)
  bloco(f, caixa(x0 * k, y0 * k, x1 * k, y1 * k, 0.2 * k), z * k, (z + 0.6) * k, PAPEL_BRANCO, k, semente, (_u, _v, x, y, _p, s) => {
    const [px, py] = [x / k - x0, y / k - y0 - 1]
    if (linhas === 0 || py < 0 || px < 1.2 || (py / passo) % 1 > 0.42) return
    const fim = x1 - x0 - 1.2 - ((Math.floor(py / passo) * 5) % 4) * 1.4
    if (px < fim && py < linhas * passo) [s[0], s[1], s[2]] = TINTA_AZULADA
  })
}

/** Um fio solto pelo chão ou pelo tampo. */
export function porFio(f: Fatiador, pontos: readonly Ponto[], k: number, semente: number, z = 0.4, rgb: Rgb = PLASTICO_ESCURO): void {
  for (const [i, b] of pontos.slice(1).entries()) {
    const a = pontos[i] ?? b
    f.fatia(1, z * k, capsula(a[0] * k, a[1] * k, b[0] * k, b[1] * k, 0.55 * k), { classe: 'liso', rgb }, { tabua: 0, bisel: 0.3 * k, contorno: 0.2, semente })
  }
}

/**
 * Abre a pilha na escala que cabe na pegada `[mw, mh]` (meia pegada, em px), desenha e põe a sombra de `corpo`: o contato no
 * tampo e a sombra que cai de `alto`. O preto de perto é neutro: em cima de madeira ele não vira marrom.
 */
export function noAparelho(c: ContextoDoMovel, cena: Cena, [mw, mh]: Ponto, corpo: (k: number) => Forma, alto: number, desenhar: (f: Fatiador, k: number) => void): void {
  const k = Math.min(c.hw / mw, c.hh / mh)
  cena.corDoPiso = ESCURO_NEUTRO
  const f = novoFatiador(c.peca, cena, c.giro)
  desenhar(f, k)
  f.fechar()
  const pe = corpo(k)
  cena.sombras.push(sombraNoAr(pe, alto * k, f.q, 0.22, 2.4), contato(pe, 0.32))
}
