/**
 * A CENA: o que o pintor precisa saber, tirado do estado. Sai aos pedaços: cada casa, rua ou árvore vira um item com chave,
 * e de um gesto para o outro só viaja o que mudou. É isto que deixa mexer numa cidade de três mil casas sem a tela parar.
 */
import { campoDoEstado } from '../../cidades/fonte/agua.js'
import { vesteDaCasa, vesteDoAnexo } from '../../cidades/fonte/branca/estiloBranco.js'
import { caixaDosPontos, curto, sorte } from '../../cidades/fonte/contas.js'
import { linhasDaMuralha, partesDaMuralha } from '../../cidades/fonte/muralha.js'
import { linhaDaRua, partesDaRua } from '../../cidades/fonte/ruas.js'
import { alargar, cantosDe } from './geometria.js'
import { CORES, contornoDaArea, estiloDaCasa, raioDoObjeto, telhaDaCasa } from './modelo.js'

/** A sombra e o beiral passam da casa: é o que se repinta em volta dela. */
const EM_VOLTA_DA_CASA = 5
const EM_VOLTA_DO_MURO = 6
const FUNDO_DO_MAR = 14
/** Mais caixas que isto custam mais para conferir do que repintar o que há entre elas. */
const CAIXAS_DEMAIS = 90
const COSTEIRO = { cupulas: 0.5, cones: 0.3, abobadas: 0.35, terracos: 0.45 }
/** As plantas de casa aberta que o montador fez: frente e fundo, na ordem dele. */
const PLANTAS = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8], [12, 8], [14, 8]]
const PUXADOS = [['tabuinhas', '#7f7062'], ['madeira', '#7b776e'], ['telhas', '#8a5a46'], ['palha', '#a39478']]

const plantaDaCasa = ({ w, d }) => PLANTAS.reduce((m, [a, b], i) => { const n = Math.abs(a - w) + Math.abs(b - d) * 0.7 + (i === PLANTAS.length - 1 ? 1 : 0); return n < m.n ? { n, i } : m }, { n: 99, i: 0 }).i
export const alturaDaCasa = (c) => 0.45 + c.andares * 0.62 + (c.w * c.d) / 260

function telhadoDaCasa(casa, area) {
  const estilo = estiloDaCasa(casa, area)
  const [telha, cor] = telhaDaCasa(casa, area)
  const h = (k) => sorte(casa.id, 61, k)
  const t = {
    tipo: 'telhado', cantos: cantosDe(casa), pintura: casa.aguas + (casa.atraves ? 3 : 0) + (casa.chamine ? 6 : 0) + (casa.andares > 2 && casa.aguas ? 12 : 0),
    telha, cor, altura: curto(alturaDaCasa(casa)), claro: curto(0.93 + h(1) * 0.15), quente: curto((h(2) - 0.5) * 0.07), i: casa.id,
  }
  if (casa.aberta) return { ...t, planta: plantaDaCasa(casa) }
  if (telha === 'predio') return { ...t, moderno: casa.uso, jeito: Math.floor(h(3) * 1e6), andares: casa.andares }
  if (telha === 'cal' || (estilo === 'costeiro' && !casa.telha)) {
    const tinta = CORES[area && CORES[area.cor].parede ? area.cor : 'cal']
    const veste = vesteDaCasa(COSTEIRO, { x: casa.id * 1.37, y: casa.id * 2.11, modelo: casa.uso === 'porto' || casa.uso === 'oficina' ? 12 : 0, w: casa.w, d: casa.d })
    return { ...t, veste: { ...veste, alto: t.altura, ...(casa.uso === 'templo' && casa.especial ? { forma: 'cupula' } : null) }, parede: tinta.parede, tinta: tinta.tinta }
  }
  // O casarão do império tem pátio no meio.
  if (estilo === 'imperio' && !casa.telha && casa.w > 7.6 && casa.d > 7) return { ...t, patio: true }
  return t
}

function doObjeto(o, estilo) {
  if (o.peca === 'puxado') {
    const P = cantosDe(o)
    const base = { tipo: 'telhado', cantos: P, i: 20000 + (o.jeito % 9000), claro: 0.92 + (o.jeito % 10) / 80, quente: 0, altura: 0.45 }
    if (estilo === 'costeiro') { const veste = vesteDoAnexo(o.jeito); return { ...base, pintura: 0, veste, altura: veste.alto, parede: CORES.cal.parede, tinta: CORES.cal.tinta } }
    if (estilo === 'moderno') return { ...base, pintura: 0, telha: 'predio', cor: '#a8a69c', moderno: 'anexo', jeito: o.jeito, andares: 1 }
    const [telha, cor] = PUXADOS[o.jeito % PUXADOS.length]
    return { ...base, pintura: o.jeito % 3 === 0 ? 0 : 1 + (o.jeito % 2) * 3, telha, cor }
  }
  if (o.peca === 'lavoura') return { tipo: 'lavoura', cantos: cantosDe(o), jeito: o.jeito, ao: o.ao }
  if (o.peca === 'patio') return { tipo: 'patio', x: o.x, y: o.y, raio: o.raio, jeito: o.jeito }
  if (o.peca === 'mureta') {
    const [co, si] = [Math.cos(o.giro) * (o.w / 2), Math.sin(o.giro) * (o.w / 2)]
    return { tipo: 'mureta', a: [o.x - co, o.y - si], b: [o.x + co, o.y + si], sebe: o.sebe }
  }
  return { tipo: 'objeto', peca: o.peca, x: o.x, y: o.y, giro: o.giro, tam: o.tam }
}

/** O sineiro do templo: uma torre de chapéu na frente do telhado. */
function sineiro(casa) {
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  const v = casa.d / 2 - 1.9
  return { tipo: 'torre', x: curto(casa.x - v * si), y: curto(casa.y + v * co), raio: 1.75, chapeu: true, alto: 3.6 }
}

export function criarCena() {
  /** Cada grupo guarda de que listas saiu: se nenhuma mudou, nem se olha para os milhares de itens dele. */
  let grupos = new Map()
  let vez = 0
  let agua = { formas: null, campo: null }

  /** `{ delta, caixas }`: o que os pintores têm de trocar e onde. `tudo`: a cena anterior não vale. */
  function atualizar(estado, { noite = false, tudo = false } = {}) {
    vez += 1
    if (tudo) grupos = new Map()
    let itens = null
    const areas = new Map(estado.areas.map((a) => [a.id, a]))
    const estiloDaCasaPorId = new Map()
    const [poe, tira, caixas] = [[], [], []]
    const campo = campoDoEstado(estado)
    const mudouAgua = campo !== agua.campo
    const grupo = (nome, de, fazer) => {
      const g = grupos.get(nome)
      if (g && g.de.every((v, i) => v === de[i])) return
      itens = g ? g.itens : new Map()
      grupos.set(nome, { de, itens })
      fazer()
      for (const [chave, v] of itens) if (v.vez !== vez) { tira.push(chave); caixas.push(v.caixa); itens.delete(chave) }
    }
    const guardar = (chave, a, b, fazer, folga) => {
      const v = itens.get(chave)
      if (v && v.a === a && v.b === b) { v.vez = vez; return }
      const novo = fazer()
      if (!novo) return
      const caixa = alargar(novo.cantos ? caixaDosPontos(novo.cantos) : novo.a ? caixaDosPontos([novo.a, novo.b]) : novo.linha ? caixaDosPontos(novo.linha, novo.largura / 2) : novo.p ? caixaDosPontos(novo.p) : novo.raio ? [novo.x - novo.raio, novo.y - novo.raio, novo.x + novo.raio, novo.y + novo.raio] : [novo.x, novo.y, novo.x, novo.y], folga)
      if (v) caixas.push(v.caixa)
      caixas.push(caixa)
      itens.set(chave, { a, b, vez, caixa })
      poe.push([chave, novo])
    }
    grupo('casas', [estado.casas, estado.areas], () => { for (const c of estado.casas) {
      const area = areas.get(c.area) || null
      const cara = area && !c.telha ? `${area.estilo}${area.cor}` : c.estilo || ''
      guardar(`c${c.id}`, c, cara, () => telhadoDaCasa(c, area), EM_VOLTA_DA_CASA)
      if (c.uso === 'templo' && c.w > 7 && !c.aberta && estiloDaCasa(c, area) === 'medieval') guardar(`s${c.id}`, c, cara, () => sineiro(c), EM_VOLTA_DA_CASA)
    } })
    grupo('objetos', [estado.objetos, estado.casas, estado.areas], () => { for (const c of estado.casas) estiloDaCasaPorId.set(c.id, estiloDaCasa(c, areas.get(c.area) || null)); for (const o of estado.objetos) guardar(`o${o.id}`, o, o.peca === 'puxado' ? estiloDaCasaPorId.get(o.casa) : '', () => doObjeto(o, estiloDaCasaPorId.get(o.casa)), o.raio || o.w ? 3 : raioDoObjeto(o) + 2) })
    grupo('ruas', [estado.ruas, estado.muros, campo], () => { for (const r of estado.ruas) {
      const { chao, obras } = partesDaRua(estado, r)
      chao.forEach((linha, k) => guardar(`r${r.id}.${k}`, linha, `${r.largura}${r.chao}`, () => ({ tipo: 'rua', linha, largura: r.largura, chao: r.chao }), 2.5))
      obras.forEach((o, k) => guardar(`w${r.id}.${k}`, o, '', () => ({ ...o, tipo: 'obra', qual: o.tipo }), 4))
    } })
    grupo('muros', [estado.muros, estado.ruas, campo], () => { for (const m of estado.muros) {
      const partes = partesDaMuralha(estado, m)
      linhasDaMuralha(estado, m).forEach((l, k) => { const linha = l.fechada ? [...l.p, l.p[0]] : l.p; guardar(`m${m.id}.${k}`, l.p, m.largura, () => ({ tipo: 'muro', linha, largura: m.largura }), EM_VOLTA_DO_MURO) })
      partes.torres.forEach((t, k) => guardar(`t${m.id}.${k}`, `${t.x} ${t.y} ${t.raio}`, '', () => ({ tipo: 'torre', ...t }), EM_VOLTA_DO_MURO))
      partes.portoes.forEach((p, k) => guardar(`p${m.id}.${k}`, `${p.x} ${p.y} ${p.vao} ${p.giro}`, m.largura, () => ({ tipo: 'portao', ...p, raio: p.vao, r: m.largura / 2 }), EM_VOLTA_DO_MURO))
    } })
    grupo('pracas', [estado.areas], () => { for (const a of estado.areas) if (a.uso === 'praca') guardar(`a${a.id}`, a.p, a.curva, () => ({ tipo: 'praca', p: contornoDaArea(a), chao: 'lajotas' }), 2) })
    if (mudouAgua && !tudo) caixas.push(...caixasDaAgua(agua.formas || [], estado.agua.formas))
    agua = { formas: estado.agua.formas, campo }
    const delta = { largura: estado.largura, altura: estado.altura, tudo, poe, tira, noite, ...(mudouAgua || tudo ? { agua: { cor: estado.agua.cor, ondas: estado.agua.ondas, campo } } : null) }
    return { delta, caixas: tudo ? null : caixas.length > CAIXAS_DEMAIS ? juntas(caixas) : caixas, mudou: tudo || poe.length > 0 || tira.length > 0 || mudouAgua }
  }
  return { atualizar }
}

const caixaDaForma = (f) => caixaDosPontos(f.p.length > 2 || f.raio ? linhaDaRua(f.raio ? { p: f.p } : { p: [...f.p, f.p[0]] }) : f.p, (f.raio || f.folga || 0) + FUNDO_DO_MAR)
const caixasDaAgua = (antes, depois) => [...antes.filter((f) => !depois.includes(f)), ...depois.filter((f) => !antes.includes(f))].map(caixaDaForma)
/** Junta as caixas vizinhas numa malha grossa, em vez de uma só que cobriria a cidade inteira. */
function juntas(caixas) {
  const LADO = 32
  const blocos = new Map()
  for (const c of caixas) {
    const k = `${Math.floor((c[0] + c[2]) / 2 / LADO)}|${Math.floor((c[1] + c[3]) / 2 / LADO)}`
    const b = blocos.get(k)
    blocos.set(k, b ? [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])] : c)
  }
  return [...blocos.values()]
}
