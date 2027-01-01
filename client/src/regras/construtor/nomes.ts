/**
 * OS NOMES QUE O MESTRE ESCREVEU: o bairro, a rua, a praça, a plantação, a água, o cais e a muralha, cada um com os pontos por onde se espalha. O nome nunca nasce
 * sozinho; e só vai à jogadora o que ele marcou como conhecido dela, no pedaço que ela já viu (`lib/nevoa/nomesParaJogador.ts`). Puro.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, type Ponto } from '../cidade/contas'
import { medidorDaForma, tracoDaForma } from '../cidade/mar/campo'
import { contornoDoBairro, linhaDaRua, linhaDoMuro, temForma } from './lugares'
import type { AguaDaCidade } from './tipos'
import type { ConstrutorNoMapa } from './tiposDoArquivo'

export interface LugarComNome {
  readonly nome: string
  readonly conhecida: boolean
  /** Em casas da grade da cidade. */
  readonly pontos: readonly Ponto[]
  /** A peça de chão ou a água do mapa que ele é. Ausente = o lugar não é uma peça só. */
  readonly peca?: string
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

/** O chão ao lado do cais e da muralha: é dali que eles se veem, e não do meio da pedra. */
const SOBRA_DO_LADO = 0.5
function comOsLados(linha: readonly Ponto[], largura: number): readonly Ponto[] {
  const fora = largura / 2 + SOBRA_DO_LADO
  return linha.slice(1).flatMap((b, i): Ponto[] => {
    const a = linha[i]
    const anda = comprimento(b[0] - a[0], b[1] - a[1])
    if (anda === 0) return []
    const [nx, ny] = [(-(b[1] - a[1]) / anda) * fora, ((b[0] - a[0]) / anda) * fora]
    return naLinha([a, b]).flatMap(([x, y]): Ponto[] => [[x, y], [x + nx, y + ny], [x - nx, y - ny]])
  })
}

/** Onde é esta água que se vê, e não outra por cima dela: o nome do mar não aparece na ilha, nem o do lago no rio que o corta. */
function soOndeManda(agua: AguaDaCidade, todas: readonly AguaDaCidade[]): readonly Ponto[] {
  const pontos = agua.raio === undefined ? naForma(tracoDaForma(agua)) : naLinha(tracoDaForma(agua))
  const porCima = todas.filter((a) => a.id !== agua.id && (a.ordem > agua.ordem || (a.ordem === agua.ordem && todas.indexOf(a) > todas.indexOf(agua)))).map(medidorDaForma)
  return pontos.filter(([x, y]) => !porCima.some((fundo) => fundo(x, y) > 0))
}

const prontos = new WeakMap<ConstrutorNoMapa, readonly LugarComNome[]>()
/** Sem nome escrito, não entra. */
export function lugaresComNome(construtor: ConstrutorNoMapa): readonly LugarComNome[] {
  const antes = prontos.get(construtor)
  if (antes !== undefined) return antes
  const { zonas, ruas, areas, casas, aguas, obras, muros } = construtor.dados.tabelas
  const pecaDe = new Map([...construtor.elo.pecas, ...construtor.elo.aguas].map(([registro, peca]) => [registro, peca]))
  const lugar = ({ id, nome = '', conhecida = false }: { readonly id: number; readonly nome?: string; readonly conhecida?: boolean }, pontos: () => readonly Ponto[]): LugarComNome[] => {
    const peca = pecaDe.get(id)
    return nome.trim() === '' ? [] : [{ nome: nome.trim(), conhecida, pontos: pontos(), ...(peca === undefined ? {} : { peca }) }]
  }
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
    ...aguas.flatMap((a) => lugar(a, () => soOndeManda(a, aguas))),
    ...obras.flatMap((o) => lugar(o, () => comOsLados(linhaDaRua(o), o.largura))),
    ...muros.flatMap((m) => lugar(m, () => comOsLados(linhaDoMuro(m), m.largura))),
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
