/**
 * O ARRUMADOR: depois de todo gesto ele passa na caixa que mudou, e só nela. Tira o que nasceu sozinho e agora atrapalha,
 * acha lugar para o que é dele, abre as ruas que faltam e enche a frente das ruas vazias. O que está bem fica como está.
 */
import { comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, medirLinha, sorte } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { apararRuas, arruar, limiteDaArea } from './arruar.js'
import { desviarDasTrancadas } from './desvio.js'
import { alargar, cantosDe, casaDaMalha, centroDoPoligono, eixoDoPoligono, girarPonto, juntarCaixas, longeDoRetangulo, naVolta, novaMalha1, pintarPoligono, portaDe, tocam } from './geometria.js'
import { USOS, areaPeloId, caixaDaArea, contornoDaArea, naArea, raioDoObjeto, tipoDaPeca } from './modelo.js'
import { FOLGA_DA_RUA, Obra, caixaDaLinha, ehNaAgua } from './obra.js'

const entreDois = ([a, b], t) => a + (b - a) * t
const PASSO_QUE_NAO_COUBE = 0.9
/** Até onde se faz um caminho de terra da casa posta à mão até a rua. */
const CAMINHO_MAIS_LONGO = 64
/** Até onde se procura chão livre para a casa dele que ficou no caminho. */
const LUGAR_MAIS_LONGE = 64

/**
 * `areas`: os bairros cujas ruas precisam de revisão. `refazer(x, y)`: o que nasceu sozinho ali sai e nasce outro.
 * `semRua`: só casas e quintais (o gesto não mexeu em forma nem em rua).
 */
export function arrumar(antes, { caixa, areas = [], semente = 0, refazer = null }) {
  let inteira = alargar(caixa, 4)
  let estado = desviarDasTrancadas(antes, inteira)
  // O desvio entorta a rua um pouco além do gesto.
  if (estado !== antes) inteira = alargar(inteira, 24)
  const ruas = new Obra(estado, inteira)
  templos(ruas, inteira, semente, refazer)
  for (const id of areas) {
    const area = areaPeloId(estado, id)
    if (!area) continue
    apararRuas(ruas, area)
    arruar(ruas, area, semente)
  }
  // Rua que nasceu ou saiu leva o arrumador até lá; o resto do bairro, que não mudou, nem é olhado.
  const mexidas = [...ruas.novas.ruas, ...estado.ruas.filter((r) => !ruas.viva(r))]
  if (mexidas.length) inteira = alargar(juntarCaixas([inteira, ...mexidas.map((r) => alargar(caixaDaLinha(linhaDaRua(r)), 12))]), 0)
  estado = ruas.pronta()
  const temDele = estado.casas.some((c) => (c.mao || c.tranca) && naCaixa(c, alargar(inteira, 6)))
  const obra = new Obra(estado, inteira, temDele ? LUGAR_MAIS_LONGE : undefined)
  const doTemplo = ruas.novas.casas
  limpar(obra, inteira, refazer)
  ajeitar(obra, inteira)
  for (const c of doTemplo) abrirEspaco(obra, c, raioDa(c))
  const nascidas = encher(obra, inteira, semente)
  especiais(obra, inteira, semente, refazer)
  for (const c of nascidas) quintal(obra, c)
  return caminhos(obra, inteira)
}

const naCaixa = (c, [x0, y0, x1, y1]) => c.x > x0 && c.x < x1 && c.y > y0 && c.y < y1
/** De quem é este chão, para o que nasceu nele: mudou de dono ou de uso, o que está ali não serve mais. */
const serveAqui = (dela, c) => dela && (dela.id === c.area || (!c.especial && dela.uso === c.uso && dela.estilo === (c.nasceu || dela.estilo)))

function limpar(obra, caixa, refazer) {
  const { estado } = obra
  const saiu = new Set()
  const suspeitas = [...estado.casas, ...obra.novas.casas].filter((c) => !c.mao && !c.tranca && naCaixa(c, alargar(caixa, 6)))
  for (const c of suspeitas) {
    const dela = obra.dono(c.x, c.y)
    const fica = serveAqui(dela, c) && !(refazer && refazer(c.x, c.y)) && (c.especial ? obra.cabe(c, { menos: new Set([c.id]), seco: 0.8 }) : obra.cabe(c, { area: dela, menos: new Set([c.id]) }) && obra.temRua(c))
    if (!fica) { obra.tirar(c); saiu.add(c.id) } else if (dela.id !== c.area) obra.trocar(c, { ...c, area: dela.id }, 'casa')
  }
  for (const o of estado.objetos) {
    if (o.mao || !naCaixa(o, alargar(caixa, 6))) continue
    if (o.casa !== undefined) { if (saiu.has(o.casa) || !cabeOObjeto(obra, o)) obra.tirar(o); continue }
    const dela = obra.dono(o.x, o.y)
    if (o.area !== undefined) { if (!dela || dela.id !== o.area || (refazer && refazer(o.x, o.y)) || !cabeOObjeto(obra, o)) obra.tirar(o); continue }
    // A mata que já estava ali fica em volta das casas, rala: bairro novo não é clareira pelada nem floresta.
    if (!cabeOObjeto(obra, o) || (dela && !dela.banda && sorte(o.id, 41) > (USOS[dela.uso].semCasa ? 0.06 : (dela.quintal.arvores ?? 0.3) * 0.42))) obra.tirar(o)
  }
}
const cabeOObjeto = (obra, o) => (o.peca === 'patio' || o.naAgua ? true : o.w ? obra.cabe(o, { menos: new Set([o.id, o.casa]), folga: -0.12, seco: 0.2 }) : obra.cabeRoda(o.x, o.y, raioDoObjeto(o), { alta: Boolean(tipoDaPeca(o.peca)), menos: new Set([o.id]), naPraca: naPraca(obra, o) }))
const naPraca = (obra, o) => obra.dono(o.x, o.y)?.uso === 'praca'

/** O que é dele e ficou no caminho dá um passo para o lado. Nunca some. */
function ajeitar(obra, caixa) {
  const { estado } = obra
  const dele = [...estado.casas].filter((c) => (c.mao || c.tranca) && obra.viva(c) && naCaixa(c, alargar(caixa, 6)))
  for (const c of dele) {
    const menos = new Set([c.id])
    if (obra.cabe(c, { menos, sobre: true, folga: 0.02 })) { afastar(obra, c); continue }
    if (c.tranca) continue
    obra.tirar(c)
    const p = obra.ima(c, { alcance: 7 })
    const novo = (p && obra.cabe(p, { menos, sobre: true }) && p) || obra.lugarPerto(p || c, { menos, sobre: true }) || obra.lugarPerto(c, { menos, sobre: true }, LUGAR_MAIS_LONGE * 2)
    // Sem lugar nenhum por perto a casa fica onde estava: some de vez, nunca.
    if (!novo) { obra.tiradas.delete(c); continue }
    const casa = { ...c, x: curto(novo.x), y: curto(novo.y), giro: novo.giro }
    obra.porCasa(casa)
    afastar(obra, casa)
    levarPuxados(obra, c, casa)
  }
  for (const o of estado.objetos) {
    if (!o.mao || !obra.viva(o) || o.peca === 'patio' || o.naAgua || !naCaixa(o, caixa)) continue
    const menos = new Set([o.id])
    if (o.w ? obra.cabe(o, { menos, sobre: true, folga: -0.1, seco: 0.2 }) : obra.cabeRoda(o.x, o.y, raioDoObjeto(o), { alta: Boolean(tipoDaPeca(o.peca)), menos, sobre: true, naPraca: naPraca(obra, o) })) continue
    const novo = o.w ? obra.lugarPerto(o, { menos, sobre: true, folga: -0.1, seco: 0.2 }) : obra.lugarDaRodaPerto(o, raioDoObjeto(o), { alta: true, menos, sobre: true })
    if (novo) obra.trocar(o, { ...o, x: curto(novo.x), y: curto(novo.y) }, 'objeto')
  }
}
/** O puxado é parede da casa: ela deu um passo, ele vai junto. Se no lugar novo ele não cabe, a casa fica sem. */
function levarPuxados(obra, velha, nova) {
  for (const o of obra.estado.objetos) {
    if (o.peca !== 'puxado' || o.casa !== velha.id || !obra.viva(o)) continue
    const [x, y] = girarPonto([o.x, o.y], [velha.x, velha.y], nova.giro - velha.giro)
    const levado = { ...o, x: curto(x + nova.x - velha.x), y: curto(y + nova.y - velha.y), giro: naVolta(o.giro + nova.giro - velha.giro) }
    obra.tirar(o)
    if (obra.cabe(levado, { menos: new Set([o.id, velha.id]), folga: -0.1, seco: 0.2 })) obra.porObjeto(levado)
  }
}
/** Tudo o que nasceu sozinho e ficou debaixo de uma casa dele sai. */
function afastar(obra, casa) {
  const raio = raioDa(casa)
  const saem = []
  obra.casas.perto(casa.x - raio, casa.y - raio, casa.x + raio, casa.y + raio, (c) => {
    if (c === casa || c.mao || c.tranca || !obra.viva(c)) return false
    if (!obra.cabe(c, { menos: new Set([c.id]), seco: 0 }) || longeDoRetangulo(...portaDe(casa, 0.8), c) < 0.7) saem.push(c)
    return false
  })
  for (const c of saem) derrubar(obra, c)
  abrirEspaco(obra, casa, raio)
}
/** A casa sai com o que é do quintal dela. */
function derrubar(obra, casa) {
  obra.tirar(casa)
  for (const o of [...obra.estado.objetos, ...obra.novas.objetos]) if (o.casa === casa.id && !o.mao) obra.tirar(o)
}
const raioDa = (casa) => comprimento(casa.w, casa.d) / 2 + 3
/** A árvore da mata e a horta do vizinho que ficaram debaixo da casa saem. */
function abrirEspaco(obra, casa, raio) {
  obra.objetos.perto(casa.x - raio, casa.y - raio, casa.x + raio, casa.y + raio, (o) => {
    if (!o.mao && obra.viva(o) && !cabeOObjeto(obra, o)) obra.tirar(o)
    return false
  })
}

const pesado = (area) => { const u = USOS[area.uso]; return { u, limite: limiteDaArea(area) } }

/** Anda pela beira de cada rua, dos dois lados, e põe casa onde há frente livre. Devolve as que nasceram. */
function encher(obra, caixa, semente) {
  const nascidas = []
  const ruas = obra.todasAsRuas().filter((r) => !ehNaAgua(r) && r.dona === undefined && tocam(alargar(caixaDaLinha(linhaDaRua(r)), 12), caixa))
  ruas.sort((a, b) => b.largura - a.largura || a.id - b.id)
  for (const rua of ruas) {
    const medida = medirLinha(linhaDaRua(rua))
    if (medida.total < 4) continue
    for (const lado of [1, -1]) {
      let s = 0.4
      let k = 0
      while (s < medida.total - 2.6) {
        k += 1
        const q = (v) => sorte(rua.id, lado, Math.round(s * 10), semente, v)
        const [a, b] = [medida.em(s), medida.em(Math.min(medida.total, s + 4))]
        const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
        const [tx, ty] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
        const meio = [(a[0] + b[0]) / 2 - ty * lado * (rua.largura / 2 + 3.4), (a[1] + b[1]) / 2 + tx * lado * (rua.largura / 2 + 3.4)]
        if (!naCaixa({ x: meio[0], y: meio[1] }, caixa)) { s += 3; continue }
        const area = obra.dono(...meio)
        if (!area || USOS[area.uso].semCasa) { s += 2; continue }
        const casa = nascer(obra, area, medida, s, lado, rua, q)
        if (casa) {
          obra.porCasa(casa)
          abrirEspaco(obra, casa, raioDa(casa))
          nascidas.push(casa)
          s += casa.w + entreDois(USOS[area.uso].vao, q(8)) * (0.5 + area.folga)
        } else s += PASSO_QUE_NAO_COUBE
      }
    }
  }
  return nascidas
}

function nascer(obra, area, medida, s, lado, rua, q) {
  const { u } = pesado(area)
  const tam = 0.84 + area.tamanho * 0.32
  // Loja com barraca na porta recua um pouco da rua.
  const comBarraca = area.quintal.feira && q(9) < area.quintal.feira
  const recuo = (comBarraca ? 2.5 : entreDois(u.recuo, q(3))) * (0.7 + area.folga * 0.6)
  for (const encolhe of [1, 0.84, 0]) {
    const w = encolhe ? entreDois(u.frente, q(1)) * tam * encolhe : u.frente[0] * 0.88
    const d = encolhe ? entreDois(u.fundo, q(2)) * tam * encolhe : u.fundo[0] * 0.88
    if (s + w > medida.total - 0.2) continue
    const [a, b] = [medida.em(s), medida.em(s + w)]
    const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
    const f = lado * (rua.largura / 2 + recuo + d / 2)
    const giro = naVolta(rumo + (lado > 0 ? Math.PI : 0) + (q(4) - 0.5) * area.torto * 0.17)
    const r = { x: curto((a[0] + b[0]) / 2 - Math.sin(rumo) * f), y: curto((a[1] + b[1]) / 2 + Math.cos(rumo) * f), giro, w: curto(w), d: curto(d) }
    const dela = obra.dono(r.x, r.y)
    if (!dela || dela.id !== area.id || !obra.cabe(r, { area }) || !obra.temRua(r)) continue
    return vestir({ id: obra.id(), ...r, area: area.id, uso: area.uso, nasceu: area.estilo }, u, q)
  }
  return null
}

/** Andares, forma do telhado, cor e loja: a cara da casa, sorteada uma vez e guardada nela. */
export function vestir(casa, u, q) {
  const quadrada = Math.abs(casa.w - casa.d) <= 1.2
  const r = q(20)
  const lojas = u.lojas
  return {
    ...casa,
    andares: casa.andares || u.andares[Math.floor(q(21) * u.andares.length)],
    aguas: r < (quadrada ? 0.5 : 0.66) ? 1 : r < 0.84 ? 2 : 0,
    atraves: q(22) < (quadrada ? 0.5 : 0.12) ? casa.d <= casa.w : casa.d > casa.w,
    chamine: q(23) < 0.42,
    tom: Math.floor(q(24) * 6),
    ...(lojas && q(25) < 0.72 && !casa.loja ? { loja: lojas[Math.floor(q(26) ** 1.4 * lojas.length)] } : null),
  }
}

// ---------------------------------------------------------------- quintal

const quartos = (nome, giro) => { const deitado = Math.abs(Math.cos(giro)) > 0.707; return { peca: `${nome}${deitado ? 0 : 90}`, giro: naVolta(deitado ? Math.asin(Math.sin(giro)) * Math.sign(Math.cos(giro)) : giro - Math.PI / 2) } }

function quintal(obra, casa) {
  const area = areaPeloId(obra.estado, casa.area)
  if (!area) return
  const { quintal: tem } = area
  const q = (v) => sorte(casa.id, area.semente, v)
  const [co, si] = [Math.cos(casa.giro), Math.sin(casa.giro)]
  const em = (u, v) => [curto(casa.x + u * co - v * si), curto(casa.y + u * si + v * co)]
  const dentro = (x, y) => { const d = obra.dono(x, y); return d && (d.id === area.id || (d.pai ?? d.id) === (area.pai ?? area.id)) && !USOS[d.uso].semCasa }
  const por = (peca, u, v, { tam = 1, giro = casa.giro, alta = false } = {}) => {
    const [x, y] = em(u, v)
    const o = { id: 0, peca, x, y, giro, tam, casa: casa.id }
    if (!dentro(x, y) || !obra.cabeRoda(x, y, raioDoObjeto(o), { alta })) return false
    obra.porObjeto({ ...o, id: obra.id() })
    return true
  }
  const fundo = -casa.d / 2
  if (q(1) < tem.puxados && casa.w > 4.4) {
    const [w, d] = [casa.w * (0.4 + q(2) * 0.25), 1.8 + q(3) * 0.8]
    const [x, y] = em((casa.w / 2 - w / 2) * (q(4) < 0.5 ? 0.92 : -0.92), fundo - d / 2 + 0.06)
    const r = { id: 0, peca: 'puxado', x, y, giro: casa.giro, w: curto(w), d: curto(d), jeito: Math.floor(q(5) * 9000), casa: casa.id }
    if (dentro(x, y) && obra.cabe(r, { menos: new Set([casa.id]), folga: 0.1, seco: 1.4 })) obra.porObjeto({ ...r, id: obra.id() })
  }
  if (tem.feira) {
    if (q(6) < 0.8) por(q(7) < 0.6 ? 'toldo' : q(8) < 0.5 ? 'barraca0' : 'barraca1', (q(9) - 0.5) * (casa.w - 2.4), casa.d / 2 + 1.25)
    if (q(10) < 0.5) por('barril', casa.w / 2 - 0.6, casa.d / 2 + 0.7)
  }
  if (tem.porto) {
    if (q(11) < 0.8) por('caixas', (q(12) - 0.5) * casa.w, casa.d / 2 + 1.3)
    if (q(13) < 0.6) por(q(14) < 0.5 ? 'rede' : 'cordas', casa.w / 2 + 1.2, (q(15) - 0.5) * casa.d)
    if (q(16) < 0.6) por('barrilDePeixe', -casa.w / 2 - 0.8, (q(17) - 0.5) * casa.d)
  }
  if (tem.lenha && q(18) < tem.lenha) { const t = quartos('troncos', casa.giro); por(t.peca, (q(19) - 0.5) * casa.w * 0.7, fundo - 1.5, { giro: t.giro }) }
  if (q(20) < tem.hortas) { const t = quartos('horta', casa.giro); por(t.peca, (q(21) - 0.5) * casa.w * 0.6, fundo - 2.3 - q(22) * 1.6, { giro: t.giro }) }
  if (q(23) < tem.coisas) {
    const [nome, lado] = [q(24) < 0.4 ? 'varal' : q(24) < 0.6 ? 'galinheiro' : q(24) < 0.8 ? 'carroca' : 'barril', q(25) < 0.5 ? 1 : -1]
    const t = nome === 'carroca' || nome === 'barril' ? { peca: nome, giro: casa.giro } : quartos(nome, casa.giro)
    if (!por(t.peca, lado * (casa.w / 2 + 1.6), (q(26) - 0.7) * casa.d * 0.6, { giro: t.giro })) por(t.peca, lado * casa.w * 0.2, fundo - 2.6, { giro: t.giro })
  }
  const capinado = (x, y) => obra.estado.capinados.some((c) => c.p.some((a, i) => { const b = c.p[Math.max(0, i - 1)]; return distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) < c.raio }))
  const quantas = tem.arvores * (tem.jardim ? 5 : 2.6)
  for (let k = 0; k < Math.ceil(quantas); k += 1) {
    if (q(40 + k) > quantas - k) continue
    const grande = q(50 + k) < 0.22 && area.uso !== 'densas'
    const v = tem.jardim && k % 2 ? (q(60 + k) - 0.3) * (casa.d + 6) : fundo - 2.2 - q(70 + k) * 5
    const u = tem.jardim && k % 2 ? (q(80 + k) < 0.5 ? 1 : -1) * (casa.w / 2 + 1.7 + q(90 + k) * 1.6) : (q(80 + k) - 0.5) * (casa.w + 4)
    const [x, y] = em(u, v)
    if (capinado(x, y)) continue
    por(arvoreDaqui(area.estilo, grande, q(100 + k)), u, v, { tam: curto(0.72 + q(110 + k) * 0.36), giro: naVolta(q(120 + k) * 6), alta: true })
  }
  if (tem.jardim && q(130) < tem.jardim * 0.7) sebe(obra, casa, em, q)
}
export function arvoreDaqui(estilo, grande, h) {
  if (estilo === 'costeiro' && h < 0.45) return `palmeira${h < 0.22 ? 0 : 1}`
  if (grande) return `copa${4 + Math.floor(h * 2.99)}`
  return h > 0.9 ? 'moitaFlor0' : `copa${Math.floor(h * 4.4) % 4}`
}
function sebe(obra, casa, em, q) {
  for (const lado of [-1, 1]) {
    if (q(131 + lado) < 0.3) continue
    const [x, y] = em(lado * (casa.w / 2 + 1), -0.4)
    const r = { id: 0, peca: 'mureta', x, y, giro: naVolta(casa.giro + Math.PI / 2), w: curto(casa.d + 2.6), d: 0.6, sebe: q(135) < 0.7, casa: casa.id }
    if (obra.cabe(r, { menos: new Set([casa.id]), folga: 0.02, seco: 1.4 }) && !obra.objetos.perto(x - 6, y - 6, x + 6, y + 6, (o) => obra.viva(o) && !o.w && longeDoRetangulo(o.x, o.y, r) < 0.5)) obra.porObjeto({ ...r, id: obra.id() })
  }
}

// ---------------------------------------------------------------- praça, templo e roça

const refeita = (area, refazer) => Boolean(refazer && refazer(...centroDoPoligono(contornoDaArea(area))))
/** O templo escolhe o lugar antes das ruas e das casas: elas é que se arrumam em volta dele. */
function templos(obra, caixa, semente, refazer) {
  const { casas, areas } = obra.estado
  for (const area of areas) {
    if (area.uso !== 'templo' || !tocam(caixaDaArea(area), caixa)) continue
    const velho = casas.find((c) => c.especial && c.area === area.id && obra.viva(c))
    // Ele tirou o templo dali: não volta sozinho.
    if (!velho && area.montada && !refeita(area, refazer)) continue
    if (velho && (velho.mao || velho.tranca || (!refeita(area, refazer) && [[-1, -1], [1, 1], [1, -1], [-1, 1]].every(([u, v]) => naArea(area, velho.x + u * 3, velho.y + v * 3))))) continue
    if (velho) obra.tirar(velho)
    for (const o of obra.estado.objetos) if (o.area === area.id && !o.mao) obra.tirar(o)
    templo(obra, area, semente)
    obra.montadas.add(area.id)
  }
}
function especiais(obra, caixa, semente, refazer) {
  for (const area of obra.estado.areas) {
    if (!tocam(caixaDaArea(area), caixa)) continue
    if (area.uso === 'plantacao') rocas(obra, area, semente, caixa)
    if (area.uso !== 'praca') continue
    // O chafariz que ele tirou não volta sozinho.
    if (area.montada && !refeita(area, refazer)) continue
    praca(obra, area, semente)
    obra.montadas.add(area.id)
  }
}

/** O ponto mais fundo de um contorno: `{ x, y, r }`, longe da beira e do que já está de pé. */
function maisFundo(obra, area) {
  const p = contornoDaArea(area)
  const [x0, y0, x1, y1] = caixaDaArea(area)
  let melhor = null
  const passo = Math.max(1, Math.min(x1 - x0, y1 - y0) / 24)
  for (let y = y0; y <= y1; y += passo) for (let x = x0; x <= x1; x += passo) {
    if (!dentroDoContorno(p, x, y)) continue
    let r = Infinity
    for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) r = Math.min(r, distanciaAoTrecho(x, y, p[j][0], p[j][1], p[i][0], p[i][1]))
    if (melhor && r <= melhor.r) continue
    // Na praça a rua chega e acaba; em volta do templo só conta a que ele puxou: as outras ainda vão se arrumar.
    if (area.uso !== 'praca') {
      const rua = obra.ruaPerto(x, y, r, (v) => v.mao || v.area !== area.id)
      if (rua) r = Math.min(r, rua.d)
    }
    if (!melhor || r > melhor.r) melhor = { x, y, r }
  }
  return melhor
}

function praca(obra, area, semente) {
  const m = maisFundo(obra, area)
  if (!m || m.r < 2) return
  const q = (v) => sorte(area.semente, semente, v)
  const por = (peca, x, y, giro = 0, tam = 1, alta = false) => {
    const o = { id: 0, peca, x: curto(x), y: curto(y), giro: naVolta(giro), tam, area: area.id }
    if (!obra.sabe(x, y) || !dentroDoContorno(contornoDaArea(area), x, y) || !obra.cabeRoda(x, y, raioDoObjeto(o), { alta, naPraca: true })) return false
    obra.porObjeto({ ...o, id: obra.id() })
    return true
  }
  por(m.r > 6 ? 'chafariz' : m.r > 3.4 ? (q(1) < 0.5 ? 'estatua' : 'poco') : 'poco', m.x, m.y, 0, m.r > 9 ? 1.25 : 1)
  const p = contornoDaArea(area)
  const volta = medirLinha([...p, p[0]])
  for (let s = 3 + q(2) * 4, k = 0; s < volta.total - 2; s += 5.4 + q(10 + k) * 4.6, k += 1) {
    const [x, y] = volta.em(s)
    const [dx, dy] = [m.x - x, m.y - y]
    const l = comprimento(dx, dy) || 1
    const f = 2.1 + q(40 + k) * 1.1
    if (l > f + 3.5) por(q(70 + k) < 0.7 ? arvoreDaqui(area.estilo, false, q(100 + k)) : 'banco0', x + (dx / l) * f, y + (dy / l) * f, q(130 + k) * 6, 0.9, true)
  }
  // A feira fica de um lado só: barraca em volta do chafariz inteiro parece relógio.
  const lado = q(3) * Math.PI * 2
  if (m.r > 6) for (let k = 0; k < Math.min(9, Math.round(m.r * 0.7)); k += 1) {
    const a = lado + (k % 5) * 0.46 + (q(160 + k) - 0.5) * 0.2
    const f = m.r * (k < 5 ? 0.6 : 0.84)
    por(['barraca0', 'barraca1', 'banca', 'toldo'][Math.floor(q(180 + k) * 4)], m.x + Math.cos(a) * f, m.y + Math.sin(a) * f, a + Math.PI / 2 + (q(200 + k) - 0.5) * 0.3)
  }
}

function templo(obra, area, semente) {
  const m = maisFundo(obra, area)
  if (!m || m.r < 6) return
  const rua = obra.ruaPerto(m.x, m.y, 90)
  const giro = rua ? naVolta(Math.atan2(rua.y - m.y, rua.x - m.x) - Math.PI / 2) : 0
  const tam = Math.min(1.35, Math.max(0.6, m.r / 13))
  const casa = { x: curto(m.x), y: curto(m.y), giro, w: curto(12 * tam), d: curto(17 * tam) }
  const lugar = obra.cabe(casa, { seco: 1.5, sobre: true }) ? casa : obra.lugarPerto(casa, { seco: 1.5, sobre: true }, m.r * 0.6)
  if (!lugar) return
  const q = (v) => sorte(area.semente, semente, v)
  const feita = obra.porCasa({ ...vestir({ id: obra.id(), ...lugar, x: curto(lugar.x), y: curto(lugar.y), area: area.id, uso: 'templo', nasceu: area.estilo, andares: 4, loja: 'templo', especial: true }, USOS.templo, q), aguas: 1, atraves: true, chamine: false })
  abrirEspaco(obra, feita, raioDa(feita))
  obra.porObjeto({ id: obra.id(), peca: 'patio', x: feita.x, y: feita.y, giro: 0, tam: 1, raio: curto(Math.min(m.r, feita.d * 0.72)), jeito: 1, area: area.id })
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  for (const lado of [-1, 1]) for (let k = 0; k < 4; k += 1) {
    const [u, v] = [lado * (feita.w / 2 + 2.3), feita.d / 2 + 1.5 - k * (feita.d / 3.1)]
    const [x, y] = [feita.x + u * co - v * si, feita.y + u * si + v * co]
    const o = { id: 0, peca: arvoreDaqui(area.estilo, false, q(20 + k)), x: curto(x), y: curto(y), giro: q(30 + k) * 6, tam: 0.85, area: area.id }
    if (obra.cabeRoda(x, y, raioDoObjeto(o), { alta: true })) obra.porObjeto({ ...o, id: obra.id() })
  }
}

/** Roças viradas para o lado comprido do campo, cada uma do seu tamanho, encolhendo para caber na beira. */
function rocas(obra, area, semente, caixa) {
  const p = contornoDaArea(area)
  const a = eixoDoPoligono(p)
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const [cx, cy] = centroDoPoligono(p)
  const [x0, y0, x1, y1] = caixaDaArea(area)
  const R = comprimento(x1 - x0, y1 - y0) / 2
  const dentro = (r) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0]].every(([u, v]) => {
    const [x, y] = [r.x + (u * r.w / 2) * co - (v * r.d / 2) * si, r.y + (u * r.w / 2) * si + (v * r.d / 2) * co]
    return dentroDoContorno(p, x, y) && obra.dono(x, y)?.id === area.id
  })
  let v = -R
  for (let j = 0; v < R; j += 1) {
    const d = 8 + sorte(area.semente, j, 1) * 5
    let u = -R + sorte(area.semente, j, 2) * 8
    for (let i = 0; u < R; i += 1) {
      const q = (k) => sorte(area.semente, j, i, k)
      const w = 11 + q(3) * 10
      let r = { x: curto(cx + (u + w / 2) * co - (v + d / 2) * si), y: curto(cy + (u + w / 2) * si + (v + d / 2) * co), giro: naVolta(a), w, d }
      u += w + 1.5
      for (let k = 0; k < 4 && r; k += 1) {
        // Fora da caixa do gesto a obra não sabe o que está de pé.
        if (naCaixa(r, caixa) && dentro(r) && obra.cabe(r, { folga: 0.6, seco: 2.4 }) && !obra.objetos.perto(r.x - r.w / 2, r.y - r.w / 2, r.x + r.w / 2, r.y + r.w / 2, (o) => obra.viva(o) && (o.mao || o.casa !== undefined || o.area === area.id) && longeDoRetangulo(o.x, o.y, r) < raioDoObjeto(o) * (o.w ? 0.4 : 0.9))) {
          obra.objetos.perto(r.x - r.w / 2, r.y - r.w / 2, r.x + r.w / 2, r.y + r.w / 2, (o) => { if (!o.mao && obra.viva(o) && longeDoRetangulo(o.x, o.y, r) < 0.6) obra.tirar(o); return false })
          obra.porObjeto({ ...r, w: curto(r.w), d: curto(r.d), id: obra.id(), peca: 'lavoura', jeito: Math.floor(sorte(area.semente, semente, j, i) * 4), ao: q(5) < 0.7, area: area.id })
          r = null
        } else r = { ...r, w: r.w * 0.78, d: r.d * 0.86, x: curto(r.x + (q(6 + k) - 0.5) * r.w * 0.24 * co), y: curto(r.y + (q(6 + k) - 0.5) * r.w * 0.24 * si) }
        if (r && r.d < 4.5) r = null
      }
    }
    v += d + 1.5
  }
}

// ---------------------------------------------------------------- caminho até a rua

/** Casa posta à mão longe da rua ganha um caminho de terra até ela, por fora do que está de pé. */
function caminhos(antes, caixa) {
  const estado = antes.pronta()
  const donas = new Map(estado.casas.map((c) => [c.id, c]))
  const velhos = estado.ruas.filter((r) => r.dona !== undefined)
  const pedem = estado.casas.filter((c) => (c.mao || c.tranca || c.especial) && naCaixa(c, alargar(caixa, 6)))
  if (!velhos.length && !pedem.length) return estado
  // O caminho vai até longe: a obra do gesto só conhece o que está perto dele.
  const obra = new Obra(estado, alargar(caixa, CAMINHO_MAIS_LONGO + 14))
  for (const rua of velhos) {
    if (rua.dona === undefined) continue
    const casa = donas.get(rua.dona)
    // Longe do gesto o caminho fica, a menos que uma casa que deu um passo para o lado tenha caído em cima dele.
    const livre = casa && passagemLivre(obra, casa)
    if (casa && longeDoRetangulo(...rua.p[0], casa) < 0.4 && !naCaixa(casa, caixa) && !tocam(caixaDaLinha(linhaDaRua(rua)), caixa) && rua.p.every((b, i) => i === 0 || livre(rua.p[i - 1], b))) continue
    obra.tirar(rua)
    if (casa && !obra.temRua(casa)) caminho(obra, casa)
  }
  for (const c of pedem) if (!obra.temRua(c)) caminho(obra, c)
  return obra.pronta()
}

/** Cercada por casas que nasceram sozinhas, a casa dele não fica presa: o caminho sai por cima delas, e elas saem. */
const caminho = (obra, casa) => abrirCaminho(obra, casa, false) || abrirCaminho(obra, casa, true)
const nasceuSozinha = (c) => !c.mao && !c.tranca && !c.especial

function abrirCaminho(obra, casa, derruba) {
  const [px, py] = portaDe(casa, 0.5)
  const alvo = obra.ruaPerto(px, py, CAMINHO_MAIS_LONGO, (r) => r.dona === undefined)
  if (!alvo) return false
  const M = novaMalha1(alargar([Math.min(px, alvo.x), Math.min(py, alvo.y), Math.max(px, alvo.x), Math.max(py, alvo.y)], 8 + Math.max(6, casa.w, casa.d)))
  // 1 = não passa. A casa entra um pouco maior, para o caminho não raspar a parede.
  obra.casas.perto(M.x0, M.y0, M.x0 + M.L, M.y0 + M.A, (c) => { if (obra.viva(c) && !(derruba && nasceuSozinha(c))) pintarPoligono(M, cantosCom(c, 1), (q) => { M.m[q] = 1 }); return false })
  obra.muros.perto(M.x0, M.y0, M.x0 + M.L, M.y0 + M.A, (s) => { pintarPoligono(M, cantosCom({ x: (s.a[0] + s.b[0]) / 2, y: (s.a[1] + s.b[1]) / 2, giro: Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), w: comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]), d: s.r * 2 }, 1), (q) => { M.m[q] = 1 }); return false })
  obra.objetos.perto(M.x0, M.y0, M.x0 + M.L, M.y0 + M.A, (o) => { if (o.mao && obra.viva(o) && o.peca !== 'patio') { const q = casaDaMalha(M, o.x, o.y); if (q >= 0) M.m[q] = 1 } return false })
  if (obra.campo) for (let q = 0; q < M.m.length; q += 1) if (obra.molhado(M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5, 0.8)) M.m[q] = 1
  const chega = new Uint8Array(M.m.length)
  obra.trechos.perto(M.x0, M.y0, M.x0 + M.L, M.y0 + M.A, (s) => {
    if (!obra.viva(s.rua) || s.rua.dona !== undefined) return false
    const n = Math.max(1, Math.ceil(comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1])))
    for (let k = 0; k <= n; k += 1) { const q = casaDaMalha(M, s.a[0] + ((s.b[0] - s.a[0]) * k) / n, s.a[1] + ((s.b[1] - s.a[1]) * k) / n); if (q >= 0) chega[q] = 1 }
    return false
  })
  // Com a frente tapada por outra casa dele, o caminho sai de lado ou pelos fundos.
  const livre = passagemLivre(obra, casa, derruba)
  const saida = SAIDAS.map((lado) => saidaDe(casa, lado)).map(([de, ate]) => ({ de, ate, q: casaDaMalha(M, ...ate) })).filter((s) => s.q >= 0 && !M.m[s.q] && livre(s.de, s.ate))
  let fim = null
  const por = saida.find((s) => (fim = buscar(M, s.q, chega)))
  if (!por) return false
  const pontos = fim.map((q) => [M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5])
  // A curva do programa passa por fora das quinas e raspava na casa do lado: aqui a quina é cortada por dentro.
  const p = cortarQuinas(livre, puxarReto(M, livre, [por.de, por.ate, ...pontos.slice(1)]))
  if (!derruba && p.some((b, i) => i > 0 && !livre(p[i - 1], b))) return false
  const rua = obra.porRua({ id: obra.id(), p: p.map(([x, y]) => [curto(x), curto(y)]), reta: true, largura: LARGURA_DO_CAMINHO, chao: 'terra-batida', dona: casa.id, beco: true, mao: false, chave: casa.id })
  // O caminho abre passagem: o que nasceu sozinho em cima dele sai.
  const [x0, y0, x1, y1] = caixaDaLinha(linhaDaRua(rua))
  if (derruba) for (let i = 1; i < rua.p.length; i += 1) emVolta(obra, rua.p[i - 1], rua.p[i], (c) => { if (c !== casa && nasceuSozinha(c)) derrubar(obra, c); return false })
  obra.objetos.perto(x0 - 3, y0 - 3, x1 + 3, y1 + 3, (o) => { if (!o.mao && obra.viva(o) && !cabeOObjeto(obra, o)) obra.tirar(o); return false })
  return true
}
/** Frente, os dois lados e fundos, em quartos de volta. */
const SAIDAS = [0, 1, 3, 2]
function saidaDe(c, lado) {
  const a = c.giro + (lado * Math.PI) / 2
  const meio = (lado % 2 ? c.w : c.d) / 2
  return [0, 1.3].map((f) => [c.x - Math.sin(a) * (meio + f), c.y + Math.cos(a) * (meio + f)])
}
const cantosCom = (c, f) => { const [co, si, w, d] = [Math.cos(c.giro), Math.sin(c.giro), c.w / 2 + f, c.d / 2 + f]; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [c.x + u * co - v * si, c.y + u * si + v * co]) }

/** Busca em largura com diagonais; devolve as casas do caminho. */
function buscar(M, inicio, chega) {
  const { L, m } = M
  const veio = new Int32Array(m.length).fill(-1)
  const custo = new Float32Array(m.length).fill(Infinity)
  custo[inicio] = 0
  let frente = [inicio]
  while (frente.length) {
    const proxima = []
    for (const q of frente) {
      if (chega[q]) { const o = []; for (let v = q; v !== -1; v = veio[v]) o.push(v); return o.reverse() }
      const i = q % L
      for (const [dx, dy, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41]]) {
        const v = q + dy * L + dx
        if (i + dx < 0 || i + dx >= L || v < 0 || v >= m.length || (m[v] && !chega[v])) continue
        if (custo[q] + c < custo[v] - 1e-3) { custo[v] = custo[q] + c; veio[v] = q; proxima.push(v) }
      }
    }
    frente = [...new Set(proxima)].sort((a, b) => custo[a] - custo[b])
  }
  return null
}
const LARGURA_DO_CAMINHO = 1.3
/** O caminho cabe em linha reta de um ponto ao outro, sem raspar em casa nenhuma? */
const passagemLivre = (obra, dela, derruba) => (a, b) => !emVolta(obra, a, b, (c) => c.id !== dela.id && !(derruba && nasceuSozinha(c)))
/** As casas de pé em que o caminho de `a` a `b` raspa. */
function emVolta(obra, a, b, ver) {
  const m = LARGURA_DO_CAMINHO / 2 + 0.1
  return obra.casas.perto(Math.min(a[0], b[0]) - m, Math.min(a[1], b[1]) - m, Math.max(a[0], b[0]) + m, Math.max(a[1], b[1]) + m, (c) => obra.viva(c) && distanciaDoRetangulo(cantosDe(c), a, b) < m && ver(c))
}
const cortarQuinas = (livre, p) => p.flatMap((b, i) => {
  if (i === 0 || i === p.length - 1) return [b]
  const corte = [p[i - 1], p[i + 1]].map((v) => { const l = comprimento(v[0] - b[0], v[1] - b[1]) || 1; const f = Math.min(1.4, l * 0.4) / l; return [b[0] + (v[0] - b[0]) * f, b[1] + (v[1] - b[1]) * f] })
  return livre(...corte) ? corte : [b]
})
/** Tira as quinas que dá para cortar em linha reta sem bater em nada. */
function puxarReto(M, cabe, p) {
  const livre = (a, b) => { if (!cabe(a, b)) return false; const n = Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * 2); for (let k = 0; k <= n; k += 1) { const q = casaDaMalha(M, a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n); if (q < 0 || M.m[q]) return false } return true }
  const o = [p[0], p[1]]
  let i = 1
  while (i < p.length - 1) {
    let j = p.length - 1
    while (j > i + 1 && !livre(p[i], p[j])) j -= 1
    o.push(p[j])
    i = j
  }
  return o
}

export { FOLGA_DA_RUA }
