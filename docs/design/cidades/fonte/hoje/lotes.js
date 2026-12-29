/**
 * O CATÁLOGO DOS LOTES: cada espécie de construção de hoje e do futuro, o tamanho do lote e o que nasce em cada uso de
 * bairro. A unidade é o LOTE, não o prédio: piscina, garagem, vaga e cerca moram dentro dele e por isso nunca encostam no
 * vizinho nem na rua. A tupla da casa é a mesma das outras cidades: `modelo` é a espécie (contada depois das casas de
 * antes), `pintura` é a sorte do lote e `cor` guarda os andares.
 */
import { cantosDoRetangulo, sorte } from '../contas.js'
import * as futuro from './lotesDoFuturo.js'
import * as moderna from './lotesModernos.js'
import { caderneta } from './partesDoLote.js'

/** As casas das cidades de antes ocupam os 14 primeiros números. */
export const PRIMEIRA_ESPECIE = 14
/** Fundo do lote comum: dois destes, de costas um para o outro, enchem um quarteirão. */
export const FUNDO = 15.6

/** [id, nome, frente, fundo, andares de menos, andares de mais, desenho, abre?] */
const LISTA = [
  ['torre', 'Torre', 16, FUNDO, 12, 28, moderna.torre, 'escritorio'],
  ['torreLarga', 'Torre', 19, FUNDO, 10, 24, moderna.torre, 'escritorio'],
  ['torreFina', 'Torre', 12.4, FUNDO, 12, 30, moderna.torre, 'escritorio'],
  ['predio', 'Prédio', 11, FUNDO, 5, 12, moderna.predio, 'escritorio'],
  ['predioBaixo', 'Prédio', 8.4, FUNDO, 3, 6, moderna.predio, 'apartamento'],
  ['predioFino', 'Prédio', 5.6, FUNDO, 3, 8, moderna.predio, 'apartamento'],
  ['predioRaso', 'Prédio', 9, 9.4, 2, 6, moderna.predio, 'apartamento'],
  ['residencial', 'Prédio de morar', 17, FUNDO, 8, 18, moderna.residencial, 'apartamento'],
  ['residencialLargo', 'Prédio de morar', 22, FUNDO, 6, 14, moderna.residencial, 'apartamento'],
  ['predinho', 'Prédio de morar', 12.4, FUNDO, 4, 7, moderna.predio, 'apartamento'],
  ['casa', 'Casa', 9.6, FUNDO, 1, 2, moderna.casa, 'casa'],
  ['casaLarga', 'Casa', 12, FUNDO, 1, 2, moderna.casa, 'casa'],
  ['casaEstreita', 'Casa', 7.6, FUNDO, 1, 2, moderna.casa, 'casa'],
  ['casinha', 'Casa', 8, 11.4, 1, 1, moderna.casa, 'casa'],
  ['loja', 'Loja', 7.6, FUNDO, 1, 3, moderna.loja, 'loja'],
  ['lojas', 'Lojas', 15, FUNDO, 1, 2, moderna.loja, 'loja'],
  ['mercado', 'Mercado', 30, 23, 1, 1, moderna.mercado, 'mercado'],
  ['posto', 'Posto de gasolina', 18, FUNDO, 1, 1, moderna.posto, 'loja'],
  ['galpao', 'Galpão', 20, FUNDO, 1, 1, moderna.galpao, 'galpao'],
  ['galpaoEstreito', 'Galpão', 10, FUNDO, 1, 1, moderna.galpao, 'galpao'],
  ['fabrica', 'Fábrica', 31, 22, 1, 1, moderna.fabrica, 'galpao'],
  ['tanques', 'Tanques', 18, FUNDO, 1, 1, moderna.tanques],
  ['escola', 'Escola', 30, 23, 2, 2, moderna.escola, 'escola'],
  ['hospital', 'Hospital', 28, 22, 5, 8, moderna.hospital, 'hospital'],
  ['delegacia', 'Delegacia', 18, FUNDO, 2, 3, moderna.delegacia, 'escritorio'],
  ['praca', 'Praça', 20, FUNDO, 0, 0, moderna.praca],
  ['estacionamento', 'Estacionamento', 14, FUNDO, 0, 0, moderna.estacionamento],
  ['obra', 'Obra', 15, FUNDO, 6, 14, moderna.obra],
  ['torreRedonda', 'Torre', 14.6, FUNDO, 12, 28, futuro.torreRedonda, 'capsula'],
  ['torreHexagonal', 'Torre', 15, FUNDO, 10, 24, futuro.torreHexagonal, 'capsula'],
  ['lamina', 'Torre', 13, FUNDO, 12, 30, futuro.lamina, 'capsula'],
  ['torresGemeas', 'Torres gêmeas', 20, FUNDO, 10, 24, futuro.torresGemeas, 'capsula'],
  ['cupula', 'Jardim em cúpula', 15, FUNDO, 1, 1, futuro.cupula, 'jardim'],
  ['cupulinha', 'Jardim em cúpula', 9, 9, 1, 1, futuro.cupula, 'jardim'],
  ['modulos', 'Casa em módulos', 9.4, 10.4, 1, 3, futuro.modulos, 'capsula'],
  ['pilha', 'Contêineres', 9, 10.4, 1, 3, futuro.pilha, 'conteiner'],
  ['pilhaLarga', 'Contêineres', 11, FUNDO, 2, 3, futuro.pilha, 'conteiner'],
  ['barraco', 'Barraco', 7, 7.6, 1, 2, futuro.barraco, 'conteiner'],
  ['feira', 'Feira', 14, 10.4, 1, 1, futuro.feira],
  ['usina', 'Usina', 30, 28, 1, 1, futuro.usina, 'maquinas'],
  ['pouso', 'Pátio de pouso', 19, 18.6, 0, 0, futuro.pouso],
  ['hangar', 'Hangar', 20, FUNDO, 1, 1, futuro.hangar, 'galpao'],
  ['controle', 'Torre de controle', 11, 11, 6, 6, futuro.controle, 'capsula'],
  ['hologramas', 'Praça de hologramas', 20, FUNDO, 0, 0, futuro.hologramas],
]
export const ESPECIES = LISTA.map(([id, nome, w, d, menos, mais, faz, planta]) => ({ id, nome, w, d, andares: [menos, mais], faz, planta }))
export const MEDIDAS_DE_HOJE = ESPECIES.map(({ w, d }) => [w, d])
const numeros = new Map(ESPECIES.map(({ id }, i) => [id, PRIMEIRA_ESPECIE + i]))
export const numeroDaEspecie = (id) => numeros.get(id)
export const especieDaCasa = (casa) => ESPECIES[casa[4] - PRIMEIRA_ESPECIE]

/**
 * O que nasce em cada uso: `sorteio` é [espécie, peso]; `sempre`, o que o bairro ganha uma vez se couber; `resto`, os que
 * tapam o que sobrou. `largo`: quarteirão de antes de o bairro ganhar rua por dentro.
 */
export const USOS = {
  moderna: {
    centro: { nome: 'Centro', chao: 'calcada', altura: 0.7, quadra: [48, 33], sempre: ['torreFina', 'praca', 'hospital', 'delegacia'], sorteio: [['torre', 5], ['torreLarga', 3], ['torreFina', 4], ['predio', 3], ['obra', 0.5], ['estacionamento', 0.5]], resto: ['torre', 'torreFina', 'predio', 'predioBaixo', 'predioFino', 'predioRaso'] },
    moradia: { nome: 'Prédios', chao: 'gramado', altura: 0.5, quadra: [56, 33], sempre: ['residencial'], sorteio: [['residencial', 5], ['residencialLargo', 3], ['predinho', 3], ['predio', 1]], resto: ['residencial', 'predinho', 'predioBaixo', 'predioFino', 'predioRaso'] },
    casas: { nome: 'Casas', chao: 'gramado', altura: 0.4, quadra: [58, 33], sempre: ['escola'], sorteio: [['casa', 6], ['casaLarga', 3], ['casaEstreita', 2]], resto: ['casa', 'casaEstreita', 'casinha'] },
    comercio: { nome: 'Comércio', chao: 'calcada', altura: 0.4, quadra: [52, 33], sempre: ['mercado', 'posto'], sorteio: [['lojas', 4], ['loja', 4], ['predioBaixo', 3], ['predio', 1], ['estacionamento', 0.7]], resto: ['predioBaixo', 'loja', 'predioFino', 'predioRaso'] },
    fabrica: { nome: 'Fábrica', chao: 'concreto', altura: 0.5, quadra: [70, 46], sempre: ['fabrica', 'galpao', 'galpaoEstreito', 'tanques'], sorteio: [['galpao', 6], ['fabrica', 2], ['tanques', 1.5], ['estacionamento', 0.5]], resto: ['galpao', 'galpaoEstreito', 'loja', 'predioRaso'] },
    parque: { nome: 'Parque', chao: 'gramado', altura: 0, semCasa: true },
  },
  scifi: {
    torres: { nome: 'Torres', chao: 'placa', altura: 0.7, quadra: [50, 33], sempre: ['hologramas'], sorteio: [['torreRedonda', 4], ['torreHexagonal', 4], ['lamina', 4], ['torresGemeas', 2.5], ['cupula', 1.2]], resto: ['lamina', 'modulos', 'cupulinha'] },
    cupulas: { nome: 'Cúpulas', chao: 'gramado', altura: 0.4, quadra: [48, 33], sempre: ['cupula'], sorteio: [['cupula', 3], ['modulos', 6], ['cupulinha', 2], ['torreRedonda', 0.6]], resto: ['modulos', 'cupulinha'] },
    gasto: { nome: 'Gasto', chao: 'terra', altura: 0.6, quadra: [40, 30], sempre: ['feira'], sorteio: [['pilha', 6], ['pilhaLarga', 4], ['barraco', 4], ['feira', 0.7]], resto: ['pilha', 'barraco'] },
    usina: { nome: 'Usina', chao: 'chapa', altura: 0.5, quadra: [70, 60], sempre: ['usina'], sorteio: [['hangar', 3], ['pilhaLarga', 2], ['tanques', 1.5]], resto: ['hangar', 'pilha'] },
    porto: { nome: 'Espaçoporto', chao: 'chapa', altura: 0.5, quadra: [70, 46], sempre: ['pouso', 'controle'], sorteio: [['pouso', 5], ['hangar', 3]], resto: ['hangar', 'controle', 'pilha'] },
    parque: { nome: 'Jardim', chao: 'gramado', altura: 0, semCasa: true },
  },
}
export const usoDoBairro = (estado, bairro) => USOS[estado.tema][bairro.uso]

/** Os andares de um lote: a escolha de altura do bairro puxa a faixa da espécie para cima ou para baixo. */
export function andaresDoLote(especie, jeito, alto) {
  const [menos, mais] = ESPECIES[especie - PRIMEIRA_ESPECIE].andares
  const q = sorte(jeito, 77)
  const v = menos + (mais - menos) * Math.min(1, Math.max(0, alto * 1.15 - 0.18 + (q - 0.5) * 0.55))
  return Math.max(menos ? 1 : 0, Math.round(alto < 0.12 && menos > 3 ? menos * 0.6 : v))
}

/** A sorte da pintura de cada parte sai do lugar dela: a do lote contaria à jogadora quais paredes são do mesmo dono. */
const doLugar = (v, i) => ({ ...v, jeito: Math.abs(Math.round(v.x * 53 + v.y * 131)) * 4 + (i & 3) })

const guardados = new WeakMap()
/** As partes de um lote, já no lugar do mapa. A mesma tupla dá sempre o mesmo objeto. */
export function partesDaCasa(casa, z = 0) {
  let feito = guardados.get(casa)
  if (feito && feito.z === z) return feito
  const [, x, y, giro, modelo, jeito, andares] = casa
  const { w, d, faz } = ESPECIES[modelo - PRIMEIRA_ESPECIE]
  const L = caderneta(w, d)
  faz(L, (k) => sorte(jeito, k, 31), andares, jeito % 8)
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const no = (u, v) => [x + u * co - v * si, y + u * si + v * co]
  const virar = (v) => {
    const [vx, vy] = no(v.x, v.y)
    return { ...v, x: vx, y: vy, giro: giro + (v.giro || 0) }
  }
  feito = {
    z, x, y, giro, w, d, jeito,
    corpos: L.corpos.map((c, i) => doLugar({ ...virar(c), z0: c.z0 + z, z1: c.z1 + z }, i)),
    pisos: L.pisos.map((p, i) => doLugar(virar(p), i)),
    pecas: L.pecas.map((p) => ({ ...virar(p), z: p.z + z })),
    arvores: L.arvores.map((a, i) => doLugar({ ...virar(a), z: (a.z || 0) + z }, i)),
    cercas: L.cercas.map(({ p, tipo }) => ({ tipo, p: p.map(([u, v]) => no(u, v)) })),
  }
  guardados.set(casa, feito)
  return feito
}

export const cantosDoLote = (casa, folga = 0) => {
  const { w, d } = ESPECIES[casa[4] - PRIMEIRA_ESPECIE]
  return cantosDoRetangulo(casa[1], casa[2], casa[3], w, d, folga)
}
/** O corpo em que os cômodos aparecem quando o mestre abre: o maior dos habitados, contado de baixo. */
export function corpoQueAbre(casa, z = 0) {
  const { corpos } = partesDaCasa(casa, z)
  return corpos.filter((c) => c.habitado && c.topo !== 'solar').reduce((m, c) => (!m || c.w * c.d > m.w * m.d + 0.01 ? c : m), null)
}
