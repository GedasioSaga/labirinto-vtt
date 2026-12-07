/**
 * DADOS 3D, a rolagem livre da sala (E6): os `results` que o host mandou (um por dado, todos do mesmo tipo) viram o que
 * vai à mesa e o que a conta embaixo dela mostra. Nada é sorteado aqui: a mesa só encena estes valores.
 * O d100 é o par dezena + unidade ("30" + "7" = 37, "00" + "0" = 100); acima de `MAX_NA_MESA` corpos, os que
 * sobram ficam fora da mesa e a conta mostra "+N" com a soma deles (protótipo dados-3d.html:1884-1890, :2218-2246).
 */
import { planoDosValores, type Corpo, type DadoPedido, type LadosDoDado, type PlanoDaMesa } from './corpos'

/** Um dado visível na conta: o número e, quando ajuda a ler a mesa, como ele aparece nos corpos. */
export interface DadoDaConta {
  valor: number
  texto: string
  /** d100: "30 + 7"; d10 que deu 10: "face 0"; o resto: ''. */
  detalhe: string
}

export interface PlanoDaRolagemLivre {
  /** Todos os dados, na ordem do host (o que vai a `rolar`). */
  dados: DadoPedido[]
  /** O mesmo plano que a mesa monta: os corpos visíveis e os que ficaram fora. */
  plano: PlanoDaMesa
  /** Os dados que cabem na mesa, como a conta os mostra. */
  visiveis: DadoDaConta[]
  /** Os que ficaram fora da mesa: quantos e quanto somam (entram no total). null = todos couberam. */
  mais: { quantos: number; soma: number } | null
}

/** O número que o corpo mostra parado: a dezena do d100 com o zero ("00", "30"), o resto como está. */
export function textoDoCorpo(corpo: Corpo): string {
  return corpo.solido.tipo === 'd100-dezena' ? `${corpo.alvo}0` : String(corpo.alvo)
}

function detalheDoDado(dado: DadoPedido, corpos: readonly Corpo[]): string {
  if (dado.lados === 100) return corpos.map(textoDoCorpo).join(' + ')
  if (dado.lados === 10 && dado.valor === 10) return 'face 0'
  return ''
}

/** A rolagem livre na mesa. Valor fora do dado é erro de quem chamou (RangeError de `corposDoDado`). */
export function planoDaRolagemLivre(results: readonly number[], lados: LadosDoDado): PlanoDaRolagemLivre {
  const dados = results.map((valor): DadoPedido => ({ lados, valor }))
  const plano = planoDosValores(dados)
  const visiveis = plano.visiveis.map((dado, i): DadoDaConta => ({
    valor: dado.valor,
    texto: String(dado.valor),
    detalhe: detalheDoDado(dado, plano.grupos[i].map((c) => plano.corpos[c])),
  }))
  const mais = plano.ocultos.length === 0 ? null : { quantos: plano.ocultos.length, soma: plano.ocultos.reduce((s, d) => s + d.valor, 0) }
  return { dados, plano, visiveis, mais }
}
