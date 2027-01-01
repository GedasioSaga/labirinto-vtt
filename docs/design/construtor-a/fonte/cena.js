/**
 * A CENA: cada registro da mesa vira a lista de coisas que o pintor sabe pintar, com a caixa que ela suja. O quintal, a
 * barraca da loja e o barco no cais nascem daqui: são só vista, nunca se gravam nem seguram um gesto.
 */
import { caixaDosPontos, cantosDoRetangulo, comprimento, curto, medirLinha, sorte } from '../../cidades/fonte/contas.js'
import { partesDaMuralha, tracosDaMuralha } from '../../cidades/fonte/muralha.js'
import { portoDoEstado } from '../../cidades/fonte/porto.js'
import { cantosDaCasa } from './cidade.js'
import { distanciaAoContorno } from './indice.js'
import { ZONAS, plantaDaMedida } from './catalogo.js'

/** Quanto cada tipo de coisa pinta além do próprio lugar (a sombra e a terra gasta). */
const EM_VOLTA_DA_CASA = 7.5
const COPA_DO_QUINTAL = ['copa0', 'copa1', 'copa2', 'copa3', 'laranjeira']
const MOITAS = ['moita0', 'moita1', 'moita2']
const PESADAS = /^(navio|farol|guindaste|naufragio)/
const alcanceDaPeca = (peca, tam) => (PESADAS.test(peca) ? 7.5 : /^(torre|copa[456])/.test(peca) ? 4.4 : 3.4) * tam

export const objeto = (peca, x, y, giro = 0, tam = 1) => {
  const r = alcanceDaPeca(peca, tam)
  return { tipo: 'objeto', peca, x: curto(x), y: curto(y), giro, tam, caixa: [x - r, y - r, x + r, y + r] }
}
const mureta = (a, b, sebe) => ({ tipo: 'mureta', a, b, sebe, caixa: caixaDosPontos([a, b], 1) })

/** As coisas de um registro, ou `null` para o que o pintor não vê (zona, gente). */
export function coisasDe(c, tabela, r) {
  if (tabela === 'casas') return daCasa(c, r)
  if (tabela === 'ruas') return c.partes(r).chao.map((linha) => ({ tipo: 'rua', linha, largura: r.largura, chao: r.chao }))
  if (tabela === 'plantas') return [objeto(r.peca, r.x, r.y, r.giro, r.tam)]
  if (tabela === 'areas') return daArea(r)
  if (tabela === 'muros') return doMuro(c, r)
  return null
}

/** A caixa que um registro suja no mapa. */
export function caixaDe(tabela, r) {
  if (tabela === 'casas') return caixaDosPontos([...cantosDaCasa(r), ...(r.caminho || [])], EM_VOLTA_DA_CASA + r.andares * 0.7)
  if (tabela === 'plantas') return objeto(r.peca, r.x, r.y, r.giro, r.tam).caixa
  if (tabela === 'aguas') return caixaDosPontos(r.p, (r.raio || 0) + 14)
  return caixaDosPontos(r.p, (r.largura || 0) / 2 + 7)
}

function doMuro(c, m) {
  const estado = { ...c.fachada(), ruas: [...c.mesa.t.ruas.values()] }
  const { torres, portoes } = partesDaMuralha(estado, m)
  return [
    ...tracosDaMuralha(estado, m).map((linha) => ({ tipo: 'muro', linha, largura: m.largura })),
    ...torres.map((t) => ({ tipo: 'torre', ...t, caixa: [t.x - t.raio - 3, t.y - t.raio - 3, t.x + t.raio + 3, t.y + t.raio + 3] })),
    ...portoes.map((p) => ({ tipo: 'portao', x: p.x, y: p.y, vao: p.vao, giro: p.giro, r: m.largura / 2, caixa: [p.x - p.vao - 2, p.y - p.vao - 2, p.x + p.vao + 2, p.y + p.vao + 2] })),
  ]
}

// ---------------------------------------------------------------- a casa e o quintal

export function daCasa(c, casa) {
  const cantos = cantosDaCasa(casa)
  const { telhado: t, w, d } = casa
  const q = (k) => sorte(casa.semente, 41, k)
  const altura = 0.75 + (w * d) / 110 + Math.max(0, casa.andares - 1) * (casa.andares > 5 ? 0.42 : 0.55) + q(1) * 0.14
  const comum = { claro: 0.93 + q(2) * 0.15, quente: (q(3) - 0.5) * 0.07 }
  const o = [{ tipo: 'telhado', cantos, forma: t.forma, material: t.material, cor: t.cor, atraves: t.atraves, chamine: t.chamine, mansarda: t.mansarda && casa.andares > 1, parede: t.parede, h: t.h, andares: casa.andares, altura, ...comum, ...(casa.aberta ? { aberta: true, planta: plantaDaMedida(w, d) } : null), caixa: caixaDosPontos(cantos, altura + 1.2) }]
  if (casa.caminho) o.push({ tipo: 'rua', linha: casa.caminho, largura: 1, chao: 'terra-batida' })
  // O lugar de cada enfeite se mede da casa: `u` para a direita dela, `v` da fachada para trás.
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  const em = (u, v) => [casa.x + u * co + v * si, casa.y + u * si - v * co]
  const uso = casa.verde === undefined ? ZONAS[casa.uso] : { ...ZONAS[casa.uso], verde: casa.verde }
  if (casa.q > 1.6) quintal(o, casa, em, q, uso, comum)
  if (!casa.caminho && !casa.solta) naFrente(o, casa, em, q)
  return o
}

function quintal(o, casa, em, q, uso, comum) {
  const { w, d, q: fundo } = casa
  const [atras, meia] = [d / 2, w / 2]
  const giroDoLado = ((Math.round((casa.giro / Math.PI) * 2) % 2) + 2) % 2 ? '90' : '0'
  // O puxado encostado nos fundos, e o que cada quintal cria.
  const comPuxado = fundo > 2.4 && casa.uso !== 'templo' && q(20) < (casa.uso === 'nobre' ? 0.2 : 0.5) && casa.telhado.forma !== 'laje'
  const lado = q(21) < 0.5 ? -1 : 1
  if (comPuxado) {
    const [pw, pd] = [1.8 + q(22) * Math.min(1.8, w * 0.3), 1.5 + q(23) * 0.6]
    const [x, y] = em(lado * (meia - pw / 2 - 0.1), atras + pd / 2)
    const cantos = cantosDoRetangulo(x, y, casa.giro, pw, pd)
    const branco = casa.telhado.material === 'cal'
    const [material, cor] = branco ? ['cal', casa.telhado.cor] : [['tabuinhas', '#7f7062'], ['telhas', '#8a5a46'], ['palha', '#a39478']][Math.floor(q(24) * 3)]
    o.push({ tipo: 'telhado', cantos, forma: branco ? 'cubo' : 'duas', material, cor, atraves: false, chamine: false, mansarda: false, parede: casa.telhado.parede, h: casa.telhado.h + 7, andares: 1, altura: 0.45, ...comum, caixa: caixaDosPontos(cantos, 1.5) })
  }
  const livre = -lado
  const meio = (v) => atras + v
  if (casa.uso === 'nobre' || casa.uso === 'templo') {
    // Jardim de verdade: sebe em volta e árvores em pares.
    const [a, b, c1, d1] = [em(-meia, meio(0.4)), em(-meia, meio(fundo)), em(meia, meio(fundo)), em(meia, meio(0.4))]
    o.push(mureta(a, b, true), mureta(b, c1, true), mureta(c1, d1, true))
    for (const u of [-0.62, 0.62]) o.push(objeto(COPA_DO_QUINTAL[Math.floor(q(25) * 4)], ...em(u * meia, meio(fundo * 0.58)), q(26) * 6, 0.8))
    if (fundo > 4) o.push(objeto(casa.uso === 'templo' ? 'estatua' : q(27) < 0.5 ? 'poco' : 'laranjeira', ...em(0, meio(fundo * 0.55)), 0, 0.9))
    return
  }
  if (casa.uso === 'oficina' || casa.uso === 'porto') {
    const carga = casa.uso === 'porto' ? ['caixas', 'sacos', 'cordas', 'barrilDePeixe'] : [`troncos${giroDoLado}`, 'barril', 'caixas', 'carroca']
    for (let k = 0; k < Math.min(3, Math.floor(w / 3)); k += 1) if (q(30 + k) < 0.75) o.push(objeto(carga[Math.floor(q(33 + k) * carga.length)], ...em((q(36 + k) - 0.5) * w * 0.7, meio(1.4 + q(39 + k) * Math.max(0.2, fundo - 2.6))), 0, 0.9))
    return
  }
  if (casa.telhado.forma === 'laje') {
    if (q(28) < 0.6) o.push(objeto(COPA_DO_QUINTAL[Math.floor(q(25) * 4)], ...em(livre * meia * 0.5, meio(fundo * 0.6)), q(26) * 6, 0.7))
    return
  }
  const coisa = q(29)
  const [cu, cv] = [livre * meia * 0.42, meio(1.3 + q(31) * Math.max(0, fundo - 2.8))]
  if (coisa < 0.34) o.push(objeto(`horta${giroDoLado}`, ...em(cu, cv), 0, 0.92))
  else if (coisa < 0.5) o.push(objeto(`varal${giroDoLado}`, ...em(cu, cv), 0, 0.92))
  else if (coisa < 0.6) o.push(objeto(`galinheiro${giroDoLado}`, ...em(cu, cv), 0, 0.85))
  else if (coisa < 0.68) o.push(objeto('barril', ...em(cu, cv)))
  if (fundo > 2.6 && q(32) < uso.verde) o.push(objeto(COPA_DO_QUINTAL[Math.floor(q(33) * COPA_DO_QUINTAL.length)], ...em(lado * meia * 0.45, meio(fundo - 1.2)), q(34) * 6, 0.62 + q(35) * 0.3))
  if (q(37) < uso.verde * 0.7) o.push(objeto(MOITAS[Math.floor(q(38) * 3)], ...em(livre * meia * 0.86, meio(fundo - 0.6)), q(39) * 6, 0.8))
  // Muro só de um lado: o do vizinho é dele, e dois encostados viram listra.
  if (fundo > 3 && q(40) < 0.6) o.push(mureta(em(meia + 0.4, meio(0.2)), em(meia + 0.4, meio(fundo - 0.2)), q(41) < 0.45))
}

function naFrente(o, casa, em, q) {
  const frente = -casa.d / 2
  if (casa.uso === 'comercio') {
    if (q(50) < 0.55) o.push(objeto(q(51) < 0.5 ? 'barraca0' : 'barraca1', ...em((q(52) - 0.5) * casa.w * 0.5, frente - 0.6), casa.giro, 0.62))
    else if (q(50) < 0.85) o.push(objeto(['barril', 'caixas', 'sacos'][Math.floor(q(53) * 3)], ...em((q(52) - 0.5) * casa.w * 0.7, frente - 0.5), 0, 0.62))
  } else if (casa.uso === 'porto' && q(50) < 0.7) o.push(objeto(['caixas', 'sacos', 'barril'][Math.floor(q(53) * 3)], ...em((q(52) - 0.5) * casa.w * 0.7, frente - 0.7), 0, 0.7))
  else if (casa.uso === 'nobre' || casa.uso === 'templo') {
    for (const u of [-0.7, 0.7]) o.push(objeto(MOITAS[casa.semente % 3], ...em((u * casa.w) / 2, frente - 0.9), q(54) * 6, 0.9))
  } else if (casa.uso === 'simples' && q(50) < 0.3) o.push(objeto(MOITAS[casa.semente % 3], ...em((q(52) < 0.5 ? -0.4 : 0.4) * casa.w, frente - 0.2), q(54) * 6, 0.55))
}

// ---------------------------------------------------------------- praça e plantação

function daArea(a) {
  const caixa = caixaDosPontos(a.p, 1.5)
  const q = (...k) => sorte(a.semente, 61, ...k)
  const beira = medirLinha([...a.p, a.p[0]])
  if (a.tipo === 'plantacao') {
    const o = [{ tipo: 'lavoura', p: a.p, giro: a.giro, jeito: a.lavoura, caixa }]
    if (a.cerca) {
      const n = Math.max(3, Math.round(beira.total / 4))
      for (let k = 0; k < n; k += 1) {
        // Uma porteira e alguns vãos: cerca fechada inteira parece moldura.
        if (k === 0 || q(k) < 0.16) continue
        o.push(mureta(beira.em((k / n) * beira.total).map(curto), beira.em(((k + 1) / n) * beira.total).map(curto), q(k, 2) < 0.7))
      }
    }
    return o
  }
  const o = [{ tipo: 'praca', p: a.p, caixa }]
  const meio = miolo(a.p)
  const cabe = distanciaAoContorno(a.p, ...meio) * -1
  if (a.meio && a.meio !== 'nada' && cabe > 2) o.push(objeto(a.meio, ...meio, 0, Math.min(1.25, a.meio === 'chafariz' ? cabe / 5.5 : cabe / 3.4)))
  const roda = (recuo, cada, f) => {
    const n = Math.floor(beira.total / cada)
    for (let k = 0; k < n; k += 1) {
      const [x, y] = beira.em(((k + 0.5) / n) * beira.total)
      const l = comprimento(meio[0] - x, meio[1] - y) || 1
      const p = [x + ((meio[0] - x) / l) * recuo, y + ((meio[1] - y) / l) * recuo]
      if (distanciaAoContorno(a.p, ...p) < -recuo * 0.6 && comprimento(p[0] - meio[0], p[1] - meio[1]) > 3.4) f(k, p, Math.atan2(meio[1] - y, meio[0] - x) - Math.PI / 2)
    }
  }
  if (a.arvores) roda(1.6, 7.5, (k, p) => o.push(objeto(k % 3 ? 'laranjeira' : 'copa3', ...p, 0, 0.85)))
  if (a.barracas && cabe > 5) roda(4.6, 6.2, (k, p, giro) => { if (q(k, 7) < 0.62) o.push(objeto(q(k, 8) < 0.5 ? 'barraca0' : 'barraca1', ...p, giro, 0.9)) })
  return o
}

/** O ponto de dentro mais longe da beira, entre alguns: o meio da caixa cai fora de uma praça em L. */
function miolo(p) {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  let melhor = [(x0 + x1) / 2, (y0 + y1) / 2]
  let fundo = distanciaAoContorno(p, ...melhor) - 0.5
  for (let i = 1; i < 8; i += 1) {
    for (let j = 1; j < 8; j += 1) {
      const v = [x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * j) / 8]
      const d = distanciaAoContorno(p, ...v)
      if (d < fundo) [melhor, fundo] = [v, d]
    }
  }
  return melhor.map(curto)
}

// ---------------------------------------------------------------- a água e o porto

/** O que o pintor da água precisa: o campo, as pontes e o que se construiu nela. */
export function aguaDaCena(c) {
  const obras = []
  for (const r of c.mesa.t.ruas.values()) obras.push(...c.partes(r).obras)
  for (const r of c.mesa.t.obras.values()) obras.push(...c.partes(r).obras)
  return { campo: c.campo(), cor: 'mar', ondas: 0.6, obras }
}

/** Barcos, carga e farol: nascem de onde há píer, cais e quebra-mar. */
export function portoDaCena(c) {
  const obras = [...c.mesa.t.obras.values()]
  const estado = { ...c.fachada(), ruas: obras, muralhas: [], marcos: [], casas: [], jeito: { barcos: obras.length ? 9 : 4 } }
  return portoDoEstado(estado).enfeites.map((e) => objeto(e.peca, e.x, e.y, e.giro, e.tam))
}
