// Quais arquivos do teste curto merecem a segunda chance: os que falharam e os que deixaram um erro solto depois de acabar.
//   node .github/testes/repetir-curto.cjs <resultado.json> <saida.txt>
// Mais que MAX_REPETIDOS não é oscilação de máquina: devolve nada, e a rodada fica vermelha.
'use strict'
const fs = require('node:fs')

const MAX_REPETIDOS = 6
const [, , resultado, saida] = process.argv
const falhos = JSON.parse(fs.readFileSync(resultado, 'utf8')).testResults.filter((r) => r.status === 'failed').map((r) => r.name.replace(/\\/g, '/').replace(/^.*\/client\//, ''))
const soltos = [...fs.readFileSync(saida, 'utf8').matchAll(/This error originated in "([^"]+)" test file/g)].map(([, arquivo]) => arquivo)
const todos = [...new Set([...falhos, ...soltos])]
process.stdout.write(todos.length <= MAX_REPETIDOS ? todos.join(' ') : '')
