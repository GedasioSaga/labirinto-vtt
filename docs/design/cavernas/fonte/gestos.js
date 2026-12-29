/**
 * OS GESTOS do mestre: cavar, encher, salão, túnel, níveis, abismo, líquido, ligação, luz e apagar. Puros: cada um recebe
 * o estado e devolve `{ estado, id, caixa, avisos }`, com `caixa` = os quadrados cujas células mudaram (ou `null`).
 * Nenhum sorteio depende de ordem: repetir a pincelada no mesmo lugar não cava mais.
 */
import {
  ABISMO, AGUA, CELULAS, CHAO, LAVA, NOME_DO_NIVEL, ROCHA, SECO,
  cadaCelula, caixaDasMudancas, liquidoEm, manchas, naLigacao, nivelEm,
} from './caverna.js'
import { alargar, caixaDosPontos, comprimento, curto, curva, dentroDoContorno, distanciaAoTrecho, entre, enxugar, mistura, ruido, sorte, tamanhoDaLinha } from './contas.js'

export const LARGURAS_DO_TUNEL = [1.5, 2.5, 4]
export const COLUNAS = { nenhuma: 0, poucas: 0.28, muitas: 0.9 }

/** O que cada ligação aceita. Medidas em quadrados; `desnivel` em andares. */
export const LIGACOES = {
  tabua: { nome: 'Tábua torta', min: 1, max: 6, largura: 0.9, desnivel: [0, 1] },
  madeira: { nome: 'Ponte de madeira', min: 1, max: 28, largura: 1.5, desnivel: [0, 1] },
  arco: { nome: 'Arco de pedra', min: 1, max: 24, largura: 2, desnivel: [0, 1] },
  escada: { nome: 'Escada', min: 1, max: 6, largura: 1.2, desnivel: [1, 3] },
  rampa: { nome: 'Rampa', min: 2, max: 10, largura: 2, desnivel: [1, 3] },
}

export const LUZES = {
  tocha: { nome: 'Tocha', raio: 7, forca: 1, cor: 'quente' },
  lampiao: { nome: 'Lampião', raio: 5, forca: 0.8, cor: 'quente' },
  cristal: { nome: 'Cristal', raio: 4.5, forca: 0.75, cor: 'fria' },
  facho: { nome: 'Facho de luz', raio: 2.2, forca: 0.85, cor: 'quente', giro: -2.1, comprimento: 13, poeira: true },
}

const nada = (estado, ...avisos) => ({ estado, id: null, caixa: null, avisos })

// -------------------------------------------------------------- o pincel

/** A beira viva: quanto o raio do pincel cresce ou encolhe neste lugar, de -1 a 1. */
const vivo = (x, y) => entre(ruido(x * 0.55 + 71, y * 0.55 + 9) * 1.5 + ruido(x * 1.5 + 7, y * 1.5 + 43) * 0.8, -1, 1)

/** Chama `f(q)` nas células que uma pincelada cobre. A beira nasce irregular, e sempre igual no mesmo lugar. */
function pincelar(estado, pontos, largura, f) {
  const raio = largura / 2
  const treme = Math.min(raio * 0.5, 0.95)
  const linha = pontos.length > 1 ? pontos : [pontos[0], pontos[0]]
  cadaTrecho(estado, linha, raio + treme, (q, x, y, d) => {
    if (d < 0.36 || d < raio - treme || (d < raio + treme && d < raio + treme * vivo(x, y))) f(q, x, y)
  })
  return alargar(caixaDosPontos(linha), raio + treme + 1)
}

/** Chama `f(q, x, y, distância)` trecho por trecho: num traço comprido, a caixa inteira seria quase toda à toa. */
function cadaTrecho(estado, linha, alcance, f) {
  for (let i = 1; i < linha.length; i += 1) {
    const [[ax, ay], [bx, by]] = [linha[i - 1], linha[i]]
    cadaCelula(estado, caixaDosPontos([linha[i - 1], linha[i]], alcance), (q, x, y) => f(q, x, y, distanciaAoTrecho(x, y, ax, ay, bx, by)))
  }
}

/** Malhas novas com o que `muda(q, nivel, liquido)` escreveu; o resto do estado se acerta com elas. */
function refazer(estado, muda) {
  const nivel = estado.nivel.slice()
  const liquido = estado.liquido.slice()
  const dentro = muda(nivel, liquido)
  const doNivel = caixaDasMudancas(estado, estado.nivel, nivel, dentro)
  const doLiquido = caixaDasMudancas(estado, estado.liquido, liquido, dentro)
  if (!doNivel && !doLiquido) return nada(estado)
  const caixa = !doNivel ? doLiquido : !doLiquido ? doNivel : [Math.min(doNivel[0], doLiquido[0]), Math.min(doNivel[1], doLiquido[1]), Math.max(doNivel[2], doLiquido[2]), Math.max(doNivel[3], doLiquido[3])]
  const novo = { ...estado, nivel: doNivel ? nivel : estado.nivel, liquido: doLiquido ? liquido : estado.liquido }
  return doNivel ? acertarOQueFicou(novo, caixa) : { estado: novo, id: null, caixa, avisos: [] }
}

/** Ponte que perdeu a ponta sai; luz e objeto que ficaram dentro da rocha ou por cima do buraco, também. */
function acertarOQueFicou(estado, caixa) {
  const ligacoes = estado.ligacoes.map((l) => revisarLigacao(estado, l)).filter(Boolean)
  const temChao = (o) => ![ROCHA, ABISMO].includes(nivelEm(estado, o.x, o.y))
  const luzes = estado.luzes.filter((l) => (l.tipo === 'facho' ? nivelEm(estado, l.x, l.y) !== ROCHA : temChao(l)))
  const objetos = estado.objetos.filter(temChao)
  const sairam = estado.ligacoes.length - ligacoes.length
  const avisos = sairam ? [`${sairam === 1 ? '1 ligação perdeu a ponta e saiu' : `${sairam} ligações perderam a ponta e saíram`}. Ctrl+Z traz de volta.`] : []
  const igual = (a, b) => (a.length === b.length && a.every((v, i) => v === b[i]) ? a : b)
  return {
    estado: { ...estado, ligacoes: igual(estado.ligacoes, ligacoes), luzes: igual(estado.luzes, luzes), objetos: igual(estado.objetos, objetos) },
    id: null, caixa, avisos,
  }
}

function revisarLigacao(estado, l) {
  const [na, nb] = [nivelEm(estado, ...l.a), nivelEm(estado, ...l.b)]
  if (na === l.na && nb === l.nb) return l
  const [min, max] = LIGACOES[l.tipo].desnivel
  const sobe = Math.abs(na - nb)
  if ([na, nb].some((n) => n === ROCHA || n === ABISMO) || sobe < min || sobe > max) return null
  return { ...l, na, nb }
}

/** Cava: rocha vira chão. O que já estava aberto fica como está. */
export function cavar(estado, pontos, largura = 3) {
  return refazer(estado, (nivel) => pincelar(estado, pontos, largura, (q) => { if (nivel[q] === ROCHA) nivel[q] = CHAO }))
}

/** Devolve a rocha. */
export function encher(estado, pontos, largura = 3) {
  return refazer(estado, (nivel, liquido) => pincelar(estado, pontos, largura, (q) => {
    nivel[q] = ROCHA
    liquido[q] = SECO
  }))
}

/** O traço que começou na rocha também cava; o que começou no chão fica no que já foi cavado. */
export const comecaNaRocha = (estado, pontos) => nivelEm(estado, ...pontos[0]) === ROCHA

/** Um andar de chão: fundo, chão, alto ou mais alto. */
export function porNivel(estado, pontos, largura, alvo, cavaTambem = comecaNaRocha(estado, pontos)) {
  const r = refazer(estado, (nivel) => pincelar(estado, pontos, largura, (q) => { if (cavaTambem || nivel[q] !== ROCHA) nivel[q] = alvo }))
  return r.caixa ? r : nada(estado, `Aqui já é ${NOME_DO_NIVEL[alvo]}.`)
}

export function porAbismo(estado, pontos, largura = 5, cavaTambem = comecaNaRocha(estado, pontos)) {
  const r = refazer(estado, (nivel, liquido) => pincelar(estado, pontos, largura, (q) => {
    if (!cavaTambem && nivel[q] === ROCHA) return
    nivel[q] = ABISMO
    liquido[q] = SECO
  }))
  return r.caixa ? r : nada(estado, 'Aqui já é o abismo.')
}

/** Água ou lava. No abismo ela aparece lá embaixo. */
export function porLiquido(estado, pontos, largura = 3, qual = AGUA, cavaTambem = comecaNaRocha(estado, pontos)) {
  const r = refazer(estado, (nivel, liquido) => pincelar(estado, pontos, largura, (q) => {
    if (nivel[q] === ROCHA) {
      if (!cavaTambem) return
      nivel[q] = CHAO
    }
    liquido[q] = qual
  }))
  return r.caixa ? r : nada(estado, qual === LAVA ? 'Aqui já tem lava.' : 'Aqui já tem água.')
}

// -------------------------------------------------------------- salão e túnel

/** O contorno vira um salão, com colunas e ilhas de rocha no meio. */
export function porSalao(estado, contorno, { colunas = 'poucas' } = {}) {
  const p = enxugar(contorno, 0.25)
  if (p.length < 3) return nada(estado, 'Contorne um lugar maior.')
  const caixa = alargar(caixaDosPontos(p), 1)
  if ((caixa[2] - caixa[0]) * (caixa[3] - caixa[1]) < 25) return nada(estado, 'Contorne um lugar maior.')
  const r = refazer(estado, (nivel) => {
    cadaCelula(estado, caixa, (q, x, y) => {
      const [u, v] = [x + ruido(x * 0.4 + 3, y * 0.4) * 1.7 + ruido(x * 1.2, y * 1.2 + 21) * 0.7, y + ruido(x * 0.4, y * 0.4 + 57) * 1.7 + ruido(x * 1.2 + 33, y * 1.2) * 0.7]
      if (nivel[q] === ROCHA && dentroDoContorno(p, u, v)) nivel[q] = CHAO
    })
    porColunas(estado, nivel, caixa, COLUNAS[colunas] ?? 0)
    return caixa
  })
  if (!r.caixa) return nada(estado, 'Aqui já está tudo cavado.')
  return avisarSolto(estado, r)
}

/** Uma candidata a cada 4 quadrados, sempre nos mesmos lugares; só nasce com volta inteira de chão em redor. */
function porColunas(estado, nivel, caixa, chance) {
  if (!chance) return
  const L = estado.largura * CELULAS
  const em = (x, y) => nivel[Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)]
  const passo = 4
  for (let j = Math.floor(caixa[1] / passo); j <= caixa[3] / passo; j += 1) {
    for (let i = Math.floor(caixa[0] / passo); i <= caixa[2] / passo; i += 1) {
      if (sorte(estado.grao, i, j, 61) > chance) continue
      const raio = 0.7 + sorte(estado.grao, i, j, 62) ** 1.6 * 1.7
      const [x, y] = [(i + 0.2 + sorte(estado.grao, i, j, 63) * 0.6) * passo, (j + 0.2 + sorte(estado.grao, i, j, 64) * 0.6) * passo]
      const folga = raio + 1.8
      if (x - folga < 0 || y - folga < 0 || x + folga > estado.largura || y + folga > estado.altura) continue
      let cabe = true
      for (let a = 0; a < 40 && cabe; a += 1) for (const d of [raio + 0.9, folga]) if (em(x + Math.cos(a * 0.157) * d, y + Math.sin(a * 0.157) * d) !== CHAO) cabe = false
      const coluna = []
      cadaCelula(estado, [x - raio * 1.4, y - raio * 1.4, x + raio * 1.4, y + raio * 1.4], (q, u, v) => {
        if (comprimento(u - x, v - y) > raio * (1 + vivo(u, v) * 0.35)) return
        // Só onde era rocha antes deste gesto: a coluna nunca nasce em cima do que ele já tinha aberto.
        if (estado.nivel[q] !== ROCHA) cabe = false
        coluna.push(q)
      })
      if (cabe) for (const q of coluna) nivel[q] = ROCHA
    }
  }
}

/** Um túnel com curva. A largura respira pelo caminho, sem nunca ficar menor que a pedida. */
export function porTunel(estado, pontos, largura = 2.5) {
  const enxuto = enxugar(pontos, 0.5)
  if (enxuto.length < 2 || tamanhoDaLinha(enxuto) < 1) return nada(estado, 'Puxe o túnel um pouco mais.')
  const linha = curva(enxuto, 0.6)
  const r = refazer(estado, (nivel) => {
    const alcance = largura * 0.7 + 0.2
    cadaTrecho(estado, linha, alcance, (q, x, y, d) => {
      if (nivel[q] !== ROCHA || d > alcance) return
      if (d < (largura / 2) * (1.12 + ruido(x * 0.3 + 90, y * 0.3) * 0.45) + vivo(x, y) * 0.12) nivel[q] = CHAO
    })
    return alargar(caixaDosPontos(linha), alcance + 1)
  })
  if (!r.caixa) return nada(estado, 'Aqui já está tudo cavado.')
  return avisarSolto(estado, r)
}

/** O que acabou de nascer encosta em alguma coisa que já existia? Solto, só avisa: pode ser um salão secreto. */
function avisarSolto(antes, r) {
  const { nivel, largura, altura } = r.estado
  const abertas = manchas(largura * CELULAS, altura * CELULAS, (q) => nivel[q] !== ROCHA)
  let haviaAlgo = false
  const novas = new Set()
  const velhas = new Set()
  for (let q = 0; q < nivel.length; q += 1) {
    if (nivel[q] === ROCHA) continue
    if (antes.nivel[q] === ROCHA) novas.add(abertas.dono[q])
    else {
      haviaAlgo = true
      velhas.add(abertas.dono[q])
    }
  }
  if (!haviaAlgo || [...novas].some((n) => velhas.has(n))) return r
  return { ...r, avisos: [...r.avisos, 'Não está ligado a nada. Puxe um túnel até ele.'] }
}

// -------------------------------------------------------------- ligações

const NA_BEIRA = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]

/** O chão firme mais perto da ponta, a até 2,5 quadrados: um lugar com o mesmo nível em volta e sem líquido. */
function acharPonta(estado, x, y) {
  let melhor = null
  cadaCelula(estado, [x - 2.5, y - 2.5, x + 2.5, y + 2.5], (_, u, v) => {
    const d = comprimento(u - x, v - y)
    if (d > 2.5 || (melhor && d >= melhor.d)) return
    const n = nivelEm(estado, u, v)
    if (n === ROCHA || n === ABISMO || !NA_BEIRA.every(([a, b]) => nivelEm(estado, u + a, v + b) === n && !liquidoEm(estado, u + a, v + b))) return
    melhor = { d, x: u, y: v, n }
  })
  return melhor
}

/** Confere uma ligação antes de pôr: devolve `{ ligacao }` ou `{ motivo }`. A tela usa a mesma conta na prévia. */
export function preverLigacao(estado, tipo, a, b, largura = LIGACOES[tipo].largura) {
  const regra = LIGACOES[tipo]
  const [pa, pb] = [acharPonta(estado, ...a), acharPonta(estado, ...b)]
  if (!pa || !pb) return { motivo: pa ? 'A outra ponta precisa de chão firme por perto.' : 'O começo precisa de chão firme por perto.' }
  const total = comprimento(pb.x - pa.x, pb.y - pa.y)
  if (total < regra.min) return { motivo: `${regra.nome}: puxe um pouco mais.` }
  if (total > regra.max) return { motivo: `${regra.nome} vai até ${regra.max} quadrados. Esta teria ${Math.round(total)}.` }
  const sobe = Math.abs(pa.n - pb.n)
  if (sobe < regra.desnivel[0]) return { motivo: `As duas pontas estão na mesma altura. ${regra.nome} liga alturas diferentes.` }
  if (sobe > regra.desnivel[1]) return { motivo: 'As pontas estão em alturas muito diferentes. Use escada ou rampa.' }
  const teto = Math.max(pa.n, pb.n)
  for (let t = 0.5; t < total - 0.5; t += 0.25) {
    const n = nivelEm(estado, mistura(pa.x, pb.x, t / total), mistura(pa.y, pb.y, t / total))
    if (n === ROCHA) return { motivo: 'Tem rocha no meio do caminho.' }
    if (n > teto) return { motivo: 'Tem um chão mais alto no meio do caminho.' }
  }
  return { ligacao: { tipo, a: [curto(pa.x), curto(pa.y)], b: [curto(pb.x), curto(pb.y)], na: pa.n, nb: pb.n, largura } }
}

export function porLigacao(estado, tipo, a, b, largura) {
  const { ligacao, motivo } = preverLigacao(estado, tipo, a, b, largura)
  if (motivo) return nada(estado, motivo)
  const id = estado.proximo
  return { estado: { ...estado, ligacoes: [...estado.ligacoes, { id, ...ligacao }], proximo: id + 1 }, id, caixa: null, avisos: [] }
}

// -------------------------------------------------------------- luz e objeto

export function porLuz(estado, tipo, x, y, escolhas = {}) {
  const n = nivelEm(estado, x, y)
  if (n === ROCHA) return nada(estado, `${LUZES[tipo].nome}: escolha um lugar já cavado.`)
  if (tipo !== 'facho' && n === ABISMO) return nada(estado, `${LUZES[tipo].nome}: aqui não há chão para apoiar.`)
  if (tipo !== 'facho' && liquidoEm(estado, x, y)) return nada(estado, `${LUZES[tipo].nome}: escolha um lugar seco.`)
  const { nome, ...padrao } = LUZES[tipo]
  const id = estado.proximo
  return { estado: { ...estado, luzes: [...estado.luzes, { id, tipo, x: curto(x), y: curto(y), ...padrao, ...escolhas }], proximo: id + 1 }, id, caixa: null, avisos: [] }
}

/** Muda um campo de uma luz ou de uma ligação. */
export function mudarCoisa(estado, tipo, id, muda) {
  const lista = LISTAS[tipo]
  return { estado: { ...estado, [lista]: estado[lista].map((v) => (v.id === id ? { ...v, ...muda } : v)) }, id, caixa: null, avisos: [] }
}

export const mudarAparencia = (estado, muda) => ({ estado: { ...estado, aparencia: { ...estado.aparencia, ...muda } }, id: null, caixa: null, avisos: [] })
/** Outras dobras, pedras e plantas. O que ele cavou e onde se pisa não mudam. */
export const sortearVisual = (estado, grao) => ({ estado: { ...estado, grao }, id: null, caixa: null, avisos: [] })

// -------------------------------------------------------------- achar e apagar

const LISTAS = { ligacao: 'ligacoes', luz: 'luzes', objeto: 'objetos' }

/** A coisa debaixo do cursor, da mais de cima para a mais de baixo. */
export function noPonto(estado, x, y) {
  const perto = (lista, alcance) => lista.filter((o) => comprimento(o.x - x, o.y - y) < alcance(o)).sort((a, b) => comprimento(a.x - x, a.y - y) - comprimento(b.x - x, b.y - y))[0]
  const luz = perto(estado.luzes, (l) => (l.tipo === 'facho' ? l.raio : 0.75))
  if (luz && luz.tipo !== 'facho') return { tipo: 'luz', id: luz.id }
  const objeto = perto(estado.objetos, () => 0.9)
  if (objeto) return { tipo: 'objeto', id: objeto.id }
  const ligacao = estado.ligacoes.findLast((l) => {
    const p = naLigacao(l, x, y)
    return p.t > -0.3 && p.t < p.total + 0.3 && Math.abs(p.lado) < l.largura / 2 + 0.25
  })
  if (ligacao) return { tipo: 'ligacao', id: ligacao.id }
  if (luz) return { tipo: 'luz', id: luz.id }
  return liquidoEm(estado, x, y) ? { tipo: 'liquido', id: 0, x, y } : null
}

export function apagar(estado, coisa) {
  if (coisa.tipo !== 'liquido') {
    const lista = LISTAS[coisa.tipo]
    if (!estado[lista].some((v) => v.id === coisa.id)) return nada(estado)
    return { estado: { ...estado, [lista]: estado[lista].filter((v) => v.id !== coisa.id) }, id: null, caixa: null, avisos: [] }
  }
  // A poça inteira seca: as células ligadas à que ele clicou, com o mesmo líquido.
  const L = estado.largura * CELULAS
  const qual = liquidoEm(estado, coisa.x, coisa.y)
  const { dono } = manchas(L, estado.altura * CELULAS, (q) => estado.liquido[q] === qual)
  const esta = dono[Math.floor(coisa.y * CELULAS) * L + Math.floor(coisa.x * CELULAS)]
  return refazer(estado, (_, liquido) => {
    for (let q = 0; q < liquido.length; q += 1) if (dono[q] === esta) liquido[q] = SECO
    return [0, 0, estado.largura, estado.altura]
  })
}
