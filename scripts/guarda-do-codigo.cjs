#!/usr/bin/env node
/*
 * GUARDA DO CÓDIGO — catraca de tamanho e muros de import (Fase 1, item 3 de
 * docs/planos/arrumacao-2026-12/PLANO.md).
 *
 * COMO RODAR (da raiz do repositório):
 *
 *   node scripts/guarda-do-codigo.cjs                   # confere; código 1 se houver problema NOVO
 *   node scripts/guarda-do-codigo.cjs --atualizar-base  # só ABAIXA a base (nunca sobe) e confere
 *   node scripts/guarda-do-codigo.cjs --criar-base      # grava a base do zero; recusa se ela já existe
 *
 * O QUE CONFERE (regras em scripts/guarda-do-codigo.config.json):
 *   1. Catraca de tamanho: arquivo de lógica (.ts/.tsx de client/src, .rs de
 *      desktop/src-tauri/src; teste, spec e .d.ts ficam fora) tem até
 *      `limiteDeLinhas`. Quem já passava disso está na linha de base
 *      (scripts/guarda-do-codigo.base.json) e só pode diminuir. Tabelas de
 *      dados e arte gerada ficam em `excecoes`.
 *   2. Muros de import: arquivo que casa com `de` não importa pacote de
 *      `pacotesProibidos` nem caminho de `caminhosProibidos`. Vale também para
 *      `import type`. As violações de hoje estão na base como conhecidas (como o
 *      Packwerk da Shopify): só as novas reprovam.
 *   3. Textos proibidos: arquivo que casa com `de` não escreve `texto` no código
 *      (comentário não conta), a não ser os de `permitidos`. Não tem linha de
 *      base: achou, reprova.
 *   4. Arquivo chamado que não existe: estilo, imagem, som ou dado importado por
 *      caminho relativo tem de estar lá. O compilador não confere esses imports, e
 *      um estilo que mudou de pasta derrubava a tela com tudo verde (01/01/2027).
 *
 * SAÍDA: os problemas novos e, no fim, sempre as duas contagens (tudo que existe,
 * base incluída) e o veredito "GUARDA OK" ou "GUARDA REPROVOU: <motivo>".
 * Código de saída: 0 ok, 1 reprovou, 2 erro de uso ou de configuração.
 *
 * LIMITES CONHECIDOS: os imports saem de um leitor leve (sem o compilador), que
 * apaga comentários e o miolo de template string antes de procurar `from '...'`,
 * `import '...'`, `import('...')` e `require('...')`. Arquivo da base renomeado
 * conta como arquivo novo: mude o caminho na base no mesmo commit.
 */
'use strict'
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..')
const CAMINHO_CONFIG = path.join(__dirname, 'guarda-do-codigo.config.json')
const CAMINHO_BASE = path.join(__dirname, 'guarda-do-codigo.base.json')

const SAIDA_OK = 0
const SAIDA_REPROVOU = 1
const SAIDA_ERRO = 2

const MAX_PROBLEMAS_LISTADOS = 30
const EXTENSOES_COM_IMPORT = ['.ts', '.tsx']
const SUFIXOS_DE_RESOLUCAO = ['', '.ts', '.tsx', '.d.ts', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js']
/** O que não é código e o compilador deixa passar mesmo sem existir. */
const RE_NAO_CODIGO = /\.(?:css|json|webp|png|jpe?g|svg|gif|avif|mp3|ogg|wav|webm|mp4|woff2?|ttf|wasm|glsl|txt|html)$/i
const SOBRE_A_BASE =
  'Gerado por scripts/guarda-do-codigo.cjs. Não edite à mão para subir número: a base só desce ' +
  '(rode --atualizar-base depois de encolher um arquivo ou tirar um import proibido).'

const USO = [
  'uso: node scripts/guarda-do-codigo.cjs [--atualizar-base | --criar-base]',
  '  sem opção         confere; código 1 se houver problema novo',
  '  --atualizar-base  só abaixa contagens e tira da base o que já está dentro da regra',
  '  --criar-base      grava a base do zero (recusa se ela já existe)',
].join('\n')

class ErroDeUso extends Error {}

// ---------- utilidades ----------

function paraRelativo(caminhoAbsoluto) {
  return path.relative(RAIZ, caminhoAbsoluto).split(path.sep).join('/')
}

function plural(n, singular, varios) {
  return `${n} ${n === 1 ? singular : varios}`
}

/** Glob para RegExp: `*` dentro de uma pasta, `**` em qualquer profundidade; `x/**` casa também a pasta `x`. */
function globParaRegex(glob) {
  if (glob.endsWith('/**')) {
    return new RegExp('^' + escaparGlob(glob.slice(0, -3)) + '(?:/.*)?$')
  }
  return new RegExp('^' + escaparGlob(glob) + '$')
}

function escaparGlob(glob) {
  let re = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') {
        re += '(?:.*/)?'
        i += 2
      } else {
        re += '.*'
        i += 1
      }
    } else if (c === '*') {
      re += '[^/]*'
    } else if ('\\^$+?.()|{}[]'.includes(c)) {
      re += '\\' + c
    } else {
      re += c
    }
  }
  return re
}

function casaAlgum(regexes, caminho) {
  return regexes.some((re) => re.test(caminho))
}

function contarLinhas(texto) {
  if (texto.length === 0) return 0
  let linhas = 1
  let i = texto.indexOf('\n')
  while (i !== -1) {
    linhas++
    i = texto.indexOf('\n', i + 1)
  }
  // Arquivo que termina com quebra de linha não ganha uma linha vazia a mais (igual ao editor).
  return texto.endsWith('\n') ? linhas - 1 : linhas
}

function linhaDoIndice(texto, indice) {
  let linha = 1
  let i = texto.indexOf('\n')
  while (i !== -1 && i < indice) {
    linha++
    i = texto.indexOf('\n', i + 1)
  }
  return linha
}

function lerJson(caminho, nome) {
  let texto
  try {
    texto = fs.readFileSync(caminho, 'utf8')
  } catch (erro) {
    throw new ErroDeUso(`não consegui ler ${nome} (${paraRelativo(caminho)}): ${erro.message}`)
  }
  try {
    return JSON.parse(texto)
  } catch (erro) {
    throw new ErroDeUso(`${nome} não é JSON válido (${paraRelativo(caminho)}): ${erro.message}`)
  }
}

function gravarJson(caminho, valor) {
  fs.writeFileSync(caminho, JSON.stringify(valor, null, 2) + '\n', 'utf8')
}

function objetoOrdenado(mapa) {
  const saida = {}
  for (const chave of [...mapa.keys()].sort()) saida[chave] = mapa.get(chave)
  return saida
}

// ---------- configuração e base ----------

function exigirListaDeTexto(valor, onde) {
  if (!Array.isArray(valor) || valor.some((item) => typeof item !== 'string')) {
    throw new ErroDeUso(`config: ${onde} precisa ser lista de texto`)
  }
}

function lerConfig() {
  const bruta = lerJson(CAMINHO_CONFIG, 'a configuração')
  const limite = bruta.limiteDeLinhas
  if (!Number.isInteger(limite) || limite <= 0) throw new ErroDeUso('config: limiteDeLinhas precisa ser inteiro positivo')
  const tamanho = bruta.tamanho
  if (!tamanho || !Array.isArray(tamanho.pastas) || tamanho.pastas.length === 0) {
    throw new ErroDeUso('config: tamanho.pastas precisa ter ao menos uma pasta')
  }
  for (const item of tamanho.pastas) {
    if (typeof item.pasta !== 'string') throw new ErroDeUso('config: cada tamanho.pastas[].pasta precisa ser texto')
    exigirListaDeTexto(item.extensoes, `extensoes de ${item.pasta}`)
  }
  exigirListaDeTexto(tamanho.foraSempre, 'tamanho.foraSempre')
  exigirListaDeTexto(tamanho.excecoes, 'tamanho.excecoes')
  const aliases = bruta.aliases === undefined ? {} : bruta.aliases
  if (typeof aliases !== 'object' || aliases === null || Object.values(aliases).some((v) => typeof v !== 'string')) {
    throw new ErroDeUso('config: aliases precisa ser objeto de texto para texto')
  }
  if (!Array.isArray(bruta.muros)) throw new ErroDeUso('config: muros precisa ser lista')
  const ids = new Set()
  const muros = bruta.muros.map((muro) => {
    if (typeof muro.id !== 'string' || ids.has(muro.id)) throw new ErroDeUso('config: cada muro precisa de id único')
    ids.add(muro.id)
    exigirListaDeTexto(muro.de, `muros[${muro.id}].de`)
    exigirListaDeTexto(muro.pacotesProibidos, `muros[${muro.id}].pacotesProibidos`)
    exigirListaDeTexto(muro.caminhosProibidos, `muros[${muro.id}].caminhosProibidos`)
    return {
      id: muro.id,
      de: muro.de.map(globParaRegex),
      pacotesProibidos: muro.pacotesProibidos,
      caminhosProibidos: muro.caminhosProibidos.map(globParaRegex),
    }
  })
  const textosProibidos = lerTextosProibidos(bruta.textosProibidos)
  return {
    limite,
    pastas: tamanho.pastas,
    foraSempre: tamanho.foraSempre.map(globParaRegex),
    excecoes: tamanho.excecoes.map(globParaRegex),
    aliases: Object.entries(aliases),
    muros,
    textosProibidos,
  }
}

function lerTextosProibidos(bruta) {
  if (bruta === undefined) return []
  if (!Array.isArray(bruta)) throw new ErroDeUso('config: textosProibidos precisa ser lista')
  const ids = new Set()
  return bruta.map((regra) => {
    if (typeof regra.id !== 'string' || ids.has(regra.id)) throw new ErroDeUso('config: cada textosProibidos precisa de id único')
    ids.add(regra.id)
    if (typeof regra.texto !== 'string' || regra.texto === '') throw new ErroDeUso(`config: textosProibidos[${regra.id}].texto precisa ser texto`)
    if (typeof regra.descricao !== 'string') throw new ErroDeUso(`config: textosProibidos[${regra.id}].descricao precisa ser texto`)
    exigirListaDeTexto(regra.de, `textosProibidos[${regra.id}].de`)
    exigirListaDeTexto(regra.permitidos, `textosProibidos[${regra.id}].permitidos`)
    return {
      id: regra.id,
      descricao: regra.descricao,
      texto: regra.texto,
      de: regra.de.map(globParaRegex),
      permitidos: regra.permitidos.map(globParaRegex),
    }
  })
}

/** Base ausente = base vazia (tudo acima do limite reprova). */
function lerBase() {
  if (!fs.existsSync(CAMINHO_BASE)) return { existe: false, tamanho: new Map(), imports: new Map() }
  const bruta = lerJson(CAMINHO_BASE, 'a linha de base')
  const tamanho = new Map()
  for (const [arquivo, linhas] of Object.entries(bruta.tamanho || {})) {
    if (!Number.isInteger(linhas) || linhas < 0) throw new ErroDeUso(`base: contagem inválida para ${arquivo}`)
    tamanho.set(arquivo, linhas)
  }
  const imports = new Map()
  for (const [muro, lista] of Object.entries(bruta.imports || {})) {
    if (!Array.isArray(lista) || lista.some((item) => typeof item !== 'string')) {
      throw new ErroDeUso(`base: imports.${muro} precisa ser lista de texto`)
    }
    imports.set(muro, new Set(lista))
  }
  return { existe: true, tamanho, imports }
}

function gravarBase(tamanho, imports) {
  const importsOrdenados = new Map()
  for (const [muro, chaves] of imports) {
    if (chaves.size > 0) importsOrdenados.set(muro, [...chaves].sort())
  }
  gravarJson(CAMINHO_BASE, {
    sobre: SOBRE_A_BASE,
    tamanho: objetoOrdenado(tamanho),
    imports: objetoOrdenado(importsOrdenados),
  })
}

// ---------- leitura dos arquivos ----------

/** Todos os arquivos da pasta (qualquer extensão), sem pasta oculta nem node_modules. */
function listarArquivos(pastaRelativa) {
  const inicio = path.join(RAIZ, pastaRelativa)
  if (!fs.existsSync(inicio)) throw new ErroDeUso(`config: a pasta ${pastaRelativa} não existe`)
  const achados = []
  const pilha = [inicio]
  while (pilha.length > 0) {
    const pasta = pilha.pop()
    for (const entrada of fs.readdirSync(pasta, { withFileTypes: true })) {
      const completo = path.join(pasta, entrada.name)
      if (entrada.isDirectory()) {
        if (!entrada.name.startsWith('.') && entrada.name !== 'node_modules') pilha.push(completo)
      } else if (entrada.isFile()) {
        achados.push(paraRelativo(completo))
      }
    }
  }
  return achados
}

/**
 * Apaga comentários e o miolo de template string (troca por espaço, mantendo as
 * quebras de linha, para a posição continuar valendo). String com aspas fica:
 * o especificador do import mora nela. String com aspas para na quebra de linha,
 * para um apóstrofo solto em texto de JSX não engolir o resto do arquivo.
 */
function limparCodigo(texto) {
  const tamanho = texto.length
  const apagar = (de, ate) => texto.slice(de, ate).replace(/[^\n]/g, ' ')
  let saida = ''
  let copiadoAte = 0
  let i = 0
  while (i < tamanho) {
    const c = texto[i]
    const proximo = texto[i + 1]
    if (c === '/' && proximo === '/') {
      const quebra = texto.indexOf('\n', i)
      const fim = quebra === -1 ? tamanho : quebra
      saida += texto.slice(copiadoAte, i) + apagar(i, fim)
      i = copiadoAte = fim
    } else if (c === '/' && proximo === '*') {
      const fecho = texto.indexOf('*/', i + 2)
      const fim = fecho === -1 ? tamanho : fecho + 2
      saida += texto.slice(copiadoAte, i) + apagar(i, fim)
      i = copiadoAte = fim
    } else if (c === '`') {
      let j = i + 1
      while (j < tamanho && texto[j] !== '`') j += texto[j] === '\\' ? 2 : 1
      const fecho = Math.min(j, tamanho)
      saida += texto.slice(copiadoAte, i + 1) + apagar(i + 1, fecho)
      i = copiadoAte = fecho
      if (fecho < tamanho) {
        saida += '`'
        i = copiadoAte = fecho + 1
      }
    } else if (c === "'" || c === '"') {
      let j = i + 1
      while (j < tamanho && texto[j] !== c && texto[j] !== '\n') j += texto[j] === '\\' ? 2 : 1
      i = Math.min(j + 1, tamanho)
    } else {
      i++
    }
  }
  return saida + texto.slice(copiadoAte)
}

// `from '...'`, `import '...'`, `import('...')`, `require('...')`; o lookbehind evita `Array.from('x')`.
const RE_ESPECIFICADOR = /(?<![\w$.])(?:from|import|require)\s*\(?\s*(['"])([^'"\n]+)\1/g

function extrairImports(texto) {
  const limpo = limparCodigo(texto)
  const achados = []
  RE_ESPECIFICADOR.lastIndex = 0
  let casamento = RE_ESPECIFICADOR.exec(limpo)
  while (casamento !== null) {
    achados.push({ especificador: casamento[2], indice: casamento.index })
    casamento = RE_ESPECIFICADOR.exec(limpo)
  }
  return achados
}

function resolverImport(especificador, arquivo, config, arquivosConhecidos) {
  const semConsulta = especificador.replace(/[?#].*$/, '')
  let base = null
  if (semConsulta === '.' || semConsulta === '..' || semConsulta.startsWith('./') || semConsulta.startsWith('../')) {
    base = path.posix.normalize(path.posix.join(path.posix.dirname(arquivo), semConsulta))
  } else {
    for (const [prefixo, destino] of config.aliases) {
      if (semConsulta.startsWith(prefixo)) {
        base = path.posix.normalize(destino + semConsulta.slice(prefixo.length))
        break
      }
    }
  }
  if (base === null) return { pacote: semConsulta, caminho: null }
  const candidatos = SUFIXOS_DE_RESOLUCAO.map((sufixo) => base + sufixo)
  // `import './x.js'` em TS aponta para x.ts.
  if (base.endsWith('.js')) candidatos.push(base.slice(0, -3) + '.ts', base.slice(0, -3) + '.tsx')
  const achado = candidatos.find((candidato) => arquivosConhecidos.has(candidato))
  return { pacote: null, caminho: achado === undefined ? base : achado }
}

function pacoteProibido(padrao, pacote) {
  if (padrao.endsWith('/*')) return pacote.startsWith(padrao.slice(0, -1))
  return pacote === padrao || pacote.startsWith(padrao + '/')
}

/** Os imports relativos de estilo, imagem, som e dado que não estão no disco. */
function acharArquivosQueFaltam(arquivo, texto) {
  return extrairImports(texto).flatMap(({ especificador, indice }) => {
    const alvo = especificador.replace(/[?#].*$/, '')
    if (!/^\.{1,2}\//.test(alvo) || !RE_NAO_CODIGO.test(alvo)) return []
    const caminho = path.posix.normalize(path.posix.join(path.posix.dirname(arquivo), alvo))
    return fs.existsSync(path.join(RAIZ, caminho)) ? [] : [{ arquivo, linha: linhaDoIndice(texto, indice), caminho }]
  })
}

/** Cada linha do código (fora de comentário) que escreve um texto proibido. */
function acharTextosProibidos(regras, arquivo, texto) {
  const achados = []
  for (const regra of regras) {
    // O arquivo quase nunca tem o texto: só limpa os comentários de quem tem.
    if (!texto.includes(regra.texto)) continue
    const limpo = limparCodigo(texto)
    for (let i = limpo.indexOf(regra.texto); i !== -1; i = limpo.indexOf(regra.texto, i + regra.texto.length)) {
      achados.push({ regra: regra.id, descricao: regra.descricao, arquivo, linha: linhaDoIndice(texto, i) })
    }
  }
  return achados
}

function medir(config) {
  const arquivosConhecidos = new Set()
  const deLogica = []
  for (const { pasta, extensoes } of config.pastas) {
    for (const arquivo of listarArquivos(pasta)) {
      arquivosConhecidos.add(arquivo)
      if (extensoes.some((ext) => arquivo.endsWith(ext)) && !casaAlgum(config.foraSempre, arquivo)) deLogica.push(arquivo)
    }
  }
  deLogica.sort()

  const tamanhos = new Map()
  /** muro -> chave "arquivo -> alvo" -> primeira ocorrência */
  const violacoes = new Map(config.muros.map((muro) => [muro.id, new Map()]))
  const textos = []
  const faltam = []
  for (const arquivo of deLogica) {
    const naExcecao = casaAlgum(config.excecoes, arquivo)
    const temImport = EXTENSOES_COM_IMPORT.some((ext) => arquivo.endsWith(ext))
    const muros = temImport ? config.muros.filter((muro) => casaAlgum(muro.de, arquivo)) : []
    const regrasDeTexto = config.textosProibidos.filter((regra) => casaAlgum(regra.de, arquivo) && !casaAlgum(regra.permitidos, arquivo))
    if (naExcecao && !temImport && regrasDeTexto.length === 0) continue
    const texto = fs.readFileSync(path.join(RAIZ, arquivo), 'utf8')
    if (!naExcecao) tamanhos.set(arquivo, contarLinhas(texto))
    textos.push(...acharTextosProibidos(regrasDeTexto, arquivo, texto))
    if (temImport) faltam.push(...acharArquivosQueFaltam(arquivo, texto))
    if (muros.length === 0) continue
    for (const { especificador, indice } of extrairImports(texto)) {
      const alvo = resolverImport(especificador, arquivo, config, arquivosConhecidos)
      for (const muro of muros) {
        const proibido = alvo.pacote !== null
          ? muro.pacotesProibidos.some((padrao) => pacoteProibido(padrao, alvo.pacote))
          : casaAlgum(muro.caminhosProibidos, alvo.caminho)
        if (!proibido) continue
        const chave = `${arquivo} -> ${alvo.pacote !== null ? alvo.pacote : alvo.caminho}`
        const doMuro = violacoes.get(muro.id)
        if (!doMuro.has(chave)) doMuro.set(chave, { arquivo, linha: linhaDoIndice(texto, indice) })
      }
    }
  }
  return { arquivosDeLogica: deLogica.length, tamanhos, violacoes, textos, faltam }
}

// ---------- base: criar e abaixar ----------

function criarBase(config, medicao) {
  const tamanho = new Map([...medicao.tamanhos].filter(([, linhas]) => linhas > config.limite))
  const imports = new Map([...medicao.violacoes].map(([muro, chaves]) => [muro, new Set(chaves.keys())]))
  gravarBase(tamanho, imports)
  return { tamanho, imports }
}

/** Só abaixa: contagem nunca sobe e nada novo entra. Devolve a base nova e o que mudou. */
function abaixarBase(config, base, medicao) {
  const tamanho = new Map()
  const mudancas = []
  for (const [arquivo, gravado] of base.tamanho) {
    const atual = medicao.tamanhos.get(arquivo)
    if (atual === undefined) {
      mudancas.push(`saiu da base: ${arquivo} (não existe mais ou virou exceção)`)
    } else if (atual <= config.limite) {
      mudancas.push(`saiu da base: ${arquivo} (${atual} linhas, dentro do limite)`)
    } else if (atual < gravado) {
      tamanho.set(arquivo, atual)
      mudancas.push(`abaixou: ${arquivo} ${gravado} -> ${atual}`)
    } else {
      tamanho.set(arquivo, gravado)
    }
  }
  const imports = new Map()
  for (const [muro, chaves] of base.imports) {
    const atuais = medicao.violacoes.get(muro) || new Map()
    const mantidas = new Set()
    for (const chave of chaves) {
      if (atuais.has(chave)) mantidas.add(chave)
      else mudancas.push(`import resolvido [${muro}]: ${chave}`)
    }
    imports.set(muro, mantidas)
  }
  return { base: { existe: true, tamanho, imports }, mudancas }
}

// ---------- comparação e relatório ----------

function comparar(config, base, medicao) {
  const problemas = []
  let novosAcima = 0
  let cresceram = 0
  for (const [arquivo, linhas] of medicao.tamanhos) {
    if (linhas <= config.limite) continue
    const gravado = base.tamanho.get(arquivo)
    if (gravado === undefined) {
      novosAcima++
      problemas.push(`${arquivo}: ${linhas} linhas, passou do limite de ${config.limite} (fora da base)`)
    } else if (linhas > gravado) {
      cresceram++
      problemas.push(`${arquivo}: ${linhas} linhas, cresceu acima da base (${gravado})`)
    }
  }
  let importsNovos = 0
  for (const [muro, chaves] of medicao.violacoes) {
    const conhecidas = base.imports.get(muro) || new Set()
    for (const [chave, { arquivo, linha }] of chaves) {
      if (conhecidas.has(chave)) continue
      importsNovos++
      problemas.push(`${arquivo}:${linha} importa ${chave.slice(arquivo.length + 4)} [${muro}]`)
    }
  }

  for (const { regra, descricao, arquivo, linha } of medicao.textos) {
    problemas.push(`${arquivo}:${linha} texto proibido [${regra}]: ${descricao}`)
  }

  for (const { arquivo, linha, caminho } of medicao.faltam) problemas.push(`${arquivo}:${linha} importa ${caminho}, que não existe`)

  let melhorias = 0
  for (const [arquivo, gravado] of base.tamanho) {
    const atual = medicao.tamanhos.get(arquivo)
    if (atual === undefined || atual < gravado) melhorias++
  }
  for (const [muro, chaves] of base.imports) {
    const atuais = medicao.violacoes.get(muro) || new Map()
    for (const chave of chaves) if (!atuais.has(chave)) melhorias++
  }

  const motivos = []
  if (novosAcima > 0) motivos.push(`${plural(novosAcima, 'arquivo novo', 'arquivos novos')} acima de ${config.limite} linhas`)
  if (cresceram > 0) motivos.push(`${plural(cresceram, 'arquivo da base cresceu', 'arquivos da base cresceram')}`)
  if (importsNovos > 0) motivos.push(`${plural(importsNovos, 'import proibido novo', 'imports proibidos novos')}`)
  if (medicao.textos.length > 0) motivos.push(plural(medicao.textos.length, 'texto proibido', 'textos proibidos'))
  if (medicao.faltam.length > 0) motivos.push(plural(medicao.faltam.length, 'arquivo importado que não existe', 'arquivos importados que não existem'))
  return { problemas, motivos, melhorias }
}

function imprimirRelatorio(config, medicao, resultado, segundos) {
  console.log(`Guarda do código: ${medicao.arquivosDeLogica} arquivos de lógica lidos em ${segundos.toFixed(1)} s`)
  if (resultado.melhorias > 0) {
    console.log(`Melhorou desde a base em ${plural(resultado.melhorias, 'ponto', 'pontos')}: rode node scripts/guarda-do-codigo.cjs --atualizar-base`)
  }
  if (resultado.problemas.length > 0) {
    console.log('Problemas novos:')
    for (const problema of resultado.problemas.slice(0, MAX_PROBLEMAS_LISTADOS)) console.log(`  - ${problema}`)
    const resto = resultado.problemas.length - MAX_PROBLEMAS_LISTADOS
    if (resto > 0) console.log(`  ... e mais ${resto}`)
  }
  const acima = [...medicao.tamanhos.values()].filter((linhas) => linhas > config.limite).length
  let proibidos = 0
  for (const chaves of medicao.violacoes.values()) proibidos += chaves.size
  console.log(`${acima} arquivos de lógica acima de ${config.limite} linhas`)
  console.log(`${proibidos} imports proibidos`)
  console.log(`${medicao.textos.length} textos proibidos`)
  console.log(`${medicao.faltam.length} arquivos importados que não existem`)
  console.log(resultado.motivos.length === 0 ? 'GUARDA OK' : `GUARDA REPROVOU: ${resultado.motivos.join('; ')}`)
}

function lerModo(argumentos) {
  if (argumentos.length === 0) return 'conferir'
  if (argumentos.length === 1 && argumentos[0] === '--atualizar-base') return 'atualizar'
  if (argumentos.length === 1 && argumentos[0] === '--criar-base') return 'criar'
  throw new ErroDeUso(`opção desconhecida: ${argumentos.join(' ')}\n${USO}`)
}

function principal(argumentos) {
  const inicio = process.hrtime.bigint()
  const modo = lerModo(argumentos)
  const config = lerConfig()
  let base = lerBase()
  if (modo === 'criar' && base.existe) {
    throw new ErroDeUso('a linha de base já existe; para abaixar use --atualizar-base (criar de novo apagaria a catraca)')
  }
  const medicao = medir(config)
  if (modo === 'criar') {
    base = { existe: true, ...criarBase(config, medicao) }
    console.log(`Linha de base criada em ${paraRelativo(CAMINHO_BASE)}`)
  } else if (modo === 'atualizar') {
    if (!base.existe) throw new ErroDeUso('não há linha de base para abaixar; crie com --criar-base')
    const { base: nova, mudancas } = abaixarBase(config, base, medicao)
    base = nova
    if (mudancas.length === 0) {
      console.log('Linha de base sem mudança')
    } else {
      gravarBase(base.tamanho, base.imports)
      console.log(`Linha de base atualizada (${plural(mudancas.length, 'mudança', 'mudanças')}):`)
      for (const mudanca of mudancas) console.log(`  - ${mudanca}`)
    }
  }
  const resultado = comparar(config, base, medicao)
  const segundos = Number(process.hrtime.bigint() - inicio) / 1e9
  imprimirRelatorio(config, medicao, resultado, segundos)
  return resultado.motivos.length === 0 ? SAIDA_OK : SAIDA_REPROVOU
}

try {
  process.exitCode = principal(process.argv.slice(2))
} catch (erro) {
  // Erro inesperado também sai com 2: código 1 é reservado para "reprovou", e quem chama decide por ele.
  console.error(erro instanceof ErroDeUso ? `guarda-do-codigo: ${erro.message}` : erro)
  process.exitCode = SAIDA_ERRO
}
