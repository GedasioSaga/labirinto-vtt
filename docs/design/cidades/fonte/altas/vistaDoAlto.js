/**
 * O QUE A JOGADORA VÊ NO ALTO E NO FUNDO. Os olhos dela param na rocha e no andar mais alto que o dela: de baixo se vê a
 * face do penhasco e um quadrado da beira, nada além. Para baixo ela vê, por cima das casas de lá.
 *
 * O pacote leva só o andar dos quadrados que ela já viu, e a beira só onde os dois lados dela são conhecidos: a distância
 * até uma beira por ver contaria que há um degrau ali. Não vai quantos andares a cidade tem, o traço de nenhum, a fundura da
 * casa escavada, luz que ela não viu nem o que corre no fundo antes de ela ver. O número do andar de um quadrado visto é a
 * altura dele, que o tom do chão já mostra.
 */
import { comprimento, curto, enxugar, medirLinha, varrerLinha } from '../contas.js'
import { espalhar, pedacoDaLinha } from '../agua.js'
import { ABERTA, TAMANHO_DO_MARCO, estaAberta, lugarDaCasa } from '../cidade.js'
import { MAR, NADA, PAREDE } from '../hoje/vistaDeHoje.js'
import { ABISMO, ANDAR_MAIS_ALTO, ESCALA, LADO_DA_MALHA_FINA, LONGE, NENHUM, ROCHA, andaresDoEstado, espalharBeira, facesDasAlturas, larguraDaFace, lerAndar, liquidoEm, quedaEntre } from './andares.js'
import { relevoDaCena } from './cenaDoAlto.js'
import { SOLEIRA } from './escavadas.js'

/** Quanto do andar de cima se vê de baixo, em quadrados. */
const BEIRA_DE_CIMA = 1
/** Até esta fundura ela ainda molha o pé. */
const DA_PE = 0.7
/** Só a esta distância a beira e a margem vão medidas; o resto se calcula de cá, com o que ela viu. */
const JUNTO = 1.6 * ESCALA
/** O pedaço em que uma ponte é vista. */
const TRECHO_DA_PONTE = 1
/** Além disto dela nenhuma escadaria acabou de aparecer: nem vale medir. */
const PERTO_DELA = 60
/** Na tira, soma-se isto ao andar do chão que está debaixo do lago, do rio ou da lava. */
const MOLHADO = 32
const SEM_FIM = 120
const NADA_PERTO = 32767

const PASSO_DO_RAIO = 0.2

// ---------------------------------------------------------------- do lado do mestre

/** Marca na malha o que segura o passo: rocha, abismo, líquido fundo e a face dos penhascos. Ladeira, escada e ponte abrem. */
export function marcarOPasso(estado, M, partes) {
  const campo = andaresDoEstado(estado)
  for (let j = 0, q = 0; j < M.A; j += 1) {
    for (let i = 0; i < M.L; i += 1, q += 1) {
      const [x, y] = [(i + 0.5) / 2, (j + 0.5) / 2]
      const { nivel, sobe, acima } = lerAndar(campo, x, y)
      if (nivel > ANDAR_MAIS_ALTO) M.m[q] = PAREDE
      else if (nivel === ABISMO || (acima !== NENHUM && sobe < larguraDaFace(quedaEntre(campo, acima, nivel))) || liquidoEm(campo, x, y) > DA_PE) M.m[q] = MAR
    }
  }
  for (const { linha, largura } of partes.flatMap((p) => [...p.lances, ...p.pontes])) varrerLinha(M, linha, largura / 2 + 0.2, (q) => { M.m[q] = NADA })
}

/** A quantos quadrados do pé ficam os olhos dela: no fim da subida eles passam da beira antes da ficha. */
const ALTURA_DOS_OLHOS = 1.6
/**
 * O que os olhos perguntam a cada passo do raio: o campo, em que andar está cada casa e, para quem está numa ponte ou no
 * alto de uma escada, de que andar ela olha.
 */
export function altoDosOlhos(estado, casas, M, partes) {
  const campo = andaresDoEstado(estado)
  const andarDoOlhar = new Map()
  const olharDe = (linha, largura, andar) => varrerLinha(M, linha, largura / 2 + 0.2, (q) => { andarDoOlhar.set(q, Math.max(andar, andarDoOlhar.get(q) || 0)) })
  for (const { pontes, lances } of partes) {
    for (const { linha, largura, andar } of pontes) olharDe(linha, largura, andar)
    for (const { linha, largura, de, queda } of lances) olharDe(pedacoDaLinha(linha, 0, medirLinha(linha).total * Math.min(1, ALTURA_DOS_OLHOS / queda)), largura, de)
  }
  return { campo, andarDaCasa: casas.map((c) => lerAndar(campo, lugarDaCasa(c).x, lugarDaCasa(c).y).nivel), andarDoOlhar, enfeites: null, cena: null }
}

/** O que há de alto na cidade para ela ver, como se nenhuma casa estivesse aberta: casa aberta é segredo do mestre. */
function cenaFechada(estado, alto, enfeites) {
  if (alto.enfeites === enfeites) return alto.cena
  const fechado = estado.casas.some(estaAberta) ? { ...estado, casas: estado.casas.map((c) => (estaAberta(c) ? fechar(c) : c)) } : estado
  const relevo = relevoDaCena(fechado, enfeites)
  alto.enfeites = enfeites
  alto.cena = { ...relevo, pontes: relevo.pontes.flatMap(emPedacos) }
  return alto.cena
}
const fechar = (casa) => casa.map((v, k) => (k === casa.length - 1 ? v & ~ABERTA : v))

function emPedacos({ tipo, linha, largura }, ponte) {
  const { total, em } = medirLinha(linha)
  const n = Math.max(1, Math.round(total / TRECHO_DA_PONTE))
  const p = Array.from({ length: n + 1 }, (_, k) => em(Math.min(total - 1e-6, (total * k) / n)).slice(0, 2).map(curto))
  return p.slice(1).map((b, k) => ({ ponte, k, n, tipo, largura, a: p[k], b }))
}

/** Até onde vai um raio; o que ele toca entra em `casas`. Casa e muro de um andar mais baixo não o seguram. */
export function ateOndeNoAlto({ M, alto: { campo, andarDaCasa, andarDoOlhar } }, ficha, dx, dy, alcance, casas) {
  const { nivel, passo, L, A } = campo
  const andarEm = (x, y) => nivel[Math.min(A - 1, Math.max(0, Math.floor(y / passo))) * L + Math.min(L - 1, Math.max(0, Math.floor(x / passo)))]
  // Em cima da ponte ela olha do andar das cabeceiras: o chão debaixo dela é o fundo do vão.
  const doOlhar = andarDoOlhar.get(Math.floor(ficha.y * 2) * M.L + Math.floor(ficha.x * 2)) || 0
  const daqui = Math.max(1, doOlhar, Math.min(ANDAR_MAIS_ALTO, andarEm(ficha.x, ficha.y)))
  let t = 0
  let dentro = 0
  while (t < alcance) {
    t += PASSO_DO_RAIO
    const [x, y] = [ficha.x + dx * t, ficha.y + dy * t]
    const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
    if (i < 0 || j < 0 || i >= M.L || j >= M.A) break
    const andar = andarEm(x, y)
    const v = M.m[j * M.L + i]
    if (v > 0) {
      casas.add(v - 1)
      if (andarDaCasa[v - 1] >= daqui) break
    } else if (v === PAREDE && andar === daqui) break
    if (andar > daqui) {
      dentro += PASSO_DO_RAIO
      if (dentro >= BEIRA_DE_CIMA) break
    }
  }
  return t
}

/** O relevo que vai no pacote. `conhecidos` é o crivo da vista: guarda na memória o que ela viu uma vez. */
export function relevoConhecido(estado, chao, ficha, pisado, enfeites, { conhecidos, ve }) {
  const alto = cenaFechada(estado, chao.alto, enfeites)
  const { campo } = alto
  const { tiras, beiras, margem, andares, viuOFundo } = campoVisto(estado, campo, pisado)
  const ponto = (tipo) => (v) => `${tipo}|${v.tipo || ''}|${v.x}|${v.y}`
  const porLugar = (a, b) => a.x - b.x || a.y - b.y || ((a.tipo || '') < (b.tipo || '') ? -1 : 1)
  const noPiso = ([x, y]) => pisado.has(Math.floor(y) * estado.largura + Math.floor(x))
  const caverna = alto.feitio === 'caverna'
  return {
    feitio: alto.feitio,
    alturas: andares.map((n) => [n, curto(campo.alturas[n])]),
    tiras,
    beiras,
    margem,
    ...(caverna ? null : { neve: alto.neve }),
    ...(viuOFundo ? { fundo: alto.fundo } : null),
    // Uma escadaria é curta: aparece inteira quando mais da metade dela já foi vista.
    lances: conhecidos(alto.lances, ({ linha }) => `lance|${linha[0]}|${linha[linha.length - 1]}`, ({ linha }) => {
      if (comprimento(linha[0][0] - ficha.x, linha[0][1] - ficha.y) > PERTO_DELA) return false
      const { total, em } = medirLinha(linha)
      const quantos = Math.ceil(total * 2)
      let vistos = 0
      for (let k = 0; k < quantos; k += 1) if (noPiso(em(((k + 0.5) * total) / quantos))) vistos += 1
      return vistos * 2 > quantos
    }).sort((a, b) => a.linha[0][0] - b.linha[0][0] || a.linha[0][1] - b.linha[0][1]),
    pontes: juntarPontes(conhecidos(alto.pontes, (p) => `ponte|${p.a}|${p.b}`, (p) => ve((p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, 0.4))),
    marcos: conhecidos(alto.marcos, ponto('marco'), (m) => ve(m.x, m.y, TAMANHO_DO_MARCO[m.tipo] * 0.6)).sort(porLugar),
    fachadas: conhecidos(alto.fachadas, ponto('fachada'), (f) => ve(f.x + f.nx * 0.6, f.y + f.ny * 0.6, 0.4)).sort(porLugar),
    quedas: conhecidos(alto.quedas, ponto('queda'), (v) => ve(v.x, v.y, 0.4)).sort(porLugar),
    ...(caverna ? { luzes: conhecidos(alto.luzes, ponto('luz'), (l) => ve(l.x, l.y, 0.5)).sort(porLugar) } : null),
  }
}

/** Os pedaços vistos de cada ponte, emendados, e se em cada ponta dela a ponte acaba mesmo. O sentido do traço não aparece. */
function juntarPontes(pedacos) {
  const corridas = []
  for (const p of pedacos) {
    const u = corridas[corridas.length - 1]
    if (u && u.ponte === p.ponte && u.ate === p.k) {
      u.linha.push(p.b)
      u.ate += 1
    } else corridas.push({ ponte: p.ponte, de: p.k, ate: p.k + 1, n: p.n, tipo: p.tipo, largura: p.largura, linha: [p.a, p.b] })
  }
  return corridas.map(({ de, ate, n, tipo, largura, linha }) => {
    const pontas = [de === 0, ate === n]
    const [a, b] = [linha[0], linha[linha.length - 1]]
    // Começa na cabeceira que ela conhece: assim as tábuas não mudam de lugar quando a outra aparece.
    const vira = pontas[0] === pontas[1] ? a[0] - b[0] || a[1] - b[1] : pontas[0] ? -1 : 1
    const reta = enxugar(linha, 0.03)
    return { tipo, largura, linha: vira > 0 ? reta.reverse() : reta, pontas: vira > 0 ? pontas.reverse() : pontas }
  }).sort((a, b) => a.linha[0][0] - b.linha[0][0] || a.linha[0][1] - b.linha[0][1])
}

/** O andar de cada casa da malha nos quadrados vistos, em tiras `[y, de, até, andar]`, e as beiras com os dois lados vistos. */
function campoVisto(estado, campo, pisado) {
  const { L, A, passo, nivel, desce, sobe, abaixo, acima, liquido } = campo
  const n = passo < 1 ? 2 : 1
  const visto = new Uint8Array(L * A)
  const quais = []
  for (const q of [...pisado].sort((a, b) => a - b)) {
    const [x, y] = [q % estado.largura, Math.floor(q / estado.largura)]
    for (let v = 0; v < n; v += 1) for (let u = 0; u < n; u += 1) {
      const c = (y * n + v) * L + x * n + u
      if (x * n + u >= L || y * n + v >= A) continue
      visto[c] = 1
      quais.push(c)
    }
  }
  quais.sort((a, b) => a - b)
  const [tiras, beiras, margem, andares] = [[], [], [], new Set()]
  let viuOFundo = false
  const doLado = (c, andar) => {
    const [i, j] = [c % L, Math.floor(c / L)]
    for (let v = Math.max(0, j - n); v <= Math.min(A - 1, j + n); v += 1) for (let u = Math.max(0, i - n); u <= Math.min(L - 1, i + n); u += 1) if (visto[v * L + u] && nivel[v * L + u] === andar) return true
    return false
  }
  for (const c of quais) {
    const [i, j] = [c % L, Math.floor(c / L)]
    const molhado = Boolean(liquido) && liquido[c] > 0
    if (molhado || nivel[c] === ABISMO) viuOFundo = true
    andares.add(nivel[c])
    const codigo = nivel[c] + (molhado ? MOLHADO : 0)
    const k = tiras.length
    if (k && tiras[k - 4] === j && tiras[k - 2] === i && tiras[k - 1] === codigo) tiras[k - 2] += 1
    else tiras.push(j, i, i + 1, codigo)
    const [cai, ergue] = [desce[c] < JUNTO && doLado(c, abaixo[c]), sobe[c] < JUNTO && doLado(c, acima[c])]
    if (cai || ergue) beiras.push(i, j, cai ? desce[c] : NADA_PERTO, cai ? abaixo[c] : NENHUM, ergue ? sobe[c] : NADA_PERTO, ergue ? acima[c] : NENHUM)
    if (liquido && Math.abs(liquido[c]) < JUNTO) margem.push(i, j, liquido[c])
  }
  return { tiras: Int16Array.from(tiras), beiras: Int16Array.from(beiras), margem: Int16Array.from(margem), andares: [...andares].sort((a, b) => a - b), viuOFundo }
}

// ---------------------------------------------------------------- do lado dela

const mesmos = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])

/** O relevo da cena dela, só com o que veio no pacote. O campo de antes volta quando nada novo foi visto. */
export function relevoDoPacote({ alturas, tiras, beiras, margem, ...resto }, largura, altura, antes) {
  const de = { tiras, beiras, margem }
  const igual = antes && antes.de && antes.feitio === resto.feitio && Object.keys(de).every((k) => mesmos(antes.de[k], de[k]))
  const campo = igual ? antes.campo : campoDoPacote({ alturas, ...de, feitio: resto.feitio }, largura, altura)
  return { neve: 0, fundo: 'agua', ...resto, campo, de }
}

/** Só a janela em volta do que ela viu entra na conta: no mapa cheio, refazer o campo inteiro a cada passo levava segundos. */
const FOLGA_DA_JANELA = 12
function janelaDoVisto(tiras, passo, L, A) {
  let [i0, j0, i1, j1] = [L, A, 0, 0]
  for (let k = 0; k < tiras.length; k += 4) {
    j0 = Math.min(j0, tiras[k])
    j1 = Math.max(j1, tiras[k])
    i0 = Math.min(i0, tiras[k + 1])
    i1 = Math.max(i1, tiras[k + 2])
  }
  const f = FOLGA_DA_JANELA / passo
  ;[i0, j0, i1, j1] = [Math.max(0, i0 - f), Math.max(0, j0 - f), Math.min(L, i1 + f), Math.min(A, j1 + 1 + f)]
  return { i0, j0, l: i1 - i0, a: j1 - j0 }
}

function campoDoPacote({ alturas, tiras, beiras, margem, feitio }, largura, altura) {
  const passo = Math.max(largura, altura) > LADO_DA_MALHA_FINA ? 1 : 0.5
  const [L, A] = [Math.ceil(largura / passo), Math.ceil(altura / passo)]
  const { i0, j0, l, a } = janelaDoVisto(tiras, passo, L, A)
  const nivel = new Uint8Array(l * a).fill(NENHUM)
  const molhada = new Uint8Array(l * a)
  let temLiquido = margem.length > 0
  for (let k = 0; k < tiras.length; k += 4) {
    const linha = (tiras[k] - j0) * l - i0
    const codigo = tiras[k + 3]
    nivel.fill(codigo % MOLHADO, linha + tiras[k + 1], linha + tiras[k + 2])
    if (codigo < MOLHADO) continue
    temLiquido = true
    molhada.fill(1, linha + tiras[k + 1], linha + tiras[k + 2])
  }
  completar(nivel, l, a)
  const [desce, sobe] = [new Float32Array(l * a).fill(LONGE), new Float32Array(l * a).fill(LONGE)]
  const [abaixo, acima] = [new Uint8Array(l * a).fill(NENHUM), new Uint8Array(l * a).fill(NENHUM)]
  for (let k = 0; k < beiras.length; k += 6) {
    const c = (beiras[k + 1] - j0) * l + beiras[k] - i0
    if (beiras[k + 2] !== NADA_PERTO) [desce[c], abaixo[c]] = [beiras[k + 2] / ESCALA, beiras[k + 3]]
    if (beiras[k + 4] !== NADA_PERTO) [sobe[c], acima[c]] = [beiras[k + 4] / ESCALA, beiras[k + 5]]
  }
  espalharBeira(desce, abaixo, nivel, l, a, passo, 1)
  const conhecidas = new Array(ROCHA + 1).fill(null)
  for (const [n, h] of alturas) conhecidas[n] = h
  espalharBeira(sobe, acima, nivel, l, a, passo, -1, facesDasAlturas(conhecidas))
  /** Fora da janela, debaixo da névoa, o mapa repete a beira dela: assim nenhum degrau aparece na emenda. */
  const noMapa = (Tipo, lista, escala = 1) => {
    const inteiro = new Tipo(L * A)
    for (let j = 0, q = 0; j < A; j += 1) {
      const linha = Math.min(a - 1, Math.max(0, j - j0)) * l
      for (let i = 0; i < L; i += 1, q += 1) inteiro[q] = Math.round(lista[linha + Math.min(l - 1, Math.max(0, i - i0))] * escala)
    }
    return inteiro
  }
  const campo = { passo, L, A, nivel: noMapa(Uint8Array, nivel), abaixo: noMapa(Uint8Array, abaixo), acima: noMapa(Uint8Array, acima), desce: noMapa(Int16Array, desce, ESCALA), sobe: noMapa(Int16Array, sobe, ESCALA), liquido: null, alturas: conhecidas, feitio, parcial: true }
  if (temLiquido) {
    const longe = Float32Array.from(molhada, (v) => (v ? SEM_FIM : -SEM_FIM))
    const exata = new Uint8Array(l * a)
    for (let k = 0; k < margem.length; k += 3) {
      const c = (margem[k + 1] - j0) * l + margem[k] - i0
      longe[c] = margem[k + 2] / ESCALA
      exata[c] = 1
    }
    espalhar(longe, new Uint8Array(l * a), exata, l, a, passo)
    campo.liquido = noMapa(Int16Array, longe, ESCALA)
  }
  return campo
}

/** O que ela não viu fica no andar do conhecido mais perto: debaixo da névoa, nenhum degrau inventado faz sombra no que se vê. */
function completar(nivel, L, A) {
  const longe = new Float32Array(L * A)
  for (let c = 0; c < longe.length; c += 1) if (nivel[c] === NENHUM) longe[c] = 1e9
  for (const s of [1, -1]) {
    for (let j = s > 0 ? 0 : A - 1; j >= 0 && j < A; j += s) {
      const temLinha = j - s >= 0 && j - s < A
      for (let i = s > 0 ? 0 : L - 1; i >= 0 && i < L; i += s) {
        const c = j * L + i
        if (longe[c] === 0) continue
        const doLado = (o, custo) => {
          if (longe[o] + custo >= longe[c]) return
          longe[c] = longe[o] + custo
          nivel[c] = nivel[o]
        }
        const [antes, depois] = [i - s >= 0 && i - s < L, i + s >= 0 && i + s < L]
        if (antes) doLado(c - s, 1)
        if (!temLinha) continue
        doLado(c - s * L, 1)
        if (antes) doLado(c - s * L - s, Math.SQRT2)
        if (depois) doLado(c - s * L + s, Math.SQRT2)
      }
    }
  }
}

/** Onde um clique dela encontra uma porta na rocha. */
export const portaNaRocha = (relevo, x, y) => Boolean(relevo) && relevo.fachadas.some((f) => {
  const [dx, dy] = [x - f.x, y - f.y]
  const sai = -(dx * f.nx + dy * f.ny)
  return Math.abs(dy * f.nx - dx * f.ny) < f.w / 2 && sai > -SOLEIRA && sai < f.face + 0.5
})
