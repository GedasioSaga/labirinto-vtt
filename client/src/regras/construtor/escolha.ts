/** O QUE HÁ NESTE PONTO: o que a seleção pega, do que fica por cima ao que fica por baixo. Lê só os dados, e por isso corre na página. Puro. */
import { dentroDoContorno, distanciaAoTrecho, comprimento, type Ponto } from '../cidade/contas'
import type { DadosDaCidade } from './dados'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, linhaDoMuro, temForma } from './lugares'
import type { Olhar } from './olhar'
import type { Escolhido, Tabela } from './tipos'

const noTraco = (linha: readonly Ponto[], [x, y]: Ponto, meia: number): boolean => linha.some((b, i) => i > 0 && distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], b[0], b[1]) <= meia)

/** `folga` = quanto o dedo erra, em casas: a linha fina precisa dela. */
export function noPonto({ tabelas: t }: DadosDaCidade, ponto: Ponto, folga = 0.5): readonly Escolhido[] {
  const [x, y] = ponto
  const sao = (tabela: Tabela, lista: readonly { readonly id: number }[]): readonly Escolhido[] => lista.map(({ id }) => ({ tabela, id }))
  return [
    ...sao('plantas', t.plantas.filter((p) => comprimento(p.x - x, p.y - y) <= Math.max(folga, p.r * p.tam))),
    ...sao('casas', t.casas.filter((c) => dentroDoContorno(cantosDaCasa(c), x, y))),
    ...sao('muros', t.muros.filter((m) => noTraco(linhaDoMuro(m), ponto, m.largura / 2 + folga))),
    ...sao('obras', t.obras.filter((o) => noTraco(linhaDaRua(o), ponto, o.largura / 2 + folga))),
    ...sao('ruas', t.ruas.filter((r) => noTraco(linhaDaRua(r), ponto, r.largura / 2 + folga))),
    ...sao('areas', t.areas.filter((a) => dentroDoContorno(a.p, x, y))),
    // Onde dois contornos se cobrem, manda o maior `ordem`.
    ...sao('zonas', t.zonas.filter(temForma).filter((z) => dentroDoContorno(contornoDoBairro(z), x, y)).sort((a, b) => (b.ordem ?? 0) - (a.ordem ?? 0))),
    ...sao('aguas', t.aguas.filter((a) => (a.raio === undefined ? dentroDoContorno(a.p, x, y) : noTraco(a.p, ponto, a.raio))).sort((a, b) => b.ordem - a.ordem)),
  ]
}

/** A seleção sem o que um gesto ou um Ctrl+Z levou. A árvore do lugar também conta: o olhar a acha. */
export function soOsQueExistem(olhar: Pick<Olhar, 'pega'>, itens: readonly Escolhido[]): readonly Escolhido[] {
  const ficam = itens.filter(({ tabela, id }) => olhar.pega(tabela, id) !== null)
  return ficam.length === itens.length ? itens : ficam
}
