// Junta o resultado de todas as máquinas num resumo só, em português simples.
//
//   node .github/testes/resumo.cjs <pasta> --codigo 8 --tela 20 --tipos success
//   node .github/testes/resumo.cjs <pasta> --tela 20 --repetir tela   -> só os arquivos que falharam, para outra máquina
//
// Se a pasta tem tela-de-novo.json ou codigo-de-novo.json (a repetição), quem passou lá conta como passou na 2ª tentativa.
// Sai com 1 se houver falha nova, máquina que não entregou o resultado ou erro de tipos.
// `so-no-pc.json` guarda o que só vale no PC do dono (placa de vídeo, medida de tempo, máquina lenta).
// Arquivo inteiro de tela nem roda aqui (so-no-pc.cjs); item com `teste` roda, mas a falha não conta.
'use strict'
const fs = require('node:fs')
const path = require('node:path')

const MAX_LISTADAS = 100
const MAX_ERRO = 300
// Falha em mais arquivos que isto não é oscilação de máquina: repetir só gastaria tempo.
const MAX_REPETIDOS = 30

const limpar = (texto) => String(texto ?? '').replace(/\u001b\[[0-9;]*m/g, '').trim().split('\n')[0].slice(0, MAX_ERRO)
const doCliente = (arquivo) => String(arquivo).replace(/\\/g, '/').replace(/^.*\/client\//, '')

function lerVitest(json) {
  const testes = []
  for (const arquivo of json.testResults) {
    const nome = doCliente(arquivo.name)
    for (const t of arquivo.assertionResults) {
      testes.push({ arquivo: nome, teste: t.fullName, estado: t.status, erro: limpar(t.failureMessages?.[0]) })
    }
    const algumFalhou = arquivo.assertionResults.some((t) => t.status === 'failed')
    if (arquivo.status === 'failed' && !algumFalhou) {
      testes.push({ arquivo: nome, teste: '(o arquivo nem abriu)', estado: 'failed', erro: limpar(arquivo.message) })
    }
  }
  // Erro solto, fora de qualquer teste: o vitest reprova sem apontar qual.
  if (json.success === false && !testes.some((t) => t.estado === 'failed')) {
    testes.push({ arquivo: '?', teste: '(erro fora dos testes)', estado: 'failed', erro: 'veja o registro da máquina' })
  }
  return testes
}

// "oscilou" = falhou na 1ª tentativa e passou na 2ª.
const DO_PLAYWRIGHT = { expected: 'passed', flaky: 'oscilou', unexpected: 'failed', skipped: 'skipped' }

function lerPlaywright(json) {
  const testes = []
  const andar = (suite, acima) => {
    for (const spec of suite.specs ?? []) {
      const teste = [...acima, spec.title].join(' › ')
      for (const t of spec.tests) {
        const comErro = t.results.find((r) => r.error)
        testes.push({ arquivo: 'e2e/' + spec.file, teste, estado: DO_PLAYWRIGHT[t.status], erro: limpar(comErro?.error.message) })
      }
    }
    for (const s of suite.suites ?? []) andar(s, [...acima, s.title])
  }
  for (const s of json.suites) andar(s, [])
  for (const e of json.errors ?? []) testes.push({ arquivo: '?', teste: '(erro fora dos testes)', estado: 'failed', erro: limpar(e.message) })
  return testes
}

// A máquina do GitHub é lenta e oscila: de uma rodada para a outra, na mesma versão, 10 de 984 testes de
// tela, e depois 8 de 963, mudaram de "passou" para "falhou" (27/12/2026), quase sempre nas duas tentativas da mesma
// máquina. No código é raro, mas há teste que mede tempo (menos de 30 ms) e perde na máquina lenta.
// Por isso o que falhou roda de novo em outra máquina (jobs tela-de-novo e codigo-de-novo).
function paraRepetir(testes, tipo) {
  const doTipo = (arquivo) => arquivo !== '?' && arquivo.startsWith('e2e/') === (tipo === 'tela')
  const arquivos = [...new Set(testes.filter((t) => t.estado === 'failed' && doTipo(t.arquivo)).map((t) => t.arquivo))]
  return arquivos.length > MAX_REPETIDOS ? [] : arquivos
}

function comRepeticao(primeira, segunda) {
  const passou = new Set(segunda.filter((t) => t.estado === 'passed' || t.estado === 'oscilou').map((t) => t.arquivo + '|' + t.teste))
  return primeira.map((t) => (t.estado === 'failed' && passou.has(t.arquivo + '|' + t.teste) ? { ...t, estado: 'oscilou' } : t))
}

// Regra sem `teste` vale para o arquivo inteiro.
const cobre = (regra, t) => regra.arquivo === t.arquivo && (!regra.teste || regra.teste === t.teste)

function resumir({ testes, faltando, tipos, soNoPc, comTela = true }) {
  const falhas = testes.filter((t) => t.estado === 'failed')
  const novas = falhas.filter((t) => !soNoPc.some((r) => cobre(r, t)))
  const oscilaram = testes.filter((t) => t.estado === 'oscilou')
  const passou = testes.filter((t) => t.estado === 'passed').length + oscilaram.length
  const ok = novas.length === 0 && faltando.length === 0 && tipos === 'success'
  const linhas = [
    ok ? '# Tudo certo' : '# Tem coisa para olhar',
    '',
    '- Passaram: ' + passou,
    '- Falhas para olhar: ' + novas.length,
    '- Falhas que só valem no PC do dono: ' + (falhas.length - novas.length),
    '- Só passaram na 2ª tentativa: ' + oscilaram.length,
    comTela ? '- Arquivos que não rodam aqui, faltam no PC do dono: ' + soNoPc.filter((r) => !r.teste).length
      : '- Testes de tela: nenhum rodou aqui',
    '- Tipos e guarda do código: ' + (tipos === 'success' ? 'certos' : 'com erro, veja o job "tipos"'),
  ]
  if (faltando.length) linhas.push('- Máquinas que não entregaram o resultado: ' + faltando.join(', '))
  const listar = (titulo, lista) => {
    if (!lista.length) return
    linhas.push('', '## ' + titulo, '')
    for (const t of lista.slice(0, MAX_LISTADAS)) linhas.push('- `' + t.arquivo + '`: ' + t.teste, '  - ' + t.erro)
    if (lista.length > MAX_LISTADAS) linhas.push('- e mais ' + (lista.length - MAX_LISTADAS))
  }
  listar('Falhas para olhar', novas)
  const deTela = [...new Set(novas.map((t) => t.arquivo).filter((a) => a.startsWith('e2e/')))]
  if (deTela.length) {
    linhas.push('', '## Repita no PC antes de chamar de defeito', '',
      'Falha de tela aqui ainda pode ser só a máquina lenta. Dentro de client/, só estes arquivos:', '',
      '    npx playwright test --config playwright.conhecidas.config.ts ' + deTela.join(' '))
  }
  listar('Só passaram na 2ª tentativa', oscilaram)
  return { ok, novas, texto: linhas.join('\n') + '\n' }
}

function principal(args) {
  const opcao = (nome) => (args.includes('--' + nome) ? args[args.indexOf('--' + nome) + 1] : undefined)
  const abrir = (nome, ler) => {
    const arquivo = path.join(args[0], nome + '.json')
    return fs.existsSync(arquivo) ? ler(JSON.parse(fs.readFileSync(arquivo, 'utf8'))) : null
  }
  let testes = []
  const faltando = []
  for (const [tipo, ler] of [['codigo', lerVitest], ['tela', lerPlaywright]]) {
    for (let parte = 1; parte <= Number(opcao(tipo) ?? 0); parte++) {
      const lidos = abrir(tipo + '-' + parte, ler)
      if (lidos) testes.push(...lidos)
      else faltando.push(tipo + ' ' + parte)
    }
  }
  if (opcao('repetir')) return console.log(paraRepetir(testes, opcao('repetir')).join(' '))
  testes = comRepeticao(testes, [...(abrir('tela-de-novo', lerPlaywright) ?? []), ...(abrir('codigo-de-novo', lerVitest) ?? [])])
  const soNoPc = JSON.parse(fs.readFileSync(path.join(__dirname, 'so-no-pc.json'), 'utf8')).testes
  const { ok, texto } = resumir({ testes, faltando, tipos: opcao('tipos'), soNoPc, comTela: Number(opcao('tela') ?? 0) > 0 })
  console.log(texto)
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, texto)
  process.exitCode = ok ? 0 : 1
}

if (require.main === module) principal(process.argv.slice(2))
module.exports = { lerVitest, lerPlaywright, resumir, comRepeticao, paraRepetir }
