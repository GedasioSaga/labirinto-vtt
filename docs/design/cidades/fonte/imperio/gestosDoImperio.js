/**
 * OS GESTOS DA CAPITAL: pôr, levar, trocar e virar um monumento, puxar avenida e aqueduto, e mudar a classe de um bairro.
 * Mesma forma dos outros gestos: entra um estado, sai `{ estado, saiu, nasceu, avisos }`. O que devolve `null` é o de
 * todas as cidades.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import {
  ALCANCE_DO_GESTO, ESCOLHAS_PADRAO, RUA_PADRAO, abrirEspaco, avisoDasPresas, cantosDaCasa, casasSemFrente, comARua, encherZona, estaAberta, grudar, lugarDaCasa, mudarRua, semMudar, sortearDeNovo, tracosDaMuralha,
  zonaDoGesto,
} from '../cidade.js'
import { Blocos, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, enxugar, medirLinha, retangulosSeTocam } from '../contas.js'
import { porAgua as pintarAgua } from '../gestosDaAgua.js'
import { linhaDaRua } from '../ruas.js'
import { LARGURA_DO_AQUEDUTO, pilaresDoAqueduto } from './aqueduto.js'
import { AGUA_DA_CAPITAL } from './capital.js'
import { CLASSES, JEITO_DA_CLASSE, imperioDe, paletaDaClasse } from './estilos.js'
import { ESCALAS, MONUMENTOS, temAguaNaFrente } from './monumentos.js'
import { MEIO_AQUEDUTO, cantosDoMonumento } from './obstaculos.js'
import { LARGURA_DA_AVENIDA } from './planoDaCapital.js'

export const VIAS_DO_IMPERIO = [['rua', 'Rua'], ['avenida', 'Avenida'], ['aqueduto', 'Aqueduto']]
/** A largura de cada via, para o traço que ele ainda está puxando. */
export const larguraDaVia = ({ via, largura }) => ({ avenida: LARGURA_DA_AVENIDA, aqueduto: LARGURA_DO_AQUEDUTO }[via] || largura)

const NO_CAMINHO = 'Há um monumento no caminho. Leve-o para outro lugar pela alça.'
/** Solto a até tantos quadrados de um lugar que serve, o monumento vai para ele. */
const ALCANCE_DO_ENCAIXE = 16
const PASSO_DO_ENCAIXE = 0.4
/** Quanto fica entre a porta e a beira da rua, e o máximo que ainda é "de frente para ela". */
const [NA_BEIRA, ATE_A_RUA] = [0.6, 1.8]
/** Virar o monumento vale tantos quadrados de distância: ele só vira se ganhar com isso. */
const CUSTO_DE_VIRAR = 9
const FOLGA_ENTRE_OBRAS = 0.4
const CAIS_NA_FRENTE = 7
/** O maior vão que um arco vence sem pilar: o canal com as duas ruas de cais. */
const MAIOR_VAO = 34
const MENOR_AQUEDUTO = 12

export const GESTOS_DO_IMPERIO = {
  porMonumento, porMuralha, porAgua, apagar, mudar,
  porRua: (estado, traco, jeito) => (jeito.via === 'aqueduto' ? porAqueduto(estado, traco) : porVia(estado, traco, jeito)),
}

function mudar(estado, tipo, id, muda) {
  if (tipo === 'monumento') return mudarMonumento(estado, id, muda)
  if (tipo === 'bairro' && muda.classe) return mudarClasse(estado, id, muda.classe)
  if (tipo === 'rua' && !muda.travessia) return mudarVia(estado, id, muda)
  if (tipo === 'muralha' && muda.largura) {
    const m = estado.muralhas.find((v) => v.id === id)
    if (m && tracosDaMuralha(estado, m).some((l) => noMonumento(estado, l, muda.largura / 2))) return semMudar(estado, NO_CAMINHO)
  }
  return null
}

const nomeDe = (tipo) => MONUMENTOS[tipo].nome
const quantas = (n, um, muitos) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`
function dizer(frase, { saiu, nasceu }) {
  const partes = [saiu.length && quantas(saiu.length, 'casa abriu espaço', 'casas abriram espaço'), nasceu.length && quantas(nasceu.length, 'nasceu', 'nasceram')].filter(Boolean)
  return partes.length ? `${frase}: ${partes.join(' e ')}.` : `${frase}.`
}

// ---------------------------------------------------------------- onde cabe

const chaos = new WeakMap()
/** As ruas, os muros e os aquedutos em blocos: quem arrasta pergunta a cada quadro. */
function chaoDuro(estado) {
  const antes = chaos.get(estado.ruas)
  if (antes && antes.muralhas === estado.muralhas && antes.aquedutos === estado.aquedutos) return antes
  const [ruas, duros] = [new Blocos(24), new Blocos(24)]
  const riscar = (blocos, linha, r, resto) => linha.slice(1).forEach((b, i) => blocos.por(caixaDosPontos([linha[i], b], r + 1), { a: linha[i], b, r, ...resto, ...(resto.aqueduto && i === linha.length - 2 ? { fim: b } : null) }))
  for (const r of estado.ruas) if (!r.beco) riscar(ruas, linhaDaRua(r), r.largura / 2, { rua: r.id })
  for (const m of estado.muralhas) for (const l of tracosDaMuralha(estado, m)) riscar(duros, l, m.largura / 2 + 0.3, {})
  for (const a of estado.aquedutos) riscar(duros, a.p, MEIO_AQUEDUTO, { aqueduto: true })
  const chao = { muralhas: estado.muralhas, aquedutos: estado.aquedutos, ruas, duros }
  chaos.set(estado.ruas, chao)
  return chao
}

/** A obra que recebe a água encosta na ponta do aqueduto. */
const encosta = (P, fim) => {
  const d = distanciaDoRetangulo(P, fim, [fim[0] + 0.01, fim[1]])
  return d > 0.05 && d < 1.2
}

function cabeAqui(estado, m, { chao, campo, outros, abertas }) {
  const P = cantosDoMonumento(m)
  if (P.some(([x, y]) => x < 1 || y < 1 || x > estado.largura - 1 || y > estado.altura - 1)) return false
  const caixa = caixaDosPontos(P, 1)
  // Primeiro a caixa: a maior parte das ruas do bloco passa longe, e a conta certa é cara.
  const rente = ({ a, b, r }) => Math.min(a[0], b[0]) - r < caixa[2] && Math.max(a[0], b[0]) + r > caixa[0] && Math.min(a[1], b[1]) - r < caixa[3] && Math.max(a[1], b[1]) + r > caixa[1]
  if (chao.ruas.perto(caixa).some((s) => rente(s) && distanciaDoRetangulo(P, s.a, s.b) < s.r + 0.05)) return false
  if (chao.duros.perto(caixa).some((s) => rente(s) && distanciaDoRetangulo(P, s.a, s.b) < s.r && !(s.fim && encosta(P, s.fim)))) return false
  if (outros.some((o) => retangulosSeTocam(P, o, FOLGA_ENTRE_OBRAS)) || abertas.some((o) => retangulosSeTocam(P, o, FOLGA_ENTRE_OBRAS))) return false
  const [fx, fy] = [-Math.sin(m.giro), Math.cos(m.giro)]
  if (campo) {
    const n = Math.ceil(Math.max(m.w, m.d) / 3)
    for (let e = 0; e < 4; e += 1) for (let k = 0; k < n; k += 1) if (aguaEm(campo, P[e][0] + ((P[(e + 1) % 4][0] - P[e][0]) * k) / n, P[e][1] + ((P[(e + 1) % 4][1] - P[e][1]) * k) / n) > -0.6) return false
    if (aguaEm(campo, m.x, m.y) > 0) return false
  }
  if (temAguaNaFrente(m.tipo) && !(campo && aguaEm(campo, m.x + fx * (m.d / 2 + CAIS_NA_FRENTE), m.y + fy * (m.d / 2 + CAIS_NA_FRENTE)) > 0)) return false
  const frente = [P[3], P[2], [P[2][0] + fx * 0.1, P[2][1] + fy * 0.1], [P[3][0] + fx * 0.1, P[3][1] + fy * 0.1]]
  return chao.ruas.perto(caixaDosPontos(frente, 3)).some((s) => distanciaDoRetangulo(frente, s.a, s.b) - s.r < ATE_A_RUA)
}

const diferenca = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/**
 * O lugar que serve mais perto de `x, y`: `{ tipo, x, y, giro, w, d }`, ou `null`. O monumento fica de frente para uma rua
 * e, se não couber do tamanho dele, encolhe um pouco. `antes` é ele onde está; `rumo` obriga a frente a ficar virada para lá.
 */
export function encaixar(estado, tipo, x, y, { antes = null, rumo = null } = {}) {
  const chao = chaoDuro(estado)
  const daqui = {
    chao, campo: campoDoEstado(estado), abertas: estado.casas.filter(estaAberta).map((c) => cantosDaCasa(c)),
    outros: estado.monumentos.filter((o) => !antes || o.id !== antes.id).map((o) => cantosDoMonumento(o)),
  }
  if (antes && antes.tipo === tipo && rumo === null) {
    const aqui = { tipo, x: curto(x), y: curto(y), giro: antes.giro, w: antes.w, d: antes.d }
    if (cabeAqui(estado, aqui, daqui)) return aqui
  }
  const cheio = MONUMENTOS[tipo]
  // De cada rua por perto só interessa o pedaço que passa mais rente a ele.
  const alcance = ALCANCE_DO_ENCAIXE + cheio.d / 2 + 6
  const deCada = new Map()
  for (const s of chao.ruas.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
    const longe = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1])
    if (longe < alcance && !(deCada.get(s.rua)?.longe <= longe)) deCada.set(s.rua, { ...s, longe })
  }
  const querido = rumo ?? (antes ? antes.giro : null)
  for (const escala of tipo === 'palacio' ? [1] : ESCALAS) {
    const [w, d] = [curto(cheio.w * escala), curto(cheio.d * escala)]
    const lugares = []
    for (const s of deCada.values()) {
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1])
      if (l < 0.2) continue
      const [ux, uy] = [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l]
      const lado = (x - s.a[0]) * -uy + (y - s.a[1]) * ux >= 0 ? 1 : -1
      const [nx, ny] = [-uy * lado, ux * lado]
      const giro = Math.round(Math.atan2(nx, -ny) * 1000) / 1000
      const vira = querido === null ? 0 : diferenca(giro, querido)
      if (rumo !== null && vira > 0.4) continue
      const ao = (x - s.a[0]) * ux + (y - s.a[1]) * uy
      const fora = s.r + NA_BEIRA + d / 2
      for (let k = -ALCANCE_DO_ENCAIXE; k <= ALCANCE_DO_ENCAIXE; k += PASSO_DO_ENCAIXE) {
        const [px, py] = [s.a[0] + ux * (ao + k) + nx * fora, s.a[1] + uy * (ao + k) + ny * fora]
        const anda = comprimento(px - x, py - y)
        if (rumo !== null || anda <= ALCANCE_DO_ENCAIXE + cheio.d / 4) lugares.push({ custo: anda + (vira > 0.4 ? CUSTO_DE_VIRAR : 0), m: { tipo, x: curto(px), y: curto(py), giro, w, d } })
      }
    }
    lugares.sort((a, b) => a.custo - b.custo)
    const serve = lugares.find(({ m }) => cabeAqui(estado, m, daqui))
    if (serve) return serve.m
  }
  return null
}

/** Onde ele para se for solto aqui, ou `null`. É o que o arrasto mostra. */
export function ondeCabe(estado, id, { dx, dy }) {
  const m = estado.monumentos.find((v) => v.id === id)
  return m ? encaixar(estado, m.tipo, m.x + dx, m.y + dy, { antes: m }) : null
}

// ---------------------------------------------------------------- monumentos

/** Põe `novo` no lugar de `velho` (um dos dois pode ser `null`): becos e casas de baixo saem, e o lugar velho se enche. */
function assentar(estado, velho, novo) {
  let { ruas, casas, monumentos, proximo } = estado
  const saiu = []
  const tirar = (quais) => {
    const fora = new Set(quais)
    casas = casas.filter((c) => !fora.has(c))
    saiu.push(...fora)
  }
  let feito = null
  if (novo) {
    feito = { id: velho ? velho.id : proximo, ...novo }
    if (!velho) proximo += 1
    monumentos = velho ? monumentos.map((m) => (m === velho ? feito : m)) : [...monumentos, feito]
    const P = cantosDoMonumento(feito)
    tirar(casas.filter((c) => comprimento(lugarDaCasa(c).x - feito.x, lugarDaCasa(c).y - feito.y) < (feito.w + feito.d) / 2 + 12 && retangulosSeTocam(P, cantosDaCasa(c), FOLGA_ENTRE_OBRAS)))
    const debaixo = ruas.filter((r) => r.beco && linhaDaRua(r).some((p, i, l) => i > 0 && distanciaDoRetangulo(P, l[i - 1], p) < r.largura / 2))
    for (const beco of debaixo) {
      ruas = ruas.filter((r) => r !== beco)
      tirar(casasSemFrente({ ...estado, casas }, beco, ruas))
    }
  } else monumentos = monumentos.filter((m) => m !== velho)
  let e = { ...estado, ruas, casas, monumentos, proximo }
  const nasceu = []
  const encher = (zona, caixa) => {
    const r = encherZona(e, zona, caixa)
    e = r.estado
    nasceu.push(...r.nasceu)
  }
  if (feito) encher(zonaDoGesto(saiu, emVolta(feito).linha, emVolta(feito).alcance), emVolta(feito).caixa)
  if (velho) encher(zonaDoGesto([], emVolta(velho).linha, emVolta(velho).alcance), emVolta(velho).caixa)
  return { estado: e, saiu: saiu.map((c) => lugarDaCasa(c).n), nasceu, avisos: [], ...(feito ? { id: feito.id } : null) }
}

/** O monumento como uma linha no comprido dele e até onde ela alcança: é a forma que `zonaDoGesto` entende. */
function emVolta(m) {
  const [curtoDele, comprido] = [Math.min(m.w, m.d) / 2, Math.max(m.w, m.d) / 2]
  const giro = m.w >= m.d ? m.giro : m.giro + Math.PI / 2
  const l = Math.max(0.5, comprido - curtoDele)
  const linha = [[m.x - Math.cos(giro) * l, m.y - Math.sin(giro) * l], [m.x + Math.cos(giro) * l, m.y + Math.sin(giro) * l]]
  return { linha, alcance: curtoDele + 5, caixa: caixaDosPontos(linha, curtoDele + 12) }
}

const dizerMenor = (m) => (m.w < MONUMENTOS[m.tipo].w - 0.1 ? ', um pouco menor para caber' : '')

function porMonumento(estado, tipo, x, y) {
  const lugar = encaixar(estado, tipo, x, y)
  if (!lugar) return semMudar(estado, semLugar(estado, tipo))
  const r = assentar(estado, null, lugar)
  return { ...r, nota: dizer(`${nomeDe(tipo)} no lugar${dizerMenor(lugar)}`, r) }
}

function semLugar(estado, tipo) {
  const { w, d, nome } = MONUMENTOS[tipo]
  if (tipo === 'porto') return estado.agua ? 'O porto de rio fica de frente para a água, com a rua do cais no meio. Se não houver uma, puxe uma rua rente à margem.' : 'O porto de rio precisa de água na frente. Pinte um canal com a ferramenta Água e puxe uma rua rente à margem.'
  return `${nome}: não cabe aqui. Precisa de ${tipo === 'palacio' ? `${w} x ${d}` : `uns ${Math.round(w * 0.7)} x ${Math.round(d * 0.7)}`} quadrados de frente para uma rua, sem outra rua, muro, água, aqueduto nem monumento no meio.`
}

function mudarMonumento(estado, id, muda) {
  const antes = estado.monumentos.find((m) => m.id === id)
  if (!antes) return semMudar(estado)
  if (muda.tipo) {
    if (muda.tipo === antes.tipo) return semMudar(estado)
    const lugar = encaixar(estado, muda.tipo, antes.x, antes.y, { antes })
    if (!lugar) return semMudar(estado, temAguaNaFrente(muda.tipo) ? semLugar(estado, muda.tipo) : `${nomeDe(muda.tipo)}: não cabe no lugar de ${nomeDe(antes.tipo).toLowerCase()}. Leve este para uma quadra maior antes de trocar.`)
    const r = assentar(estado, antes, lugar)
    return { ...r, nota: dizer(`${nomeDe(muda.tipo)} no lugar de ${nomeDe(antes.tipo).toLowerCase()}${dizerMenor(lugar)}`, r) }
  }
  if (muda.vira) {
    const lugar = encaixar(estado, antes.tipo, antes.x, antes.y, { antes, rumo: antes.giro + (muda.vira * Math.PI) / 2 })
    if (!lugar) return semMudar(estado, 'Virado para esse lado ele não cabe: a porta precisa dar para uma rua.')
    const r = assentar(estado, antes, lugar)
    return { ...r, nota: dizer(`${nomeDe(antes.tipo)} virou de frente para outra rua${dizerMenor(lugar)}`, r) }
  }
  const lugar = ondeCabe(estado, id, muda)
  if (!lugar) return semMudar(estado, semLugar(estado, antes.tipo))
  if (comprimento(lugar.x - antes.x, lugar.y - antes.y) < 0.3 && diferenca(lugar.giro, antes.giro) < 0.01) return semMudar(estado, 'Daqui ele só anda ao longo da rua, porque a porta dá para ela. Para outra quadra, arraste a alça.')
  const r = assentar(estado, antes, lugar)
  return { ...r, nota: dizer(`${nomeDe(antes.tipo)} no lugar novo${dizerMenor(lugar)}`, r) }
}

function apagar(estado, { tipo, id }) {
  if (tipo === 'monumento') {
    const m = estado.monumentos.find((v) => v.id === id)
    return m ? assentar(estado, m, null) : semMudar(estado)
  }
  if (tipo !== 'aqueduto') return null
  const a = estado.aquedutos.find((v) => v.id === id)
  if (!a) return semMudar(estado)
  const r = encherZona({ ...estado, aquedutos: estado.aquedutos.filter((v) => v !== a) }, zonaDoGesto([], a.p, 8), caixaDosPontos(a.p, 14))
  return { estado: r.estado, saiu: [], nasceu: r.nasceu, avisos: [] }
}

// ---------------------------------------------------------------- vias

const noMonumento = (estado, linha, folga) => estado.monumentos.some((m) => {
  const P = cantosDoMonumento(m)
  return linha.some((p, i) => i > 0 && distanciaDoRetangulo(P, linha[i - 1], p) < folga)
})

/** Rua ou avenida. A avenida sai reta de ponta a ponta, e no canal toda travessia é de pedra. */
function porVia(estado, traco, { via, largura = RUA_PADRAO.largura, chao = RUA_PADRAO.chao }) {
  const avenida = via === 'avenida'
  const enxuto = enxugar(traco, 0.6)
  if (enxuto.length < 2 || medirLinha(enxuto).total < 4) return semMudar(estado, `A ${avenida ? 'avenida' : 'rua'} ficou curta demais: puxe pelo menos 4 quadrados.`)
  const p = (avenida ? [enxuto[0], enxuto[enxuto.length - 1]] : enxuto).map(([x, y]) => [curto(x), curto(y)])
  p[0] = grudar(estado, p[0])
  p[p.length - 1] = grudar(estado, p[p.length - 1])
  const rua = { id: estado.proximo, chave: estado.proximo, p, ...(avenida ? { largura: LARGURA_DA_AVENIDA, chao: 'lajotas', avenida: true, reta: true } : { largura, chao }), ...(estado.agua ? { travessia: 'pedra' } : null) }
  if (noMonumento(estado, linhaDaRua(rua), rua.largura / 2)) return semMudar(estado, NO_CAMINHO)
  return { ...comARua(estado, rua, [...estado.ruas, rua], estado.proximo + 1), id: rua.id }
}

function mudarVia(estado, id, muda) {
  const antes = estado.ruas.find((r) => r.id === id)
  if (!antes) return semMudar(estado)
  const { via, ...resto } = muda
  const nova = via === undefined ? resto : via === 'avenida' ? { avenida: true, largura: LARGURA_DA_AVENIDA, chao: 'lajotas' } : { avenida: false, largura: RUA_PADRAO.largura, chao: RUA_PADRAO.chao }
  if (nova.largura > antes.largura && noMonumento(estado, linhaDaRua(antes), nova.largura / 2)) return semMudar(estado, NO_CAMINHO)
  return mudarRua(estado, id, nova)
}

/** Atravessa a cidade por cima das ruas. A ponta solta num monumento para na parede dele: é ali que a água chega. */
function porAqueduto(estado, traco) {
  const p = aparar(estado, enxugar(traco, 2.5).map(([x, y]) => [curto(x), curto(y)]))
  if (p.length < 2 || medirLinha(p).total < MENOR_AQUEDUTO) return semMudar(estado, `O aqueduto ficou curto demais: puxe pelo menos ${MENOR_AQUEDUTO} quadrados.`)
  const n = p.length - 1
  const l = comprimento(p[n][0] - p[n - 1][0], p[n][1] - p[n - 1][1]) || 1
  const antesDoFim = [p[n][0] - ((p[n][0] - p[n - 1][0]) / l) * Math.min(l, 1.2), p[n][1] - ((p[n][1] - p[n - 1][1]) / l) * Math.min(l, 1.2)]
  if (noMonumento(estado, [...p.slice(0, n), antesDoFim], MEIO_AQUEDUTO)) return semMudar(estado, NO_CAMINHO)
  const a = { id: estado.proximo, p, largura: LARGURA_DO_AQUEDUTO }
  const pes = [0, ...pilaresDoAqueduto(estado, a).map((v) => v.s), medirLinha(p).total]
  if (pes.some((s, i) => i > 0 && s - pes[i - 1] > MAIOR_VAO)) return semMudar(estado, 'O aqueduto precisa de chão para os pilares: puxe-o por dentro das quadras, cruzando as ruas, e não ao longo de uma delas.')
  const { casas, saiu, presas } = abrirEspaco(estado, p, MEIO_AQUEDUTO + 0.6)
  const r = encherZona({ ...estado, casas, aquedutos: [...estado.aquedutos, a], proximo: estado.proximo + 1 }, zonaDoGesto(saiu, p), caixaDosPontos(p, ALCANCE_DO_GESTO + 6))
  return { estado: r.estado, saiu: saiu.map((c) => lugarDaCasa(c).n), nasceu: r.nasceu, avisos: avisoDasPresas('O aqueduto', presas), id: a.id }
}

/** Tira do traço o que cai dentro de um monumento. Se só o começo cai, o traço vira: a água acaba na obra. */
function aparar(estado, traco) {
  const obra = (q) => estado.monumentos.find((m) => dentroDoContorno(cantosDoMonumento(m, 1.3), ...q))
  let p = traco
  if (p.length < 2) return p
  if (obra(p[0]) && !obra(p[p.length - 1])) p = [...p].reverse()
  const cortar = (linha, folga) => {
    const m = obra(linha[linha.length - 1])
    if (!m) return linha
    const medida = medirLinha(linha)
    const P = cantosDoMonumento(m, folga)
    let s = medida.total
    while (s > 0 && dentroDoContorno(P, ...medida.em(s))) s -= 0.1
    const fica = []
    let ate = 0
    for (let i = 0; i < linha.length; i += 1) {
      if (i) ate += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
      if (ate < s - 0.5 || i === 0) fica.push(linha[i])
    }
    return [...fica, medida.em(s).map(curto)]
  }
  return cortar([...cortar(p, 0.3)].reverse(), 1.4).reverse()
}

function porMuralha(estado, traco) {
  const p = enxugar(traco, 1.5)
  return p.length > 1 && noMonumento(estado, p, 1.6) ? semMudar(estado, NO_CAMINHO) : null
}

function porAgua(estado, traco, opcoes) {
  const { faz, jeito, tamanho } = opcoes
  if (faz === 'agua') {
    const contorno = jeito === 'contorno'
    const linha = contorno ? [...traco, traco[0]] : traco.length > 1 ? traco : [traco[0], [traco[0][0] + 0.1, traco[0][1]]]
    const debaixo = contorno && estado.monumentos.some((m) => dentroDoContorno(traco, m.x, m.y))
    if (debaixo || noMonumento(estado, linha, contorno ? 1.5 : tamanho / 2 + 1.5)) return semMudar(estado, NO_CAMINHO)
  }
  if (estado.agua) return null
  if (faz !== 'agua') return semMudar(estado, 'Ainda não há água nesta capital. Troque o traço para Água e pinte o canal primeiro.')
  // Capital que nasceu sem canal: o primeiro traço traz a água dela, e as ruas passam a ter ponte de pedra como as outras.
  const comAgua = { ...estado, agua: { ...AGUA_DA_CAPITAL, formas: [] }, ruas: estado.ruas.map((r) => (r.beco ? r : { ...r, travessia: 'pedra' })) }
  const r = pintarAgua(comAgua, traco, opcoes)
  return r.estado === comAgua ? { ...r, estado } : r
}

// ---------------------------------------------------------------- bairros

/** O que um bairro de cada classe tem: é o que nasce com ela, e o que ele ainda pode mexer depois. */
export const roupaDaClasse = (estado, classe) => ({ classe, paleta: paletaDaClasse(imperioDe(estado).estilo, classe), escolhas: { ...ESCOLHAS_PADRAO, ...JEITO_DA_CLASSE[classe] } })

function mudarClasse(estado, id, classe) {
  const antes = estado.bairros.find((b) => b.id === id)
  if (!antes || antes.classe === classe) return semMudar(estado)
  const r = sortearDeNovo({ ...estado, bairros: estado.bairros.map((b) => (b === antes ? { ...b, ...roupaDaClasse(estado, classe) } : b)) }, id, antes.semente)
  return { ...r, nota: dizer(`Bairro de ${CLASSES.find(([v]) => v === classe)[1].toLowerCase()}`, r) }
}
