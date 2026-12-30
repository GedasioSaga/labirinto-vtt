/** ONDE A CIDADE PRONTA ACHA CHÃO (P35, P46): a linha se parte e o bairro não nasce onde há coisa do mestre ou água. Pura. */
import { caixaDosPontos, comprimento, dentroDoContorno, enxugar, mistura, type Ponto } from '../contas'

/** Diz se a até `folga` casas do ponto há só chão livre. */
export type Seco = (x: number, y: number, folga: number) => boolean

/** De quanto em quanto se olha a linha e o bairro, em casas. */
const PASSO_DA_LINHA = 4
const PASSO_DO_BAIRRO = 5
/** Bairro com menos chão livre que isto seria uma rua solta. */
const CHAO_DE_UM_BAIRRO = 0.12

function amostrar(linha: readonly Ponto[]): Ponto[] {
  return linha.flatMap((b, i) => {
    if (i === 0) return [b]
    const a = linha[i - 1]
    const n = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / PASSO_DA_LINHA))
    return Array.from({ length: n }, (_, k): Ponto => [mistura(a[0], b[0], (k + 1) / n), mistura(a[1], b[1], (k + 1) / n)])
  })
}

/** Os pedaços da linha em chão livre; numa volta fechada, o pedaço que passa pelo começo dela não se parte ali. */
export function pedacosSecos(linha: readonly Ponto[], seco: Seco | null, folga: number): (readonly Ponto[])[] {
  if (seco === null) return [linha]
  const pontos = amostrar(linha)
  const livres = pontos.map(([x, y]) => seco(x, y, folga))
  if (livres.every(Boolean)) return [linha]
  const pedacos: Ponto[][] = [[]]
  pontos.forEach((p, i) => {
    if (livres[i]) pedacos[pedacos.length - 1].push(p)
    else if (pedacos[pedacos.length - 1].length > 0) pedacos.push([])
  })
  const cheios = pedacos.filter((p) => p.length > 0)
  const [primeiro, ultimo] = [linha[0], linha[linha.length - 1]]
  const fechada = primeiro[0] === ultimo[0] && primeiro[1] === ultimo[1]
  const emenda = fechada && livres[0] && cheios.length > 1 ? [[...cheios[cheios.length - 1], ...cheios[0].slice(1)], ...cheios.slice(1, -1)] : cheios
  return emenda.filter((p) => p.length > 2).map((p) => enxugar(p, 0.4))
}

export function temChao(contorno: readonly Ponto[], seco: Seco, folga: number): boolean {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  let [todos, livres] = [0, 0]
  for (let y = y0 + 2; y < y1; y += PASSO_DO_BAIRRO) {
    for (let x = x0 + 2; x < x1; x += PASSO_DO_BAIRRO) {
      if (!dentroDoContorno(contorno, x, y)) continue
      todos += 1
      if (seco(x, y, folga)) livres += 1
    }
  }
  return livres > todos * CHAO_DE_UM_BAIRRO
}
