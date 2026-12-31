/**
 * OS GESTOS: cada um recebe o estado e devolve `{ estado, refs }`, com o que ficou escolhido depois dele. Puro: a tela, o
 * robô dos testes e a cidade pronta chamam estes mesmos gestos, por isso tudo o que nasce pronto se edita como o resto.
 */
import { aguaEm, campoDoEstado, tracoDaForma } from '../../cidades/fonte/agua.js'
import { amostrar, caixaDosPontos, comprimento, cruzamentoDosTrechos, curto, dentroDoContorno, distanciaAoTrecho, enxugar, entre, medirLinha, pontoMaisPerto, sorte } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { aprontarCampo } from './aguaDaMesa.js'
import { desviarDasTrancadas, secarTrancadas } from './desvio.js'
import { arrumar, arvoreDaqui, vestir } from './encher.js'
import { tirarParalelas } from './arruar.js'
import { alargar, caixaDaDiferenca, cantosDe, casaDaMalha, contornoDaMalha, girarPonto, juntarCaixas, mudarComPincel, naVolta, novaMalha1, pintarPoligono, pintarTraco, roda, tocam } from './geometria.js'
import { FEITIOS, MODELOS_DE_CASA, MURO_PADRAO, OBJETOS, USOS, acharCoisa, areaDoPonto, areaPeloId, caixaDaArea, comLista, contornoDaArea, listaDe, naArea, novaArea, pedacosDe, raioDoObjeto, tipoDaPeca, trocarCoisa } from './modelo.js'
import { Obra, caixaDaLinha, ehNaAgua } from './obra.js'

const arredondar = (p) => p.map(([x, y]) => [curto(x), curto(y)])
const semente = (estado) => estado.proximo * 7 + 13
const caixaDaCasa = (c) => alargar(caixaDosPontos(cantosDe(c)), 2)
const raizDe = (estado, area) => (area.pai !== null ? area.pai : area.id)
const areasNaCaixa = (estado, caixa) => estado.areas.filter((a) => a.pai === null && tocam(caixaDaArea(a), caixa)).map((a) => a.id)
const MAX_DE_VAZIOS = 600

// ---------------------------------------------------------------- áreas

/** Em que bairro este desenho cai, se é que cai em algum. */
function paiDoDesenho(estado, p) {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  const conta = new Map()
  let todos = 0
  for (let i = 0; i < 9; i += 1) for (let j = 0; j < 9; j += 1) {
    const [x, y] = [x0 + ((i + 0.5) / 9) * (x1 - x0), y0 + ((j + 0.5) / 9) * (y1 - y0)]
    if (!dentroDoContorno(p, x, y)) continue
    todos += 1
    const dono = estado.areas.filter((a) => a.pai === null && !a.banda && naArea(a, x, y)).at(-1)
    if (dono) conta.set(dono.id, (conta.get(dono.id) || 0) + 1)
  }
  for (const [id, n] of conta) if (n > todos * 0.6) return id
  return null
}

/** Desenha um bairro no chão livre ou, dentro de um bairro, um pedaço dele onde nasce outra coisa. */
export function desenharArea(estado, contorno, opcoes = {}) {
  if (contorno.length < 3) return null
  const p = arredondar(contorno)
  const pai = opcoes.pai !== undefined ? opcoes.pai : paiDoDesenho(estado, p)
  const doPai = pai !== null && areaPeloId(estado, pai)
  const area = novaArea(estado, p, { ...opcoes, pai, ...(doPai ? { estilo: opcoes.estilo || doPai.estilo, cor: opcoes.cor || doPai.cor } : null) })
  const com = { ...estado, proximo: estado.proximo + 1, areas: [...estado.areas, area] }
  const raiz = raizDe(com, area)
  return { estado: arrumar(com, { caixa: caixaDaArea(area), areas: [raiz], semente: semente(estado) }), refs: [{ tipo: 'area', id: area.id }] }
}

/** O quarteirão debaixo do ponto: `{ area, contorno, caixa, tem(x, y) }`, ou `null` em cima da rua ou fora de bairro. */
export function quarteiraoEm(estado, x, y) {
  const area = estado.areas.filter((a) => a.pai === null && naArea(a, x, y)).at(-1)
  if (!area) return null
  const dela = caixaDaArea(area)
  const M = novaMalha1([Math.max(dela[0], x - 90), Math.max(dela[1], y - 90), Math.min(dela[2], x + 90), Math.min(dela[3], y + 90)])
  pintarPoligono(M, contornoDaArea(area), (q) => { M.m[q] = 2 })
  const perto = [M.x0, M.y0, M.x0 + M.L, M.y0 + M.A]
  for (const r of estado.ruas) if (r.dona === undefined && !ehNaAgua(r) && tocam(alargar(caixaDaLinha(linhaDaRua(r)), 4), perto)) pintarTraco(M, linhaDaRua(r), r.largura / 2, (q) => { M.m[q] = 0 })
  for (const m of estado.muros) pintarTraco(M, m.fechada ? [...m.p, m.p[0]] : m.p, m.largura / 2, (q) => { M.m[q] = 0 })
  const campo = campoDoEstado(estado)
  if (campo) for (let q = 0; q < M.m.length; q += 1) if (M.m[q] && aguaEm(campo, M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5) > -1) M.m[q] = 0
  const inicio = chaoMaisPerto(M, x, y)
  if (inicio < 0) return null
  const pilha = [inicio]
  M.m[inicio] = 1
  while (pilha.length) {
    const q = pilha.pop()
    const i = q % M.L
    for (const [v, vale] of [[q - 1, i > 0], [q + 1, i < M.L - 1], [q - M.L, q >= M.L], [q + M.L, q + M.L < M.m.length]]) if (vale && M.m[v] === 2) { M.m[v] = 1; pilha.push(v) }
  }
  const contorno = contornoDaMalha(M, 0.8)
  if (!contorno) return null
  return { area, contorno, chao: [M.x0 + (inicio % M.L) + 0.5, M.y0 + Math.floor(inicio / M.L) + 0.5], caixa: caixaDosPontos(contorno), tem: (u, v) => { const q = casaDaMalha(M, u, v); return q >= 0 && M.m[q] === 1 } }
}

/** A casa da malha com chão de quarteirão debaixo do dedo. Rente à beira ou à rua, vale o chão que está a um passo. */
function chaoMaisPerto(M, x, y) {
  let melhor = { q: -1, d: Infinity }
  for (let j = -2; j <= 2; j += 1) for (let i = -2; i <= 2; i += 1) {
    const q = casaDaMalha(M, x + i, y + j)
    const d = i * i + j * j
    if (q >= 0 && M.m[q] === 2 && d < melhor.d) melhor = { q, d }
  }
  return melhor.q
}

export function encherQuarteirao(estado, x, y, opcoes) {
  const q = quarteiraoEm(estado, x, y)
  if (!q) return null
  // O pedaço que já é exatamente este quarteirão só troca de uso: não se empilha um em cima do outro.
  const igual = pedacosDe(estado, q.area.id).find((a) => a.quarteirao && naArea(a, ...q.chao))
  if (igual) return mudarArea(estado, igual.id, { uso: opcoes.uso })
  const r = desenharArea(estado, q.contorno, { ...opcoes, pai: q.area.id })
  return r && { ...r, estado: trocarCoisa(r.estado, 'area', r.refs[0].id, (a) => ({ ...a, quarteirao: true })) }
}

export function refazerQuarteirao(estado, x, y) {
  const q = quarteiraoEm(estado, x, y)
  if (!q) return null
  const novo = { ...estado, proximo: estado.proximo + 1 }
  return { estado: arrumar(novo, { caixa: q.caixa, semente: semente(novo) * 31 + estado.casas.length, refazer: q.tem }), refs: [] }
}
export function refazerArea(estado, id) {
  const area = areaPeloId(estado, id)
  const novo = trocarCoisa({ ...estado, proximo: estado.proximo + 1 }, 'area', id, (a) => ({ ...a, semente: Math.floor(sorte(a.semente, estado.proximo) * 1e6) }))
  const dele = new Set([id, ...pedacosDe(estado, id).map((a) => a.id)])
  const ruas = area.pai === null ? novo.ruas.filter((r) => r.mao || !dele.has(r.area)) : novo.ruas
  return { estado: arrumar({ ...novo, ruas }, { caixa: caixaDaArea(area), areas: [raizDe(estado, area)], semente: semente(novo) * 17, refazer: (x, y) => naArea(area, x, y) }), refs: [{ tipo: 'area', id }] }
}
export function encherVazios(estado, id) {
  const area = areaPeloId(estado, id)
  const vazios = estado.vazios.filter((v) => !naArea(area, v.x, v.y))
  return { estado: arrumar({ ...estado, vazios }, { caixa: caixaDaArea(area), semente: semente(estado) }), refs: [{ tipo: 'area', id }] }
}
export const vaziosDaArea = (estado, area) => estado.vazios.filter((v) => naArea(area, v.x, v.y)).length

/** Os campos que mudam o que nasce; os outros (nome, cor, gente) só mudam a cara ou a conta. */
const REFAZEM = new Set(['uso', 'folga', 'tamanho', 'torto', 'tracado', 'quintal'])
export function mudarArea(estado, id, campos) {
  const antes = areaPeloId(estado, id)
  const uso = campos.uso && campos.uso !== antes.uso ? USOS[campos.uso] : null
  let novo = trocarCoisa(estado, 'area', id, (a) => ({ ...a, ...campos, ...(uso ? { montada: false, gente: { ...uso.gente }, quintal: uso.quintal ? { ...uso.quintal } : {} } : null) }))
  const area = areaPeloId(novo, id)
  const refs = [{ tipo: 'area', id }]
  if (campos.estilo && campos.estilo !== antes.estilo) {
    // O estilo troca a cara, não o lote: as casas que nasceram com o velho passam a ser do novo.
    const deles = new Set([id])
    const chao = { medieval: 'paralelepipedo', costeiro: 'lajotas', imperio: 'lajotas', moderno: 'asfalto' }[campos.estilo]
    novo = { ...novo, casas: novo.casas.map((c) => (deles.has(c.area) && !c.tranca ? { ...c, nasceu: campos.estilo } : c)), ruas: novo.ruas.map((r) => (r.area === id && !r.mao && r.chao !== 'terra-batida' ? { ...r, chao } : r)) }
  }
  if (!Object.keys(campos).some((k) => REFAZEM.has(k))) return { estado: novo, refs }
  const mudaRua = campos.tracado !== undefined
  if (mudaRua) novo = { ...novo, ruas: novo.ruas.filter((r) => r.area !== id || r.mao) }
  return { estado: arrumar(novo, { caixa: caixaDaArea(area), areas: [raizDe(novo, area)], semente: semente(estado), refazer: (x, y) => areaDoPonto(novo, x, y)?.id === id }), refs }
}

export const pedacosDaArea = (estado, id) => pedacosDe(estado, id).map((a) => a.id)
/** Beira macia ou de quina: muda a forma, não os pontos. */
export function trocarCurva(estado, id, curva) {
  return assentar(estado, trocarCoisa(estado, 'area', id, (a) => ({ ...a, curva })), { tipo: 'area', id })
}
export function pincelNaArea(estado, id, traco, raio, faz) {
  const area = areaPeloId(estado, id)
  const p = mudarComPincel(contornoDaArea(area), traco, raio, faz)
  return p ? mudarForma(estado, { tipo: 'area', id }, p, true) : null
}

// ---------------------------------------------------------------- formas e pontos

export const pontosDe = (estado, ref) => acharCoisa(estado, ref)?.p || null

/** Troca os pontos de um bairro, rua, muro ou água, e arruma o que estava por perto. */
export function mudarForma(estado, ref, pontos, macia) {
  const antes = acharCoisa(estado, ref)
  const minimo = ref.tipo === 'area' || antes.fechada || (ref.tipo === 'agua' && !antes.raio) ? 3 : 2
  if (!antes || pontos.length < minimo) return null
  const p = arredondar(pontos)
  const novo = trocarCoisa(estado, ref.tipo, ref.id, (c) => ({ ...c, p, mao: true, ...(macia !== undefined && ref.tipo === 'area' ? { curva: macia } : null) }))
  return assentar(estado, novo, ref)
}
/** Depois de mexer em uma coisa comprida: o que ela tocava e o que passou a tocar. */
function assentar(estado, novo, ref) {
  const [antes, depois] = [acharCoisa(estado, ref), acharCoisa(novo, ref)]
  const caixa = ondeMudou(ref.tipo, antes, depois)
  if (!caixa) return { estado: novo, refs: [ref] }
  if (ref.tipo === 'agua' || (depois || antes).feitio === 'cais') aprontarCampo(estado, novo)
  let pronto = novo
  if (ref.tipo === 'agua') pronto = secarTrancadas(pronto, caixa)
  const area = ref.tipo === 'area' ? acharCoisa(novo, ref) : null
  const areas = area ? [raizDe(novo, area)] : ref.tipo === 'rua' && ehNaAgua(acharCoisa(novo, ref) || {}) ? [] : areasNaCaixa(novo, caixa)
  if (ref.tipo === 'rua' && ehNaAgua(acharCoisa(novo, ref) || {})) return { estado: pronto, refs: [ref] }
  return { estado: arrumar(pronto, { caixa, areas, semente: semente(estado) }), refs: [ref] }
}
/** A caixa do que mudou de verdade: puxar um ponto de uma rua comprida não mexe com a cidade inteira. */
function ondeMudou(tipo, antes, depois) {
  if (!antes || !depois) return caixaDaCoisa(tipo, antes || depois)
  const [a, b] = [antes, depois].map((c) => (tipo === 'area' ? comVolta(contornoDaArea(c)) : tipo === 'rua' ? linhaDaRua(c) : tipo === 'agua' ? tracoDaForma(c) : c.fechada ? comVolta(c.p) : c.p))
  const largo = (c) => c.raio || (tipo === 'agua' ? c.folga || 0 : (c.largura || 0) / 2)
  const outro = largo(antes) !== largo(depois) || antes.faz !== depois.faz || antes.beira !== depois.beira || antes.fechada !== depois.fechada
  const caixa = outro ? caixaDosPontos([...a, ...b]) : caixaDaDiferenca(a, b)
  return caixa && alargar(caixa, Math.max(largo(antes), largo(depois)) + (tipo === 'area' ? 2 : 6))
}
const comVolta = (p) => [...p, p[0]]
export function caixaDaCoisa(tipo, c) {
  if (tipo === 'area') return caixaDaArea(c)
  if (tipo === 'casa') return caixaDaCasa(c)
  if (tipo === 'objeto') { const r = raioDoObjeto(c) + 1; return [c.x - r, c.y - r, c.x + r, c.y + r] }
  if (tipo === 'rua') return alargar(caixaDaLinha(linhaDaRua(c)), c.largura / 2 + 1)
  return caixaDosPontos(c.p, (c.raio || c.largura || 2) + 6)
}

export const puxarPonto = (estado, ref, i, x, y) => mudarForma(estado, ref, pontosDe(estado, ref).map((p, k) => (k === i || (i === 0 && ehVolta(estado, ref) && k === pontosDe(estado, ref).length - 1) ? [x, y] : p)))
export const ehVolta = (estado, ref) => { const c = acharCoisa(estado, ref); return ref.tipo === 'rua' && c.p.length > 3 && c.p[0][0] === c.p.at(-1)[0] && c.p[0][1] === c.p.at(-1)[1] }
export const porPonto = (p, i, x, y) => [...p.slice(0, i), [x, y], ...p.slice(i)]
export const tirarPonto = (estado, ref, i) => mudarForma(estado, ref, pontosDe(estado, ref).filter((_, k) => k !== i))

// ---------------------------------------------------------------- ruas

const GRUDA = 3
/** A ponta que cai perto de outra rua cola nela: é assim que duas ruas se juntam. */
export function grudarNaRua(estado, [x, y], menos = null, alcance = GRUDA) {
  let melhor = null
  for (const r of estado.ruas) {
    if (r.id === menos || r.dona !== undefined || ehNaAgua(r)) continue
    const linha = linhaDaRua(r)
    if (!tocam(alargar(caixaDaLinha(linha), alcance + r.largura), [x, y, x, y])) continue
    const p = pontoMaisPerto(linha, x, y)
    if (p.d < alcance + r.largura / 2 && (!melhor || p.d < melhor.d)) melhor = p
  }
  return melhor ? [curto(melhor.x), curto(melhor.y)] : [curto(x), curto(y)]
}

const FAIXA_DE_CASAS = 11.5
/** `comCasas`: fora de bairro, a rua leva com ela uma faixa de casas dos dois lados. */
export function novaRua(estado, pontos, { largura = 3, chao = 'paralelepipedo', reta = false, feitio, comCasas = true, uso = 'simples', estilo = 'medieval', travessia } = {}) {
  if (pontos.length < 2 || comprimentoDe(pontos) < 2.5) return null
  const fecha = pontos[0][0] === pontos.at(-1)[0] && pontos[0][1] === pontos.at(-1)[1]
  const p = arredondar(feitio ? pontos : pontos.map((v, i) => (!fecha && (i === 0 || i === pontos.length - 1) ? grudarNaRua(estado, v) : v)))
  const rua = { id: estado.proximo, p, largura: feitio ? FEITIOS[feitio].largura : largura, chao: feitio ? FEITIOS[feitio].chao : chao, mao: true, chave: estado.proximo, ...(reta && p.length < 3 ? { reta: true } : null), ...(feitio ? { feitio } : null), ...(travessia ? { travessia } : null) }
  let novo = { ...estado, proximo: estado.proximo + 1, ruas: [...estado.ruas, rua] }
  const refs = [{ tipo: 'rua', id: rua.id }]
  if (feitio === 'quebramar' || feitio === 'pier') return { estado: novo, refs }
  novo = desviarDasTrancadas(novo, caixaDaLinha(linhaDaRua(rua)))
  const linha = linhaDaRua(acharCoisa(novo, refs[0]))
  if (comCasas && !feitio) {
    const livres = linha.filter(([x, y]) => !areaDoPonto(estado, x, y))
    if (livres.length > linha.length * 0.35) {
      const faixa = mudarComPincel(null, amostrar(linha, 1.5), largura / 2 + FAIXA_DE_CASAS, 1)
      if (faixa) {
        const area = { ...novaArea(novo, faixa, { uso, estilo, tracado: 'nenhum', curva: true, banda: true }), nome: `Casas da rua ${rua.id}` }
        // A faixa entra por baixo dos bairros que já existem: rua que passa por eles não toma o chão de ninguém.
        novo = { ...novo, proximo: novo.proximo + 1, areas: [area, ...novo.areas] }
      }
    }
  }
  const caixa = alargar(caixaDaLinha(linha), FAIXA_DE_CASAS + largura)
  return { estado: arrumarComRua(novo, rua.id, caixa, semente(estado)), refs }
}
function arrumarComRua(estado, id, caixa, s) {
  const obra = new Obra(estado, caixa)
  const rua = acharCoisa(estado, { tipo: 'rua', id })
  tirarParalelas(obra, rua)
  const areas = areasNaCaixa(estado, caixaDaLinha(linhaDaRua(rua)))
  return arrumar(obra.pronta(), { caixa, areas, semente: s })
}

export function ruasEmGrade(estado, [x0, y0, x1, y1], { passo = 24, giro = 0, ...opcoes } = {}) {
  const [w, h] = [Math.abs(x1 - x0), Math.abs(y1 - y0)]
  if (w < passo * 0.8 || h < passo * 0.8) return null
  const [ax, ay] = [Math.min(x0, x1), Math.min(y0, y1)]
  const [nx, ny] = [Math.max(1, Math.round(w / (passo * 1.7))), Math.max(1, Math.round(h / passo))]
  const linhas = [...Array.from({ length: ny + 1 }, (_, k) => [[ax, ay + (h * k) / ny], [ax + w, ay + (h * k) / ny]]), ...Array.from({ length: nx + 1 }, (_, k) => [[ax + (w * k) / nx, ay], [ax + (w * k) / nx, ay + h]])]
  const meio = [ax + w / 2, ay + h / 2]
  let novo = estado
  const refs = []
  const { comCasas = true, uso = 'simples', estilo = 'medieval', largura = 3, chao = 'paralelepipedo' } = opcoes
  for (const l of linhas) {
    const rua = { id: novo.proximo, p: arredondar(l.map((p) => girarPonto(p, meio, giro))), reta: true, largura, chao, mao: true, chave: novo.proximo }
    novo = { ...novo, proximo: novo.proximo + 1, ruas: [...novo.ruas, rua] }
    refs.push({ tipo: 'rua', id: rua.id })
  }
  const f = comCasas ? 9.5 : 2
  const volta = [[ax - f, ay - f], [ax + w + f, ay - f], [ax + w + f, ay + h + f], [ax - f, ay + h + f]].map((p) => girarPonto(p, meio, giro))
  if (comCasas && !areaDoPonto(estado, ...meio)) novo = { ...novo, proximo: novo.proximo + 1, areas: [...novo.areas, novaArea(novo, volta, { uso, estilo, tracado: 'nenhum' })] }
  return { estado: arrumar(novo, { caixa: caixaDosPontos(volta), areas: areasNaCaixa(novo, caixaDosPontos(volta)), semente: semente(estado) }), refs }
}
export const ruaEmCirculo = (estado, x, y, r, opcoes) => (r < 6 ? null : novaRua(estado, (() => { const p = roda(x, y, r, 12); return [...p, p[0]] })(), opcoes))

export function dividirRua(estado, id, x, y) {
  const rua = acharCoisa(estado, { tipo: 'rua', id })
  const linha = linhaDaRua(rua)
  const [a, b] = partirLinha(linha, x, y)
  if (!a || comprimentoDe(a) < 3 || comprimentoDe(b) < 3) return null
  const meias = [a, b].map((p, k) => ({ ...rua, id: k ? estado.proximo : rua.id, p: arredondar(enxugar(p, 0.2)), reta: undefined, mao: true }))
  return { estado: { ...estado, proximo: estado.proximo + 1, ruas: estado.ruas.flatMap((r) => (r.id === id ? meias : [r])) }, refs: [{ tipo: 'rua', id: meias[1].id }] }
}
export function meioDaLinha(estado, id) { const m = medirLinha(linhaDaRua(acharCoisa(estado, { tipo: 'rua', id }))); return m.em(m.total / 2) }
function partirLinha(linha, x, y) {
  let melhor = { d: Infinity }
  for (let i = 1; i < linha.length; i += 1) { const p = pontoMaisPerto([linha[i - 1], linha[i]], x, y); if (p.d < melhor.d) melhor = { ...p, i } }
  const meio = [melhor.x, melhor.y]
  return [[...linha.slice(0, melhor.i), meio], [meio, ...linha.slice(melhor.i)]]
}

/** Junta a rua com a que encosta numa das pontas dela: as duas viram uma só. */
export function vizinhaDaPonta(estado, id) {
  const rua = acharCoisa(estado, { tipo: 'rua', id })
  const pontas = [rua.p[0], rua.p.at(-1)]
  for (const [i, a] of pontas.entries()) for (const r of estado.ruas) {
    if (r.id === id || r.dona !== undefined || r.feitio !== rua.feitio) continue
    for (const [j, b] of [r.p[0], r.p.at(-1)].entries()) if (comprimento(a[0] - b[0], a[1] - b[1]) < 1.6) return { outra: r, i, j }
  }
  return null
}
export function juntarRuas(estado, id) {
  const v = vizinhaDaPonta(estado, id)
  if (!v) return null
  const rua = acharCoisa(estado, { tipo: 'rua', id })
  const a = v.i === 0 ? [...rua.p].reverse() : rua.p
  const b = v.j === 0 ? v.outra.p : [...v.outra.p].reverse()
  const inteira = { ...rua, p: [...a, ...b.slice(1)], reta: undefined, mao: true, largura: Math.max(rua.largura, v.outra.largura) }
  const novo = { ...estado, ruas: estado.ruas.filter((r) => r.id !== v.outra.id).map((r) => (r.id === id ? inteira : r)) }
  return { estado: arrumar(novo, { caixa: caixaDaCoisa('rua', inteira), semente: semente(estado) }), refs: [{ tipo: 'rua', id }] }
}

/** Apaga só o trecho clicado: do cruzamento de antes até o de depois. */
export function apagarTrecho(estado, id, x, y) {
  const rua = acharCoisa(estado, { tipo: 'rua', id })
  const linha = linhaDaRua(rua)
  const medida = medirLinha(linha)
  const cortes = [0, medida.total]
  let s = 0
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    for (const r of estado.ruas) {
      if (r.id === id || r.dona !== undefined || !tocam(alargar(caixaDaLinha(linhaDaRua(r)), 1), caixaDosPontos([a, b], 1))) continue
      const l = linhaDaRua(r)
      for (let k = 1; k < l.length; k += 1) { const c = cruzamentoDosTrechos(a, b, l[k - 1], l[k]); if (c) cortes.push(s + comprimento(c[0] - a[0], c[1] - a[1])) }
      for (const ponta of [l[0], l.at(-1)]) if (distanciaAoTrecho(ponta[0], ponta[1], a[0], a[1], b[0], b[1]) < rua.largura / 2 + 0.4) cortes.push(s + comprimento(ponta[0] - a[0], ponta[1] - a[1]))
    }
    s += comprimento(b[0] - a[0], b[1] - a[1])
  }
  const [antesDele] = partirLinha(linha, x, y)
  const aqui = comprimentoDe(antesDele)
  const s0 = Math.max(...cortes.filter((v) => v <= aqui))
  const s1 = Math.min(...cortes.filter((v) => v >= aqui))
  const pedaco = (de, ate) => { const o = [medida.em(de)]; let t = 0; for (let i = 1; i < linha.length; i += 1) { t += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]); if (t > de + 0.05 && t < ate - 0.05) o.push(linha[i]) } o.push(medida.em(ate)); return arredondar(enxugar(o, 0.2)) }
  const restos = [[0, s0], [s1, medida.total]].filter(([a, b]) => b - a > 2.5).map(([a, b], k) => ({ ...rua, id: k ? estado.proximo : estado.proximo + 1, p: pedaco(a, b), reta: undefined, mao: true }))
  const novo = { ...estado, proximo: estado.proximo + 2, ruas: [...estado.ruas.filter((r) => r.id !== id), ...restos] }
  return { estado: arrumar(novo, { caixa: alargar(caixaDaLinha(linha), 14), semente: semente(estado) }), refs: restos.length ? [{ tipo: 'rua', id: restos[0].id }] : [] }
}
export function mudarRua(estado, id, campos) {
  const novo = trocarCoisa(estado, 'rua', id, (r) => ({ ...r, ...campos, mao: true }))
  return campos.largura !== undefined ? assentar(estado, novo, { tipo: 'rua', id }) : { estado: novo, refs: [{ tipo: 'rua', id }] }
}
const comprimentoDe = (p) => { let s = 0; for (let i = 1; i < p.length; i += 1) s += comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s }

// ---------------------------------------------------------------- casas e árvores

/** A casa posta à mão, já de frente para a rua se há uma perto. */
export function novaCasa(estado, modelo, x, y, { estilo, giro = 0, ima = true, ...resto } = {}) {
  const m = MODELOS_DE_CASA[modelo]
  const obra = new Obra(estado, [x - 60, y - 60, x + 60, y + 60])
  const solta = { x, y, giro, w: m.w, d: m.d }
  const colada = ima ? obra.ima(solta) : null
  const menos = new Set()
  const lugar = [colada, solta].find((r) => r && obra.cabe(r, { menos, sobre: true })) || obra.lugarPerto(colada || solta, { menos, sobre: true }, 24)
  if (!lugar) return null
  const area = areaDoPonto(estado, lugar.x, lugar.y)
  const q = (v) => sorte(estado.proximo, estado.semente, v)
  const casa = { ...vestir({ id: estado.proximo, x: curto(lugar.x), y: curto(lugar.y), giro: naVolta(lugar.giro), w: m.w, d: m.d, andares: m.andares, uso: m.uso, area: area ? area.id : null, nasceu: area ? area.estilo : estilo, ...(area ? null : { estilo: estilo || 'medieval' }), ...(m.loja ? { loja: m.loja } : null), ...resto }, { ...USOS[m.uso], lojas: null }, q), mao: true, ...(modelo === 'templo' ? { aguas: 1, atraves: true, chamine: false } : null) }
  const novo = { ...estado, proximo: estado.proximo + 1, casas: [...estado.casas, casa] }
  return { estado: arrumar(novo, { caixa: caixaDaCasa(casa), semente: semente(estado) }), refs: [{ tipo: 'casa', id: casa.id }] }
}
/** Muda árvore ou peça: tamanho, tipo. `mudar(objeto)` devolve só os campos novos. */
export function vestirObjeto(estado, id, mudar) {
  return { estado: trocarCoisa(estado, 'objeto', id, (o) => ({ ...o, ...mudar(o), mao: true, casa: undefined })), refs: [{ tipo: 'objeto', id }] }
}
export function mudarCasa(estado, id, campos) {
  const antes = acharCoisa(estado, { tipo: 'casa', id })
  if (!antes) return null
  const soTranca = Object.keys(campos).every((k) => k === 'tranca' || k === 'aberta')
  const novo = trocarCoisa(estado, 'casa', id, (c) => ({ ...c, ...campos, mao: c.mao || !soTranca }))
  const refs = [{ tipo: 'casa', id }]
  if (campos.w === undefined && campos.d === undefined && campos.giro === undefined) return { estado: novo, refs }
  // A trancada não dá um passo para o lado: se crescer para dentro d'água, o gesto não vale.
  const campo = antes.tranca ? campoDoEstado(estado) : null
  if (campo && cantosDe(acharCoisa(novo, refs[0])).some(([x, y]) => aguaEm(campo, x, y) > 0)) return null
  return { estado: arrumar(novo, { caixa: juntarCaixas([caixaDaCasa(antes), caixaDaCasa(acharCoisa(novo, refs[0]))]), semente: semente(estado) }), refs }
}

/** Espalha árvores por onde o pincel passou. `aperto` de 0 a 1. */
export function plantar(estado, traco, raio, tipo, aperto = 0.5) {
  const caixa = caixaDosPontos(traco, raio + 3)
  const obra = new Obra(estado, caixa)
  const raioDela = OBJETOS[tipo].raio
  const passo = raioDela * (2.5 - aperto * 1.1)
  const nova = (x, y, k) => {
    const h = sorte(estado.proximo, k, Math.round(x * 10), Math.round(y * 10))
    const tam = curto(0.78 + sorte(estado.proximo, k, 3) * 0.4)
    const o = { id: 0, peca: OBJETOS[tipo].pecas[Math.floor(h * OBJETOS[tipo].pecas.length)], x: curto(x), y: curto(y), giro: naVolta(h * 40), tam, mao: true }
    if (!obra.cabeRoda(o.x, o.y, raioDela * tam, { alta: true })) return false
    obra.porObjeto({ ...o, id: obra.id() })
    return true
  }
  if (raio < raioDela * 1.2) nova(...traco[0], 1)
  // A malha é a do mapa, não a do traço: enquanto o pincel anda, as árvores já plantadas não trocam de lugar.
  else for (let j = Math.floor(caixa[1] / passo); j * passo < caixa[3]; j += 1) for (let i = Math.floor(caixa[0] / passo); i * passo < caixa[2]; i += 1) {
    const [x, y, k] = [i * passo, j * passo, j * 1009 + i]
    const [px, py] = [x + (sorte(k, estado.proximo, 1) - 0.5) * passo * 0.9, y + (sorte(k, estado.proximo, 2) - 0.5) * passo * 0.9]
    if (longeDoTraco(traco, px, py) < raio) nova(px, py, k)
  }
  if (!obra.novas.objetos.length) return null
  // Plantar de novo onde ele tinha capinado vale mais que a capina.
  const pronto = obra.pronta()
  return { estado: { ...pronto, capinados: pronto.capinados.filter((c) => longeDoTraco(traco, ...c.p[0]) > raio) }, refs: obra.novas.objetos.length < 3 ? obra.novas.objetos.map((o) => ({ tipo: 'objeto', id: o.id })) : [], quantas: obra.novas.objetos.length }
}
const longeDoTraco = (traco, x, y) => { let d = Infinity; for (let i = 0; i < traco.length; i += 1) { const [a, b] = [traco[Math.max(0, i - 1)], traco[i]]; d = Math.min(d, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])) } return d }

/** `so`: 'verde' tira árvore e moita; 'tudo' tira também casa, peça de quintal e trecho de rua. A tranca segura. */
export function apagarComPincel(estado, traco, raio, so = 'tudo') {
  const caixa = caixaDosPontos(traco, raio)
  const pega = (c) => c.x > caixa[0] && c.x < caixa[2] && c.y > caixa[1] && c.y < caixa[3] && longeDoTraco(traco, c.x, c.y) < raio
  const objetos = estado.objetos.filter((o) => pega(o) && !o.tranca && (so === 'tudo' || tipoDaPeca(o.peca)))
  const casas = so === 'tudo' ? estado.casas.filter((c) => pega(c) && !c.tranca) : []
  if (!objetos.length && !casas.length) return null
  const saem = new Set([...objetos, ...casas])
  const dasCasas = new Set(casas.map((c) => c.id))
  const novo = {
    ...estado,
    objetos: estado.objetos.filter((o) => !saem.has(o) && !dasCasas.has(o.casa)), casas: estado.casas.filter((c) => !saem.has(c)),
    ruas: estado.ruas.filter((r) => !dasCasas.has(r.dona)),
    capinados: [...estado.capinados.slice(-120), { p: arredondar(enxugar(traco, 1)), raio }],
    vazios: comVazios(estado, casas),
  }
  return { estado: novo, refs: [], quantas: saem.size }
}
const comVazios = (estado, casas) => [...estado.vazios, ...casas.filter((c) => areaDoPonto(estado, c.x, c.y)).map(({ x, y, giro, w, d }) => ({ x, y, giro, w, d }))].slice(-MAX_DE_VAZIOS)

/** Mais ou menos gente nas casas por onde o pincel passa. `conta(casa)`: quantos moram ali hoje. */
export function pintarGente(estado, traco, raio, quantos, conta) {
  let mexeu = 0
  const casas = estado.casas.map((c) => {
    if (c.tranca || longeDoTraco(traco, c.x, c.y) > raio + Math.min(c.w, c.d) / 2) return c
    const novo = entre(conta(c) + quantos, 0, 60)
    if (novo === conta(c)) return c
    mexeu += 1
    return { ...c, moradores: novo, mao: true }
  })
  return mexeu ? { estado: { ...estado, casas }, refs: [], quantas: mexeu } : null
}

// ---------------------------------------------------------------- água e muro

export function novaAgua(estado, p, { faz = 'agua', raio, beira = 'praia', nome, reta } = {}) {
  const forma = { id: estado.proximo, faz, p: arredondar(p), beira, mao: true, nome: nome || (faz === 'terra' ? 'Aterro' : raio ? 'Rio' : 'Lago'), ...(raio ? { raio } : null), ...(reta ? { reta: true } : null) }
  const novo = { ...estado, proximo: estado.proximo + 1, agua: { ...estado.agua, formas: [...estado.agua.formas, forma] } }
  return assentar(estado, novo, { tipo: 'agua', id: forma.id })
}
export function mudarAgua(estado, id, campos) {
  return assentar(estado, trocarCoisa(estado, 'agua', id, (f) => ({ ...f, ...campos })), { tipo: 'agua', id })
}
export function novoMuro(estado, p, { fechada = false } = {}) {
  if (p.length < (fechada ? 3 : 2) || comprimentoDe(p) < 5) return null
  const muro = { id: estado.proximo, p: arredondar(p), fechada, ...MURO_PADRAO, mao: true }
  const novo = { ...estado, proximo: estado.proximo + 1, muros: [...estado.muros, muro] }
  return assentar(estado, novo, { tipo: 'muro', id: muro.id })
}
export function mudarMuro(estado, id, campos) {
  return assentar(estado, trocarCoisa(estado, 'muro', id, (m) => ({ ...m, ...campos })), { tipo: 'muro', id })
}

// ---------------------------------------------------------------- mover, girar, copiar, apagar

/** O bairro leva tudo o que é dele: pedaços, ruas, casas e quintais. */
function comOsDeles(estado, refs) {
  const s = { areas: new Set(), ruas: new Set(), casas: new Set(), objetos: new Set(), muros: new Set(), formas: new Set() }
  for (const { tipo, id } of refs) (({ area: s.areas, rua: s.ruas, casa: s.casas, objeto: s.objetos, muro: s.muros, agua: s.formas })[tipo])?.add(id)
  for (const a of estado.areas) if (s.areas.has(a.pai)) s.areas.add(a.id)
  if (s.areas.size) {
    const deles = estado.areas.filter((a) => s.areas.has(a.id))
    const nele = (x, y) => deles.some((a) => naArea(a, x, y)) && s.areas.has(areaDoPonto(estado, x, y)?.id)
    for (const r of estado.ruas) if (s.areas.has(r.area) || (r.dona === undefined && !ehNaAgua(r) && linhaDaRua(r).every(([x, y]) => deles.some((a) => naArea(a, x, y))))) s.ruas.add(r.id)
    for (const c of estado.casas) if (nele(c.x, c.y)) s.casas.add(c.id)
    for (const o of estado.objetos) if (s.areas.has(o.area) || (o.mao && nele(o.x, o.y))) s.objetos.add(o.id)
  }
  for (const o of estado.objetos) if (s.casas.has(o.casa)) s.objetos.add(o.id)
  for (const r of estado.ruas) if (s.casas.has(r.dona)) s.ruas.add(r.id)
  return s
}
/** O trancado não vai junto quando o bairro anda ou sai. */
function largarTrancadas(estado, s) {
  for (const c of estado.casas) {
    if (!c.tranca || !s.casas.delete(c.id)) continue
    for (const o of estado.objetos) if (o.casa === c.id) s.objetos.delete(o.id)
    for (const r of estado.ruas) if (r.dona === c.id) s.ruas.delete(r.id)
  }
  return s
}
export const presa = (estado, refs) => refs.some((r) => acharCoisa(estado, r)?.tranca)

/** `muda([x, y])` e `giro` valem para tudo o que está nos conjuntos. */
function transformar(estado, s, muda, giro) {
  const ponto = (c) => { const [x, y] = muda([c.x, c.y]); return { ...c, x: curto(x), y: curto(y), giro: naVolta((c.giro || 0) + giro) } }
  const linha = (c) => ({ ...c, p: arredondar(c.p.map(muda)) })
  const soCasas = s.areas.size === 0
  return {
    areas: estado.areas.map((a) => (s.areas.has(a.id) ? linha(a) : a)),
    ruas: estado.ruas.map((r) => (s.ruas.has(r.id) ? { ...linha(r), mao: r.mao || (soCasas && r.dona === undefined) } : r)),
    casas: estado.casas.map((c) => (s.casas.has(c.id) ? { ...ponto(c), mao: c.mao || soCasas } : c)),
    objetos: estado.objetos.map((o) => (s.objetos.has(o.id) ? { ...ponto(o), ...(soCasas && !s.casas.has(o.casa) ? { mao: true, casa: undefined } : null) } : o)),
    muros: estado.muros.map((m) => (s.muros.has(m.id) ? { ...linha(m), mao: true } : m)),
    formas: estado.agua.formas.map((f) => (s.formas.has(f.id) ? { ...linha(f), mao: true } : f)),
  }
}

export function transformarTudo(estado, refs, muda, giro = 0) {
  if (!refs.length || presa(estado, refs)) return null
  const s = largarTrancadas(estado, comOsDeles(estado, refs))
  // O quintal que nasceu com a casa não viaja: a casa sai do lote e o lote fica vazio.
  if (!s.areas.size) for (const o of estado.objetos) if (s.casas.has(o.casa) && !refs.some((r) => r.tipo === 'objeto' && r.id === o.id) && o.peca !== 'puxado') s.objetos.delete(o.id)
  const t = transformar(estado, s, muda, giro)
  const caixas = refs.map((r) => caixaDaCoisa(r.tipo, acharCoisa(estado, r)))
  const saidas = !s.areas.size ? estado.casas.filter((c) => s.casas.has(c.id)) : []
  const movidos = s.areas.size ? estado.vazios.map((v) => (estado.areas.some((a) => s.areas.has(a.id) && naArea(a, v.x, v.y)) ? { ...v, ...(() => { const [x, y] = muda([v.x, v.y]); return { x: curto(x), y: curto(y), giro: naVolta(v.giro + giro) } })() } : v)) : comVazios(estado, saidas)
  let novo = { ...estado, areas: t.areas, ruas: t.ruas, casas: t.casas, objetos: t.objetos.filter((o) => !(s.casas.has(o.casa) && !o.mao && !s.objetos.has(o.id))), muros: t.muros, vazios: movidos, ...(s.formas.size ? { agua: { ...estado.agua, formas: t.formas } } : null) }
  novo = { ...novo, casas: novo.casas.map((c) => (s.casas.has(c.id) ? comArea(novo, c) : c)) }
  const caixa = juntarCaixas([...caixas, ...refs.map((r) => caixaDaCoisa(r.tipo, acharCoisa(novo, r)))])
  const soNaAgua = refs.every((r) => r.tipo === 'rua' && ehNaAgua(acharCoisa(estado, r)))
  if (soNaAgua) return { estado: novo, refs }
  if (s.formas.size) { aprontarCampo(estado, novo); novo = secarTrancadas(novo, caixa) }
  const mexeRua = s.areas.size || s.muros.size || s.formas.size || refs.some((r) => r.tipo === 'rua')
  const areas = mexeRua ? [...new Set([...areasNaCaixa(novo, caixa)])] : []
  return { estado: arrumar(novo, { caixa, areas, semente: semente(estado) }), refs }
}
const comArea = (estado, c) => { const a = areaDoPonto(estado, c.x, c.y); return { ...c, area: a ? a.id : null, ...(a || c.estilo ? null : { estilo: c.nasceu || 'medieval' }) } }

export const mover = (estado, refs, dx, dy) => transformarTudo(estado, refs, ([x, y]) => [x + dx, y + dy])
export function centroDe(estado, refs) {
  const c = juntarCaixas(refs.map((r) => { const v = acharCoisa(estado, r); return v ? (v.x !== undefined ? [v.x, v.y, v.x, v.y] : caixaDosPontos(v.p)) : null }).filter(Boolean))
  return c ? [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2] : [0, 0]
}
export const girar = (estado, refs, angulo, centro = centroDe(estado, refs)) => transformarTudo(estado, refs, (p) => girarPonto(p, centro, angulo), angulo)

/** A casa largada pelo dedo: gruda na rua se houver uma perto, e o que nasceu sozinho sai da frente. */
export function pousarCasa(estado, id, x, y, giro, ima = true) {
  const c = acharCoisa(estado, { tipo: 'casa', id })
  if (!c || c.tranca) return null
  const obra = new Obra(estado, [x - 40, y - 40, x + 40, y + 40])
  const menos = new Set([id])
  const solta = { ...c, x, y, giro }
  const colada = ima ? obra.ima(solta, { alcance: 3.4 }) : null
  const lugar = [colada, solta].find((r) => r && obra.cabe(r, { menos, sobre: true })) || obra.lugarPerto(colada || solta, { menos, sobre: true }, 40)
  if (!lugar) return null
  const giroNovo = lugar.giro - c.giro
  return transformarTudo(estado, [{ tipo: 'casa', id }], () => [lugar.x, lugar.y], giroNovo)
}

export function copiar(estado, refs) {
  const s = comOsDeles(estado, refs)
  const pega = (lista, quais) => lista.filter((c) => quais.has(c.id))
  return { centro: centroDe(estado, refs), refs, areas: pega(estado.areas, s.areas), ruas: pega(estado.ruas, s.ruas), casas: pega(estado.casas, s.casas), objetos: pega(estado.objetos, s.objetos), muros: pega(estado.muros, s.muros), formas: pega(estado.agua.formas, s.formas) }
}
export function colar(estado, copia, x, y) {
  const [dx, dy] = [x - copia.centro[0], y - copia.centro[1]]
  const ids = new Map()
  let { proximo } = estado
  for (const lista of ['areas', 'ruas', 'casas', 'objetos', 'muros', 'formas']) for (const c of copia[lista]) ids.set(c.id, proximo++)
  const novo = (c) => ({ ...c, id: ids.get(c.id) })
  const ponto = (c) => ({ ...novo(c), x: curto(c.x + dx), y: curto(c.y + dy) })
  const linha = (c) => ({ ...novo(c), p: arredondar(c.p.map(([a, b]) => [a + dx, b + dy])) })
  const comBairro = copia.areas.length > 0
  const liga = (c, campo) => (c[campo] !== undefined && ids.has(c[campo]) ? { [campo]: ids.get(c[campo]) } : { [campo]: undefined })
  let com = {
    ...estado, proximo,
    areas: [...estado.areas, ...copia.areas.map((a) => ({ ...linha(a), pai: ids.get(a.pai) ?? (a.pai === null ? null : paiDoDesenho(estado, linha(a).p)), nome: `${a.nome} 2` }))],
    ruas: [...estado.ruas, ...copia.ruas.filter((r) => r.dona === undefined).map((r) => ({ ...linha(r), ...liga(r, 'area'), mao: r.mao || !comBairro }))],
    casas: [...estado.casas, ...copia.casas.map((c) => ({ ...ponto(c), area: ids.get(c.area) ?? null, mao: c.mao || !comBairro, tranca: false, pessoas: undefined }))],
    objetos: [...estado.objetos, ...copia.objetos.map((o) => ({ ...ponto(o), ...liga(o, 'casa'), ...liga(o, 'area'), mao: o.mao || !comBairro }))],
    muros: [...estado.muros, ...copia.muros.map(linha)],
    agua: copia.formas.length ? { ...estado.agua, formas: [...estado.agua.formas, ...copia.formas.map(linha)] } : estado.agua,
  }
  com = { ...com, casas: com.casas.map((c) => (c.id >= estado.proximo ? comArea(com, c) : c)) }
  const refs = copia.refs.map((r) => ({ tipo: r.tipo, id: ids.get(r.id) })).filter((r) => acharCoisa(com, r))
  if (!refs.length) return null
  aprontarCampo(estado, com)
  const caixa = juntarCaixas(refs.map((r) => caixaDaCoisa(r.tipo, acharCoisa(com, r))))
  const mexeRua = comBairro || copia.ruas.some((r) => r.dona === undefined) || copia.muros.length || copia.formas.length
  return { estado: arrumar(com, { caixa, areas: mexeRua ? areasNaCaixa(com, caixa) : [], semente: semente(estado) }), refs }
}

/** A tranca segura a casa mesmo quando o bairro em volta sai. */
export function apagar(estado, refs) {
  const livres = refs.filter((r) => { const c = acharCoisa(estado, r); return c && !c.tranca })
  if (!livres.length) return null
  const s = largarTrancadas(estado, comOsDeles(estado, livres))
  // Apagar um pedaço devolve o chão ao bairro: as casas de lá saem, as ruas ficam, e o bairro enche de novo.
  const soPedacos = livres.every((r) => r.tipo !== 'area' || areaPeloId(estado, r.id).pai !== null)
  const ruas = estado.ruas.filter((r) => !s.ruas.has(r.id) || (s.areas.size && soPedacos && r.dona === undefined && !livres.some((l) => l.tipo === 'rua' && l.id === r.id)))
  const caixa = juntarCaixas(livres.map((r) => caixaDaCoisa(r.tipo, acharCoisa(estado, r))))
  const caidas = s.areas.size ? [] : estado.casas.filter((c) => s.casas.has(c.id))
  const verdes = s.areas.size ? [] : estado.objetos.filter((o) => s.objetos.has(o.id) && tipoDaPeca(o.peca) && !s.casas.has(o.casa))
  const novo = {
    ...estado, ruas, areas: estado.areas.filter((a) => !s.areas.has(a.id)), casas: estado.casas.filter((c) => !s.casas.has(c.id)).map((c) => (s.areas.has(c.area) ? { ...c, area: null, estilo: c.estilo || c.nasceu } : c)),
    objetos: estado.objetos.filter((o) => !s.objetos.has(o.id)), muros: estado.muros.filter((m) => !s.muros.has(m.id)),
    agua: s.formas.size ? { ...estado.agua, formas: estado.agua.formas.filter((f) => !s.formas.has(f.id)) } : estado.agua,
    vazios: comVazios(estado, caidas), capinados: verdes.length ? [...estado.capinados.slice(-120), ...verdes.map((o) => ({ p: [[o.x, o.y]], raio: 1.5 }))] : estado.capinados,
  }
  aprontarCampo(estado, novo)
  const mexeRua = s.areas.size || livres.some((r) => ['rua', 'muro', 'agua'].includes(r.tipo))
  if (livres.every((r) => r.tipo === 'objeto')) return { estado: novo, refs: [] }
  // Apagou a rua: não nasce outra igual no lugar. As casas que davam só para ela saem.
  return { estado: arrumar(novo, { caixa: alargar(caixa, 12), areas: mexeRua && !livres.some((r) => r.tipo === 'rua') ? areasNaCaixa(novo, caixa) : [], semente: semente(estado) }), refs: [] }
}

/** Tudo o que tem o meio dentro da caixa. Água e bairro só entram inteiros. */
export function naCaixaDeEscolha(estado, [x0, y0, x1, y1]) {
  const nela = ([x, y]) => x > x0 && x < x1 && y > y0 && y < y1
  const refs = []
  for (const c of estado.casas) if (nela([c.x, c.y])) refs.push({ tipo: 'casa', id: c.id })
  for (const o of estado.objetos) if (nela([o.x, o.y]) && (o.casa === undefined || o.mao) && o.peca !== 'patio') refs.push({ tipo: 'objeto', id: o.id })
  for (const [tipo, lista] of [['rua', estado.ruas.filter((r) => r.dona === undefined && (r.mao || r.feitio))], ['muro', estado.muros]]) for (const c of lista) if (c.p.every(nela)) refs.push({ tipo, id: c.id })
  return refs
}

/** O que está debaixo do ponto, do mais alto ao mais baixo. `folga` em quadrados: de longe o dedo erra mais. */
export function noPonto(estado, x, y, folga = 0.3) {
  let melhor = null
  for (const c of estado.casas) if (Math.abs(c.x - x) < 14 && Math.abs(c.y - y) < 14 && dentroDoContorno(cantosDe(c), x, y)) melhor = { tipo: 'casa', id: c.id }
  if (melhor) return melhor
  let perto = Infinity
  for (const o of estado.objetos) {
    if (o.peca === 'patio' || o.peca === 'lavoura' || Math.abs(o.x - x) > 12 || Math.abs(o.y - y) > 12) continue
    const d = o.w ? (dentroDoContorno(cantosDe(o), x, y) ? 0 : 9) : comprimento(o.x - x, o.y - y) - raioDoObjeto(o)
    if (d < folga * 0.6 && d < perto) { perto = d; melhor = { tipo: 'objeto', id: o.id } }
  }
  if (melhor) return melhor
  for (const m of estado.muros) if (pontoMaisPerto(m.fechada ? [...m.p, m.p[0]] : m.p, x, y).d < m.largura / 2 + folga + 0.3) return { tipo: 'muro', id: m.id }
  perto = Infinity
  for (const r of estado.ruas) {
    if (r.dona !== undefined || !tocam(alargar(caixaDaLinha(linhaDaRua(r)), r.largura + folga), [x, y, x, y])) continue
    const d = pontoMaisPerto(linhaDaRua(r), x, y).d - r.largura / 2
    if (d < folga && d < perto) { perto = d; melhor = { tipo: 'rua', id: r.id } }
  }
  if (melhor) return melhor
  for (const o of estado.objetos) if (o.peca === 'lavoura' && Math.abs(o.x - x) < 16 && Math.abs(o.y - y) < 16 && dentroDoContorno(cantosDe(o), x, y)) { const a = areaPeloId(estado, o.area); if (!a) return { tipo: 'objeto', id: o.id } }
  const area = areaDoPonto(estado, x, y)
  if (area) return { tipo: 'area', id: area.id }
  const campo = campoDoEstado(estado)
  if (campo && aguaEm(campo, x, y) > 0) return aguaNoPontoDe(estado, x, y)
  return null
}
function aguaNoPontoDe(estado, x, y) {
  for (let i = estado.agua.formas.length - 1; i >= 0; i -= 1) {
    const f = estado.agua.formas[i]
    const linha = f.raio ? linhaDaRua({ p: f.p }) : f.p
    if (f.faz === 'agua' && (f.raio ? pontoMaisPerto(linha, x, y).d < f.raio + 1.5 : dentroDoContorno(linha, x, y))) return { tipo: 'agua', id: f.id }
  }
  return null
}
export { arvoreDaqui, comLista, listaDe }
