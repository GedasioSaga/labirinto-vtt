#!/usr/bin/env node
'use strict'
/*
 * CÓDIGO MORTO DO CLIENT: exports sem uso e arquivos sem import (fim da Fase 3
 * de docs/planos/arrumacao-2026-12/PLANO.md).
 *
 * COMO RODAR (da raiz do repositório):
 *
 *   node scripts/codigo-morto.cjs                    # grava tmp/codigo-morto.json e imprime os totais e os grupos
 *   node scripts/codigo-morto.cjs --saida <arquivo>  # grava a lista em outro lugar
 *
 * Só lê: não apaga nem edita código. Saída 0 sempre que conseguiu ler tudo.
 *
 * O QUE LISTA (arquivos .ts/.tsx/.js/.jsx/.mjs de client/src, fora os .d.ts):
 *   (a) exports que nenhum OUTRO arquivo usa, cada um com a ação:
 *       "remover"      ninguém usa, nem o próprio arquivo;
 *       "tirar-export" só o próprio arquivo usa: vira declaração sem export.
 *   (b) arquivos que ninguém importa e que não são entrada. Os exports deles não
 *       entram em (a): o arquivo sai inteiro.
 *   E divide o que sai do código ("remover" e os arquivos de (b)) em 3 a 5 grupos
 *   por pasta, sem pasta em comum entre grupos, para escritores em paralelo:
 *   remover um export sem uso só mexe no próprio arquivo. "tirar-export" fica
 *   com grupo null. Item com "gerado": true sai também no gerador do arquivo.
 *
 * CONTA COMO USO, lido em client/ (src, e2e, recreate, desempenho, configs), lobby/ e scripts/:
 *   - import e export ... from (export * e export * as marcam todos os exports do alvo);
 *   - import * as ns: segue ns.x, ns['x'], ns.Tipo e vi.spyOn(ns, 'x'); outro uso do ns marca todos;
 *   - import() dinâmico: segue a desestruturação, `(await import()).x`, `.then(m => m.x)`,
 *     `const m = await import()` e `lazy(() => import())` (só o default); outro uso marca todos;
 *   - import.meta.glob, com os padrões resolvidos (`import:` marca só aquele nome;
 *     `query:`/`as:` é o arquivo como url ou texto, não o módulo);
 *   - new URL('./x', import.meta.url) (os workers);
 *   - vi.mock/vi.doMock(caminho) e as chaves do objeto que a fábrica devolve;
 *     vi.importActual/vi.importMock como import() dinâmico;
 *   - import('./x') em posição de tipo (`import('./x').Tipo`; `typeof import('./x')` marca todos);
 *   - require('./x') e, fora de client/src, texto com '/src/...' ou 'client/src/...' (marca todos);
 *   - testes e testkits contam como qualquer arquivo.
 *
 * ENTRADAS (não precisam de import): o <script src> dos HTML de client/ (raiz,
 * lobby-site/ e as vitrines dentro de src/), os *.worker.ts, os testes
 * (*.test.*, *.spec.*) e as animações do pacote (src/animacoes/<tipo>/<id>.ts
 * sem "_" na frente, com <id>.json ao lado: o default delas é o que o
 * scripts/pacote-animacoes.cjs publica).
 *
 * LIMITES CONHECIDOS: sem checar tipos (só ts.createSourceFile). Nome sombreado
 * por variável local conta como uso e erra para o lado seguro ("tirar-export"
 * no lugar de "remover", nunca o contrário). O que morre depois de uma remoção
 * (o alvo de um barril que reexporta, o ajudante de uma função removida) só
 * aparece rodando de novo. import() com caminho calculado e import que não
 * resolve saem no JSON e no resumo: acima de zero, confira esses à mão.
 */
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..')
const CLIENT = path.join(RAIZ, 'client')
const SRC = path.join(CLIENT, 'src')
const ts = require(require.resolve('typescript', { paths: [CLIENT] }))

const PASTAS_LIDAS = [CLIENT, path.join(RAIZ, 'lobby'), path.join(RAIZ, 'scripts')]
const SAIDA_PADRAO = path.join(RAIZ, 'tmp', 'codigo-morto.json')
/** Dependência, prova de teste e saída de build (dist, dist-lobby, dist-animacoes...). */
const PASTAS_IGNORADAS = new Set(['node_modules', 'test-results', 'target'])
const EH_PASTA_DE_BUILD = /^dist(?:-|$)/
const EH_CODIGO = /\.[cm]?[jt]sx?$/
const EH_DTS = /\.d\.[cm]?ts$/
/** Teste, spec e benchmark (`vitest bench`): o executor acha sozinho. */
const EH_TESTE = /\.(?:test|spec|bench|benchmark)\.[cm]?[jt]sx?$/
/** Arquivo escrito por gerador (ex.: lib/dbt/dados/ por scripts/dbt/gerar-dados.cjs): remover também no gerador. */
const EH_GERADO = /^[\s\S]{0,400}?\bGerado por\b/i
const EH_WORKER = /\.worker\.[cm]?[jt]sx?$/
/** Fonte do pacote de animações: animacoes/<tipo>/<id>.ts, sem "_" na frente (acharFontes de pacote-animacoes.cjs). */
const EH_ANIMACAO_DO_PACOTE = /^animacoes\/[^/]+\/([^/_][^/]*)\.ts$/
const SCRIPT_DO_HTML = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi
/** Texto com caminho de módulo do src: '/src/lib/x.ts', 'client/src/lib/x.ts', '../client/src/lib/x'. */
const CAMINHO_DE_SRC_EM_TEXTO = /(?:^\/|(?:^|\/)client\/)src\/([\w./@-]+)$/
const EXTENSOES_TENTADAS = ['', '.ts', '.tsx', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '/index.ts', '/index.tsx', '/index.js']
const METODOS_DO_VI_QUE_MOCKAM = new Set(['mock', 'doMock', 'unmock', 'doUnmock'])
const METODOS_DO_VI_QUE_IMPORTAM = new Set(['importActual', 'importMock'])
const ITENS_POR_GRUPO = 80
const GRUPOS_MIN = 3
const GRUPOS_MAX = 5
/** Marca "todos os exports do alvo": uso que não dá para seguir nome a nome. */
const TODOS = Symbol('todos')

class ErroDeUso extends Error {}

const chave = (caminho) => path.normalize(caminho).toLowerCase()
const posix = (caminho) => caminho.split(path.sep).join('/')
const relDaRaiz = (caminho) => posix(path.relative(RAIZ, caminho))
const relDoSrc = (caminho) => posix(path.relative(SRC, caminho))
const linhaDe = (sf, no) => sf.getLineAndCharacterOfPosition(no.getStart(sf)).line + 1
const literalDe = (no) => (no !== undefined && (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) ? no : null)
const ehImportDinamico = (no) => no !== undefined && ts.isCallExpression(no) && no.expression.kind === ts.SyntaxKind.ImportKeyword

function lerArgumentos(argv) {
  const args = { saida: SAIDA_PADRAO }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] !== '--saida') throw new ErroDeUso(`opção desconhecida: ${argv[i]} (use --saida <arquivo>)`)
    if (argv[i + 1] === undefined) throw new ErroDeUso('--saida precisa de um caminho de arquivo')
    args.saida = path.resolve(argv[++i])
  }
  return args
}

function listarArquivos(pasta, saida) {
  for (const entrada of fs.readdirSync(pasta, { withFileTypes: true })) {
    const nome = entrada.name
    if (nome.startsWith('.') || PASTAS_IGNORADAS.has(nome)) continue
    const caminho = path.join(pasta, nome)
    if (entrada.isDirectory()) {
      if (!EH_PASTA_DE_BUILD.test(nome)) listarArquivos(caminho, saida)
    } else if (entrada.isFile()) {
      saida.push(caminho)
    }
  }
  return saida
}

// ---------------------------------------------------------------- resolução

/** Mapa chave → caminho real de todo arquivo lido (código, html, css, imagem). */
const arquivos = new Map()

function caminhoBase(especificador, deArquivo) {
  const limpo = especificador.split(/[?#]/)[0]
  if (limpo === '.' || limpo === '..' || limpo.startsWith('./') || limpo.startsWith('../')) return path.resolve(path.dirname(deArquivo), limpo)
  if (limpo.startsWith('/src/') || limpo.startsWith('/recreate/')) return path.join(CLIENT, limpo)
  return null
}

/** { caminho } achado, { externo } para pacote, { naoResolvido } para caminho local que não existe. */
function resolverBase(base) {
  for (const extensao of EXTENSOES_TENTADAS) {
    const achado = arquivos.get(chave(base + extensao))
    if (achado !== undefined) return { caminho: achado }
  }
  // `import './x.js'` de um .ts: o bundler acha o .ts.
  const semJs = base.replace(/\.[cm]?js$/, '')
  if (semJs !== base) {
    for (const extensao of ['.ts', '.tsx']) {
      const achado = arquivos.get(chave(semJs + extensao))
      if (achado !== undefined) return { caminho: achado }
    }
  }
  // Fora das pastas lidas (ex.: godot/desenhado/exportado): existe, mas não é módulo do src.
  if (fs.existsSync(base)) return { caminho: base }
  return { naoResolvido: true }
}

function resolver(especificador, deArquivo) {
  const base = caminhoBase(especificador, deArquivo)
  return base === null ? { externo: true } : resolverBase(base)
}

function escaparRegex(texto) {
  return texto.replace(/[.+^$()|[\]\\]/g, '\\$&')
}

function regexDoGlob(glob) {
  let regex = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      i++
      if (glob[i + 1] === '/') {
        i++
        regex += '(?:.*/)?'
      } else {
        regex += '.*'
      }
    } else if (c === '*') {
      regex += '[^/]*'
    } else if (c === '?') {
      regex += '[^/]'
    } else if (c === '{' && glob.indexOf('}', i) > i) {
      const fim = glob.indexOf('}', i)
      regex += '(?:' + glob.slice(i + 1, fim).split(',').map(escaparRegex).join('|') + ')'
      i = fim
    } else {
      regex += escaparRegex(c)
    }
  }
  return new RegExp('^' + regex + '$', 'i')
}

// ---------------------------------------------------------------- módulos do src

/** chave → { caminho, exports, usados, todos, importadores, entrada, linhas } dos módulos de client/src. */
const modulos = new Map()
const naoResolvidos = []
const importsCalculados = []

/** `forma` diz que tipo de uso marcou o módulo inteiro (vai para o resumo do JSON). */
function marcarUso(alvo, nomes, quemUsa, forma) {
  const modulo = modulos.get(chave(alvo))
  if (modulo === undefined || chave(alvo) === chave(quemUsa)) return
  modulo.importadores.add(relDaRaiz(quemUsa))
  if (nomes !== TODOS) {
    for (const nome of nomes) modulo.usados.add(nome)
    return
  }
  modulo.todos = true
  if (modulo.motivoDeTudo === null) modulo.motivoDeTudo = forma
}

function marcarEntrada(caminho, motivo) {
  const modulo = modulos.get(chave(caminho))
  if (modulo !== undefined && modulo.entrada === null) modulo.entrada = motivo
}

// ---------------------------------------------------------------- nomes no AST

function ehNomeDePropriedade(id) {
  const pai = id.parent
  if (pai === undefined) return false
  if (ts.isPropertyAccessExpression(pai) && pai.name === id) return true
  if (ts.isQualifiedName(pai) && pai.right === id) return true
  if (
    (ts.isPropertyAssignment(pai) || ts.isPropertyDeclaration(pai) || ts.isPropertySignature(pai) || ts.isMethodDeclaration(pai) ||
      ts.isMethodSignature(pai) || ts.isGetAccessorDeclaration(pai) || ts.isSetAccessorDeclaration(pai) || ts.isEnumMember(pai) ||
      ts.isJsxAttribute(pai) || ts.isNamespaceExport(pai)) &&
    pai.name === id
  ) return true
  if ((ts.isBindingElement(pai) || ts.isImportSpecifier(pai)) && pai.propertyName === id) return true
  if ((ts.isLabeledStatement(pai) || ts.isBreakOrContinueStatement(pai)) && pai.label === id) return true
  return ts.isImportTypeNode(pai)
}

function ehNomeDeDeclaracao(id) {
  const pai = id.parent
  if (pai === undefined || pai.name !== id) return false
  return (
    ts.isVariableDeclaration(pai) || ts.isFunctionDeclaration(pai) || ts.isFunctionExpression(pai) || ts.isClassDeclaration(pai) ||
    ts.isClassExpression(pai) || ts.isInterfaceDeclaration(pai) || ts.isTypeAliasDeclaration(pai) || ts.isEnumDeclaration(pai) ||
    ts.isModuleDeclaration(pai) || ts.isParameter(pai) || ts.isBindingElement(pai) || ts.isImportSpecifier(pai) ||
    ts.isImportClause(pai) || ts.isNamespaceImport(pai) || ts.isTypeParameterDeclaration(pai) || ts.isImportEqualsDeclaration(pai)
  )
}

function subirParenteses(no) {
  let pai = no.parent
  while (pai !== undefined && ts.isParenthesizedExpression(pai)) pai = pai.parent
  return pai
}

function desembrulhar(expressao) {
  let atual = expressao
  while (ts.isParenthesizedExpression(atual)) atual = atual.expression
  return atual
}

function ehChamadaDoVi(chamada, metodos) {
  const alvo = chamada.expression
  return ts.isPropertyAccessExpression(alvo) && ts.isIdentifier(alvo.expression) && alvo.expression.text === 'vi' && metodos.has(alvo.name.text)
}

function nomesDoPadraoDeObjeto(padrao) {
  const nomes = []
  for (const elemento of padrao.elements) {
    if (elemento.dotDotDotToken !== undefined) return TODOS
    const nome = elemento.propertyName ?? elemento.name
    if (ts.isIdentifier(nome) || ts.isStringLiteral(nome)) nomes.push(nome.text)
    else return TODOS
  }
  return nomes
}

/** O que um uso do namespace `ns` lê dele: nomes, ou TODOS quando passa o ns inteiro adiante. */
function nomesLidosDoNamespace(id) {
  const pai = id.parent
  if (ts.isPropertyAccessExpression(pai) && pai.expression === id) return [pai.name.text]
  if (ts.isElementAccessExpression(pai) && pai.expression === id) {
    const literal = literalDe(pai.argumentExpression)
    return literal === null ? TODOS : [literal.text]
  }
  if (ts.isQualifiedName(pai) && pai.left === id) return [pai.right.text]
  if (ts.isVariableDeclaration(pai) && pai.initializer === id && ts.isObjectBindingPattern(pai.name)) return nomesDoPadraoDeObjeto(pai.name)
  if (ts.isCallExpression(pai) && ehChamadaDoVi(pai, new Set(['spyOn'])) && pai.arguments[0] === id) {
    const literal = literalDe(pai.arguments[1])
    return literal === null ? TODOS : [literal.text]
  }
  return TODOS
}

/** Os nomes que o escopo lê do identificador `declaracao` (namespace import ou módulo carregado). */
function usosDoIdentificador(declaracao, escopo) {
  const nome = declaracao.text
  const usados = new Set()
  let todos = false
  const visitar = (no) => {
    if (todos) return
    if (ts.isIdentifier(no) && no !== declaracao && no.text === nome && !ehNomeDePropriedade(no) && !ehNomeDeDeclaracao(no)) {
      const lidos = nomesLidosDoNamespace(no)
      if (lidos === TODOS) {
        todos = true
        return
      }
      for (const lido of lidos) usados.add(lido)
    }
    ts.forEachChild(no, visitar)
  }
  visitar(escopo)
  return todos ? TODOS : [...usados]
}

function escopoDaDeclaracao(no) {
  let atual = no.parent
  while (atual !== undefined && !ts.isBlock(atual) && !ts.isSourceFile(atual) && !ts.isModuleBlock(atual) && !ts.isCaseClause(atual) && !ts.isDefaultClause(atual)) {
    atual = atual.parent
  }
  return atual ?? no.getSourceFile()
}

function nomesDaLigacao(nome, escopo) {
  if (ts.isObjectBindingPattern(nome)) return nomesDoPadraoDeObjeto(nome)
  if (ts.isIdentifier(nome)) return usosDoIdentificador(nome, escopo ?? escopoDaDeclaracao(nome))
  return TODOS
}

/** O que o código lê do módulo que `chamada` carrega (import() ou vi.importActual). */
function usoDoModuloCarregado(chamada) {
  const pai = subirParenteses(chamada)
  if (pai === undefined) return TODOS
  if (ts.isCallExpression(pai) && ehChamadaDoVi(pai, METODOS_DO_VI_QUE_MOCKAM) && pai.arguments[0] === chamada) return []
  if (ts.isAwaitExpression(pai)) {
    const avo = subirParenteses(pai)
    if (avo !== undefined && ts.isVariableDeclaration(avo) && avo.initializer !== undefined && desembrulhar(avo.initializer) === pai) return nomesDaLigacao(avo.name)
    if (avo !== undefined && ts.isPropertyAccessExpression(avo) && desembrulhar(avo.expression) === pai) return [avo.name.text]
    return TODOS
  }
  if (ts.isPropertyAccessExpression(pai) && pai.name.text === 'then' && ts.isCallExpression(pai.parent) && pai.parent.expression === pai) {
    const funcao = pai.parent.arguments[0]
    if (funcao === undefined || !(ts.isArrowFunction(funcao) || ts.isFunctionExpression(funcao))) return TODOS
    const parametro = funcao.parameters[0]
    return parametro === undefined ? [] : nomesDaLigacao(parametro.name, funcao.body)
  }
  if (ts.isArrowFunction(pai) && ts.isCallExpression(pai.parent)) {
    const quemChama = pai.parent.expression
    const nomeDaChamada = ts.isIdentifier(quemChama) ? quemChama.text : ts.isPropertyAccessExpression(quemChama) ? quemChama.name.text : ''
    if (nomeDaChamada === 'lazy') return ['default']
  }
  return TODOS
}

/**
 * `typeof import('./x')` sem `.Nome`: segue a variável ou o parâmetro que recebe esse tipo
 * (`const m: typeof import('./x') = await import(url)`, `(await import(url)) as typeof import('./x')`,
 * `(m: typeof import('./x')) => m.a`). Outro lugar (ex.: `importOriginal<typeof import()>`) marca todos.
 */
function usoDoTipoDoModulo(importDeTipo) {
  const pai = importDeTipo.parent
  if (ts.isVariableDeclaration(pai) && pai.type === importDeTipo) return nomesDaLigacao(pai.name)
  if (ts.isParameter(pai) && pai.type === importDeTipo) {
    const funcao = pai.parent
    return funcao.body === undefined ? TODOS : nomesDaLigacao(pai.name, funcao.body)
  }
  if ((ts.isAsExpression(pai) || ts.isTypeAssertionExpression(pai)) && pai.type === importDeTipo) {
    const avo = subirParenteses(pai)
    if (avo !== undefined && ts.isVariableDeclaration(avo) && avo.initializer !== undefined && desembrulhar(avo.initializer) === pai) return nomesDaLigacao(avo.name)
    if (avo !== undefined && ts.isPropertyAccessExpression(avo) && desembrulhar(avo.expression) === pai) return [avo.name.text]
  }
  return TODOS
}

function chavesDaFabrica(fabrica) {
  if (fabrica === undefined || !(ts.isArrowFunction(fabrica) || ts.isFunctionExpression(fabrica))) return []
  const objetos = []
  if (ts.isBlock(fabrica.body)) {
    for (const instrucao of fabrica.body.statements) {
      if (ts.isReturnStatement(instrucao) && instrucao.expression !== undefined) objetos.push(desembrulhar(instrucao.expression))
    }
  } else {
    objetos.push(desembrulhar(fabrica.body))
  }
  const chaves = []
  for (const objeto of objetos) {
    if (!ts.isObjectLiteralExpression(objeto)) continue
    for (const propriedade of objeto.properties) {
      const nome = propriedade.name
      if (nome !== undefined && (ts.isIdentifier(nome) || ts.isStringLiteral(nome))) chaves.push(nome.text)
    }
  }
  return chaves
}

// ---------------------------------------------------------------- exports de um módulo

function temModificador(instrucao, tipo) {
  return ts.canHaveModifiers(instrucao) && (ts.getModifiers(instrucao) ?? []).some((m) => m.kind === tipo)
}

function identificadoresDaLigacao(nome, saida = []) {
  if (ts.isIdentifier(nome)) saida.push(nome)
  else for (const elemento of nome.elements) if (!ts.isOmittedExpression(elemento)) identificadoresDaLigacao(elemento.name, saida)
  return saida
}

function tipoDaDeclaracao(instrucao) {
  if (ts.isFunctionDeclaration(instrucao)) return 'funcao'
  if (ts.isClassDeclaration(instrucao)) return 'classe'
  if (ts.isInterfaceDeclaration(instrucao)) return 'interface'
  if (ts.isTypeAliasDeclaration(instrucao)) return 'tipo'
  if (ts.isEnumDeclaration(instrucao)) return 'enum'
  if (ts.isModuleDeclaration(instrucao)) return 'namespace'
  return ts.SyntaxKind[instrucao.kind]
}

/** Exports declarados no arquivo: nome exportado → { linha, tipo, local, faixas }. `export *` não tem nome próprio. */
function coletarExports(sf) {
  const lista = new Map()
  const adicionar = (nome, no, tipo, local, faixa) => {
    const atual = lista.get(nome)
    // Sobrecarga de função e interface + const de mesmo nome: um export só.
    if (atual !== undefined) {
      if (faixa !== null) atual.faixas.push(faixa)
      return
    }
    lista.set(nome, { linha: linhaDe(sf, no), tipo, local, faixas: faixa === null ? [] : [faixa], referencias: 0 })
  }
  for (const instrucao of sf.statements) {
    if (ts.isExportAssignment(instrucao)) {
      if (!instrucao.isExportEquals) adicionar('default', instrucao, 'default', ts.isIdentifier(instrucao.expression) ? instrucao.expression.text : null, [instrucao.pos, instrucao.end])
      continue
    }
    if (ts.isExportDeclaration(instrucao)) {
      const clausula = instrucao.exportClause
      if (clausula === undefined) continue
      if (ts.isNamespaceExport(clausula)) {
        adicionar(clausula.name.text, instrucao, 'reexport', null, null)
        continue
      }
      const reexport = instrucao.moduleSpecifier !== undefined
      for (const elemento of clausula.elements) {
        adicionar(elemento.name.text, elemento, reexport ? 'reexport' : 'lista', reexport ? null : (elemento.propertyName ?? elemento.name).text, null)
      }
      continue
    }
    if (!temModificador(instrucao, ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isVariableStatement(instrucao)) {
      const tipo = instrucao.declarationList.flags & ts.NodeFlags.Const ? 'const' : 'let'
      for (const declaracao of instrucao.declarationList.declarations) {
        for (const id of identificadoresDaLigacao(declaracao.name)) adicionar(id.text, id, tipo, id.text, [declaracao.pos, declaracao.end])
      }
      continue
    }
    const local = instrucao.name !== undefined && ts.isIdentifier(instrucao.name) ? instrucao.name.text : null
    const faixa = [instrucao.pos, instrucao.end]
    if (temModificador(instrucao, ts.SyntaxKind.DefaultKeyword)) adicionar('default', instrucao, tipoDaDeclaracao(instrucao), local, faixa)
    else if (local !== null) adicionar(local, instrucao, tipoDaDeclaracao(instrucao), local, faixa)
  }
  return lista
}

// ---------------------------------------------------------------- leitura de um arquivo

function tipoDeScript(caminho) {
  if (caminho.endsWith('.tsx')) return ts.ScriptKind.TSX
  if (caminho.endsWith('.jsx')) return ts.ScriptKind.JSX
  return /\.[cm]?ts$/.test(caminho) ? ts.ScriptKind.TS : ts.ScriptKind.JS
}

function analisarArquivo(caminho) {
  const texto = fs.readFileSync(caminho, 'utf8')
  const sf = ts.createSourceFile(caminho, texto, ts.ScriptTarget.Latest, true, tipoDeScript(caminho))
  const modulo = modulos.get(chave(caminho))
  const dentroDoSrc = chave(caminho).startsWith(chave(SRC + path.sep))
  const tratados = new Set()
  let referenciasLocais = null
  if (modulo !== undefined) {
    modulo.exports = coletarExports(sf)
    modulo.linhas = texto.split('\n').length
    modulo.gerado = EH_GERADO.test(texto)
    referenciasLocais = new Map()
    for (const exportado of modulo.exports.values()) if (exportado.local !== null) referenciasLocais.set(exportado.local, [])
  }

  const usarCaminho = (literal, nomes, forma) => {
    tratados.add(literal)
    const resolvido = resolver(literal.text, caminho)
    if (resolvido.naoResolvido) naoResolvidos.push({ arquivo: relDaRaiz(caminho), linha: linhaDe(sf, literal), especificador: literal.text })
    if (resolvido.caminho !== undefined) marcarUso(resolvido.caminho, nomes, caminho, forma)
  }

  const tratarImport = (no) => {
    if (!ts.isStringLiteral(no.moduleSpecifier)) return
    const clausula = no.importClause
    if (clausula === undefined) return usarCaminho(no.moduleSpecifier, [])
    const nomes = []
    if (clausula.name !== undefined) nomes.push('default')
    const ligacoes = clausula.namedBindings
    if (ligacoes !== undefined && ts.isNamespaceImport(ligacoes)) {
      const lidos = usosDoIdentificador(ligacoes.name, sf)
      if (lidos === TODOS) return usarCaminho(no.moduleSpecifier, TODOS, 'import * as (ns usado inteiro)')
      nomes.push(...lidos)
    } else if (ligacoes !== undefined) {
      for (const elemento of ligacoes.elements) nomes.push((elemento.propertyName ?? elemento.name).text)
    }
    usarCaminho(no.moduleSpecifier, nomes)
  }

  const tratarReexport = (no) => {
    const clausula = no.exportClause
    if (clausula === undefined || ts.isNamespaceExport(clausula)) return usarCaminho(no.moduleSpecifier, TODOS, 'export * from')
    usarCaminho(no.moduleSpecifier, clausula.elements.map((elemento) => (elemento.propertyName ?? elemento.name).text))
  }

  const tratarGlob = (no) => {
    const primeiro = no.arguments[0]
    const literais = primeiro !== undefined && ts.isArrayLiteralExpression(primeiro) ? primeiro.elements.map(literalDe) : [literalDe(primeiro)]
    if (literais.some((literal) => literal === null)) {
      importsCalculados.push({ arquivo: relDaRaiz(caminho), linha: linhaDe(sf, no), forma: 'import.meta.glob' })
      return
    }
    let temQuery = false
    let nomeImportado = null
    const opcoes = no.arguments[1]
    if (opcoes !== undefined && ts.isObjectLiteralExpression(opcoes)) {
      for (const propriedade of opcoes.properties) {
        if (!ts.isPropertyAssignment(propriedade) || !(ts.isIdentifier(propriedade.name) || ts.isStringLiteral(propriedade.name))) continue
        const valor = literalDe(propriedade.initializer)
        if (valor === null) continue
        if (propriedade.name.text === 'query' || propriedade.name.text === 'as') temQuery = true
        if (propriedade.name.text === 'import') nomeImportado = valor.text
      }
    }
    const nomes = temQuery ? [] : nomeImportado !== null ? [nomeImportado] : TODOS
    const positivos = []
    const negativos = []
    for (const literal of literais) {
      tratados.add(literal)
      const negativo = literal.text.startsWith('!')
      const corpo = negativo ? literal.text.slice(1) : literal.text
      const absoluto = corpo.startsWith('/') ? path.join(CLIENT, corpo) : path.resolve(path.dirname(caminho), corpo)
      ;(negativo ? negativos : positivos).push(regexDoGlob(posix(absoluto)))
    }
    for (const real of arquivos.values()) {
      const alvo = posix(real)
      if (positivos.some((r) => r.test(alvo)) && !negativos.some((r) => r.test(alvo))) marcarUso(real, nomes, caminho, 'import.meta.glob')
    }
  }

  const tratarChamada = (no) => {
    const quemChama = no.expression
    if (quemChama.kind === ts.SyntaxKind.ImportKeyword) {
      const literal = literalDe(no.arguments[0])
      if (literal === null) importsCalculados.push({ arquivo: relDaRaiz(caminho), linha: linhaDe(sf, no), forma: 'import()' })
      else usarCaminho(literal, usoDoModuloCarregado(no), 'import() dinâmico')
      return
    }
    if (ts.isIdentifier(quemChama) && quemChama.text === 'require') {
      const literal = literalDe(no.arguments[0])
      if (literal !== null) usarCaminho(literal, TODOS, 'require')
      return
    }
    if (!ts.isPropertyAccessExpression(quemChama)) return
    const metodo = quemChama.name.text
    if (metodo === 'glob' && ts.isMetaProperty(quemChama.expression)) return tratarGlob(no)
    if (metodo === 'resolve' && ts.isIdentifier(quemChama.expression) && quemChama.expression.text === 'require') {
      const literal = literalDe(no.arguments[0])
      if (literal !== null) usarCaminho(literal, [])
      return
    }
    if (ehChamadaDoVi(no, METODOS_DO_VI_QUE_MOCKAM)) {
      const alvo = no.arguments[0]
      const literal = literalDe(alvo) ?? (ehImportDinamico(alvo) ? literalDe(alvo.arguments[0]) : null)
      if (literal !== null) usarCaminho(literal, chavesDaFabrica(no.arguments[1]))
      return
    }
    if (ehChamadaDoVi(no, METODOS_DO_VI_QUE_IMPORTAM)) {
      const literal = literalDe(no.arguments[0])
      if (literal !== null) usarCaminho(literal, usoDoModuloCarregado(no), 'vi.importActual')
    }
  }

  const tratarNew = (no) => {
    const args = no.arguments ?? []
    const literal = literalDe(args[0])
    const base = args[1]
    if (!ts.isIdentifier(no.expression) || no.expression.text !== 'URL' || literal === null || base === undefined) return
    if (ts.isPropertyAccessExpression(base) && base.name.text === 'url' && ts.isMetaProperty(base.expression)) usarCaminho(literal, [])
  }

  const tratarImportDeTipo = (no) => {
    const argumento = no.argument
    if (!ts.isLiteralTypeNode(argumento) || !ts.isStringLiteral(argumento.literal)) return
    if (no.qualifier === undefined) return usarCaminho(argumento.literal, usoDoTipoDoModulo(no), 'typeof import()')
    let primeiro = no.qualifier
    while (ts.isQualifiedName(primeiro)) primeiro = primeiro.left
    usarCaminho(argumento.literal, [primeiro.text])
  }

  const tratarTexto = (literal) => {
    const achado = CAMINHO_DE_SRC_EM_TEXTO.exec(literal.text)
    if (achado === null) return
    const resolvido = resolverBase(path.join(SRC, achado[1]))
    if (resolvido.caminho !== undefined) marcarUso(resolvido.caminho, TODOS, caminho, 'texto com caminho (fora do src)')
  }

  const contarReferencia = (id) => {
    const lista = referenciasLocais.get(id.text)
    if (lista === undefined || ehNomeDePropriedade(id) || ehNomeDeDeclaracao(id) || ts.isExportSpecifier(id.parent)) return
    lista.push(id.pos)
  }

  const visitar = (no) => {
    if (ts.isImportDeclaration(no)) tratarImport(no)
    else if (ts.isExportDeclaration(no) && no.moduleSpecifier !== undefined && ts.isStringLiteral(no.moduleSpecifier)) tratarReexport(no)
    else if (ts.isImportEqualsDeclaration(no) && ts.isExternalModuleReference(no.moduleReference) && ts.isStringLiteral(no.moduleReference.expression)) usarCaminho(no.moduleReference.expression, TODOS, 'import = require')
    else if (ts.isCallExpression(no)) tratarChamada(no)
    else if (ts.isNewExpression(no)) tratarNew(no)
    else if (ts.isImportTypeNode(no)) tratarImportDeTipo(no)
    else if (!dentroDoSrc && literalDe(no) !== null && !tratados.has(no)) tratarTexto(no)
    if (referenciasLocais !== null && ts.isIdentifier(no)) contarReferencia(no)
    ts.forEachChild(no, visitar)
  }
  visitar(sf)

  if (modulo !== undefined) {
    for (const exportado of modulo.exports.values()) {
      if (exportado.local === null) continue
      const dentroDaPropria = (pos) => exportado.faixas.some(([inicio, fim]) => pos >= inicio && pos < fim)
      exportado.referencias = referenciasLocais.get(exportado.local).filter((pos) => !dentroDaPropria(pos)).length
    }
  }
}

function lerHtml(caminho) {
  const texto = fs.readFileSync(caminho, 'utf8')
  for (const achado of texto.matchAll(SCRIPT_DO_HTML)) {
    const base = caminhoBase(achado[1], caminho)
    if (base === null) continue
    const resolvido = resolverBase(base)
    if (resolvido.caminho !== undefined) marcarEntrada(resolvido.caminho, `html: ${relDaRaiz(caminho)}`)
    else naoResolvidos.push({ arquivo: relDaRaiz(caminho), linha: texto.slice(0, achado.index).split('\n').length, especificador: achado[1] })
  }
}

// ---------------------------------------------------------------- grupos para remoção

/** Divide a árvore em pastas de até ITENS_POR_GRUPO itens; pasta maior se parte em subpastas e "só os arquivos da raiz". */
function unidadesPorPasta(contagemPorArquivo) {
  const raiz = { filhos: new Map(), diretos: 0, total: 0 }
  for (const [rel, quantos] of contagemPorArquivo) {
    let no = raiz
    no.total += quantos
    for (const parte of rel.split('/').slice(0, -1)) {
      if (!no.filhos.has(parte)) no.filhos.set(parte, { filhos: new Map(), diretos: 0, total: 0 })
      no = no.filhos.get(parte)
      no.total += quantos
    }
    no.diretos += quantos
  }
  const unidades = []
  const quebrar = (no, pasta) => {
    if (pasta !== '' && (no.total <= ITENS_POR_GRUPO || no.filhos.size === 0)) {
      unidades.push({ pasta, soRaiz: false, itens: no.total })
      return
    }
    if (no.diretos > 0) unidades.push({ pasta, soRaiz: true, itens: no.diretos })
    for (const nome of [...no.filhos.keys()].sort()) quebrar(no.filhos.get(nome), pasta === '' ? nome : `${pasta}/${nome}`)
  }
  quebrar(raiz, '')
  return unidades
}

const porPasta = (a, b) => (a.pasta < b.pasta ? -1 : a.pasta > b.pasta ? 1 : Number(b.soRaiz) - Number(a.soRaiz))

/**
 * Grupos equilibrados: a pasta maior vai para o grupo mais leve (LPT). Uma
 * partição na ordem das pastas deixava um grupo com 105 itens contra 12 de outro.
 */
function particionar(unidades, quantosGrupos) {
  const grupos = Array.from({ length: quantosGrupos }, () => ({ unidades: [], soma: 0 }))
  const maioresPrimeiro = [...unidades].sort((a, b) => b.itens - a.itens || porPasta(a, b))
  for (const unidade of maioresPrimeiro) {
    const maisLeve = grupos.reduce((menor, grupo) => (grupo.soma < menor.soma ? grupo : menor))
    maisLeve.unidades.push(unidade)
    maisLeve.soma += unidade.itens
  }
  return grupos
    .filter((grupo) => grupo.unidades.length > 0)
    .map((grupo) => grupo.unidades.sort(porPasta))
    .sort((a, b) => porPasta(a[0], b[0]))
}

function nomeDaPasta(unidade) {
  const pasta = unidade.pasta === '' ? 'client/src/' : `client/src/${unidade.pasta}/`
  return unidade.soRaiz ? `${pasta} (só os arquivos da raiz)` : pasta
}

function montarGrupos(arquivosSemImport, exportsSemUso) {
  const contagem = new Map()
  for (const item of [...arquivosSemImport, ...exportsSemUso]) {
    const rel = item.arquivo.slice('client/src/'.length)
    contagem.set(rel, (contagem.get(rel) ?? 0) + 1)
  }
  const total = arquivosSemImport.length + exportsSemUso.length
  if (total === 0) return []
  const unidades = unidadesPorPasta(contagem)
  const quantos = Math.min(GRUPOS_MAX, Math.max(GRUPOS_MIN, Math.ceil(total / ITENS_POR_GRUPO)))
  const grupos = particionar(unidades, quantos).map((lista, i) => ({
    numero: i + 1,
    pastas: lista.map(nomeDaPasta),
    unidades: lista,
    itens: lista.reduce((s, u) => s + u.itens, 0),
  }))
  const grupoDoArquivo = (arquivo) => {
    const rel = arquivo.slice('client/src/'.length)
    const pastaDoArquivo = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''
    for (const grupo of grupos) {
      for (const u of grupo.unidades) {
        if (u.soRaiz ? pastaDoArquivo === u.pasta : rel.startsWith(`${u.pasta}/`)) return grupo.numero
      }
    }
    return null
  }
  for (const item of [...arquivosSemImport, ...exportsSemUso]) item.grupo = grupoDoArquivo(item.arquivo)
  return grupos.map(({ numero, pastas, itens }) => {
    const topo = [...new Set(pastas.map((p) => p.replace('client/src/', '').split(/[/ ]/)[0] || 'raiz'))]
    return {
      numero,
      nome: `Grupo ${numero}: ${topo.join(', ')}`,
      pastas,
      itens,
      arquivos: arquivosSemImport.filter((a) => a.grupo === numero).length,
      exports: exportsSemUso.filter((e) => e.grupo === numero).length,
    }
  })
}

// ---------------------------------------------------------------- principal

function principal() {
  const args = lerArgumentos(process.argv.slice(2))
  const todos = PASTAS_LIDAS.flatMap((pasta) => listarArquivos(pasta, []))
  for (const caminho of todos) arquivos.set(chave(caminho), caminho)

  const prefixoDoSrc = chave(SRC + path.sep)
  for (const caminho of todos) {
    if (!chave(caminho).startsWith(prefixoDoSrc) || !EH_CODIGO.test(caminho) || EH_DTS.test(caminho)) continue
    modulos.set(chave(caminho), { caminho, exports: new Map(), usados: new Set(), todos: false, importadores: new Set(), entrada: null, linhas: 0, gerado: false, motivoDeTudo: null })
  }
  for (const modulo of modulos.values()) {
    const rel = relDoSrc(modulo.caminho)
    if (EH_TESTE.test(rel)) modulo.entrada = 'teste'
    else if (EH_WORKER.test(rel)) modulo.entrada = 'worker'
    const animacao = EH_ANIMACAO_DO_PACOTE.exec(rel)
    if (animacao !== null && !EH_TESTE.test(rel) && arquivos.has(chave(path.join(path.dirname(modulo.caminho), `${animacao[1]}.json`)))) {
      modulo.entrada = 'animacao do pacote'
      modulo.usados.add('default')
    }
  }

  let lidos = 0
  for (const caminho of todos) {
    if (caminho.endsWith('.html')) lerHtml(caminho)
    else if (EH_CODIGO.test(caminho)) analisarArquivo(caminho)
    else continue
    lidos++
  }

  const arquivosSemImport = []
  const exportsSemUso = []
  for (const modulo of modulos.values()) {
    const arquivo = relDaRaiz(modulo.caminho)
    const marcaDeGerado = modulo.gerado ? { gerado: true } : {}
    if (modulo.importadores.size === 0 && modulo.entrada === null) {
      arquivosSemImport.push({ arquivo, linhas: modulo.linhas, exports: modulo.exports.size, ...marcaDeGerado })
      continue
    }
    if (modulo.todos) continue
    for (const [nome, exportado] of modulo.exports) {
      if (modulo.usados.has(nome)) continue
      const acao = exportado.referencias > 0 ? 'tirar-export' : 'remover'
      exportsSemUso.push({ arquivo, linha: exportado.linha, nome, tipo: exportado.tipo, acao, ...marcaDeGerado })
    }
  }
  const porCaminho = (a, b) => (a.arquivo < b.arquivo ? -1 : a.arquivo > b.arquivo ? 1 : (a.linha ?? 0) - (b.linha ?? 0))
  arquivosSemImport.sort(porCaminho)
  exportsSemUso.sort(porCaminho)
  // Grupos só para o que sai do código (export sem uso nenhum e arquivo sem import).
  // "tirar-export" é outra tarefa (só apaga a palavra export) e fica com grupo null.
  const paraRemover = exportsSemUso.filter((e) => e.acao === 'remover')
  for (const item of exportsSemUso) if (item.acao !== 'remover') item.grupo = null
  const grupos = montarGrupos(arquivosSemImport, paraRemover)

  const totais = {
    arquivosLidos: lidos,
    modulosDoSrc: modulos.size,
    modulosComUsoDeTudo: [...modulos.values()].filter((m) => m.todos).length,
    exportsSemUso: exportsSemUso.length,
    remover: exportsSemUso.filter((e) => e.acao === 'remover').length,
    tirarExport: exportsSemUso.filter((e) => e.acao === 'tirar-export').length,
    arquivosSemImport: arquivosSemImport.length,
    linhasNosArquivosSemImport: arquivosSemImport.reduce((s, a) => s + a.linhas, 0),
    importsNaoResolvidos: naoResolvidos.length,
    importsCalculados: importsCalculados.length,
  }
  // Módulos que algum uso marcou por inteiro: os exports deles não foram conferidos nome a nome.
  const usadosPorInteiro = [...modulos.values()]
    .filter((m) => m.todos)
    .map((m) => ({ arquivo: relDaRaiz(m.caminho), forma: m.motivoDeTudo ?? 'desconhecida' }))
    .sort(porCaminho)
  const porForma = {}
  for (const item of usadosPorInteiro) porForma[item.forma] = (porForma[item.forma] ?? 0) + 1
  const relatorio = {
    geradoEm: new Date().toISOString(),
    comando: 'node scripts/codigo-morto.cjs',
    totais,
    grupos,
    arquivosSemImport,
    exportsSemUso,
    usadosPorInteiro: { porForma, lista: usadosPorInteiro },
    importsNaoResolvidos: naoResolvidos,
    importsCalculados,
  }
  fs.mkdirSync(path.dirname(args.saida), { recursive: true })
  fs.writeFileSync(args.saida, JSON.stringify(relatorio, null, 2) + '\n')

  console.log(`Lidos ${lidos} arquivos (${modulos.size} módulos de client/src; ${totais.modulosComUsoDeTudo} usados por inteiro, sem conferência nome a nome).`)
  console.log(`Exports sem uso: ${totais.exportsSemUso} (${totais.remover} para remover, ${totais.tirarExport} para tirar o export).`)
  console.log(`Arquivos sem import: ${totais.arquivosSemImport} (${totais.linhasNosArquivosSemImport} linhas).`)
  if (naoResolvidos.length > 0) console.log(`ATENÇÃO: ${naoResolvidos.length} import(s) que não resolvem (lista no JSON).`)
  if (importsCalculados.length > 0) console.log(`ATENÇÃO: ${importsCalculados.length} import(s) com caminho calculado (lista no JSON): confira à mão.`)
  for (const grupo of grupos) console.log(`  ${grupo.nome}: ${grupo.itens} itens (${grupo.exports} exports, ${grupo.arquivos} arquivos) em ${grupo.pastas.length} pasta(s)`)
  const saidaNoRepo = !path.relative(RAIZ, args.saida).startsWith('..')
  console.log(`Lista completa: ${saidaNoRepo ? relDaRaiz(args.saida) : args.saida}`)
}

try {
  principal()
} catch (erro) {
  if (erro instanceof ErroDeUso) {
    console.error(`codigo-morto: ${erro.message}`)
    process.exit(2)
  }
  throw erro
}
