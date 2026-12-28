/**
 * AJUDANTE DA FAMÍLIA "DELEGACIA" (lote M1 da Cidade viva, 28/12/2026): o que as doze peças do escritório e da delegacia
 * dividem. As cores de hoje (aço pintado, laminado, plástico), as coisas que se repetem de mesa em mesa (a folha, a pasta, o
 * telefone, a caixa de arquivo, as algemas) e a FRENTE que só a 3/4 mostra (`naFrente`).
 *
 * O preto de perto é o cinza escuro da perícia (`ESCURO_NEUTRO`), pelo mesmo motivo de lá. Nada tem letra que se leia: o que
 * se vê é a linha escrita. Medidas e referências em `docs/planos/cidade-viva/lote-M1/LISTA.md`.
 */
import type { Rgb } from '../../ruido'
import { PRETO_FOSCO } from './apoioDaPericia'
import { levada, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { escrita, liso, noLugar, noTamanho, tingir, traco, type Risco } from './apoioDosLivrosEPapeis'
import { G, type ContextoDoMovel } from './contexto'
import { anel, cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type Projecao } from './motor'

export const PAPEL_BRANCO: Rgb = [0xe4, 0xe0, 0xd4]
export const TINTA_AZULADA: Rgb = [0x66, 0x6e, 0x7c]
export const PASTA_PARDA: Rgb = [0xc4, 0xa6, 0x76]
export const PASTA_AZUL: Rgb = [0x72, 0x8c, 0xa4]
export const PASTA_VERDE: Rgb = [0x7e, 0x96, 0x7c]
export const PASTA_VERMELHA: Rgb = [0xa8, 0x66, 0x5a]
export const PAPELAO: Rgb = [0xb4, 0x94, 0x6e]
export const CINZA_CLARO: Rgb = [0xbe, 0xc0, 0xbc]
export const CINZA_MEDIO: Rgb = [0x8a, 0x8e, 0x90]
export const GRAFITE: Rgb = [0x5e, 0x62, 0x66]
export const VERDE_ACESO: Rgb = [0x94, 0xc8, 0x92]
export const CROMADO: MaterialDaPeca = { classe: 'metal', rgb: [0xb2, 0xb6, 0xb8] }

/** A peça que não ganha tábua, chanfro nem contorno: o que é rente a outra. */
export const RENTE = { tabua: 0, bisel: 0, contorno: 0 } as const
/** A sombra do que está pousado num tampo: a folha, a coisa baixa e a coisa alta. */
export const SOB_A_FOLHA: Projecao = { dist: 0.5, forca: 0.26, suave: 0.6 }
export const SOB_A_COISA: Projecao = { dist: 1.3, forca: 0.36, suave: 1 }
export const SOB_O_ALTO: Projecao = { dist: 2.8, forca: 0.36, suave: 1.6 }

/**
 * Desenha com as coisas no tamanho de partida (as pastas e o telefone não esticam) e o corpo na meia pegada `a` por `b` que
 * sobra: a mesa esticada só no comprimento fica comprida, e a maior nos dois lados cresce por igual.
 */
export function naMedida(c: ContextoDoMovel, cena: Cena, [w0, h0]: Ponto, desenhar: (cena: Cena, a: number, b: number) => void): void {
  const k = Math.min(c.w / w0, c.h / h0)
  noTamanho({ ...c, w: k, h: k }, cena, [1, 1], (daqui) => desenhar(daqui, c.hw / k, c.hh / k))
}

/** O tampo solto no ar, com os pés que tocam o chão: é o que a 3/4 levanta. */
export function sobreOsPes(cena: Cena, tampo: Forma, altura: number, pes: readonly Forma[]): void {
  cena.sombras.push({ forma: tampo, z: altura, solta: true })
  // Um nada mais baixos que o tampo: o que está em cima deles é do tampo, e a frente do pé guarda a cor do pé.
  for (const pe of pes) cena.sombras.push(contato(pe, 0.3), { forma: pe, z: altura - 0.5 })
}

/** O corpo que vai do chão ao alto: o gaveteiro, o armário, o balcão. */
export function corpoInteiro(cena: Cena, corpo: Forma, altura: number): void {
  cena.sombras.push(contato(corpo, 0.32), { forma: corpo, z: altura })
}

/**
 * UMA PEÇA DA FRENTE, que de cima é só um fio na beira: a 3/4 a pinta na altura `z`. `y` é a beira da frente do corpo e `saida`,
 * quanto ela desponta.
 */
export function naFrente(c: ContextoDoMovel, cena: Cena, [x0, x1]: Ponto, y: number, saida: number, z: number, mat: MaterialDaPeca, semente: number): void {
  const forma = caixa(x0, y, x1, y + saida, Math.min(0.5, saida / 2))
  cena.sombras.push({ forma, z, solta: true, forca: 0 })
  cena.partes.push(c.peca(forma, mat, { tabua: 0, bisel: 0.3, contorno: 0.22, semente }))
}

// ---------- o papel ----------

export interface Folha extends Lugar {
  readonly a: number
  readonly b: number
  readonly sem: number
  /** Quantas linhas escritas; 0 = em branco. */
  readonly linhas?: number
  readonly cor?: Rgb
}

/** A folha de hoje, com a escrita partida em palavras. */
export function porFolha(c: ContextoDoMovel, cena: Cena, f: Folha): void {
  const { a, b, sem, linhas = 0 } = f
  const passo = (2 * b - 2.4) / Math.max(1, linhas)
  porNoLugar(c, cena, f)(caixa(-a, -b, a, b, 0.25), liso(f.cor ?? PAPEL_BRANCO), {
    tabua: 0, bisel: 0.25, contorno: 0.18, semente: sem, projeta: SOB_A_FOLHA,
    ...(linhas === 0 ? {} : { textura: noLugar(f, escrita({ x0: -a + 1, x1: a - 1, y0: -b + 1.4, linhas, passo, m: 0.34, cor: TINTA_AZULADA, forca: 0.6, sem })) }),
  })
}

/** A pasta de cartolina com a aba, fechada, e a beira do papel que ela guarda. */
export function porPasta(c: ContextoDoMovel, cena: Cena, q: Lugar & { readonly a: number; readonly b: number; readonly cor: Rgb; readonly sem: number }): void {
  const { a, b, cor, sem } = q
  const por = porNoLugar(c, cena, q)
  por(uniao(caixa(-a, -b, a, b, 0.5), caixa(-a + 1, -b - 1.3, -a + a * 0.8, -b + 1, 0.5)), liso(cor), { tabua: 0, bisel: 0.4, contorno: 0.26, luz: -0.1, semente: sem, projeta: SOB_A_COISA })
  por(caixa(-a + 0.5, -b + 0.1, a - 0.4, b - 0.7, 0.2), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.1, semente: sem + 1 })
  por(caixa(-a, -b + 0.8, a, b, 0.5), liso(cor), { tabua: 0, bisel: 0.4, contorno: 0.2, semente: sem + 2 })
  por(caixa(-a + 1.4, -b + 2.2, -a + 1.4 + a * 0.7, -b + 4, 0.2), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.1, alfa: 0.85, semente: sem + 3 })
}

/** A caixa de arquivo de papelão: a tampa com a beira, a alça furada e a etiqueta em branco com um risco. */
export function porCaixaDeArquivo(c: ContextoDoMovel, cena: Cena, q: Lugar & { readonly a: number; readonly b: number; readonly sem: number; readonly cor?: Rgb }): void {
  const { a, b, sem } = q
  const por = porNoLugar(c, cena, q)
  por(caixa(-a, -b, a, b, 0.7), liso(q.cor ?? PAPELAO), { tabua: 0, bisel: 0.9, contorno: 0.28, semente: sem, projeta: SOB_A_COISA })
  por(menos(caixa(-a + 0.9, -b + 0.9, a - 0.9, b - 0.9, 0.4), caixa(-a + 1.4, -b + 1.4, a - 1.4, b - 1.4, 0.3)), liso(GRAFITE), { ...RENTE, alfa: 0.22, semente: sem + 1 })
  por(caixa(-a * 0.55, -b * 0.42, a * 0.55, b * 0.42, 0.3), liso(PAPEL_BRANCO), { ...RENTE, contorno: 0.14, semente: sem + 2 })
  por(capsula(-a * 0.34, 0, a * 0.3, 0, 0.32), liso(TINTA_AZULADA), { ...RENTE, alfa: 0.7, semente: sem + 3 })
}

// ---------- o que fica em cima da mesa ----------

/** O telefone de mesa: o gancho à esquerda, o visor, o teclado e o fio enrolado. */
export function porTelefone(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  por(cadeia(Array.from({ length: 15 }, (_, i): Ponto => [-5.4 - Math.sin(i * 1.9) * 0.9 - i * 0.05, -3.4 + i * 0.86]), 0.36), liso(PRETO_FOSCO), { ...RENTE, contorno: 0.1, semente: 40, projeta: SOB_A_FOLHA })
  por(poligono([[-5, -5.2], [5.6, -5.2], [6.2, 5.6], [-5.6, 5.6]]), liso(GRAFITE), { tabua: 0, bisel: 0.9, contorno: 0.28, semente: 41, projeta: SOB_A_COISA })
  por(caixa(-0.5, -4, 4.6, -1.9, 0.3), liso([0xa6, 0xb4, 0xa4]), { ...RENTE, contorno: 0.2, semente: 42 })
  for (let i = 0; i < 12; i += 1) {
    const x = -0.1 + (i % 3) * 1.8
    const y = -1 + Math.floor(i / 3) * 1.55
    por(caixa(x, y, x + 1.2, y + 1, 0.25), liso(CINZA_CLARO), { ...RENTE, contorno: 0.1, semente: 43 })
  }
  por([capsula(-3.2, -3.6, -3.2, 4, 1.1), elipse(-3.2, -3.7, 1.75, 1.6), elipse(-3.2, 4.1, 1.75, 1.6)].reduce(uniao), liso(PRETO_FOSCO), { tabua: 0, bisel: 1, contorno: 0.24, luz: 0.06, semente: 44, projeta: SOB_A_COISA })
}

/** A luminária de mesa vista do alto: a base, o braço de duas partes e a cúpula. `alcance` = da base à cúpula. */
export function porLuminaria(c: ContextoDoMovel, cena: Cena, lugar: Lugar, alcance: Ponto, cor: Rgb): void {
  const por = porNoLugar(c, cena, lugar)
  const [x, y] = alcance
  const cotovelo: Ponto = [x * 0.35 - y * 0.35, y * 0.35 + x * 0.12]
  por(elipse(0, 0, 3.6, 3.6), liso(GRAFITE), { tabua: 0, bisel: 1.1, contorno: 0.26, semente: 50, projeta: SOB_A_FOLHA })
  por(cadeia([[0, 0], cotovelo, [x, y]], 0.62), CROMADO, { tabua: 0, bisel: 0.5, contorno: 0.24, semente: 51, projeta: SOB_O_ALTO })
  por(elipse(cotovelo[0], cotovelo[1], 1.1, 1.1), liso(GRAFITE), { tabua: 0, bisel: 0.5, contorno: 0.2, semente: 52 })
  por(elipse(x, y, 5.2, 5), liso(cor), { tabua: 0, bisel: 2.6, contorno: 0.26, semente: 53, projeta: SOB_O_ALTO })
  por(elipse(x, y, 1.6, 1.5), liso(cor), { tabua: 0, bisel: 0.7, contorno: 0.22, luz: 0.08, semente: 54 })
}

/** A caneca: com café, ou com as canetas em pé. */
export function porCaneca(c: ContextoDoMovel, cena: Cena, lugar: Lugar, cor: Rgb, canetas = false): void {
  const por = porNoLugar(c, cena, lugar)
  if (!canetas) por(anel(2.7, 0, 1.6, 1.4, 0.8, 0.6), liso(cor), { tabua: 0, bisel: 0.4, contorno: 0.22, semente: 60 })
  por(elipse(0, 0, 2.5, 2.5), liso(cor), { tabua: 0, bisel: 0.8, contorno: 0.26, semente: 61, projeta: SOB_A_COISA })
  por(elipse(0, 0, 1.75, 1.75), liso(canetas ? GRAFITE : [0x72, 0x54, 0x42]), { ...RENTE, contorno: 0.2, semente: 62 })
  if (!canetas) return
  for (const [x, y, tinta] of [[-2.6, -2.9, PASTA_AZUL], [0.5, -3.7, PASTA_VERMELHA], [2.9, -2.2, PASTA_PARDA]] as const) {
    por(capsula(x * 0.12, y * 0.1, x, y, 0.5), liso(tinta), { tabua: 0, bisel: 0.3, contorno: 0.22, semente: 63, projeta: SOB_A_FOLHA })
  }
}

/** A caneta largada. */
export function porCaneta(c: ContextoDoMovel, cena: Cena, lugar: Lugar, cor: Rgb): void {
  const por = porNoLugar(c, cena, lugar)
  por(capsula(-2.6, 0, 2.8, 0, 0.5), liso(cor), { tabua: 0, bisel: 0.3, contorno: 0.24, semente: 65, projeta: SOB_A_FOLHA })
  por(capsula(2.4, 0, 3.6, 0, 0.26), liso(PRETO_FOSCO), { ...RENTE, semente: 66 })
}

/** O par de algemas: as duas argolas de aço e os três elos. */
export function porAlgemas(c: ContextoDoMovel, cena: Cena, lugar: Lugar): void {
  const por = porNoLugar(c, cena, lugar)
  const aco = { tabua: 0, bisel: 0.45, contorno: 0.34, metal: 0.6, projeta: SOB_A_COISA } as const
  for (let i = 0; i < 3; i += 1) por(anel(-1.3 + i * 1.3, 0.2 * (i % 2 === 0 ? 1 : -1), 1, 0.62, 0.5, 0.2), CROMADO, { ...aco, semente: 70 + i })
  for (const lado of [-1, 1]) {
    por(anel(lado * 4.9, lado * 0.5, 2.9, 2.7, 2, 1.8), CROMADO, { ...aco, tom: 0.9, semente: 74 + lado })
    por(caixa(lado * 2.9 - 1, lado * 0.4 - 1.2, lado * 2.9 + 1, lado * 0.4 + 1.2, 0.4), CROMADO, { ...aco, semente: 77 + lado })
  }
}

// ---------- as peças de frente (os dois quadros) ----------

const NA_PAREDE: MaterialDaPeca = { classe: 'liso', rgb: [0x1c, 0x19, 0x18] }

/** A sombra de uma peça que fica `longe` px à frente da parede, pintada como peça: nenhuma tem altura. */
export function sombraNaParede(c: ContextoDoMovel, cena: Cena, forma: Forma, longe: number, forca = 0.36): void {
  cena.partes.push(c.peca(levada(forma, { x: longe, y: longe * 1.1, ang: 0 }), NA_PAREDE, { ...RENTE, alfa: forca, suave: 1 + longe * 0.4, semente: 99 }))
}

/** Uma foto: a beira branca e, dentro, uma silhueta sem rosto, uma casa, um carro ou uma porta. */
export type MotivoDaFoto = 'pessoa' | 'pessoaDeLado' | 'casa' | 'carro'
const FUNDO_DA_FOTO: Readonly<Record<MotivoDaFoto, Rgb>> = { pessoa: [0xa2, 0xaa, 0xac], pessoaDeLado: [0xb0, 0xa8, 0x98], casa: [0x9c, 0xb0, 0xba], carro: [0xa8, 0xa8, 0xa2] }
const SILHUETA: Rgb = [0x5a, 0x5c, 0x62]

export function porFoto(c: ContextoDoMovel, cena: Cena, q: Lugar & { readonly a: number; readonly b: number; readonly motivo: MotivoDaFoto; readonly sem: number }): void {
  const { a, b, motivo, sem } = q
  const por = porNoLugar(c, cena, q)
  por(caixa(-a, -b, a, b, 0.25), liso(PAPEL_BRANCO), { tabua: 0, bisel: 0.25, contorno: 0.2, semente: sem, projeta: SOB_A_FOLHA })
  const [m, n] = [a - 0.8, b - 0.8]
  por(caixa(-m, -n, m, n - 0.7, 0.1), liso(FUNDO_DA_FOTO[motivo]), { ...RENTE, contorno: 0.1, semente: sem + 1 })
  const base = n - 0.7
  const silhueta = desenhoDaSilhueta(motivo, m, base)
  por({ b: [-m, -n, m, base], d: (x, y) => Math.max(silhueta.d(x, y), Math.abs(x) - m, y - base) }, liso(motivo === 'carro' ? [0x8e, 0x62, 0x5a] : motivo === 'casa' ? [0x86, 0x74, 0x66] : SILHUETA), { ...RENTE, semente: sem + 2 })
}

function desenhoDaSilhueta(motivo: MotivoDaFoto, m: number, base: number): Forma {
  if (motivo === 'casa') return poligono([[-m * 0.7, base], [-m * 0.7, -base * 0.05], [0, -base * 0.75], [m * 0.7, -base * 0.05], [m * 0.7, base]])
  if (motivo === 'carro') return [caixa(-m * 0.82, base * 0.1, m * 0.82, base * 0.62, 0.8), poligono([[-m * 0.5, base * 0.2], [-m * 0.3, -base * 0.36], [m * 0.36, -base * 0.36], [m * 0.58, base * 0.2]]), elipse(-m * 0.46, base * 0.62, m * 0.17, m * 0.17), elipse(m * 0.46, base * 0.62, m * 0.17, m * 0.17)].reduce(uniao)
  const x = motivo === 'pessoaDeLado' ? m * 0.12 : 0
  return uniao(elipse(x, -base * 0.22, m * 0.36, base * 0.4), elipse(0, base * 1.02, m * 0.78, base * 0.62))
}

/** O alfinete: a cabeça redonda e o brilho. */
export function porAlfinete(c: ContextoDoMovel, cena: Cena, x: number, y: number, cor: Rgb): void {
  const por = porNoLugar(c, cena, { x, y, ang: 0 })
  por(elipse(0, 0, 1.05, 1.05), liso(cor), { tabua: 0, bisel: 0.6, contorno: 0.3, semente: 80, projeta: { dist: 0.9, forca: 0.45, suave: 0.6 } })
}

/** As beiras que se riscam numa superfície (o rejunte, a junta da chapa): linhas retas no referencial da peça. */
export function linhasRetas(linhas: readonly (readonly [x0: number, y0: number, x1: number, y1: number])[], m: number, cor: Rgb, forca: number): Risco {
  return (px, py, s, escala) => {
    for (const [x0, y0, x1, y1] of linhas) {
      const deitada = y0 === y1
      const [ao, de, ate, longe] = deitada ? [px, x0, x1, py - y0] : [py, y0, y1, px - x0]
      if (ao < de || ao > ate) continue
      tingir(s, cor, traco(longe, m, escala) * forca)
    }
  }
}

/** Alturas do lote, em px do protótipo (a mesma conta do armário de ferro: 1,8 m = 1,2 casa). */
export const ALTURA_DA_MESA = 0.5 * G
export const ALTURA_DO_GAVETEIRO = 0.85 * G
export const ALTURA_DO_BALCAO = 0.68 * G
export const ALTURA_DO_ARMARIO = 1.2 * G

export type { Por }
