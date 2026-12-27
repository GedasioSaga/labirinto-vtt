// Quais arquivos do teste curto merecem a segunda chance: os que falharam e os que deixaram um erro solto depois de acabar.
//   node .github/testes/repetir-curto.cjs <resultado.json> <saida.txt>
// Mais que MAX_REPETIDOS não é oscilação de máquina: devolve nada, e a rodada fica vermelha.
'use strict'
const fs = require('node:fs')

const MAX_REPETIDOS = 6
/** O vitest pinta o nome do arquivo no meio da frase; com a cor junto, a segunda chance não achava o arquivo (27/12/2026). */
const COR = new RegExp(String.fromCharCode(27) + '[[][0-9;]*m', 'g')

function repetir(resultado, saida) {
  const falhos = resultado.testResults.filter((r) => r.status === 'failed').map((r) => r.name.replace(/\\/g, '/').replace(/^.*\/client\//, ''))
  const soltos = [...saida.replace(COR, '').matchAll(/This error originated in "([^"]+)" test file/g)].map(([, arquivo]) => arquivo)
  const todos = [...new Set([...falhos, ...soltos])]
  return todos.length <= MAX_REPETIDOS ? todos : []
}

module.exports = { repetir }
if (require.main === module) {
  const [, , resultado, saida] = process.argv
  process.stdout.write(repetir(JSON.parse(fs.readFileSync(resultado, 'utf8')), fs.readFileSync(saida, 'utf8')).join(' '))
}
