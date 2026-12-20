/**
 * O puzzle aberto em texto: o que a tela do puzzle dela mostra (`VistaDoPuzzle`, a mesma que o mestre manda), sem id.
 * Os encaixes são numerados na ordem da vista (1, 2...); as peças, m1, m2... na ordem da mochila da vista.
 */
import type { VistaDoPuzzle } from '../../../src/puzzles/tipos'

export function textoDoPuzzle(v: VistaDoPuzzle): string {
  const linhas = [`Puzzle aberto: «${v.titulo}»${v.resolvido ? ' (resolvido)' : ''}${v.contagem.total > 0 ? `, ${v.contagem.postos} de ${v.contagem.total} postos` : ''}.`]
  if (v.dica?.tipo === 'texto') linhas.push(`  Dica: "${v.dica.texto}"`)
  else if (v.dica?.tipo === 'documento') linhas.push(`  Dica: documento «${v.dica.titulo}»${v.dica.podeLer ? '' : ' (ainda não lido)'}`)
  v.encaixes.forEach((e, i) => {
    const placa = e.placa !== undefined ? ` (placa ${e.placa})` : ''
    linhas.push(`  encaixe ${i + 1}${placa}: ${e.posta === null ? 'vazio' : `com «${e.posta.nome}»`}`)
  })
  const c = v.combinacao
  if (c !== undefined) {
    if (c.forma === 'numeros' || c.forma === 'simbolos') linhas.push(`  Rodas agora: ${c.rodas.join(' ')} (${c.forma === 'numeros' ? 'números' : 'símbolos'})`)
    else if (c.forma === 'relogio') linhas.push(`  Relógio agora: ${c.minutos} minutos depois das 12h`)
    else if (c.forma === 'botoes') linhas.push(`  Botões: ${c.rotulos.map((r, i) => `${i + 1} «${r}»`).join(', ')}; acesos ${c.certos} de ${c.total}`)
    else linhas.push(`  Combinação de forma «${c.forma}»`)
  }
  if (v.giratorias !== undefined) linhas.push(`  Anéis (de fora para dentro), giros agora: ${v.giratorias.giros.join(' ')}`)
  if (v.interruptores !== undefined) linhas.push(`  Painel: luzes ${v.interruptores.luzes.map((l) => (l ? '●' : '○')).join('')}${v.interruptores.desenho !== null ? `; desenho pedido ${v.interruptores.desenho.map((l) => (l ? '●' : '○')).join('')}` : ''}`)
  if (v.mochila.length > 0) linhas.push(`  Peças da mochila: ${v.mochila.map((m, i) => `m${i + 1} ${m.nome}${m.quantidade > 1 ? ` (${m.quantidade})` : ''}`).join('; ')}`)
  return linhas.join('\n')
}
