/**
 * A CIDADE EM DADOS: as tabelas da mesa como listas simples, para guardar e para abrir de novo. O que vem de um arquivo é
 * conferido antes de virar cidade; tudo o que se calcula (lote, contorno, índice) se refaz ao abrir.
 */
import { Mesa } from './mesa.js'
import { Cidade } from './cidade.js'
import { ESTILOS, OBRAS, PLANTAS, SOLTAS, ZONAS } from './catalogo.js'

export const VERSAO = 1
/** Na ordem em que se abrem: a água e o bairro antes da rua, a rua antes da casa. */
export const TABELAS = ['aguas', 'zonas', 'areas', 'obras', 'muros', 'ruas', 'plantas', 'casas', 'npcs']
/** Registros postos entre um respiro e outro da tela. */
const POR_VEZ = 250
const TRACANDO = 12
const [MENOR_MAPA, MAIOR_MAPA, MAIS_REGISTROS] = [120, 2000, 120000]

export function emDados(c) {
  const { largura, altura, semente, proximo } = c.mesa
  return { versao: VERSAO, largura, altura, semente, proximo, tabelas: Object.fromEntries(TABELAS.map((nome) => [nome, [...c.mesa.t[nome].values()]])) }
}

/** Abre aos pedaços: a tela não para enquanto a cidade volta. */
export function* dosDados({ largura, altura, semente, proximo, tabelas }) {
  const mesa = new Mesa(largura, altura, semente)
  const c = new Cidade(mesa)
  mesa.abre('Abrir a cidade')
  let n = 0
  for (const nome of TABELAS) {
    for (const r of tabelas[nome]) {
      mesa.poe(nome, r)
      n += 1
      if (n % POR_VEZ === 0) yield
    }
  }
  mesa.fecha()
  mesa.proximo = proximo
  mesa.feitos = []
  c.campo()
  yield
  while (!c.lotesEmDia()) {
    c.atualizarLotes(performance.now() + TRACANDO)
    yield
  }
  return c
}

const numeros = (...v) => v.every(Number.isFinite)
const pontos = (p, menos = 2) => Array.isArray(p) && p.length >= menos && p.every((v) => Array.isArray(v) && v.length === 2 && numeros(...v))
const cor = (v) => /^#[0-9a-f]{6}$/i.test(v)
const faixas = (f) => Array.isArray(f) && f.every((v) => Array.isArray(v) && numeros(v[0], v[1], v[2]))
const SERVE = {
  aguas: (r) => pontos(r.p) && (r.faz === 'agua' || r.faz === 'terra'),
  zonas: (r) => ZONAS[r.tipo] && ESTILOS[r.estilo] && (!r.p || pontos(r.p, 3)),
  areas: (r) => pontos(r.p, 3) && (r.tipo === 'praca' || r.tipo === 'plantacao'),
  obras: (r) => pontos(r.p) && OBRAS[r.feitio] && numeros(r.largura),
  muros: (r) => pontos(r.p) && numeros(r.largura, r.cadaTorre),
  ruas: (r) => pontos(r.p) && numeros(r.largura) && r.faixas && faixas(r.faixas.e) && faixas(r.faixas.d),
  plantas: (r) => numeros(r.x, r.y, r.r) && (PLANTAS[r.grupo] || SOLTAS.some((s) => s.id === r.qual)),
  casas: (r) => numeros(r.x, r.y, r.w, r.d, r.giro, r.semente) && ZONAS[r.uso] && r.telhado && cor(r.telhado.cor),
  npcs: (r) => typeof r.nome === 'string',
}
/** Por que estes dados não são uma cidade, em palavras; `null` se são. */
export function porQueNaoAbre(dado) {
  if (!dado || typeof dado !== 'object' || !dado.tabelas) return 'Este arquivo não é de uma cidade feita aqui.'
  if (dado.versao !== VERSAO) return 'Este arquivo foi feito por outra versão do construtor.'
  if (!numeros(dado.largura, dado.altura, dado.semente, dado.proximo) || Math.min(dado.largura, dado.altura) < MENOR_MAPA || Math.max(dado.largura, dado.altura) > MAIOR_MAPA) return 'O arquivo está estragado: falta o tamanho do mapa.'
  let quantos = 0
  for (const nome of TABELAS) {
    const lista = dado.tabelas[nome]
    if (!Array.isArray(lista)) return `O arquivo está estragado: falta a parte "${nome}".`
    quantos += lista.length
    const vistos = new Set()
    for (const r of lista) {
      if (!r || !Number.isInteger(r.id) || r.id < 1 || r.id >= dado.proximo || vistos.has(r.id) || !SERVE[nome](r)) return `O arquivo está estragado na parte "${nome}".`
      vistos.add(r.id)
    }
  }
  return quantos > MAIS_REGISTROS ? 'A cidade deste arquivo é grande demais para esta página.' : null
}
