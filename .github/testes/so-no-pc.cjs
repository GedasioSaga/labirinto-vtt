// Os arquivos de teste de tela que só valem no PC do dono, no formato que o Playwright do projeto entende.
//
//   node .github/testes/so-no-pc.cjs        -> a.spec.ts;b.spec.ts   (para PW_IGNORAR: o GitHub pula estes)
//   node .github/testes/so-no-pc.cjs --pc   -> e2e/a.spec.ts e2e/b.spec.ts   (para rodar SÓ estes no PC)
//
// As duas metades se completam: o que um lado pula, o outro roda.
'use strict'
const { testes } = require('./so-no-pc.json')

const PASTA = 'e2e/'
const inteiros = testes.filter((t) => !t.teste && t.arquivo.startsWith(PASTA)).map((t) => t.arquivo)

console.log(process.argv.includes('--pc') ? inteiros.join(' ') : inteiros.map((a) => a.slice(PASTA.length)).join(';'))
