/**
 * OS GESTOS DA CIDADE: rua, zona e casa. Cada função é um gesto inteiro do mestre: ou acontece, ou devolve a frase que
 * explica por que não. O robô de teste e a tela chamam as mesmas.
 */
import { caixaDosPontos, comprimento, curto, distanciaAoTrecho, dentroDoContorno, enxugar, medirLinha, pontoMaisPerto } from '../../cidades/fonte/contas.js'
import { Recusa } from './mesa.js'
import { VAGO, caixasDaLinha, caixasDaMudanca, cantosDaCasa, faixasCheias, linhaDaRua, naBeira, terrenoDaCasa } from './cidade.js'
import { alargar, giraEmVolta } from './indice.js'
import { FRENTES, PREDIOS, ZONAS, paletaPadrao, tipoDeRua, zonaDeLote } from './catalogo.js'
import { nomeDaCasa, telhadoDe, trocarTelhado, vestirCasa } from './vestir.js'

/** Até onde, dos lados da rua, uma mudança dela mexe em casa. */
export const EM_VOLTA_DA_RUA = 20
/** A que distância do meio-fio se pergunta se o pincel pegou aquele lado. */
const [LOTE_PERTO, LOTE_LONGE] = [1.6, 5]
/** Quanto a ponta de uma rua anda sozinha para encostar noutra. */
const GRUDA = 2.4
const RAIO_DO_LUGAR_ABERTO = 30
const MOTIVOS = { rua: 'há uma rua aqui', casa: 'há outra casa que você mexeu aqui', agua: 'é água', muro: 'a muralha passa aqui', obra: 'o cais passa aqui', praca: 'é uma praça', plantacao: 'é uma plantação', beira: 'o mapa acaba aqui', caminho: 'o caminho de outra casa passa aqui' }

/** Fecha o gesto: junta o que sobrou, refaz os lotes e guarda de onde a cidade continua crescendo. */
export function fazer(c, nome, foco, f) {
  // Gesto dentro de outro: quem fecha é o de fora.
  if (c.mesa.aberto) return { ok: true, valor: f() }
  const comecou = performance.now()
  const r = c.mesa.gesto(nome, () => {
    const valor = f()
    varrerZonas(c)
    return valor
  })
  for (const [id, gesto] of c.porAbrir) if (!gesto) c.porAbrir.set(id, c.mesa.feitos[c.mesa.feitos.length - 1])
  // O gesto pesado gasta o fôlego dele no próprio gesto: os lotes ficam para os quadros seguintes.
  c.atualizarLotes(Math.max(performance.now() + 1, comecou + c.folego))
  if (foco && r.ok) c.foco = foco
  return r
}

/** Um gesto só, feito aos pedaços: quem chama decide quando respirar. */
export function* fazerAosPoucos(c, nome, foco, passos) {
  c.mesa.abre(nome)
  yield* passos
  varrerZonas(c)
  c.mesa.fecha()
  yield
  yield* c.lotesAosPoucos()
  c.foco = foco
}

/** A zona sem contorno que não tem mais nenhum lado de rua nem casa deixa de existir. */
function varrerZonas(c) {
  const usadas = new Set()
  for (const r of c.mesa.t.ruas.values()) for (const lado of ['e', 'd']) for (const f of r.faixas[lado]) usadas.add(f[2])
  for (const casa of c.mesa.t.casas.values()) usadas.add(casa.zona)
  for (const z of [...c.mesa.t.zonas.values()]) if (!z.p && !usadas.has(z.id)) c.mesa.tira('zonas', z.id)
}

// ---------------------------------------------------------------- zonas

/** `jeito`: `{ tipo, estilo, cores, zona }`; com `zona` válida do mesmo tipo, é ela que cresce. Quem tem contorno cresce por ele. */
function zonaPara(c, jeito, perto) {
  const escolhida = jeito.zona && c.pega('zonas', jeito.zona)
  if (escolhida && escolhida.tipo === jeito.tipo && !escolhida.p) return escolhida
  const vizinha = perto && zonaEncostada(c, jeito, perto)
  if (vizinha) return vizinha
  return c.mesa.poe('zonas', novaZona(c, jeito))
}
/** A zona de uma casa posta à mão: dentro de um bairro, é a dele. */
function zonaDaCasa(c, jeito, [x, y]) {
  const dono = c.donoDoChao(x, y)
  return dono && !ZONAS[dono.tipo].vazia ? dono : zonaPara(c, jeito, [x, y])
}
/** O registro de uma zona nova. Ela nasce sem nome: quem dá nome é ele. */
export const novaZona = (c, jeito, resto = {}) => ({ tipo: jeito.tipo, nome: '', estilo: jeito.estilo, cores: jeito.cores || paletaPadrao(jeito.estilo), andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: c.mesa.semente * 1000 + c.mesa.proximo, gente: null, ...resto })

function zonaEncostada(c, { tipo, estilo }, [x, y]) {
  let melhor = null
  for (const o of c.casas.perto([x - 14, y - 14, x + 14, y + 14])) {
    const z = c.pega('zonas', o.casa.zona)
    const d = comprimento(o.casa.x - x, o.casa.y - y)
    if (z && !z.p && z.tipo === tipo && (!estilo || z.estilo === estilo) && d < 14 && (!melhor || d < melhor.d)) melhor = { d, z }
  }
  return melhor && melhor.z
}

/** O pedaço de faixa vira outro valor. `valor(antiga)` recebe `[t0, t1, zona, vez]` e devolve `[zona, vez]`. */
function pintarFaixa(faixas, t0, t1, valor) {
  const o = []
  for (const f of faixasCheias(faixas)) {
    const [a, b] = [Math.max(f[0], t0), Math.min(f[1], t1)]
    if (b - a <= 1e-6) {
      o.push(f)
      continue
    }
    if (a > f[0] + 1e-6) o.push([f[0], a, f[2], f[3]])
    o.push([a, b, ...valor(f)])
    if (b < f[1] - 1e-6) o.push([b, f[1], f[2], f[3]])
  }
  const juntas = []
  for (const f of o) {
    const u = juntas[juntas.length - 1]
    if (u && u[2] === f[2] && u[3] === f[3]) u[1] = f[1]
    else juntas.push([...f])
  }
  return juntas.filter((f) => f[2])
}

/** Pinta os lados de rua que a mancha pega: `dentro(x, y)`. Devolve quantos quadrados de beira mudaram. `so`: só nestas ruas. */
export function pintarLados(c, dentro, caixa, valor, so = null) {
  const ruas = so || new Set(c.ruas.perto(alargar(caixa, 9)).map((s) => s.id))
  let pintou = 0
  for (const id of ruas) {
    const rua = c.pega('ruas', id)
    const medida = medirLinha(linhaDaRua(rua))
    const n = Math.max(1, Math.ceil(medida.total))
    const faixas = { ...rua.faixas }
    for (const lado of ['e', 'd']) {
      let desde = -1
      for (let i = 0; i <= n; i += 1) {
        const pega = i < n && noLote(rua, medida, lado, ((i + 0.5) / n) * medida.total, dentro)
        if (pega && desde < 0) desde = i
        if (pega || desde < 0) continue
        faixas[lado] = pintarFaixa(faixas[lado], desde / n, i / n, valor)
        pintou += i - desde
        desde = -1
      }
    }
    if (faixas.e !== rua.faixas.e || faixas.d !== rua.faixas.d) c.mesa.troca('ruas', id, { faixas })
  }
  return pintou
}

function noLote(rua, medida, lado, s, dentro) {
  const [a, b] = [medida.em(Math.max(0, s - 0.5)), medida.em(Math.min(medida.total, s + 0.5))]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const sinal = lado === 'e' ? 1 : -1
  const [nx, ny] = [(-(b[1] - a[1]) / l) * sinal, ((b[0] - a[0]) / l) * sinal]
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  return [LOTE_PERTO, LOTE_LONGE].some((f) => dentro(x + nx * (rua.largura / 2 + f), y + ny * (rua.largura / 2 + f)))
}

/** As casas de um lugar saem (as que nasceram sozinhas) ou só mudam de bairro (as que ele mexeu). */
function trocarMoradores(c, dentro, caixa, zona) {
  for (const o of c.casas.perto(caixa)) {
    const casa = c.pega('casas', o.id)
    if (!casa || casa.trancada || !dentro(casa.x, casa.y)) continue
    if (casa.mao) {
      if (zona) c.mesa.troca('casas', casa.id, { zona: zona.id })
    } else if (!zona || casa.zona !== zona.id) c.mesa.tira('casas', casa.id)
  }
}

/** Uma mancha: `{ dentro(x, y), caixa, meio }`. */
export const manchaDoTraco = (linha, raio) => {
  const p = enxugar(linha, 0.3)
  return { linha: p, raio, caixa: caixaDosPontos(p, raio), meio: p[p.length - 1], comeco: p[0], dentro: (x, y) => p.some((b, i) => distanciaAoTrecho(x, y, p[Math.max(0, i - 1)][0], p[Math.max(0, i - 1)][1], b[0], b[1]) <= raio) }
}
export const manchaDoContorno = (p) => {
  const caixa = caixaDosPontos(p)
  return { caixa, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], comeco: p[0], dentro: (x, y) => x >= caixa[0] && x <= caixa[2] && y >= caixa[1] && y <= caixa[3] && dentroDoContorno(p, x, y), contorno: p }
}
/** O quarteirão deste ponto como mancha; onde a rua não fecha a volta, uma roda em volta do clique. */
export function manchaDoQuarteirao(c, x, y) {
  const q = c.quarteirao(x, y)
  if (!q) return null
  if (q.aberto) return { aberto: true, caixa: [x - RAIO_DO_LUGAR_ABERTO, y - RAIO_DO_LUGAR_ABERTO, x + RAIO_DO_LUGAR_ABERTO, y + RAIO_DO_LUGAR_ABERTO], meio: [x, y], comeco: [x, y], dentro: (u, v) => comprimento(u - x, v - y) < RAIO_DO_LUGAR_ABERTO }
  return { quarteirao: q, caixa: q.caixa, meio: [x, y], comeco: [x, y], dentro: q.tem }
}

export function pintarZona(c, mancha, jeito) {
  return fazer(c, `Pintar ${ZONAS[jeito.tipo].nome.toLowerCase()}`, mancha.meio, () => {
    const zona = zonaPara(c, jeito, mancha.comeco)
    const pintou = pintarLados(c, mancha.dentro, mancha.caixa, (f) => [zona.id, f[2] === zona.id ? f[3] : 0])
    if (!pintou) throw new Recusa('Zona nasce na beira da rua: puxe uma rua aqui primeiro.')
    trocarMoradores(c, mancha.dentro, mancha.caixa, zona)
    return zona.id
  })
}

export function apagarZona(c, mancha) {
  return fazer(c, 'Apagar zona', mancha.meio, () => {
    // Dentro de um bairro o pedaço fica vazio de propósito: sem isso ele se encheria de novo.
    const doBairro = (id) => id === VAGO || (id > 0 && Boolean(c.bairros.has(id) || c.donoDoChao(...mancha.comeco)))
    pintarLados(c, mancha.dentro, mancha.caixa, (f) => [doBairro(f[2]) ? VAGO : 0, 0])
    trocarMoradores(c, mancha.dentro, mancha.caixa, null)
  })
}

/** Outra semente só neste pedaço: as casas que ele mexeu ou trancou ficam, o resto nasce de novo em volta delas. */
export function refazerPedaco(c, mancha) {
  return fazer(c, 'Refazer o quarteirão', mancha.meio, () => {
    pintarLados(c, mancha.dentro, mancha.caixa, (f) => (f[2] > 0 ? [f[2], (f[3] || 0) + 1] : [f[2], f[3]]))
    let sairam = 0
    for (const o of c.casas.perto(mancha.caixa)) {
      const casa = c.pega('casas', o.id)
      if (!casa || casa.mao || casa.trancada || !mancha.dentro(casa.x, casa.y)) continue
      c.mesa.tira('casas', casa.id)
      sairam += 1
    }
    if (!sairam) throw new Recusa('Não há casa que nasceu sozinha neste pedaço para refazer.')
    return sairam
  })
}

const DE_ROUPA = ['estilo', 'cores', 'andares']
const DE_CHAO = ['tipo', 'tamanho', 'aperto', 'quintal', 'torto']
const DE_ENFEITE = ['verde']
/** Muda a ficha da zona. Cor e estilo vestem as casas no lugar; tipo, tamanho e aperto fazem nascer outras. */
export function mudarZona(c, id, partes, nome = 'Mudar a zona') {
  return fazer(c, nome, null, () => {
    const antes = c.pega('zonas', id)
    const novas = { ...partes }
    if (partes.estilo && !partes.cores) novas.cores = paletaPadrao(partes.estilo)
    if (partes.tipo && partes.tipo !== antes.tipo) {
      novas.andares = null
      novas.gente = null
    }
    const zona = c.mesa.troca('zonas', id, novas)
    const muda = (chaves) => chaves.some((k) => k in novas && JSON.stringify(novas[k]) !== JSON.stringify(antes[k]))
    const doChao = muda(DE_CHAO)
    if (!doChao && !muda(DE_ROUPA) && !muda(DE_ENFEITE)) return
    for (const casa of [...c.mesa.t.casas.values()]) {
      if (casa.zona !== id || casa.mao || casa.trancada) continue
      if (doChao) c.mesa.tira('casas', casa.id)
      else c.mesa.troca('casas', casa.id, vestirCasa(zona, casa))
    }
  })
}

export function apagarZonaInteira(c, id) {
  return fazer(c, 'Apagar a zona', null, () => {
    for (const r of [...c.mesa.t.ruas.values()]) {
      const limpa = (fs) => fs.filter((f) => f[2] !== id)
      if ([...r.faixas.e, ...r.faixas.d].some((f) => f[2] === id)) c.mesa.troca('ruas', r.id, { faixas: { e: limpa(r.faixas.e), d: limpa(r.faixas.d) } })
    }
    for (const casa of [...c.mesa.t.casas.values()]) if (casa.zona === id && !casa.mao && !casa.trancada) c.mesa.tira('casas', casa.id)
  })
}

// ---------------------------------------------------------------- ruas

/** A ponta que chegou perto de outra rua encosta nela. */
function grudar(c, [x, y], menos = 0) {
  let melhor = null
  for (const s of c.ruas.perto([x - 6, y - 6, x + 6, y + 6])) {
    if (s.id === menos) continue
    const { x: px, y: py, d } = pontoMaisPerto([s.a, s.b], x, y)
    // A ponta da rua vale mais que o meio dela: duas pontas juntas são uma rua só que continua.
    const linha = linhaDaRua(c.pega('ruas', s.id))
    const ponta = [linha[0], linha[linha.length - 1]].find((p) => comprimento(p[0] - x, p[1] - y) < GRUDA)
    const [p, dist] = ponta ? [ponta, 0] : [[px, py], d]
    if (dist <= GRUDA + s.r && (!melhor || dist < melhor.d)) melhor = { d: dist, p, id: s.id }
  }
  return melhor
}

/** `jeito`: `{ tipo, largura, chao, reta, travessia, nascem: jeito de zona ou null, lados: 'ed' | 'e' | 'd' }`. */
/** O traço à mão guarda só os pontos que fazem a curva: alça demais atrapalha quem vai puxar depois. */
const TOLERANCIA_DA_RUA = 0.9
export function porRua(c, traco, jeito) {
  const pontos = jeito.mao ? enxugar(traco, TOLERANCIA_DA_RUA) : traco
  const nome = 'Puxar a rua'
  return fazer(c, nome, pontos[pontos.length - 1], () => c.mesa.pega('ruas', criarRua(c, pontos, jeito).id).id)
}

function criarRua(c, pontos, jeito) {
  const { largura: L, altura: A } = c.mesa
  let p = pontos.map(([x, y]) => [Math.max(1, Math.min(L - 1, x)), Math.max(1, Math.min(A - 1, y))])
  const anel = p.length > 3 && String(p[0]) === String(p[p.length - 1])
  if (!anel) {
    for (const k of [0, p.length - 1]) {
      const g = grudar(c, p[k])
      if (g) p[k] = g.p
    }
  }
  p = p.map((v) => v.map(curto)).filter((v, i, t) => !i || comprimento(v[0] - t[i - 1][0], v[1] - t[i - 1][1]) > 0.4)
  if (p.length < 2 || medirLinha(p).total < 3) throw new Recusa('A rua ficou curta demais. Arraste um pouco mais longe.')
  const tipo = tipoDeRua(jeito.tipo)
  const faixas = { e: [], d: [] }
  if (jeito.nascem) {
    const zona = zonaPara(c, jeito.nascem, p[0])
    for (const lado of jeito.lados || 'ed') faixas[lado] = [[0, 1, zona.id, 0]]
  }
  const rua = c.mesa.poe('ruas', { p, tipo: tipo.id, largura: jeito.largura || tipo.largura, chao: jeito.chao || tipo.chao, reta: Boolean(jeito.reta), travessia: jeito.travessia || 'auto', faixas })
  c.acomodar(caixasDaLinha(linhaDaRua(rua), rua.largura / 2 + 3))
  return rua
}

/** Várias ruas num gesto só: a grade. */
export function porRuas(c, linhas, jeito, nome = 'Fazer a grade') {
  if (!linhas.length) return { ok: false, frase: 'A grade ficou pequena demais. Arraste mais longe.' }
  const [m] = linhas
  return fazer(c, nome, m[Math.floor(m.length / 2)], () => {
    let nascem = jeito.nascem
    return linhas.map((p) => {
      const rua = criarRua(c, p, { ...jeito, nascem })
      // As ruas da mesma grade são o mesmo bairro.
      if (nascem && rua.faixas.e.length) nascem = { ...nascem, zona: rua.faixas.e[0][2] }
      return rua.id
    })
  })
}

/** As linhas de uma grade dentro do retângulo `a`-`b`, com quarteirões deste tamanho. */
export function linhasDaGrade([ax, ay], [bx, by], [qx, qy]) {
  const [x0, x1, y0, y1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)]
  const [nx, ny] = [Math.max(1, Math.round((x1 - x0) / qx)), Math.max(1, Math.round((y1 - y0) / qy))]
  const o = []
  for (let i = 0; i <= nx; i += 1) o.push([[x0 + ((x1 - x0) * i) / nx, y0], [x0 + ((x1 - x0) * i) / nx, y1]])
  for (let j = 0; j <= ny; j += 1) o.push([[x0, y0 + ((y1 - y0) * j) / ny], [x1, y0 + ((y1 - y0) * j) / ny]])
  return o.filter(([a, b]) => comprimento(b[0] - a[0], b[1] - a[1]) > 6)
}
export function anelDaRua([x, y], r) {
  const n = Math.max(6, Math.min(16, Math.round(r / 3)))
  const p = Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * Math.PI * 2) * r, y + Math.sin((k / n) * Math.PI * 2) * r].map(curto))
  return [...p, p[0]]
}

/** A rua que ele mexe deixa de ser do bairro que a abriu: refazer o bairro não a leva mais. */
const DELE = { da: 0 }
export function trocarARua(c, rua, partes) {
  const nova = c.mesa.troca('ruas', rua.id, partes)
  const folga = Math.max(rua.largura, nova.largura) / 2 + EM_VOLTA_DA_RUA
  c.acomodar(rua.p === nova.p ? caixasDaLinha(linhaDaRua(nova), folga) : [...caixasDaMudanca(linhaDaRua(rua), linhaDaRua(nova), folga)])
  return nova
}

/** Largura, chão, reta ou curva, ponte. */
export const mudarRua = (c, id, partes, nome = 'Mudar a rua') => fazer(c, nome, null, () => trocarARua(c, c.pega('ruas', id), { ...partes, ...DELE }).id)
/** O nome da rua, de uma obra, de uma praça: só a ficha muda. */
export const darNome = (c, tabela, id, nome) => fazer(c, 'Dar nome', null, () => c.mesa.troca(tabela, id, { nome }).id)

export function moverPontoDaRua(c, id, k, [x, y]) {
  return fazer(c, 'Puxar a rua', [x, y], () => {
    const rua = c.pega('ruas', id)
    const n = rua.p.length
    const anel = String(rua.p[0]) === String(rua.p[n - 1])
    const g = !anel && (k === 0 || k === n - 1) ? grudar(c, [x, y], id) : null
    const alvo = (g ? g.p : [x, y]).map(curto)
    const p = rua.p.map((v, i) => (i === k || (anel && k % (n - 1) === 0 && i % (n - 1) === 0) ? alvo : v))
    if (medirLinha(p).total < 3) throw new Recusa('A rua ficou curta demais.')
    return trocarARua(c, rua, { p, ...DELE }).id
  })
}

export function porPontoNaRua(c, id, [x, y]) {
  return fazer(c, 'Pôr um ponto na rua', null, () => {
    const rua = c.pega('ruas', id)
    const { k, p } = cortarOsPontos(rua, x, y)
    return c.mesa.troca('ruas', id, { p: [...rua.p.slice(0, k), p, ...rua.p.slice(k)], ...DELE }) && k
  })
}
export function tirarPontoDaRua(c, id, k) {
  return fazer(c, 'Tirar um ponto da rua', null, () => {
    const rua = c.pega('ruas', id)
    if (rua.p.length < 3) throw new Recusa('Uma rua precisa de dois pontos. Para tirar tudo, apague a rua.')
    return trocarARua(c, rua, { p: rua.p.filter((_, i) => i !== k), ...DELE }).id
  })
}

/** Entre que pontos do mestre cai este lugar da linha, e em que fração do comprimento. */
function cortarOsPontos(rua, x, y) {
  const linha = linhaDaRua(rua)
  const { total } = medirLinha(linha)
  const em = (px, py) => {
    let [melhor, ate, onde] = [Infinity, 0, 0]
    for (let i = 1; i < linha.length; i += 1) {
      const l = comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
      const q = pontoMaisPerto([linha[i - 1], linha[i]], px, py)
      if (q.d < melhor) [melhor, onde] = [q.d, ate + comprimento(q.x - linha[i - 1][0], q.y - linha[i - 1][1])]
      ate += l
    }
    return onde
  }
  const s = em(x, y)
  const p = medirLinha(linha).em(s).map(curto)
  let k = 1
  while (k < rua.p.length - 1 && em(...rua.p[k]) < s) k += 1
  return { k, p, t: s / total }
}

const doPedaco = (faixas, t0, t1) => faixas.filter((f) => f[1] > t0 + 1e-6 && f[0] < t1 - 1e-6).map((f) => [Math.max(0, (f[0] - t0) / (t1 - t0)), Math.min(1, (f[1] - t0) / (t1 - t0)), f[2], f[3]])

/** Corta a rua num ponto. Devolve as duas metades. */
export function partir(c, rua, x, y) {
  const { k, p, t } = cortarOsPontos(rua, x, y)
  if (t < 0.02 || t > 0.98) return [rua, null]
  const metade = (t0, t1) => ({ e: doPedaco(rua.faixas.e, t0, t1), d: doPedaco(rua.faixas.d, t0, t1) })
  const segunda = c.mesa.poe('ruas', { ...rua, id: 0, p: [p, ...rua.p.slice(k)], faixas: metade(t, 1) })
  const primeira = c.mesa.troca('ruas', rua.id, { p: [...rua.p.slice(0, k), p], faixas: metade(0, t) })
  for (const id of [...(c.casasDaRua.get(rua.id) || [])]) {
    const casa = c.pega('casas', id)
    const fica = casa.t <= t
    c.mesa.troca('casas', id, { rua: fica ? primeira.id : segunda.id, t: fica ? casa.t / t : (casa.t - t) / (1 - t) })
  }
  return [primeira, segunda]
}

export function dividirRua(c, id, [x, y]) {
  return fazer(c, 'Dividir a rua', null, () => {
    const [a, b] = partir(c, c.pega('ruas', id), x, y)
    if (!b) throw new Recusa('Clique mais para o meio da rua para dividir.')
    for (const r of [a, b]) c.mesa.troca('ruas', r.id, DELE)
    c.acomodar([...caixasDaLinha(linhaDaRua(a), EM_VOLTA_DA_RUA), ...caixasDaLinha(linhaDaRua(b), EM_VOLTA_DA_RUA)])
    return [a.id, b.id]
  })
}

/** Junta duas ruas pelas pontas mais próximas. A primeira dá a largura e o chão. */
export function juntarRuas(c, idA, idB) {
  return fazer(c, 'Juntar as ruas', null, () => {
    const [a, b] = [c.pega('ruas', idA), c.pega('ruas', idB)]
    const pontas = [[a.p[a.p.length - 1], b.p[0], false, false], [a.p[a.p.length - 1], b.p[b.p.length - 1], false, true], [a.p[0], b.p[0], true, false], [a.p[0], b.p[b.p.length - 1], true, true]].map((v) => [comprimento(v[0][0] - v[1][0], v[0][1] - v[1][1]), ...v]).sort((u, v) => u[0] - v[0])
    const [longe, , , viraA, viraB] = pontas[0]
    if (longe > 12) throw new Recusa('As pontas destas ruas estão longe uma da outra. Puxe uma até a outra antes de juntar.')
    const virar = (r, sim) => (sim ? { ...r, p: [...r.p].reverse(), faixas: { e: r.faixas.d.map(([t0, t1, z, v]) => [1 - t1, 1 - t0, z, v]).reverse(), d: r.faixas.e.map(([t0, t1, z, v]) => [1 - t1, 1 - t0, z, v]).reverse() } } : r)
    const [A, B] = [virar(a, viraA), virar(b, viraB)]
    const [la, lb] = [medirLinha(linhaDaRua(A)).total, medirLinha(linhaDaRua(B)).total + longe]
    const corte = la / (la + lb)
    const mistura = (lado) => [...A.faixas[lado].map(([t0, t1, z, v]) => [t0 * corte, t1 * corte, z, v]), ...B.faixas[lado].map(([t0, t1, z, v]) => [corte + t0 * (1 - corte), corte + t1 * (1 - corte), z, v])]
    const p = [...A.p, ...B.p.slice(longe < 0.5 ? 1 : 0)]
    const casas = [...(c.casasDaRua.get(idA) || []), ...(c.casasDaRua.get(idB) || [])]
    c.mesa.tira('ruas', idB)
    const nova = c.mesa.troca('ruas', idA, { p, faixas: { e: mistura('e'), d: mistura('d') }, ...DELE })
    for (const id of casas) c.mesa.troca('casas', id, c.enderecoNaRua(idA, c.pega('casas', id).x, c.pega('casas', id).y))
    c.acomodar([...caixasDaLinha(linhaDaRua(a), EM_VOLTA_DA_RUA), ...caixasDaLinha(linhaDaRua(b), EM_VOLTA_DA_RUA), ...caixasDaLinha(linhaDaRua(nova), EM_VOLTA_DA_RUA)])
    return idA
  })
}

export function apagarRua(c, id) {
  return fazer(c, 'Apagar a rua', null, () => tirarRua(c, c.pega('ruas', id)))
}
export function tirarRua(c, rua) {
  c.mesa.tira('ruas', rua.id)
  c.acomodar(caixasDaLinha(linhaDaRua(rua), rua.largura / 2 + EM_VOLTA_DA_RUA))
}

/** Apaga só o trecho entre dois pontos da mesma rua. */
export function apagarTrecho(c, id, a, b) {
  return fazer(c, 'Apagar um trecho da rua', null, () => {
    const rua = c.pega('ruas', id)
    const [ta, tb] = [cortarOsPontos(rua, ...a).t, cortarOsPontos(rua, ...b).t]
    if (Math.abs(ta - tb) < 0.01) throw new Recusa('Arraste ao longo da rua para apagar um trecho dela.')
    const [de, ate] = ta < tb ? [a, b] : [b, a]
    const [antes, resto] = Math.min(ta, tb) < 0.02 ? [null, rua] : partir(c, rua, ...de)
    const [meio] = Math.max(ta, tb) > 0.98 || !resto ? [resto || antes] : partir(c, resto, ...ate)
    tirarRua(c, c.pega('ruas', meio.id))
  })
}

// ---------------------------------------------------------------- casas

/** Encosta uma casa na rua mais perto, de frente para ela; longe de rua, fica onde está. */
export function encaixe(c, x, y, w, d, giro = 0, alcance = 13) {
  let melhor = null
  for (const s of c.ruas.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
    const m = distanciaAoTrecho(x, y, s.a[0], s.a[1], s.b[0], s.b[1]) - s.r
    if (m < alcance && (!melhor || m < melhor.m)) melhor = { m, id: s.id }
  }
  if (!melhor) return { x, y, giro, rua: 0 }
  const rua = c.pega('ruas', melhor.id)
  const linha = linhaDaRua(rua)
  const { lado, t } = c.enderecoNaRua(rua.id, x, y)
  const medida = medirLinha(linha)
  return { ...naBeira(medida, rua, lado, t * medida.total, w, d, 0.7), rua: rua.id }
}

/** Por que uma casa não cabe aqui, em palavras; `null` se cabe. As que nasceram sozinhas cedem o lugar. */
export function porQueNaoCabe(c, casa) {
  const motivo = c.oQueSegura(terrenoDaCasa({ ...casa, q: 0 }), { casa: casa.id || 0, porCima: true, naAreia: true })
  return motivo && (MOTIVOS[motivo] || 'está ocupado')
}

export function assentar(c, casa) {
  const motivo = porQueNaoCabe(c, casa)
  if (motivo) throw new Recusa(`Não cabe: ${motivo}.`)
  const q = [casa.q, casa.q / 2, 0].find((v) => !c.oQueSegura(terrenoDaCasa({ ...casa, q: v }), { casa: casa.id || 0, porCima: true, naAreia: true, respeita: v > 0 }))
  return c.porCasaAqui({ ...casa, x: curto(casa.x), y: curto(casa.y), giro: Math.round(casa.giro * 10000) / 10000, q: q || 0, mao: true })
}

function soltaDaTranca(casa) {
  if (casa.trancada) throw new Recusa(`${nomeDaCasa(casa)} está trancada. Destranque na ficha para mexer.`, { tabela: 'casas', id: casa.id })
}

export function porPredio(c, idDoPredio, { x, y, giro }, jeito) {
  const predio = PREDIOS.find((p) => p.id === idDoPredio)
  return fazer(c, `Pôr ${predio.nome.toLowerCase()}`, [x, y], () => {
    const { w, d, uso, andares, telhado } = predio.casa
    const loja = jeito.loja === undefined ? predio.casa.loja : jeito.loja
    const zona = zonaDaCasa(c, { tipo: uso, estilo: predio.casa.estilo || jeito.estilo, cores: predio.casa.estilo ? null : jeito.cores }, [x, y])
    const semente = 1 + Math.floor(((c.mesa.proximo * 0.6180339887) % 1) * 1e8)
    const estilo = predio.casa.estilo || jeito.estilo
    const roupa = vestirCasa({ ...zona, tipo: uso, estilo, cores: jeito.cores && !predio.casa.estilo ? jeito.cores : zona.cores }, { w, d, semente, andares, telhado: estilo === 'medieval' || estilo === 'imperio' ? telhado : undefined })
    return assentar(c, { id: 0, rua: 0, lado: 'e', t: 0, x, y, giro, w, d, q: 0, zona: zona.id, uso, semente, mao: true, trancada: false, aberta: false, ...roupa, ...(loja === undefined ? null : { loja }) }).id
  })
}

/** Onde a casa ficou agora: quem entra num bairro passa a ser dele. */
function zonaDoLugar(c, casa, { x, y }) {
  const dono = c.donoDoChao(x, y)
  if (dono && !ZONAS[dono.tipo].vazia) return dono.id
  return c.bairros.has(casa.zona) ? zonaPara(c, { tipo: casa.uso, estilo: c.pega('zonas', casa.zona).estilo }, [x, y]).id : casa.zona
}

export function moverCasa(c, id, lugar) {
  return fazer(c, 'Mover a casa', [lugar.x, lugar.y], () => {
    const casa = c.pega('casas', id)
    soltaDaTranca(casa)
    return assentar(c, { ...casa, ...lugar, zona: zonaDoLugar(c, casa, lugar) }).id
  })
}
export const girarCasa = (c, id, giro) => moverCasa(c, id, { x: c.pega('casas', id).x, y: c.pega('casas', id).y, giro })

/** Outra medida, outro uso, mais andares: o que não muda o lugar só vai para a ficha; o que muda precisa caber. */
export function mudarCasa(c, id, partes, nome = 'Mudar a casa') {
  return fazer(c, nome, null, () => {
    const casa = c.pega('casas', id)
    if (!('trancada' in partes) && !('aberta' in partes)) soltaDaTranca(casa)
    // Trancar é mexer: destrancada depois, ela continua sendo dele.
    if ('trancada' in partes) return c.mesa.troca('casas', id, { ...partes, mao: true }).id
    if ('aberta' in partes) return c.mesa.troca('casas', id, partes).id
    const nova = { ...casa, ...partes, mao: true }
    if (partes.telhado) nova.telhado = trocarTelhado(casa, partes.telhado)
    if (partes.uso && partes.uso !== casa.uso) nova.zona = zonaDaCasa(c, { tipo: partes.uso, estilo: c.pega('zonas', casa.zona).estilo }, [casa.x, casa.y]).id
    if ((partes.w && partes.w !== casa.w) || (partes.d && partes.d !== casa.d)) {
      // A frente continua no lugar: o que cresce, cresce para o fundo.
      const cresce = (nova.d - casa.d) / 2
      const mudada = { ...nova, x: casa.x + Math.sin(casa.giro) * cresce, y: casa.y - Math.cos(casa.giro) * cresce, telhado: telhadoDe(nova.telhado.forma, { ...nova.telhado, w: nova.w, d: nova.d }) }
      return assentar(c, partes.x === undefined ? mudada : { ...mudada, x: partes.x, y: partes.y }).id
    }
    return c.mesa.troca('casas', id, { ...nova }).id
  })
}

/** A próxima medida de casa que tem planta por dentro. */
export function outraMedida({ w, d }, passo) {
  const lista = [...FRENTES].sort((a, b) => a[0] * a[1] - b[0] * b[1] || a[0] - b[0])
  const k = lista.findIndex(([a, b]) => a === w && b === d)
  const [nw, nd] = lista[Math.max(0, Math.min(lista.length - 1, k + passo))]
  return { w: nw, d: nd }
}

function tirarCasa(c, casa) {
  c.mesa.tira('casas', casa.id)
  const rua = c.pega('ruas', casa.rua)
  if (!rua || casa.caminho) return
  // O lote fica vazio de propósito: nada nasce ali até ele pintar de novo.
  const meia = (casa.w / 2 + 0.6) / medirLinha(linhaDaRua(rua)).total
  c.mesa.troca('ruas', rua.id, { faixas: { ...rua.faixas, [casa.lado]: pintarFaixa(rua.faixas[casa.lado], casa.t - meia, casa.t + meia, (f) => (f[2] > 0 ? [VAGO, 0] : [f[2], f[3]])) } })
}
export function apagarCasa(c, id) {
  return fazer(c, 'Apagar a casa', null, () => {
    const casa = c.pega('casas', id)
    soltaDaTranca(casa)
    tirarCasa(c, casa)
  })
}

// ---------------------------------------------------------------- vários de uma vez

const COM_PONTOS = ['aguas', 'ruas', 'obras', 'muros', 'areas']
const semAsTrancadas = (c, selecao) => selecao.map((s) => ({ ...s, r: c.pega(s.tabela, s.id) })).filter((s) => s.r && !s.r.trancada)

/** Leva a seleção inteira: `leva([x, y])` é o novo lugar de um ponto e `vira` o giro a mais. */
export function levarVarios(c, selecao, leva, vira, nome) {
  return fazer(c, nome, null, () => {
    const itens = semAsTrancadas(c, selecao)
    if (!itens.length) throw new Recusa('O que está selecionado está trancado. Destranque na ficha para mexer.')
    const casas = itens.filter((s) => s.tabela === 'casas')
    for (const s of casas) c.mesa.tira('casas', s.id)
    const caixas = []
    for (const { tabela, id, r } of itens) {
      if (!COM_PONTOS.includes(tabela)) continue
      const novo = c.mesa.troca(tabela, id, { p: r.p.map((v) => leva(v).map(curto)), ...(tabela === 'ruas' ? DELE : null) })
      for (const o of [r, novo]) caixas.push(...caixasDaLinha(tabela === 'ruas' || tabela === 'obras' ? linhaDaRua(o) : [...o.p, o.p[0]], (o.largura || o.raio || 2) / 2 + EM_VOLTA_DA_RUA))
      if (tabela === 'aguas' || tabela === 'areas') caixas.push(caixaDosPontos(novo.p, 2))
    }
    for (const { r } of casas) {
      const [x, y] = leva([r.x, r.y])
      const nova = { ...r, x: curto(x), y: curto(y), giro: r.giro + vira, mao: true }
      if (porQueNaoCabe(c, nova)) c.darUmPasso(nova)
      else assentar(c, nova)
    }
    for (const { tabela, id, r } of itens) {
      if (tabela !== 'plantas') continue
      const [x, y] = leva([r.x, r.y])
      c.mesa.troca('plantas', id, { x: curto(x), y: curto(y), giro: r.giro + vira, mao: true })
    }
    if (caixas.length) c.acomodar(caixas)
    return itens.length
  })
}
export const moverVarios = (c, selecao, dx, dy) => levarVarios(c, selecao, ([x, y]) => [x + dx, y + dy], 0, selecao.length > 1 ? 'Mover a seleção' : 'Mover')
export const girarVarios = (c, selecao, meio, giro) => levarVarios(c, selecao, (p) => giraEmVolta(p, meio, giro), giro, 'Girar a seleção')

export function apagarVarios(c, selecao) {
  return fazer(c, selecao.length > 1 ? 'Apagar a seleção' : 'Apagar', null, () => {
    const itens = semAsTrancadas(c, selecao)
    if (!itens.length) throw new Recusa('O que está selecionado está trancado. Destranque na ficha para apagar.')
    for (const s of itens) if (s.tabela === 'casas') tirarCasa(c, s.r)
    const caixas = []
    for (const { tabela, id, r } of itens) {
      if (tabela === 'casas') continue
      if (tabela === 'ruas') tirarRua(c, r)
      else c.mesa.tira(tabela, id)
      if (tabela === 'aguas') caixas.push(caixaDosPontos(r.p, (r.raio || 0) + 8))
    }
    if (caixas.length) c.acomodar(caixas)
    return itens.length
  })
}

/** Os registros copiados, com o meio deles: para colar em outro lugar. */
export function copiar(c, selecao) {
  const itens = selecao.map((s) => ({ tabela: s.tabela, r: c.pega(s.tabela, s.id) })).filter((s) => s.r)
  const caixa = caixaDosPontos(itens.flatMap(({ tabela, r }) => (tabela === 'casas' ? cantosDaCasa(r) : r.p || [[r.x, r.y]])))
  return { itens, meio: [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2], caixa, zonas: [...new Set(itens.map((s) => s.r.zona).filter(Boolean))].map((id) => c.pega('zonas', id)) }
}

export function colar(c, { itens, meio, zonas }, [x, y]) {
  return fazer(c, 'Colar', [x, y], () => {
    const leva = ([u, v]) => [curto(u + x - meio[0]), curto(v + y - meio[1])]
    const daZona = new Map(zonas.map((z) => [z.id, (c.pega('zonas', z.id) || c.mesa.poe('zonas', { ...z, id: 0, p: undefined })).id]))
    const nova = (id) => daZona.get(id) || (c.pega('zonas', id) ? id : 0)
    const postos = []
    const caixas = []
    for (const { tabela, r } of itens) {
      if (!COM_PONTOS.includes(tabela)) continue
      const faixas = r.faixas && { e: r.faixas.e.map((f) => [f[0], f[1], f[2] > 0 ? nova(f[2]) : f[2], f[3]]).filter((f) => f[2]), d: r.faixas.d.map((f) => [f[0], f[1], f[2] > 0 ? nova(f[2]) : f[2], f[3]]).filter((f) => f[2]) }
      const posto = c.mesa.poe(tabela, { ...r, id: 0, p: r.p.map(leva), ...(faixas ? { faixas, ...DELE } : null), ...(r.ordem ? { ordem: c.mesa.proximo } : null) })
      caixas.push(...caixasDaLinha(tabela === 'ruas' || tabela === 'obras' ? linhaDaRua(posto) : [...posto.p, posto.p[0]], (posto.largura || 2) / 2 + 3))
      postos.push({ tabela, id: posto.id })
    }
    if (caixas.length) c.acomodar(caixas)
    for (const { tabela, r } of itens) {
      if (tabela === 'plantas') {
        const [u, v] = leva([r.x, r.y])
        postos.push({ tabela, id: c.mesa.poe('plantas', { ...r, id: 0, x: u, y: v, mao: true }).id })
      } else if (tabela === 'casas') {
        const [u, v] = leva([r.x, r.y])
        const casa = { ...r, id: 0, x: u, y: v, zona: nova(r.zona), mao: true, trancada: false, pessoas: undefined }
        if (!porQueNaoCabe(c, casa)) postos.push({ tabela, id: assentar(c, casa).id })
      }
    }
    if (!postos.length) throw new Recusa('Não cabe nada do que você copiou aqui. Tente um lugar mais vazio.')
    return postos
  })
}

// ---------------------------------------------------------------- crescer sozinha

/** Até `quantas` casas nascem nos lotes à espera, e só até a hora `ate` do relógio. Devolve as que nasceram. */
export function crescer(c, quantas, caixa = null, ate = Infinity) {
  const nascidas = []
  for (const lote of c.vagas(caixa)) {
    if (nascidas.length >= quantas || performance.now() > ate) break
    const vale = c.aindaVale(lote)
    if (!vale) continue
    const { valor } = c.mesa.gesto('nascer', () => c.nascer(vale), { junta: c.causa.get(vale.faixa) || { mudou: [] } })
    if (valor) nascidas.push(valor)
  }
  return nascidas
}

export { zonaDeLote }
