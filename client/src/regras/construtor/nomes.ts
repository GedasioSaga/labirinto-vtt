/**
 * OS NOMES QUE O MESTRE ESCREVEU: o bairro, a rua, a praça e a plantação, cada um com os pontos por onde se espalha. O nome nunca nasce
 * sozinho; e só vai à jogadora o que ele marcou como conhecido dela, no pedaço que ela já viu (`lib/nevoa/nomesParaJogador.ts`). Puro.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, type Ponto } from '../cidade/contas'
import { contornoDoBairro, linhaDaRua, temForma } from './lugares'
import type { ConstrutorNoMapa } from './tiposDoArquivo'

export interface LugarComNome {
  readonly nome: string
  readonly conhecida: boolean
  /** Em casas da grade da cidade. */
  readonly pontos: readonly Ponto[]
}

/** Quantos pontos de lado uma forma ganha, e de quantas em quantas casas anda uma rua. */
const [DE_LADO, NA_RUA, MENOR_PASSO] = [9, 4, 1.5]
const MAIS_CASAS = 60

function naForma(contorno: readonly Ponto[]): readonly Ponto[] {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const passo = Math.max(MENOR_PASSO, Math.max(x1 - x0, y1 - y0) / DE_LADO)
  const pontos: Ponto[] = []
  for (let y = y0 + passo / 2; y < y1; y += passo) for (let x = x0 + passo / 2; x < x1; x += passo) if (dentroDoContorno(contorno, x, y)) pontos.push([x, y])
  return pontos.length === 0 ? contorno : pontos
}

const naLinha = (linha: readonly Ponto[]): readonly Ponto[] =>
  linha.slice(1).flatMap(([x, y], i): Ponto[] => {
    const [ax, ay] = linha[i]
    const partes = Math.max(1, Math.ceil(comprimento(x - ax, y - ay) / NA_RUA))
    return Array.from({ length: partes }, (_, k) => [ax + ((x - ax) * (k + 0.5)) / partes, ay + ((y - ay) * (k + 0.5)) / partes])
  })

const prontos = new WeakMap<ConstrutorNoMapa, readonly LugarComNome[]>()
/** Sem nome escrito, não entra. */
export function lugaresComNome(construtor: ConstrutorNoMapa): readonly LugarComNome[] {
  const antes = prontos.get(construtor)
  if (antes !== undefined) return antes
  const { zonas, ruas, areas, casas } = construtor.dados.tabelas
  const lugar = ({ nome = '', conhecida = false }: { readonly nome?: string; readonly conhecida?: boolean }, pontos: () => readonly Ponto[]): LugarComNome[] => (nome.trim() === '' ? [] : [{ nome: nome.trim(), conhecida, pontos: pontos() }])
  const novos = [
    ...zonas.flatMap((z) => lugar(z, () => {
      if (temForma(z)) return naForma(contornoDoBairro(z))
      // O bairro só pintado não tem forma: está onde estão as casas dele.
      const dele = casas.filter((c) => c.zona === z.id)
      const salto = Math.max(1, Math.ceil(dele.length / MAIS_CASAS))
      return dele.filter((_, i) => i % salto === 0).map((c): Ponto => [c.x, c.y])
    })),
    ...ruas.flatMap((r) => lugar(r, () => naLinha(linhaDaRua(r)))),
    ...areas.flatMap((a) => lugar(a, () => naForma(a.p))),
  ].filter((l) => l.pontos.length > 0)
  prontos.set(construtor, novos)
  return novos
}

/** Onde a plaquinha fica: no ponto mais perto do meio destes. `lado` = quanto eles se espalham, para o nome sumir de longe. */
export function placaNosPontos(pontos: readonly Ponto[]): { readonly x: number; readonly y: number; readonly lado: number } {
  const [x0, y0, x1, y1] = caixaDosPontos(pontos)
  const [mx, my] = [0, 1].map((k) => pontos.reduce((soma, p) => soma + p[k], 0) / pontos.length)
  const [x, y] = pontos.reduce((melhor, p) => (comprimento(p[0] - mx, p[1] - my) < comprimento(melhor[0] - mx, melhor[1] - my) ? p : melhor))
  return { x, y, lado: Math.max(x1 - x0, y1 - y0) }
}
