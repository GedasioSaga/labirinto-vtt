/**
 * O PLANO DA CAPITAL: ruas, quadras, muros, canal e o caminho do aqueduto, antes de qualquer casa. Tudo nasce em
 * coordenadas do eixo cerimonial: `v` desce do palácio ao portão e `u` abre para os lados, por isso portões e avenida
 * ficam alinhados por construção. Puro e com semente.
 *
 * Duas plantas: `plantaEmGrade` (o Clássico, um pouco inclinado; o Oriental, reto, com o palácio ao norte) e
 * `plantaEmRoda` (o do Deserto, anéis em volta do palácio). As duas devolvem a mesma forma.
 */
import { comprimento, curto, entre, sorte } from '../contas.js'
import { CHAO_DAS_RUAS } from './estilos.js'

const VOLTA = Math.PI * 2
export const LARGURA_DA_AVENIDA = 11
const [RUA, RUA_MAIOR, AVENIDA_MENOR, DIAGONAL] = [4, 6, 9, 7]
/** O muro corre numa faixa só dele: a rua de dentro, o muro no meio e a rua de fora. */
const FAIXA = 11
const NO_MEIO = FAIXA / 2
/** O canal: metade da água e a distância do eixo dele até o meio da rua de cada margem. */
export const MEIO_CANAL = 5
const ATE_O_CAIS = 9
/** Meia largura da quadra do palácio e o fundo dela, até o meio da rua. */
const [QUADRA, FUNDO_DA_QUADRA] = [51.5, 103]
/** O palácio dentro da quadra: o meio e o tamanho; os muros dele a 46 do meio. */
export const PALACIO = { w: 84, d: 80 }
const [MEIO_DO_PALACIO, MURO_DO_PALACIO] = [48.5, 46]
/** Quanto do contorno do bairro entra na rua: a casa precisa da rua do lado de dentro dele. */
const NA_RUA = 1.9
const LADO_MAIOR = 520

export function planoDaCapital(semente, E, porte = null) {
  return E.estilo === 'deserto' ? plantaEmRoda(semente, E, porte) : plantaEmGrade(semente, E, porte)
}

/** Quantos módulos cabem em `base` vezes o tamanho pedido, e quanto cada um estica para o total sair certo. */
function modulos(base, tamanho) {
  const n = Math.max(3, Math.floor((base * tamanho) / 100 + 0.3))
  return [n, (base * tamanho) / 100 / n]
}

/** Do ponto para o rumo, até sair do mapa. */
function ateABeira([x, y], [dx, dy], largura, altura) {
  let t = 0
  while (t < 2000 && x + dx * t > 0.4 && y + dy * t > 0.4 && x + dx * t < largura - 0.4 && y + dy * t < altura - 0.4) t += 0.5
  return [curto(x + dx * (t - 0.5)), curto(y + dy * (t - 0.5))]
}

function plantaEmGrade(semente, E, porte) {
  const q = (k) => sorte(semente, 401, k)
  const oriental = E.estilo === 'oriental'
  const [colunas, estica] = porte ? [porte.colunas, porte.estica] : modulos(oriental ? 3.4 : 4, E.tamanho)
  const [linhas, esticaV] = porte ? [porte.linhas, porte.estica] : modulos(4, E.tamanho)
  const [baseU, baseV] = oriental ? [55, 43] : [46, 46]
  // As duas metades são iguais; de uma fila para a outra a quadra muda um pouco.
  const modulo = (base, k, quanto) => curto(base * Math.max(0.94, quanto) * (1 + (q(20 + k) - 0.35) * (oriental ? 0.06 : 0.13)))
  const [cidade, interna, doPalacio] = [E.muralhas >= 1, E.muralhas >= 3, E.muralhas >= 2]
  const colunasDentro = colunas < 5 ? 2 : 1 + Math.round((colunas - 1) * 0.42)
  const linhasDentro = Math.max(1, Math.floor(linhas * 0.5))
  const faixa = interna ? FAIXA : 0

  // As retas de um lado do eixo, do meio para fora.
  const U = [QUADRA]
  for (let k = 2; k <= colunas; k += 1) {
    U.push(curto(U[U.length - 1] + modulo(baseU, k, estica)))
    if (k === colunasDentro && faixa) U.push(curto(U[U.length - 1] + faixa))
  }
  const deDentroU = U[colunasDentro - 1]
  const deForaU = faixa ? U[colunasDentro] : deDentroU
  const ultimaU = U[U.length - 1]

  // As retas de través, do fundo da cidade ao portão.
  const fundos = porte ? porte.fundos : 1
  const V = [0, FUNDO_DA_QUADRA]
  let v = -faixa
  if (faixa) V.push(v)
  for (let k = 0; k < fundos; k += 1) V.push((v = curto(v - modulo(baseV, 40 + k, esticaV))))
  const primeiraV = v
  let canal = null
  let deDentroV = FUNDO_DA_QUADRA
  let deForaV = FUNDO_DA_QUADRA
  v = FUNDO_DA_QUADRA
  for (let k = 1; k <= linhas; k += 1) {
    V.push((v = curto(v + modulo(baseV, 60 + k, esticaV))))
    if (k === linhasDentro) {
      deDentroV = v
      if (faixa) V.push((v = curto(v + faixa)))
      deForaV = v
    }
    if (E.canal && k === linhasDentro + 1) {
      canal = v + ATE_O_CAIS
      V.push((v = curto(v + 2 * ATE_O_CAIS)))
    }
  }
  const ultimaV = v
  V.sort((a, b) => a - b)

  // O circo e as termas ficam de um lado, o aqueduto chega pelo outro.
  const lado = q(1) < 0.5 ? 1 : -1
  const quais = E.quais.split('+')
  const comCirco = quais.includes('circo') && E.monumentos > 9
  const penultimaU = U[U.length - 2] === deDentroU && faixa ? U[U.length - 1] - baseU : U[U.length - 2]
  const doCirco = V.filter((r) => r > FUNDO_DA_QUADRA && r !== (faixa ? deDentroV : null) && (canal === null || r < canal))
  const fimDoCirco = comCirco ? doCirco.find((r) => r - FUNDO_DA_QUADRA > 134) || doCirco[doCirco.length - 1] : null

  const segs = []
  const por = (a, b, largura, resto = {}) => {
    if (comprimento(b[0] - a[0], b[1] - a[1]) > 3) segs.push({ a, b, largura, ...resto })
  }
  const semCortes = (de, ate, cortes) => {
    let livres = [[de, ate]]
    for (const [a, b] of cortes) livres = livres.flatMap(([p, r]) => [[p, Math.min(r, a)], [Math.max(p, b), r]].filter(([x, y]) => y - x > 0.5))
    return livres
  }
  const pontes = new Set([E.avenida === 'estrela' ? ultimaU : deForaU, ultimaU])
  for (const c of U) {
    const cortes = []
    if (faixa && c < deForaU - 0.1) cortes.push([-faixa, 0], [deDentroV, deForaV])
    if (canal !== null && !pontes.has(c)) cortes.push([canal - ATE_O_CAIS, canal + ATE_O_CAIS])
    const [de, ate] = faixa && c === deDentroU ? [0, deDentroV] : [primeiraV, ultimaV]
    for (const [a, b] of semCortes(de, ate, cortes)) for (const s of [1, -1]) por([s * c, a], [s * c, b], RUA)
  }
  const principal = E.avenida === 'uma' ? RUA_MAIOR : AVENIDA_MENOR
  for (const r of V) {
    if (r === FUNDO_DA_QUADRA) continue
    const soDentro = faixa && (r === 0 || r === deDentroV)
    const cortes = [...(faixa && !soDentro && r > -faixa && r < deForaV ? [[deDentroU, deForaU], [-deForaU, -deDentroU]] : [])]
    if (comCirco && r > FUNDO_DA_QUADRA && r < fimDoCirco) cortes.push(lado > 0 ? [penultimaU, ultimaU + 1] : [-ultimaU - 1, -penultimaU])
    const ate = soDentro ? deDentroU : ultimaU
    for (const [a, b] of semCortes(-ate, ate, cortes)) por([a, r], [b, r], RUA)
  }
  // As duas quadras de cada lado do palácio têm uma rua no meio.
  for (const s of [1, -1]) for (const [a, b] of semCortes(QUADRA, ultimaU, faixa ? [[deDentroU, deForaU]] : [])) por([s * a, FUNDO_DA_QUADRA / 2], [s * b, FUNDO_DA_QUADRA / 2], RUA)
  const diagonais = E.avenida === 'estrela' ? [1, -1].map((s) => ({ a: [0, FUNDO_DA_QUADRA], b: [s * ultimaU * 0.78, ultimaV], largura: DIAGONAL, avenida: true })) : []

  const giro = oriental ? 0 : (Math.floor(q(2) * 4) * Math.PI) / 2 + (q(3) - 0.5) * 0.16
  const muroU = ultimaU + NO_MEIO
  const [muroCima, muroBaixo] = [primeiraV - NO_MEIO, ultimaV + NO_MEIO]
  const folga = { lado: 34, cima: 22, baixo: 66 }
  const caixa = [-muroU - folga.lado, muroCima - folga.cima, muroU + folga.lado, muroBaixo + folga.baixo]
  const M = molde(caixa, giro, porte ? Infinity : LADO_MAIOR)
  const { para, largura, altura } = M
  const rumo = (du, dv) => [du * Math.cos(giro) - dv * Math.sin(giro), du * Math.sin(giro) + dv * Math.cos(giro)]

  const [chao, nobre] = CHAO_DAS_RUAS[E.estilo]
  const fimDaAvenida = MEIO_DO_PALACIO + PALACIO.d / 2 + LARGURA_DA_AVENIDA / 2 + 0.2
  const ruas = [
    { p: [ateABeira(para([0, muroBaixo]), rumo(0, 1), largura, altura), para([0, fimDaAvenida])], largura: LARGURA_DA_AVENIDA, chao: nobre, avenida: true },
    { p: [ateABeira(para([-muroU, FUNDO_DA_QUADRA]), rumo(-1, 0), largura, altura), ateABeira(para([muroU, FUNDO_DA_QUADRA]), rumo(1, 0), largura, altura)], largura: principal, chao: E.avenida === 'uma' ? chao : nobre, ...(E.avenida === 'uma' ? null : { avenida: true }) },
    ...diagonais.map(({ a, b, ...resto }) => ({ p: [para(a), para(b)], chao: nobre, ...resto })),
    ...segs.map(({ a, b, largura: l }) => ({ p: [para(a), para(b)], largura: l, chao })),
  ]

  const muros = []
  const quinas = (u, a, b, corte = 0) => {
    const c = Math.min(corte, u / 3)
    return (c ? [[-u + c, a], [u - c, a], [u, a + c], [u, b - c], [u - c, b], [-u + c, b], [-u, b - c], [-u, a + c]] : [[-u, a], [u, a], [u, b], [-u, b]]).map(para)
  }
  if (cidade) muros.push({ p: quinas(muroU, muroCima, muroBaixo), largura: 2.8, cadaTorre: 22 })
  if (interna) muros.push({ p: quinas(deDentroU + NO_MEIO, -NO_MEIO, deDentroV + NO_MEIO), largura: 2.4, cadaTorre: 24 })
  if (doPalacio) muros.push({ p: quinas(MURO_DO_PALACIO, MEIO_DO_PALACIO - MURO_DO_PALACIO + 3, MEIO_DO_PALACIO + MURO_DO_PALACIO + 3), largura: 1.8, cadaTorre: 23 })

  // As quadras: do meio de cada vão da grade até a primeira rua de cada lado.
  const todasU = [...new Set([0, ...U, ...U.map((c) => -c)])].sort((a, b) => a - b)
  const retas = [...segs, { a: [0, MEIO_DO_PALACIO], b: [0, muroBaixo], largura: LARGURA_DA_AVENIDA }, { a: [-ultimaU, FUNDO_DA_QUADRA], b: [ultimaU, FUNDO_DA_QUADRA], largura: principal }]
  const deitadas = retas.filter((s) => s.a[1] === s.b[1])
  const emPe = retas.filter((s) => s.a[0] === s.b[0])
  const celulas = []
  const vistas = new Set()
  const deTraves = [...V, FUNDO_DA_QUADRA / 2].sort((a, b) => a - b)
  for (let i = 1; i < todasU.length; i += 1) {
    for (let j = 1; j < deTraves.length; j += 1) {
      if (todasU[i] - todasU[i - 1] < 20 || deTraves[j] - deTraves[j - 1] < 20) continue
      const [mu, mv] = [(todasU[i] + todasU[i - 1]) / 2, (deTraves[j] + deTraves[j - 1]) / 2]
      if (Math.abs(mu) < QUADRA && mv > 0 && mv < FUNDO_DA_QUADRA) continue
      const noV = (s) => Math.min(s.a[1], s.b[1]) <= mv && Math.max(s.a[1], s.b[1]) >= mv
      const noU = (s) => Math.min(s.a[0], s.b[0]) <= mu && Math.max(s.a[0], s.b[0]) >= mu
      const perto = (lista, eixo, sinal, meu) => lista.reduce((m, s) => (sinal * (s.a[eixo] - meu) > 0 && (!m || sinal * (s.a[eixo] - m.a[eixo]) < 0) ? s : m), null)
      const [esq, dir, cima, baixo] = [perto(emPe.filter(noV), 0, -1, mu), perto(emPe.filter(noV), 0, 1, mu), perto(deitadas.filter(noU), 1, -1, mv), perto(deitadas.filter(noU), 1, 1, mv)]
      if (!esq || !dir || !cima || !baixo) continue
      const c = { u0: esq.a[0] + esq.largura / 2, u1: dir.a[0] - dir.largura / 2, v0: cima.a[1] + cima.largura / 2, v1: baixo.a[1] - baixo.largura / 2 }
      const chave = `${c.u0}|${c.v0}`
      if (vistas.has(chave)) continue
      vistas.add(chave)
      celulas.push(quadra(c, { esq, dir, cima, baixo }))
    }
  }

  const terreo = { tipo: 'grade', giro, celulas, juntar, contornoDe }
  const daTerma = celulas.filter((c) => c.lado === lado && c.u0 * lado > 0 && c.v0 > deForaV - 1 && c.v0 < deForaV + 8 && !c.doCirco)
  const termas = daTerma.sort((a, b) => Math.abs(b.meio[0]) - Math.abs(a.meio[0]))[0] || null
  const aqueduto = E.aqueduto && termas ? { v: termas.meio[1], ate: termas } : null
  if (aqueduto) for (const c of celulas) if (Math.abs(c.meio[1] - aqueduto.v) < (c.v1 - c.v0) / 2 && c !== termas && c.meio[0] * lado < termas.meio[0] * lado) c.passaAgua = true
  return {
    ...terreo, largura, altura, ruas, muros, lado, termas,
    palacio: { centro: para([0, MEIO_DO_PALACIO]), giro }, para, rumo,
    canal: canal === null ? null : [[para([caixa[0] - 60, canal]), para([caixa[2] + 60, canal])]],
    aqueduto: aqueduto && { de: ateABeira(para([-lado * muroU, aqueduto.v]), rumo(-lado, 0), largura, altura), rumo: rumo(lado, 0) },
    // Fora dos muros, dos dois lados da estrada.
    fora: [1, -1].map((s) => (w, d) => ({ ponto: para([s * (LARGURA_DA_AVENIDA / 2 + 1 + d / 2), muroBaixo + 13 + w / 2]), giro: giro + (s * Math.PI) / 2 })),
    circo: null, porto: null,
    portao: para([0, muroBaixo]),
  }

  function quadra({ u0, u1, v0, v1 }, { esq, dir, cima, baixo }) {
    const meio = [(u0 + u1) / 2, (v0 + v1) / 2]
    const [w, d] = [u1 - u0, v1 - v0]
    const cortada = diagonais.some(({ a, b }) => cruzaACaixa(a, b, [u0 - 4, v0 - 4, u1 + 4, v1 + 4]))
    const naAvenida = u0 === LARGURA_DA_AVENIDA / 2 || u1 === -LARGURA_DA_AVENIDA / 2
    const dentro = Math.abs(meio[0]) < deDentroU + 1 && meio[1] > -1 && meio[1] < deDentroV + 1
    return {
      u0, u1, v0, v1, meio, w, d, inteira: !cortada, naAvenida, dentro,
      lado: Math.sign(meio[0]), centro: para(meio),
      doCirco: comCirco && d > 90,
      noCanal: canal !== null && (Math.abs(v1 + RUA / 2 + ATE_O_CAIS - canal) < 1 ? 1 : Math.abs(v0 - RUA / 2 - ATE_O_CAIS - canal) < 1 ? -1 : 0),
      // De 0 (junto do palácio) a 1 (o canto mais longe).
      longe: entre(comprimento(meio[0] / ultimaU, (meio[1] - MEIO_DO_PALACIO) / (ultimaV - MEIO_DO_PALACIO)) / 1.2, 0, 1),
      noPortao: meio[1] > ultimaV - baseV * 1.2 ? 1 - Math.abs(meio[0]) / ultimaU : 0,
      noFlanco: Math.abs(meio[0]) > penultimaU - 1 && Math.abs(meio[1] - FUNDO_DA_QUADRA) < baseV * 1.3,
      frentes: [
        frente(meio, 0, w, d, baixo.largura, canal !== null && Math.abs(v1 + RUA / 2 + ATE_O_CAIS - canal) < 1),
        frente(meio, Math.PI, w, d, cima.largura, canal !== null && Math.abs(v0 - RUA / 2 - ATE_O_CAIS - canal) < 1),
        frente(meio, Math.PI / 2, d, w, esq.largura), frente(meio, -Math.PI / 2, d, w, dir.largura),
      ],
    }
  }

  /** O lugar de uma obra de `W` x `D` encostada nesta frente da quadra, ou `null` se não couber. */
  function frente(meio, vira, w, d, rua, noCanal = false) {
    return { rua, noCanal, em: (W, D) => (W > w - 1 || D > d - 1 ? null : { ponto: para([meio[0] - Math.sin(vira) * (d / 2 - D / 2 - 0.5), meio[1] + Math.cos(vira) * (d / 2 - D / 2 - 0.5)]), giro: giro + vira }) }
  }

  /** Duas quadras viram uma só quando sobra só uma rua comum entre elas. */
  function juntar(a, b) {
    const colada = (p, r) => r - p > 0 && r - p < RUA + 1
    const aoLado = Math.abs(a.v0 - b.v0) < 1.5 && Math.abs(a.v1 - b.v1) < 1.5 && (colada(a.u1, b.u0) || colada(b.u1, a.u0))
    const emCima = Math.abs(a.u0 - b.u0) < 1.5 && Math.abs(a.u1 - b.u1) < 1.5 && (colada(a.v1, b.v0) || colada(b.v1, a.v0))
    if (!aoLado && !emCima) return null
    return { ...a, u0: Math.min(a.u0, b.u0), u1: Math.max(a.u1, b.u1), v0: Math.min(a.v0, b.v0), v1: Math.max(a.v1, b.v1) }
  }
  function contornoDe({ u0, u1, v0, v1 }) {
    return [[u0 - NA_RUA, v0 - NA_RUA], [u1 + NA_RUA, v0 - NA_RUA], [u1 + NA_RUA, v1 + NA_RUA], [u0 - NA_RUA, v1 + NA_RUA]].map(para)
  }
}

function cruzaACaixa([ax, ay], [bx, by], [x0, y0, x1, y1]) {
  for (let t = 0; t <= 1; t += 0.01) {
    const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t]
    if (x > x0 && x < x1 && y > y0 && y < y1) return true
  }
  return false
}

/** Do eixo para o mapa: a caixa girada inteira cabe nele, menos os cantos que passariam de `maior`. */
function molde([u0, v0, u1, v1], giro, maior) {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const [w, d] = [u1 - u0, v1 - v0]
  const largura = Math.min(maior, Math.ceil(Math.abs(co) * w + Math.abs(si) * d))
  const altura = Math.min(maior, Math.ceil(Math.abs(si) * w + Math.abs(co) * d))
  const [mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2]
  return { largura, altura, para: ([u, v]) => [curto(largura / 2 + (u - mu) * co - (v - mv) * si), curto(altura / 2 + (u - mu) * si + (v - mv) * co)] }
}

// ---------------------------------------------------------------- a cidade redonda

/** O muro do palácio, a rua em volta dele e a largura de cada anel. */
const [MURO_DO_MEIO, PRIMEIRO_ANEL, ANEL] = [62, 67.5, 46]

function plantaEmRoda(semente, E, porte) {
  const q = (k) => sorte(semente, 409, k)
  const [aneis, estica] = porte ? [porte.aneis, porte.estica] : modulos(3, E.tamanho)
  const passo = ANEL * Math.max(0.94, estica)
  const [cidade, interna, doPalacio] = [E.muralhas >= 1, E.muralhas >= 3, E.muralhas >= 2]
  const faixa = interna ? FAIXA : 0
  const dentroDe = Math.max(1, Math.round(aneis * 0.6))
  // R: o meio de cada rua em volta. O anel de fora do muro começa depois da faixa dele.
  const aneisFeitos = []
  let r = PRIMEIRO_ANEL
  for (let k = 1; k <= aneis; k += 1) {
    const largo = curto(passo * (1 + (q(20 + k) - 0.4) * 0.08))
    const setores = 8 * Math.max(1, Math.round((VOLTA * r) / (8 * (42 + q(30 + k) * 10))))
    aneisFeitos.push({ de: r, ate: curto(r + largo), setores, dentro: k <= dentroDe })
    r = curto(r + largo)
    if (k === dentroDe && faixa && k < aneis) r = curto(r + faixa)
  }
  const ultimo = r
  const muroInterno = interna && dentroDe < aneis ? aneisFeitos[dentroDe - 1].ate + NO_MEIO : null
  const muro = ultimo + NO_MEIO
  const canal = E.canal ? muro + 4 + MEIO_CANAL : null
  /** A rua de fora: a margem de lá do canal, ou a que contorna o muro. */
  const cais = canal === null ? muro + 8 : canal + ATE_O_CAIS
  const doLado = Math.ceil(cais + 14)
  const [largura, altura] = [doLado * 2, doLado * 2 + 24]
  const [cx, cy] = [doLado, doLado - 1]
  // O eixo é sempre norte e sul; o que a semente troca é de que lado cada coisa fica.
  const lado = q(1) < 0.5 ? 1 : -1
  const em = (raio, a) => [curto(cx - Math.sin(a) * raio), curto(cy + Math.cos(a) * raio)]
  const arco = (raio, a, b) => {
    const n = Math.max(2, Math.ceil((Math.abs(b - a) * raio) / 5))
    return Array.from({ length: n + 1 }, (_, k) => em(raio, a + ((b - a) * k) / n))
  }
  const [chao, nobre] = CHAO_DAS_RUAS.deserto
  const quartos = E.avenida === 'uma' ? RUA_MAIOR : AVENIDA_MENOR
  const oitavos = E.avenida === 'estrela' ? DIAGONAL : RUA
  const larguraDoRaio = (k8) => (k8 === 0 ? LARGURA_DA_AVENIDA : k8 % 2 === 0 ? quartos : oitavos)
  const ehAvenida = (k8) => k8 === 0 || (k8 % 2 === 0 ? E.avenida !== 'uma' : E.avenida === 'estrela')
  const fimDaAvenida = PALACIO.d / 2 + LARGURA_DA_AVENIDA / 2 + 0.2
  const ruas = [{ p: [ateABeira(em(muro, 0), [0, 1], largura, altura), em(fimDaAvenida, 0)], largura: LARGURA_DA_AVENIDA, chao: nobre, avenida: true }]
  for (let k = 1; k < 8; k += 1) {
    const a = (k / 8) * VOLTA
    const rumo = [-Math.sin(a), Math.cos(a)]
    const jeito = { largura: larguraDoRaio(k), chao: ehAvenida(k) ? nobre : chao, ...(ehAvenida(k) ? { avenida: true } : null) }
    // Quatro estradas passam pelos muros; as outras quatro param nas ruas de dentro e de fora deles.
    const cortes = k % 2 === 0 || E.avenida === 'estrela' || muroInterno === null ? [[PRIMEIRO_ANEL, ultimo]] : [[PRIMEIRO_ANEL, muroInterno - NO_MEIO], [muroInterno + NO_MEIO, ultimo]]
    if (k % 2 === 0) ruas.push({ p: [em(PRIMEIRO_ANEL, a), ateABeira(em(muro, a), rumo, largura, altura)], ...jeito })
    else for (const [de, ate] of cortes) ruas.push({ p: [em(de, a), em(ate, a)], ...jeito })
  }
  const voltas = [PRIMEIRO_ANEL, ...aneisFeitos.flatMap((v, k) => (k + 1 < aneis && aneisFeitos[k + 1].de !== v.ate ? [v.ate, aneisFeitos[k + 1].de] : [v.ate]))]
  for (const raio of voltas) ruas.push({ p: arco(raio, 0, VOLTA), largura: raio === PRIMEIRO_ANEL ? RUA_MAIOR : RUA, chao })
  for (const v of aneisFeitos) for (let k = 0; k < v.setores; k += 1) if (k % (v.setores / 8)) ruas.push({ p: [em(v.de, (k / v.setores) * VOLTA), em(v.ate, (k / v.setores) * VOLTA)], largura: RUA, chao })
  // A rua de fora só existe onde serve: diante do portão (porto, legião, túmulos) e até o circo, a partir da estrada do lado.
  ruas.push({ p: arco(cais, -0.42, 0.42), largura: 3.5, chao: nobre })
  const comCirco = E.quais.split('+').includes('circo') && E.monumentos > 9
  if (comCirco) ruas.push({ p: arco(cais, lado * Math.PI * 0.5, lado * Math.PI * 0.86), largura: 3.5, chao })

  const roda = (raio, largo, torre) => ({ p: arco(raio, 0, VOLTA).slice(0, -1), largura: largo, cadaTorre: torre })
  const muros = [...(cidade ? [roda(muro, 2.8, 22)] : []), ...(muroInterno ? [roda(muroInterno, 2.4, 24)] : []), ...(doPalacio ? [roda(MURO_DO_MEIO, 1.8, 24)] : [])]

  const meiaRua = (k, v) => (k % (v.setores / 8) ? RUA : larguraDoRaio(((k / (v.setores / 8)) % 8 + 8) % 8)) / 2
  const celulas = aneisFeitos.flatMap((v, anel) => Array.from({ length: v.setores }, (_, k) => {
    const [a0, a1] = [(k / v.setores) * VOLTA, ((k + 1) / v.setores) * VOLTA]
    const [r0, r1] = [v.de + (v.de === PRIMEIRO_ANEL ? RUA_MAIOR : RUA) / 2, v.ate - RUA / 2]
    const meio = (r0 + r1) / 2
    // A rua larga de um lado empurra o meio da quadra para o outro.
    const a = (a0 + a1) / 2 + (meiaRua(k, v) - meiaRua(k + 1, v)) / (2 * r0)
    // O retângulo que cabe na quadra curva: a flecha do arco de dentro come o fundo dela.
    const larga = (a1 - a0) * r0 - meiaRua(k, v) - meiaRua(k + 1, v)
    return {
      anel, k, setores: v.setores, a0, a1, r0, r1, meia0: meiaRua(k, v), meia1: meiaRua(k + 1, v), rumo: a, w: larga, d: r1 - r0, inteira: true, centro: em(meio, a), dentro: v.dentro,
      meio: [-Math.sin(a) * meio, Math.cos(a) * meio], lado: Math.sign(-Math.sin(a)), naAvenida: k === 0 || k === v.setores - 1, noCanal: 0, doCirco: false,
      longe: entre((anel + 0.5) / aneis, 0, 1) * (0.86 + 0.14 * Math.sin(a / 2) ** 2), noPortao: anel === aneis - 1 ? Math.max(0, Math.cos(a)) : 0,
      noFlanco: anel === aneis - 1 && Math.abs(Math.abs(Math.sin(a)) - 1) < 0.12,
    }
  }))
  for (const c of celulas) {
    const paraOMeio = { rua: RUA, noCanal: false, em: (W, D) => (W > c.w - 1 || comprimento(c.r0 + 0.5 + D, W / 2) > c.r1 - 0.3 ? null : { ponto: em(c.r0 + 0.5 + D / 2, c.rumo), giro: c.rumo + Math.PI }) }
    // De frente para a avenida a obra fica reta com ela, e não com o meio da quadra.
    const paraAAvenida = { rua: LARGURA_DA_AVENIDA, noCanal: false, em: (W, D) => {
      const [u, v] = [LARGURA_DA_AVENIDA / 2 + 0.5, c.r0 + 0.5]
      const cabe = comprimento(u + D, v + W) < c.r1 - 0.3 && Math.atan2(u + D, v) < VOLTA / c.setores - RUA / v
      return cabe ? { ponto: [curto(cx + c.lado * (u + D / 2)), curto(cy + v + W / 2)], giro: (c.lado * Math.PI) / 2 } : null
    } }
    c.frentes = c.naAvenida ? [paraAAvenida, paraOMeio] : [paraOMeio]
  }

  // As termas ficam na ponta de uma corda reta que atravessa a cidade: é por ela que o aqueduto passa.
  const daTerma = celulas.filter((c) => c.anel === Math.min(aneis - 1, dentroDe - 1) && c.lado === lado && Math.cos(c.rumo) > -0.2 && Math.cos(c.rumo) < 0.75 && !c.naAvenida)
  const termas = daTerma[Math.floor(q(2) * daTerma.length)] || null
  let aqueduto = null
  if (E.aqueduto && termas) {
    const t = [Math.cos(termas.rumo) * lado, Math.sin(termas.rumo) * lado]
    aqueduto = { de: ateABeira(termas.centro, t, largura, altura), rumo: t.map((v) => -v) }
    for (const c of celulas) if (c !== termas && passaNaQuadra(c)) c.passaAgua = true
  }
  function passaNaQuadra(c) {
    const l = comprimento(termas.centro[0] - aqueduto.de[0], termas.centro[1] - aqueduto.de[1])
    for (let s = 0; s < l; s += 1.5) {
      const [x, y] = [aqueduto.de[0] + aqueduto.rumo[0] * s - cx, aqueduto.de[1] + aqueduto.rumo[1] * s - cy]
      const [raio, a] = [comprimento(x, y), (Math.atan2(-x, y) + VOLTA) % VOLTA]
      if (raio > c.r0 - 3 && raio < c.r1 + 3 && a > c.a0 - 3 / raio && a < c.a1 + 3 / raio) return true
    }
    return false
  }
  // Fora de tudo: o circo de través num canto do mapa; a legião, os túmulos e o porto diante do portão.
  const naMargem = (a) => (w, d) => ({ ponto: em(cais + 2.4 + d / 2, a(w, d)), giro: a(w, d) + Math.PI })
  return {
    tipo: 'roda', giro: 0, largura, altura, ruas, muros, celulas, juntar, contornoDe, lado, termas,
    palacio: { centro: [cx, cy], giro: 0 },
    canal: canal === null ? null : [arco(canal, 0, VOLTA), [em(canal, -lado * 1.9), em(canal + 300, -lado * 1.9)]],
    aqueduto,
    circo: comCirco ? naMargem(() => lado * Math.PI * 0.75) : null,
    fora: [1, -1].map((s) => naMargem((w, d) => s * (LARGURA_DA_AVENIDA / 2 + 5 + w / 2) / (cais + 2.4))),
    porto: canal === null ? null : naMargem((w) => -lado * ((LARGURA_DA_AVENIDA / 2 + 5 + w / 2 + 44) / cais)),
    portao: em(muro, 0),
  }

  function juntar(a, b) {
    if (a.anel !== b.anel || !(b.k === a.k + (a.quantas || 1) || a.k === b.k + (b.quantas || 1))) return null
    const [p, s] = a.k < b.k ? [a, b] : [b, a]
    if (p.meia1 > RUA / 2) return null
    return { ...p, a1: s.a1, meia1: s.meia1, quantas: (p.quantas || 1) + (s.quantas || 1) }
  }
  function contornoDe({ a0, a1, r0, r1, meia0, meia1 }) {
    const [perto, longe] = [r0 - NA_RUA, r1 + NA_RUA]
    const de = (raio) => a0 + (meia0 - NA_RUA) / raio
    const ate = (raio) => a1 - (meia1 - NA_RUA) / raio
    return [...arco(longe, de(longe), ate(longe)), ...arco(perto, ate(perto), de(perto))]
  }
}
