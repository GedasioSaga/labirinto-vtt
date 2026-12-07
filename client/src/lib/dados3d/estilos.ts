/**
 * DADOS 3D, os três estilos (decisão do Claude em 07/12: A é o padrão, B e C se escolhem na preferência):
 * A papel e carimbo (dado de osso claro), B latão e faixa (dado de metal), C cor do atributo (o dado na cor do
 * atributo testado; sem atributo, a cor sai do nome de quem rola, D-6). Contorno nunca preto puro: o tom escuro
 * da própria cor (docs/design/ESTILO-DO-RPG.md). Porte de dados-3d.html:1031-1049.
 */
import { sementeDoTexto } from './acaso'

export const ESTILOS_DO_DADO = ['A', 'B', 'C'] as const // as const: só congela a lista em tupla literal (o tipo EstiloDoDado sai dela)
export type EstiloDoDado = (typeof ESTILOS_DO_DADO)[number]
export const ESTILO_PADRAO: EstiloDoDado = 'A'

/** O nome curto de cada estilo, para o botão "Dado: Papel" (um lugar só). */
export const NOMES_DOS_ESTILOS: Readonly<Record<EstiloDoDado, string>> = { A: 'Papel', B: 'Latão', C: 'Cor' }

export type Rgb = readonly [number, number, number]

/** A cor de um atributo: a base do dado, o contorno e a tinta do número (tons da própria cor). */
export interface CorDoAtributo {
  base: Rgb
  contorno: string
  tinta: string
}

/** Como a face pega a luz: ambiente, difusa, especular e o expoente do brilho. */
export interface Material {
  base: Rgb
  contorno: string
  tinta: string
  amb: number
  kd: number
  ks: number
  brilho: number
}

/**
 * Oito tons contidos (pastel, nunca neon), um por atributo das peças (lib/batalha/mecanica/pecas.ts).
 * Os quatro primeiros são os do protótipo aprovado; os outros quatro seguem a mesma luz e saturação.
 */
export const PALETA_DO_ATRIBUTO: readonly CorDoAtributo[] = [
  { base: [121, 169, 204], contorno: '#2f5068', tinta: '#0f1d28' }, // azul: Percepção
  { base: [226, 100, 90], contorno: '#7a2a23', tinta: '#2a0d0a' }, // brasa: Força
  { base: [171, 147, 214], contorno: '#4b3778', tinta: '#1e1433' }, // lilás: Espírito
  { base: [127, 180, 138], contorno: '#2b6338', tinta: '#0f2414' }, // verde: Agilidade
  { base: [214, 168, 96], contorno: '#6e4f17', tinta: '#2a1d08' }, // ocre: Resistência
  { base: [104, 180, 176], contorno: '#22605c', tinta: '#0c2422' }, // água: Intuição
  { base: [218, 140, 170], contorno: '#74304f', tinta: '#2a101d' }, // rosa: Carisma
  { base: [146, 156, 178], contorno: '#3c465c', tinta: '#141922' }, // aço: Determinação
]

/** Os atributos das peças com a cor fixa (dois atributos nunca dividem a cor). Chave sem acento e minúscula. */
const COR_FIXA: Readonly<Record<string, number>> = {
  percepcao: 0,
  forca: 1,
  espirito: 2,
  agilidade: 3,
  resistencia: 4,
  intuicao: 5,
  carisma: 6,
  determinacao: 7,
}

const chaveDoNome = (nome: string): string =>
  nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()

/** A cor de um atributo (ou de um nome de personagem): fixa para os 8 atributos, por hash estável no resto. */
export function corDoAtributo(nome: string): CorDoAtributo {
  const chave = chaveDoNome(nome)
  const fixa = COR_FIXA[chave]
  if (fixa !== undefined) return PALETA_DO_ATRIBUTO[fixa]
  return PALETA_DO_ATRIBUTO[sementeDoTexto(chave) % PALETA_DO_ATRIBUTO.length]
}

/** O material do dado no estilo; `cor` só vale no C. */
export function materialDe(estilo: EstiloDoDado, cor: CorDoAtributo): Material {
  if (estilo === 'B') return { base: [224, 164, 74], contorno: '#6e4a0e', tinta: '#24180a', amb: 0.42, kd: 0.6, ks: 0.5, brilho: 38 }
  if (estilo === 'C') return { base: cor.base, contorno: cor.contorno, tinta: cor.tinta, amb: 0.46, kd: 0.6, ks: 0.2, brilho: 26 }
  return { base: [236, 234, 228], contorno: '#6b6555', tinta: '#1d1a14', amb: 0.46, kd: 0.58, ks: 0.16, brilho: 26 }
}

/** Valor torto (preferência antiga, texto qualquer) vira o padrão. */
export function lerEstiloDoDado(valor: unknown): EstiloDoDado {
  return ESTILOS_DO_DADO.find((e) => e === valor) ?? ESTILO_PADRAO
}
