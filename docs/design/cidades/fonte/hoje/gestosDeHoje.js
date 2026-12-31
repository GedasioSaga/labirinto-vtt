/**
 * OS GESTOS nas cidades de hoje: contornar bairro, puxar via, erguer escudo, apagar, mudar, abrir e sortear. Como nas
 * outras cidades, cada um devolve `{ estado, saiu, nasceu, avisos }` com um estado novo, e o lote que o gesto não toca
 * continua a MESMA tupla.
 */
import { ALCANCE_DO_GESTO, criarEstado, semMudar } from '../cidade.js'
import { caixaDosPontos, comprimento, cruzamentoDosTrechos, curto, dentroDoContorno, distanciaDoRetangulo, enxugar, medirLinha } from '../contas.js'
import { ACESSO, ESCOLHAS_DE_HOJE, areaDoContorno, grudarNaVia, lotear, montarTerreno, nivelDoBairro, tracarPorDentro } from './bairroDeHoje.js'
import { ESPECIES, PRIMEIRA_ESPECIE, USOS, andaresDoLote, cantosDoLote, corpoQueAbre } from './lotes.js'
import { ALTURA_DO_NIVEL, CLASSES, RAMPA, chaoDaClasse, linhaDaVia, longeDaVia, niveisDaVia } from './vias.js'

export const LUZ_PADRAO = { noite: false, luz: 0.7 }
const MENOR_BAIRRO = 90
const VIA_CURTA = { viaduto: RAMPA * 2 + 6, trilho: 20, rio: 20 }
/** O passeio da plataforma corre a esta distância da beira. */
export const PASSEIO = 3.2

export const estadoDeHoje = (tema, largura, altura, semente) => ({ ...criarEstado(largura, altura, semente), tipo: tema, tema, elevadas: [], aguas: [], ...LUZ_PADRAO })

const curtos = (p) => p.map(([x, y]) => [curto(x), curto(y)])

/** Os lotes do nível que tocam uma faixa de meia largura `r` em volta da linha. */
export function lotesNaFaixa(estado, linha, r, nivel = 0) {
  const niveis = new Map(estado.bairros.map((b) => [b.id, b.nivel || 0]))
  const trechos = linha.slice(1).map((b, i) => ({ a: linha[i], b, caixa: caixaDosPontos([linha[i], b], r) }))
  return estado.casas.filter((c) => {
    if ((niveis.get(c[7]) || 0) !== nivel) return false
    const { w, d } = ESPECIES[c[4] - PRIMEIRA_ESPECIE]
    const alcance = comprimento(w, d) / 2
    const perto = trechos.filter(({ caixa: k }) => c[1] > k[0] - alcance && c[1] < k[2] + alcance && c[2] > k[1] - alcance && c[2] < k[3] + alcance)
    if (!perto.length) return false
    const P = cantosDoLote(c)
    return perto.some(({ a, b }) => distanciaDoRetangulo(P, a, b) < r)
  })
}
const semOs = (casas, saem) => {
  if (!saem.length) return casas
  const sai = new Set(saem)
  return casas.filter((c) => !sai.has(c))
}
export const margemDaVia = (classe, largura = CLASSES[classe].largura) => largura / 2 + (classe === 'rio' ? 1.6 : CLASSES[classe].alta ? 0.4 : 0)

/** O que a tela mostra desbotado enquanto ele puxa. */
export function lotesNoCaminho(estado, linha, ferramenta, { via }) {
  if (ferramenta === 'muralha') return lotesNaFaixa(estado, linha, 1.4)
  const niveis = niveisDaVia({ z: CLASSES[via].z, ...(via === 'passarela' ? nasPontas(estado, linha) : null) })
  return niveis.flatMap((nivel) => lotesNaFaixa(estado, linha, margemDaVia(via), nivel))
}

// ---------------------------------------------------------------- bairro

/** Quanto do bairro de antes o novo tem de cobrir para ficar com o lugar dele. */
const COBRE_O_BAIRRO = 0.6

/** Os lotes que dão lugar a um bairro novo. O que o mestre abriu fica. */
export function lotesNoContorno(estado, p, nivel = 0) {
  // A plataforma cobre o que está embaixo: só rua passa por baixo dela.
  if (nivel) return estado.casas.filter((c) => !nivelDoBairro(estado, c[7]) && tocaOPoligono(cantosDoLote(c), p))
  const altos = new Set(estado.bairros.filter((b) => b.nivel).map((b) => b.id))
  return estado.casas.filter((c) => !(c[8] & 1) && !altos.has(c[7]) && dentroDoContorno(p, c[1], c[2]))
}

/** Os bairros de antes sem os lotes vazios que ficaram dentro do novo, e sem os que ele cobriu quase inteiros. */
function cederLugar(estado, casas, p) {
  const comCasa = new Set(casas.map((c) => c[7]))
  return estado.bairros.flatMap((b) => {
    if (b.nivel) return [b]
    if (!comCasa.has(b.id) && parteCoberta(b.contorno, p) > COBRE_O_BAIRRO) return []
    const vazios = b.vazios.filter(([x, y]) => !dentroDoContorno(p, x, y))
    return [vazios.length === b.vazios.length ? b : { ...b, vazios }]
  })
}
export function parteCoberta(contorno, p) {
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const [px0, py0, px1, py1] = caixaDosPontos(p)
  if (px0 > x1 || px1 < x0 || py0 > y1 || py1 < y0) return 0
  let [dentro, cobertos] = [0, 0]
  for (let y = y0 + 1; y < y1; y += 3) for (let x = x0 + 1; x < x1; x += 3) if (dentroDoContorno(contorno, x, y)) {
    dentro += 1
    if (dentroDoContorno(p, x, y)) cobertos += 1
  }
  return dentro ? cobertos / dentro : 0
}

export function porBairroDeHoje(estado, contorno, { semente = 1, uso, nivel = 0, escolhas = {} } = {}) {
  const p = curtos(enxugar(contorno, 0.8))
  if (p.length > 2 && comprimento(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1.5) p.pop()
  if (p.length < 3 || areaDoContorno(p) < MENOR_BAIRRO) return semMudar(estado, 'Contorne um lugar maior: aqui não cabe nem uma construção.')
  const quais = USOS[estado.tema]
  const qual = quais[uso] ? uso : Object.keys(quais)[0]
  if (nivel && estado.bairros.some((b) => b.nivel && p.some(([x, y]) => dentroDoContorno(b.contorno, x, y)))) return semMudar(estado, 'Já há uma plataforma aí. Contorne um lugar livre ao lado dela.')
  const bairro = { id: estado.proximo, semente, uso: qual, contorno: p, vazios: [], escolhas: { ...ESCOLHAS_DE_HOJE, altura: quais[qual].altura, ...escolhas }, ...(nivel ? { nivel } : null) }
  const saiu = lotesNoContorno(estado, p, nivel)
  const casas = semOs(estado.casas, saiu)
  const base = { ...estado, proximo: estado.proximo + 1, casas, bairros: [...(nivel ? estado.bairros : cederLugar(estado, casas, p)), bairro] }
  const r = encherBairro(base, bairro)
  return { estado: r.estado, id: bairro.id, saiu, nasceu: r.nasceu, avisos: r.nasceu.length || quais[qual].semCasa ? [] : ['Não coube nenhuma construção aqui. Contorne um lugar maior, ou longe da água e das vias altas.'] }
}

const tocaOPoligono = (P, p) => P.some(([x, y]) => dentroDoContorno(p, x, y)) || p.some((a, i) => distanciaDoRetangulo(P, a, p[(i + 1) % p.length]) < 0.4)

/** Ruas de dentro (ou o passeio da plataforma) e os lotes de um bairro que ainda não os tem. */
export function encherBairro(estado, bairro) {
  let { proximo, ruas, elevadas } = estado
  if (bairro.nivel) {
    if (!elevadas.some((v) => v.passeio && v.bairro === bairro.id)) {
      const p = encolher(bairro.contorno, PASSEIO)
      elevadas = [...elevadas, { id: proximo, p: [...p, p[0]], largura: 2.6, classe: 'passarela', reta: true, z: ALTURA_DO_NIVEL[bairro.nivel] + 0.02, nivel: bairro.nivel, passeio: true, bairro: bairro.id }]
      proximo += 1
    }
  } else {
    const r = tracarPorDentro(estado, bairro, proximo)
    if (r.ruas.length) ruas = [...ruas, ...r.ruas]
    ;({ proximo } = r)
  }
  // A rua de dentro pode passar por cima de lote de outro bairro que avançou até ali.
  const novas = ruas === estado.ruas ? [] : ruas.slice(estado.ruas.length)
  const presas = novas.flatMap((v) => lotesNaFaixa(estado, linhaDaVia(v), v.largura / 2))
  const base = { ...estado, ruas, elevadas, casas: semOs(estado.casas, presas) }
  const T = montarTerreno(base, { nivel: bairro.nivel || 0 })
  const r = lotear(T, bairro, { proximo })
  return { estado: { ...base, casas: [...base.casas, ...r.casas], proximo: r.proximo }, nasceu: r.casas, saiu: presas }
}

/** O contorno puxado para dentro. Pelos lados: num hexágono ou num traço à mão dá quase no mesmo que a conta exata. */
export function encolher(p, quanto) {
  const n = p.length
  const horario = p.reduce((s, a, i) => s + a[0] * p[(i + 1) % n][1] - p[(i + 1) % n][0] * a[1], 0) > 0 ? 1 : -1
  return p.map((b, i) => {
    const [a, c] = [p[(i + n - 1) % n], p[(i + 1) % n]]
    const u = [b[0] - a[0], b[1] - a[1]].map((v) => v / (comprimento(b[0] - a[0], b[1] - a[1]) || 1))
    const v = [c[0] - b[0], c[1] - b[1]].map((e) => e / (comprimento(c[0] - b[0], c[1] - b[1]) || 1))
    const [nx, ny] = [-(u[1] + v[1]) * horario, (u[0] + v[0]) * horario]
    const l = comprimento(nx, ny) || 1
    const abre = Math.max(0.4, l / 2)
    return [curto(b[0] + (nx / l) * (quanto / abre)), curto(b[1] + (ny / l) * (quanto / abre))]
  })
}

/**
 * O bairro de novo, do zero, menos o que o mestre abriu e os lotes que ele esvaziou. Só o uso novo pede outras ruas por
 * dentro, e mesmo aí fica a que dá frente para construção que não sai.
 */
function refazer(estado, bairro, { outrasRuas = false } = {}) {
  const ficam = (c) => c[7] !== bairro.id || (c[8] & 1) !== 0
  const casas = estado.casas.filter(ficam)
  const ruas = outrasRuas ? semAsRuasDele({ ...estado, casas }, bairro.id) : estado.ruas
  const base = { ...estado, casas, ruas, bairros: estado.bairros.map((b) => (b.id === bairro.id ? bairro : b)) }
  const r = encherBairro(base, bairro)
  return { estado: r.estado, saiu: [...estado.casas.filter((c) => !ficam(c)), ...r.saiu], nasceu: r.nasceu, avisos: [] }
}

/** As ruas sem as de dentro do bairro, menos as que ainda são a única frente de alguma construção. */
function semAsRuasDele(estado, id) {
  const [deles, outras] = [[], []]
  for (const r of estado.ruas) (r.bairro === id ? deles : outras).push(r)
  if (!deles.length) return estado.ruas
  let presas = lotesSemAcesso({ ...estado, ruas: outras })
  const servem = new Set()
  for (const rua of deles) {
    if (!presas.length) break
    const ainda = lotesSemAcesso({ ...estado, ruas: [rua] }, presas)
    if (ainda.length < presas.length) servem.add(rua)
    presas = ainda
  }
  return estado.ruas.filter((r) => r.bairro !== id || servem.has(r))
}

export function sortearDeNovoHoje(estado, id, semente) {
  const bairro = estado.bairros.find((b) => b.id === id)
  return refazer(estado, { ...bairro, semente })
}

export function encherVaziosDeHoje(estado, id) {
  const bairro = estado.bairros.find((b) => b.id === id)
  if (!bairro.vazios.length) return semMudar(estado)
  const novo = { ...bairro, vazios: [] }
  const base = { ...estado, bairros: estado.bairros.map((b) => (b === bairro ? novo : b)) }
  const r = lotear(montarTerreno(base, { nivel: bairro.nivel || 0 }), novo, { proximo: estado.proximo })
  return { estado: { ...base, casas: [...estado.casas, ...r.casas], proximo: r.proximo }, saiu: [], nasceu: r.casas, avisos: [] }
}

// ---------------------------------------------------------------- vias

export function porViaDeHoje(estado, traco, { via: classe = 'rua' } = {}) {
  const c = CLASSES[classe]
  let p = curtos(enxugar(traco, c.agua ? 1 : 0.7))
  if (p.length < 2 || medirLinha(p).total < (VIA_CURTA[classe] || 4)) {
    return semMudar(estado, classe === 'viaduto' ? `O viaduto precisa de ${VIA_CURTA.viaduto} quadrados para subir e descer. Puxe mais comprido.` : 'Puxe um traço mais comprido.')
  }
  const chao = !c.alta && !c.agua
  if (chao || classe === 'viaduto') p = p.map((q, i) => (i && i < p.length - 1 ? q : grudarNaVia(estado.ruas, q, classe === 'viaduto' ? 8 : 5)))
  if (medirLinha(p).total < 2) return semMudar(estado, 'As duas pontas caíram no mesmo lugar. Puxe um traço mais comprido.')
  if (classe === 'viaduto') p = comPeNoSeco(estado, p)
  if (!p) return semMudar(estado, PE_NA_AGUA)
  if (c.agua && afogaUmPe(estado, p, c.largura)) return semMudar(estado, RIO_NO_PE)
  const nova = { id: estado.proximo, p, largura: c.largura, classe, ...(chao ? { chao: chaoDaClasse(estado.tema) } : null), ...(c.alta ? { z: c.z, ...(classe === 'passarela' ? nasPontas(estado, p) : null) } : null) }
  return comAVia({ ...estado, proximo: estado.proximo + 1 }, nova)
}

const PE_NA_AGUA = 'O viaduto precisa descer em terra firme nas duas pontas. Puxe mais para fora da água.'
const RIO_NO_PE = 'O rio passaria no pé de um viaduto. Desvie dele, ou apague o viaduto antes.'
/** Quanto o traço do viaduto encurta por vez procurando terra, e de quanto em quanto ele guarda um ponto. */
const [PASSO_DO_PE, PONTO_DO_VIADUTO] = [1, 14]

/** O traço sem as pontas que caíam na água; nulo se o que sobra não dá para subir e descer. */
function comPeNoSeco(estado, p) {
  const { total, em } = medirLinha(linhaDaVia({ p }))
  const molhado = (s) => {
    const [x, y] = em(s)
    return estado.aguas.some((a) => (a.lago ? dentroDoContorno(a.p, x, y) : longeDaVia(a, x, y) < a.largura / 2 + 1))
  }
  let [de, ate] = [0, total]
  while (de < ate && molhado(de)) de += PASSO_DO_PE
  while (ate > de && molhado(ate)) ate -= PASSO_DO_PE
  if (de === 0 && ate === total) return p
  if (ate - de < VIA_CURTA.viaduto) return null
  const n = Math.max(1, Math.round((ate - de) / PONTO_DO_VIADUTO))
  return curtos(Array.from({ length: n + 1 }, (_, k) => em(de + ((ate - de) * k) / n)))
}
const afogaUmPe = (estado, p, largura) => estado.elevadas.some((v) => v.classe === 'viaduto' && [v.p[0], v.p[v.p.length - 1]].some(([x, y]) => longeDaVia({ p }, x, y) < largura / 2 + 1))

/** A passarela liga as plataformas das duas pontas; ponta fora delas desce até o chão. */
function nasPontas(estado, p) {
  const niveis = [p[0], p[p.length - 1]].map(([x, y]) => (estado.bairros.find((b) => b.nivel && dentroDoContorno(b.contorno, x, y)) || { nivel: 0 }).nivel)
  const [z, ate] = niveis.map((n) => ALTURA_DO_NIVEL[n] + 0.05)
  return { z, ate, niveis }
}

/** A via nova no lugar: o que está no caminho sai e nasce de novo de frente para ela. */
function comAVia(estado, via, antes = estado) {
  const c = CLASSES[via.classe]
  const linha = linhaDaVia(via)
  const saiu = niveisDaVia(via).flatMap((nivel) => lotesNaFaixa(estado, linha, margemDaVia(via.classe, via.largura), nivel))
  const lista = c.agua ? 'aguas' : c.alta ? 'elevadas' : 'ruas'
  const base = { ...estado, casas: semOs(estado.casas, saiu), [lista]: [...estado[lista], via] }
  const caixa = caixaDosPontos([...saiu.flatMap((v) => cantosDoLote(v)), ...linha], 2)
  const { casas, proximo } = remendarLotes(base, caixa, c.alta || c.agua ? null : via)
  return { estado: { ...base, casas: [...base.casas, ...casas], proximo }, id: via.id, saiu: saiu.filter((v) => antes.casas.includes(v)), nasceu: casas, avisos: [] }
}

/** Enche o que abriu em volta de um gesto: primeiro de frente para a via nova, depois as beiras de antes. */
function remendarLotes(estado, caixa, via) {
  const T = montarTerreno(estado)
  const casas = []
  let { proximo } = estado
  for (const bairro of estado.bairros) {
    if (bairro.nivel) continue
    const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
    if (x0 > caixa[2] + ALCANCE_DO_GESTO || x1 < caixa[0] - ALCANCE_DO_GESTO || y0 > caixa[3] + ALCANCE_DO_GESTO || y1 < caixa[1] - ALCANCE_DO_GESTO) continue
    for (const vias of via ? [[via], T.vias] : [T.vias]) {
      const r = lotear(T, bairro, { proximo, vias, caixa: vias.length === 1 ? null : caixa, especiais: false })
      casas.push(...r.casas)
      ;({ proximo } = r)
    }
  }
  return { casas, proximo }
}

function mudarVia(estado, lista, id, { via: classe }) {
  const via = estado[lista].find((v) => v.id === id)
  const c = CLASSES[classe]
  if (!c || via.classe === classe || via.passeio) return semMudar(estado)
  if (medirLinha(linhaDaVia(via)).total < (VIA_CURTA[classe] || 0)) return semMudar(estado, 'Esta rua é curta demais para isso.')
  const sem = { ...estado, [lista]: estado[lista].filter((v) => v !== via) }
  const { reta, bairro } = via
  const p = classe === 'viaduto' ? comPeNoSeco(sem, via.p) : via.p
  if (!p) return semMudar(estado, PE_NA_AGUA)
  if (c.agua && afogaUmPe(sem, p, c.largura)) return semMudar(estado, RIO_NO_PE)
  const chao = !c.alta && !c.agua
  const nova = { id, p, largura: c.largura, classe, ...(reta ? { reta } : null), ...(chao ? { chao: chaoDaClasse(estado.tema), ...(bairro ? { bairro } : null) } : null), ...(c.alta ? { z: c.z } : null) }
  if (!chao) return semAcessoSaem(comAVia(sem, nova, estado))
  // A avenida que vira rua se afasta das construções: as que ficam sem frente saem e nascem outras, rentes à rua.
  const presas = c.largura < via.largura ? lotesSemAcesso({ ...sem, ruas: [...sem.ruas, nova] }) : []
  const r = comAVia({ ...sem, casas: semOs(sem.casas, presas) }, nova, estado)
  return { ...r, saiu: [...r.saiu, ...presas] }
}

/** Rua que virou viaduto ou rio não dá mais frente: quem dava só para ela sai. */
function semAcessoSaem(r) {
  const presas = lotesSemAcesso(r.estado)
  return presas.length ? { ...r, estado: { ...r.estado, casas: semOs(r.estado.casas, presas) }, saiu: [...r.saiu, ...presas.filter((c) => !r.nasceu.includes(c))], nasceu: r.nasceu.filter((c) => !presas.includes(c)) } : r
}

/** Os lotes cuja frente não encosta em nenhuma via do nível deles. */
export function lotesSemAcesso(estado, casas = estado.casas) {
  const niveis = new Map(estado.bairros.map((b) => [b.id, b.nivel || 0]))
  const terrenos = new Map()
  return casas.filter((c) => {
    const nivel = niveis.get(c[7]) || 0
    if (!terrenos.has(nivel)) terrenos.set(nivel, montarTerreno(estado, { casas: [], nivel }))
    const [, , D, C] = cantosDoLote(c)
    return !terrenos.get(nivel).segs.perto(caixaDosPontos([C, D], ACESSO)).some((s) => s.via && [0.25, 0.5, 0.75].some((t) => {
      const [x, y] = [C[0] + (D[0] - C[0]) * t, C[1] + (D[1] - C[1]) * t]
      return distanciaDoPonto(x, y, s) - s.r < ACESSO
    }))
  })
}
const distanciaDoPonto = (x, y, { a, b }) => longeDaVia({ p: [a, b], reta: true }, x, y)

// ---------------------------------------------------------------- escudo

/** O escudo é um contorno fechado; onde uma rua o cruza nasce um portão (ver `portoesDoEscudo`). */
export function porEscudo(estado, traco) {
  const p = curtos(enxugar(traco, 1.5))
  if (p.length > 2 && comprimento(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 8) p.pop()
  if (p.length < 3 || areaDoContorno(p) < 400) return semMudar(estado, 'O escudo precisa dar a volta. Contorne um lugar maior e termine perto de onde começou.')
  const muro = { id: estado.proximo, p, largura: 1.6, fechada: true }
  const saiu = lotesNaFaixa(estado, [...p, p[0]], 1.4)
  return { estado: { ...estado, proximo: estado.proximo + 1, casas: semOs(estado.casas, saiu), muralhas: [...estado.muralhas, muro] }, id: muro.id, saiu, nasceu: [], avisos: [] }
}

export function portoesDoEscudo(estado, muro) {
  const volta = [...muro.p, muro.p[0]]
  const portoes = []
  for (const rua of estado.ruas) {
    const l = linhaDaVia(rua)
    for (let i = 1; i < l.length; i += 1) for (let j = 1; j < volta.length; j += 1) {
      const c = cruzamentoDosTrechos(l[i - 1], l[i], volta[j - 1], volta[j])
      if (c && !portoes.some((v) => comprimento(v.x - c[0], v.y - c[1]) < 4)) portoes.push({ x: curto(c[0]), y: curto(c[1]), vao: rua.largura + 1, giro: curto(Math.atan2(volta[j][1] - volta[j - 1][1], volta[j][0] - volta[j - 1][0])) })
    }
  }
  return portoes
}

// ---------------------------------------------------------------- apagar, mudar, abrir

const semDono = ({ bairro: _bairro, ...rua }) => rua
/** Passarela com uma ponta nesta plataforma: sem ela, ficaria pendurada no ar. */
const apoiadaEm = (v, { nivel, contorno }) => Boolean(nivel && v.niveis) && [v.p[0], v.p[v.p.length - 1]].some(([x, y], i) => v.niveis[i] === nivel && dentroDoContorno(contorno, x, y))

export function apagarDeHoje(estado, { tipo, id }) {
  if (tipo === 'casa') {
    const casa = estado.casas.find((c) => c[0] === id)
    const { w, d } = ESPECIES[casa[4] - PRIMEIRA_ESPECIE]
    return { estado: { ...estado, casas: semOs(estado.casas, [casa]), bairros: estado.bairros.map((b) => (b.id === casa[7] ? { ...b, vazios: [...b.vazios, [casa[1], casa[2], casa[3], w, d]] } : b)) }, saiu: [casa], nasceu: [], avisos: [] }
  }
  if (tipo === 'bairro') {
    const saiu = estado.casas.filter((c) => c[7] === id)
    const bairro = estado.bairros.find((b) => b.id === id)
    const casas = semOs(estado.casas, saiu)
    // A rua que fica por causa do vizinho deixa de ser dele: vira rua da cidade.
    const ruas = semAsRuasDele({ ...estado, casas }, id)
    const comuns = ruas.some((r) => r.bairro === id) ? ruas.map((r) => (r.bairro === id ? semDono(r) : r)) : ruas
    const elevadas = estado.elevadas.filter((v) => v.bairro !== id && !apoiadaEm(v, bairro))
    return { estado: { ...estado, casas, bairros: estado.bairros.filter((b) => b !== bairro), ruas: comuns, elevadas: elevadas.length < estado.elevadas.length ? elevadas : estado.elevadas }, saiu, nasceu: [], avisos: [] }
  }
  const lista = { rua: 'ruas', elevada: 'elevadas', rio: 'aguas', muralha: 'muralhas' }[tipo]
  const coisa = estado[lista].find((v) => v.id === id)
  if (coisa.passeio) return semMudar(estado, 'Este é o passeio da plataforma: ele sai junto com ela.')
  const base = { ...estado, [lista]: estado[lista].filter((v) => v !== coisa) }
  const presas = tipo === 'rua' ? lotesSemAcesso(base) : []
  const sem = { ...base, casas: semOs(base.casas, presas) }
  if (tipo === 'muralha') return { estado: sem, saiu: presas, nasceu: [], avisos: [] }
  const { casas, proximo } = remendarLotes(sem, caixaDosPontos(linhaDaVia(coisa), coisa.largura / 2 + 2), null)
  return { estado: { ...sem, casas: [...sem.casas, ...casas], proximo }, saiu: presas, nasceu: casas, avisos: [] }
}

export function mudarDeHoje(estado, tipo, id, muda) {
  if (tipo === 'cidade') return Object.keys(muda).every((k) => estado[k] === muda[k]) ? semMudar(estado) : { estado: { ...estado, ...muda }, saiu: [], nasceu: [], avisos: [] }
  if (tipo === 'casa') {
    const casa = estado.casas.find((c) => c[0] === id)
    const marcas = (casa[8] & 1) | (muda.andar << 1)
    if (marcas === casa[8]) return semMudar(estado)
    return trocarCasa(estado, casa, marcas)
  }
  if (tipo === 'rua' || tipo === 'elevada' || tipo === 'rio') return mudarVia(estado, { rua: 'ruas', elevada: 'elevadas', rio: 'aguas' }[tipo], id, muda)
  if (tipo !== 'bairro') return semMudar(estado)
  const antes = estado.bairros.find((b) => b.id === id)
  if (muda.uso) return muda.uso === antes.uso ? semMudar(estado) : refazer(estado, { ...antes, uso: muda.uso, escolhas: { ...antes.escolhas, altura: USOS[estado.tema][muda.uso].altura } }, { outrasRuas: true })
  const [k] = Object.keys(muda)
  if (antes.escolhas[k] === muda[k]) return semMudar(estado)
  const novo = { ...antes, escolhas: { ...antes.escolhas, ...muda } }
  if (k === 'espaco') return refazer(estado, novo)
  const bairros = estado.bairros.map((b) => (b === antes ? novo : b))
  // Altura troca os andares de quem já está no lugar; verde e idade só mudam a pintura.
  if (k !== 'altura') return { estado: { ...estado, bairros }, saiu: [], nasceu: [], avisos: [] }
  const casas = estado.casas.map((c) => {
    if (c[7] !== id) return c
    const andares = andaresDoLote(c[4], c[5], muda.altura)
    return andares === c[6] ? c : [...c.slice(0, 6), andares, c[7], (c[8] & 1) | (Math.min(c[8] >> 1, Math.max(0, andares - 1)) << 1)]
  })
  return { estado: { ...estado, bairros, casas }, saiu: [], nasceu: [], avisos: [] }
}

function trocarCasa(estado, casa, marcas) {
  const nova = [...casa.slice(0, 8), marcas]
  return { estado: { ...estado, casas: estado.casas.map((c) => (c === casa ? nova : c)) }, saiu: [], nasceu: [], avisos: [] }
}

export const abreEste = (casa) => Boolean(ESPECIES[casa[4] - PRIMEIRA_ESPECIE].planta) && corpoQueAbre(casa) !== null
export function abrirDeHoje(estado, n, aberta = true) {
  const casa = estado.casas.find((c) => c[0] === n)
  if (!abreEste(casa)) return semMudar(estado, `${ESPECIES[casa[4] - PRIMEIRA_ESPECIE].nome}: não há cômodos para abrir aqui.`)
  return trocarCasa(estado, casa, (casa[8] & ~1) | (aberta ? 1 : 0))
}

// ---------------------------------------------------------------- o que está debaixo do clique

export function noPontoDeHoje(estado, x, y) {
  const niveis = new Map(estado.bairros.map((b) => [b.id, b.nivel || 0]))
  const naCasa = (alto) => estado.casas.find((c) => {
    if (Boolean(niveis.get(c[7])) !== alto) return false
    const { w, d } = ESPECIES[c[4] - PRIMEIRA_ESPECIE]
    const [dx, dy] = [x - c[1], y - c[2]]
    if (Math.abs(dx) + Math.abs(dy) > w + d) return false
    const [co, si] = [Math.cos(c[3]), Math.sin(c[3])]
    return Math.abs(dx * co + dy * si) < w / 2 && Math.abs(dy * co - dx * si) < d / 2
  })
  const naVia = (lista) => lista.find((v) => longeDaVia(v, x, y) < v.largura / 2)
  const alta = naCasa(true)
  if (alta) return { tipo: 'casa', id: alta[0] }
  const cima = naVia([...estado.elevadas].sort((a, b) => b.z - a.z))
  if (cima) return cima.passeio ? { tipo: 'bairro', id: cima.bairro } : { tipo: 'elevada', id: cima.id }
  const laje = estado.bairros.find((b) => b.nivel && dentroDoContorno(b.contorno, x, y))
  if (laje) return { tipo: 'bairro', id: laje.id }
  for (const m of estado.muralhas) if (longeDaVia({ p: [...m.p, m.p[0]], reta: true }, x, y) < m.largura / 2 + 0.6) return { tipo: 'muralha', id: m.id }
  const casa = naCasa(false)
  if (casa) return { tipo: 'casa', id: casa[0] }
  const rua = naVia([...estado.ruas].sort((a, b) => b.largura - a.largura))
  if (rua) return { tipo: 'rua', id: rua.id }
  const agua = estado.aguas.find((v) => (v.lago ? dentroDoContorno(v.p, x, y) : longeDaVia(v, x, y) < v.largura / 2))
  if (agua) return { tipo: 'rio', id: agua.id }
  const bairro = [...estado.bairros].reverse().find((b) => dentroDoContorno(b.contorno, x, y))
  return bairro ? { tipo: 'bairro', id: bairro.id } : null
}

export const GESTOS_DE_HOJE = {
  porBairro: porBairroDeHoje, porRua: porViaDeHoje, porMuralha: porEscudo, apagar: apagarDeHoje, abrirCasa: abrirDeHoje, sortearDeNovo: sortearDeNovoHoje, encherVazios: encherVaziosDeHoje, mudar: mudarDeHoje,
}
