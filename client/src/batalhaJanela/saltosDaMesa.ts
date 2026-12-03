import type { SaltoNoEspelho } from './tipos'

/**
 * L8e do laboratório de mecânicas ("Ficou da L8c" (b), docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8): a Mesa da
 * batalha pergunta o salto que "quem usa escolhe", como a mira do menu da vez (`saltosNaMira` em
 * components/batalha/SaltosDaMira.tsx). A mesa não tem a grade: a principal manda, de cada ficha, quem cabe no salto dali
 * (`GolpeNoEspelho.salto`); aqui só se tiram os que o golpe já pegou e se monta um grupo por salto. O host confere de novo.
 */

/** Marca do "Não saltar" na escolha de um salto (nenhum token tem id vazio), como na mira do menu da vez. */
const NAO_SALTA = ''

/** Um salto na mesa: de quem ele sai e para quem pode ir, com as casas (o 1º é o mais perto). */
export interface SaltoNaMesa {
  de: string
  opcoes: readonly { id: string; casas: number }[]
}

/**
 * Os saltos que a mesa mostra e os `escolhidos` que vão no pedido. `escolha[i]` = o token pedido no salto i, ou `NAO_SALTA`;
 * sem escolha (ou a de antes que não cabe mais) = o mais perto. Para no "Não saltar", em quem não tem para onde ir, ou no
 * teto da técnica. `null` = o último alvo não está na grade: o pedido vai sem a escolha (o host salta para o mais perto).
 */
export function saltosNaMesa(salto: SaltoNoEspelho, alvosDoGolpe: readonly string[], escolha: readonly string[]): { saltos: SaltoNaMesa[]; escolhidos: string[] } | null {
  const ultimo = alvosDoGolpe[alvosDoGolpe.length - 1]
  if (ultimo === undefined || salto.vizinhos[ultimo] === undefined) return null
  const pegos = new Set(alvosDoGolpe)
  const saltos: SaltoNaMesa[] = []
  const escolhidos: string[] = []
  let de = ultimo
  for (let vez = 0; vez < salto.saltos; vez += 1) {
    const opcoes = (salto.vizinhos[de] ?? []).filter((opcao) => !pegos.has(opcao.id))
    const [maisPerto] = opcoes
    if (maisPerto === undefined) break
    saltos.push({ de, opcoes })
    const pedido = escolha[vez]
    if (pedido === NAO_SALTA) break
    const escolhido = opcoes.find((opcao) => opcao.id === pedido) ?? maisPerto
    escolhidos.push(escolhido.id)
    pegos.add(escolhido.id)
    de = escolhido.id
  }
  return { saltos, escolhidos }
}

/** A escolha nova quando o mestre marca `id` (ou `null` = "Não saltar") no salto `vez`: os de antes ficam, os de depois voltam ao mais perto. */
export function escolhaDoSaltoNaMesa(escolhidos: readonly string[], vez: number, id: string | null): string[] {
  return [...escolhidos.slice(0, vez), id ?? NAO_SALTA]
}
