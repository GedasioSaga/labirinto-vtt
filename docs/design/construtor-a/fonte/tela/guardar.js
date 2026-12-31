/**
 * GUARDAR: a cidade fica no próprio navegador, sozinha, e volta de onde parou. As tabelas vão em blocos e só o bloco que
 * mudou se regrava, tudo numa transação só: ou a cidade inteira daquele instante fica guardada, ou fica a anterior.
 * Também vai para um arquivo e volta dele.
 */
import { TABELAS, emDados, porQueNaoAbre } from '../arquivo.js'

const [BANCO, GAVETA, FICHA] = ['construtor-de-cidade', 'cidade', 'ficha']
/** Registros por bloco, pelo número deles. */
const BLOCO = 512
/** Quanto espera, depois da última mudança, para guardar, em ms. */
const ESPERA = 1200
const MAIOR_ARQUIVO = 60 * 1024 * 1024
const blocoDe = (tabela, id) => `${tabela}|${Math.floor(id / BLOCO)}`

/** O banco do navegador, ou `null` onde ele não deixa guardar. */
function abrirBanco() {
  return new Promise((pronto) => {
    try {
      const pedido = indexedDB.open(BANCO, 1)
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(GAVETA)
      pedido.onsuccess = () => pronto(pedido.result)
      pedido.onerror = pedido.onblocked = () => pronto(null)
    } catch {
      pronto(null)
    }
  })
}

/** Grava uma lista de `[chave, valor]`, um por vez, para nenhum pedaço segurar a tela. */
function gravarLista(banco, lista, limpar) {
  return new Promise((pronto) => {
    const vez = banco.transaction(GAVETA, 'readwrite')
    const gaveta = vez.objectStore(GAVETA)
    if (limpar) gaveta.clear()
    let k = 0
    const passo = () => {
      if (k >= lista.length) return
      const [chave, valor] = lista[k]
      k += 1
      const feito = valor && valor.length !== 0 ? gaveta.put(valor, chave) : gaveta.delete(chave)
      feito.onsuccess = passo
    }
    passo()
    vez.oncomplete = () => pronto(true)
    vez.onerror = vez.onabort = () => pronto(false)
  })
}

function lerTudo(banco) {
  return new Promise((pronto) => {
    const gaveta = banco.transaction(GAVETA).objectStore(GAVETA)
    const [chaves, valores] = [gaveta.getAllKeys(), gaveta.getAll()]
    valores.onsuccess = () => pronto(new Map(chaves.result.map((chave, k) => [chave, valores.result[k]])))
    valores.onerror = chaves.onerror = () => pronto(new Map())
  })
}

/** A cidade guardada neste navegador, em dados; `null` se não há ou se ela não abre. */
export async function lerGuardada() {
  const banco = await abrirBanco()
  if (!banco) return null
  const tudo = await lerTudo(banco)
  banco.close()
  const ficha = tudo.get(FICHA)
  if (!ficha) return null
  const tabelas = Object.fromEntries(TABELAS.map((nome) => [nome, []]))
  for (const [chave, lista] of tudo) if (chave !== FICHA) tabelas[chave.split('|')[0]].push(...lista)
  const dado = { ...ficha, tabelas }
  return porQueNaoAbre(dado) ? null : dado
}

/** `tudoNovo`: a cidade desta página ainda não é a guardada, e toma o lugar dela. */
export async function criarGuarda({ app, mapa, tudoNovo }) {
  const { c } = app
  const banco = await abrirBanco()
  const sujos = new Set()
  let [limpar, falta, gravando, relogio] = [tudoNovo, false, false, 0]
  const guarda = { estado: banco ? 'pronta' : 'sem-lugar', quando: null, salvarArquivo, abrirArquivo }
  if (!banco) return guarda
  c.mesa.avisados.push((mudou) => {
    for (const m of mudou) sujos.add(blocoDe(m.tabela, m.id))
    marcar()
  })
  for (const oQue of ['barra', 'vista']) app.ouvir(oQue, marcar)
  // Quem fecha a página logo depois de mexer não perde a última mudança.
  addEventListener('visibilitychange', () => { if (document.hidden && falta) gravar() })
  if (tudoNovo && c.mesa.feitos.length) marcar()
  return guarda

  function marcar() {
    falta = true
    clearTimeout(relogio)
    relogio = setTimeout(gravar, ESPERA)
  }
  async function gravar() {
    clearTimeout(relogio)
    // Com a cidade pronta saindo ou um bairro ainda abrindo ruas, o que se guardaria ficaria pela metade.
    if (gravando || app.ocupada || (c.porAbrir.size && !document.hidden)) return void (relogio = setTimeout(gravar, ESPERA))
    const quais = limpar ? todosOsBlocos() : [...sujos]
    // Registro nunca muda por dentro: a lista de agora continua a mesma enquanto se grava.
    const lista = [...quais.map((chave) => [chave, registrosDe(chave)]), [FICHA, fichaDeAgora()]]
    const limpou = limpar
    sujos.clear()
    Object.assign(guarda, { estado: 'guardando' })
    ;[falta, limpar, gravando] = [false, false, true]
    app.mudou('guardou')
    const deu = await gravarLista(banco, lista, limpou)
    gravando = false
    if (deu) Object.assign(guarda, { estado: 'guardada', quando: new Date() })
    else {
      for (const chave of quais) sujos.add(chave)
      limpar = limpou
      guarda.estado = 'falhou'
    }
    app.mudou('guardou')
  }
  function todosOsBlocos() {
    const chaves = new Set()
    for (const nome of TABELAS) for (const id of c.mesa.t[nome].keys()) chaves.add(blocoDe(nome, id))
    return [...chaves]
  }
  function registrosDe(chave) {
    const [nome, k] = chave.split('|')
    const lista = []
    for (let id = k * BLOCO; id < (Number(k) + 1) * BLOCO; id += 1) { const r = c.pega(nome, id); if (r) lista.push(r) }
    return lista
  }

  function fichaDeAgora() {
    const { tabelas, ...ficha } = emDados(c)
    const { x, y, escala } = mapa.vista
    return { ...ficha, tela: { op: structuredClone(app.op), mostra: { ...app.mostra }, ritmo: app.ritmo, hora: app.hora, relogio: app.relogio, quanta: app.quanta, desafios: [...app.desafios], vista: { x, y, escala: escala / mapa.dpr() } } }
  }

  function salvarArquivo() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ ...emDados(c), tela: fichaDeAgora().tela })], { type: 'application/json' }))
    link.download = `cidade-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
    app.dizer(`Salva no arquivo ${link.download}, na pasta de downloads.`)
  }
  /** Troca a cidade guardada pela do arquivo e abre a página de novo nela. */
  async function abrirArquivo(arquivo) {
    if (arquivo.size > MAIOR_ARQUIVO) return app.dizer('Este arquivo é grande demais para ser de uma cidade.', 'ruim')
    let dado = null
    try {
      dado = JSON.parse(await arquivo.text())
    } catch {
      return app.dizer('Este arquivo não é de uma cidade feita aqui.', 'ruim')
    }
    const motivo = porQueNaoAbre(dado)
    if (motivo) return app.dizer(motivo, 'ruim')
    const { tabelas, ...ficha } = dado
    const blocos = new Map()
    for (const nome of TABELAS) for (const r of tabelas[nome]) {
      const chave = blocoDe(nome, r.id)
      if (!blocos.has(chave)) blocos.set(chave, [])
      blocos.get(chave).push(r)
    }
    gravando = true
    clearTimeout(relogio)
    if (await gravarLista(banco, [...blocos, [FICHA, ficha]], true)) return location.reload()
    gravando = false
    return app.dizer('O navegador não deixou guardar esta cidade.', 'ruim')
  }
}

/** Devolve à tela o que estava na mão e como ela estava; o que não existir mais fica como de costume. */
export function voltarATela(app, tela) {
  if (!tela) return
  juntar(app.op, tela.op)
  if (app.op.zonas.zona) Object.assign(app.op.zonas, { zona: 0, modo: 'por', forma: 'laco' })
  if (Array.isArray(tela.desafios)) for (const id of tela.desafios) app.desafios.add(id)
  app.op.gente.npc = 0
  juntar(app.mostra, tela.mostra)
  for (const k of ['ritmo', 'hora', 'relogio', 'quanta']) if (typeof tela[k] === typeof app[k]) app[k] = tela[k]
}
function juntar(para, de) {
  if (!de || typeof de !== 'object') return
  for (const [k, v] of Object.entries(para)) {
    if (!(k in de)) continue
    if (v && typeof v === 'object') juntar(v, de[k])
    else if (v === null || typeof v === typeof de[k]) para[k] = de[k]
  }
}
