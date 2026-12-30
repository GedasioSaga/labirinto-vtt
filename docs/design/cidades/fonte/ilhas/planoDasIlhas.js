/**
 * O PLANO DAS ILHAS: quantas são, de que tamanho e forma, onde ficam e quem se liga com quem, antes de qualquer casa. É
 * uma conta curta: a tela desenha a planta com ela enquanto a alça anda, e a cidade nasce do mesmo plano ao soltar.
 */
import { comprimento, entre, mistura, sorte, dentroDoContorno } from '../contas.js'
import { alcanceDaIlha, fazerIlha, ilhaDaForma } from './formas.js'

const VOLTA = Math.PI * 2
const [LARGURA, ALTURA] = [270, 235]
/** O arquipélago de fábrica, com os nomes das escolhas dele. */
export const FABRICA_DAS_ILHAS = { quantas: 9, principal: 66, outras: 17, varia: 0.5, distancia: 9, forma: 'natural', arruma: 'volta' }
export const DO_PLANO = Object.keys(FABRICA_DAS_ILHAS)
const TAMANHOS = [25, 22, 20, 17, 16, 13, 12, 10]
const MEDIA = 17
/** Ilha menor que isto não tem casas, se ele não disser quantas quer sem casa. */
export const PEQUENA_PARA_CASAS = 14
const MENOR_ILHA = 6
/** Que parte do mapa a terra e o mar em volta dela enchem no arquipélago de fábrica. */
const PARTE_CHEIA = 0.56
/** Mar em volta da ilha principal, para os píeres e o quebra-mar. */
const MAR_DO_PORTO = 30
const SORTIDAS = ['natural', 'comprida', 'recortada', 'lua', 'atol', 'redonda', 'natural']

/** Onde cabem as ilhas pequenas: da maior para a menor, cada uma no lugar sorteado que sobra perto das outras. */
export function espalharIlhas(semente, grande, tamanhos, largura, altura, vao = 9) {
  const ilhas = [grande]
  tamanhos.forEach((r, k) => {
    let melhor = null
    for (let t = 0; t < 90; t += 1) {
      const [x, y] = [mistura(r + 7, largura - r - 7, sorte(semente, 32, k, t)), mistura(r + 7, altura - r - 7, sorte(semente, 33, k, t))]
      const longe = Math.min(...ilhas.map((o) => comprimento(o.x - x, o.y - y) - r * 1.12 - (o === grande ? comprimento(...o.beira(Math.atan2(y - o.y, x - o.x)).map((v, i) => v - [o.x, o.y][i])) : o.r * 1.12)))
      if (longe < vao) continue
      const nota = Math.abs(longe - vao - 6 - sorte(semente, 34, k) * 12)
      if (!melhor || nota < melhor.nota) melhor = { nota, x, y }
    }
    if (melhor) ilhas.push(fazerIlha(semente, k + 1, melhor.x, melhor.y, ...raiosDaIlha(semente, k, r)))
  })
  return ilhas
}
const raiosDaIlha = (semente, k, r) => [r * (1 + (sorte(semente, 35, k) - 0.5) * 0.3), r * (1 - (sorte(semente, 35, k) - 0.5) * 0.3)]

/** As ligações mais curtas que juntam todas as ilhas numa só rede: `[de, para, quanto de mar]`. */
export function ligarIlhas(ilhas) {
  const mar = (a, b) => {
    const rumo = Math.atan2(b.y - a.y, b.x - a.x)
    const [p, q] = [a.beira(a.porta(rumo)), b.beira(b.porta(rumo + Math.PI))]
    return comprimento(p[0] - q[0], p[1] - q[1])
  }
  const [dentro, fora] = [[ilhas[0]], ilhas.slice(1)]
  const ligas = []
  while (fora.length) {
    let melhor = null
    for (const a of dentro) for (const b of fora) if (!melhor || mar(a, b) < melhor[2]) melhor = [a, b, mar(a, b)]
    ligas.push(melhor)
    dentro.push(melhor[1])
    fora.splice(fora.indexOf(melhor[1]), 1)
  }
  return ligas
}

const guardados = new Map()
/**
 * `{ largura, altura, ilhas, ligas, semCasa, mexido }`: a primeira ilha é a principal, e `semCasa` guarda o `k` das que
 * ficam só com farol, ruína ou mato. O mapa cresce até caberem todas.
 */
export function planoDasIlhas(semente, jeito) {
  const chave = JSON.stringify([semente, ...DO_PLANO.map((k) => jeito?.[k]), jeito?.semCasa])
  let plano = guardados.get(chave)
  if (!plano) {
    plano = fazerPlano(semente, jeito || {})
    guardados.set(chave, plano)
    if (guardados.size > 6) guardados.delete(guardados.keys().next().value)
  }
  return plano
}

function fazerPlano(semente, jeito) {
  const mexido = DO_PLANO.some((k) => jeito[k] !== undefined)
  const { largura, altura, ilhas } = mexido ? planoMexido(semente, { ...FABRICA_DAS_ILHAS, ...jeito }) : planoDeFabrica(semente)
  const outras = ilhas.slice(1)
  const pequenas = outras.filter((i) => tamanhoDela(i) < PEQUENA_PARA_CASAS)
  // Pedir de volta o número que ela já teria não é mexer: a cidade sai igual à de sempre.
  const pediu = jeito.semCasa !== undefined && jeito.semCasa !== pequenas.length
  const semCasa = pediu ? [...outras].sort((a, b) => tamanhoDela(a) - tamanhoDela(b)).slice(0, Math.min(outras.length, jeito.semCasa)) : pequenas
  return { largura, altura, ilhas, ligas: ligarIlhas(ilhas), semCasa: new Set(semCasa.map((i) => i.k)), pequenas: pequenas.length, mexido: mexido || pediu }
}
const tamanhoDela = (i) => i.tamanho ?? i.r

const sorteio = (semente) => (k) => sorte(semente, 36, k) - 0.5

function planoDeFabrica(semente) {
  const q = sorteio(semente)
  const grande = fazerIlha(semente, 0, LARGURA / 2 + q(1) * 36, ALTURA / 2 + q(2) * 26, 66 + q(3) * 8, 56 + q(4) * 6)
  return { largura: LARGURA, altura: ALTURA, ilhas: espalharIlhas(semente, grande, TAMANHOS.map((r, k) => r * (1 + q(10 + k) * 0.16)), LARGURA, ALTURA) }
}

/** As menores vêm no fim da lista: pôr mais uma ilha não muda o tamanho das que já havia. */
function tamanhosDasOutras(semente, { quantas, outras, varia }) {
  const q = sorteio(semente)
  return Array.from({ length: quantas - 1 }, (_, k) => {
    const curva = TAMANHOS[k < TAMANHOS.length ? k : (k * 3 + 2) % TAMANHOS.length]
    return Math.max(MENOR_ILHA, outras * (1 + (curva / MEDIA - 1) * varia * 2) * (1 + q(10 + k) * 0.32 * varia))
  })
}

function planoMexido(semente, jeito) {
  const { principal, distancia, arruma } = jeito
  const q = sorteio(semente)
  const tamanhos = tamanhosDasOutras(semente, jeito)
  const formaDa = (k) => (jeito.forma === 'sortidas' ? SORTIDAS[Math.floor(sorte(semente, 39, k, 9) * SORTIDAS.length)] : jeito.forma)
  const [rx, ry] = [principal + (q(3) * 8 * principal) / 66, (principal * 56) / 66 + (q(4) * 6 * principal) / 66]
  /** A ilha `k` no lugar dado; a que tem água no meio nasce um pouco maior, para sobrar terra. */
  const fazer = (k, x, y, giro) => {
    const [a, b] = k ? raiosDaIlha(semente, k - 1, tamanhos[k - 1]) : [rx, ry]
    const cresce = k && ['lua', 'atol'].includes(formaDa(k)) ? 1.25 : 1
    return { ...ilhaDaForma({ forma: formaDa(k), semente, k, x, y, rx: a * cresce, ry: b * cresce, giro }), tamanho: k ? tamanhos[k - 1] : rx }
  }
  if (arruma === 'fila') return emFila(semente, fazer, tamanhos.length + 1, distancia)
  const alcance = alcanceDaIlha(fazer(0, 0, 0))
  const area = [(rx + ry) / 2, ...tamanhos].reduce((s, r) => s + Math.PI * (r + distancia / 2 + 6) ** 2, 0) / PARTE_CHEIA * (arruma === 'soltas' ? 1.3 : 1)
  // Perto do tamanho de sempre fica o mapa de sempre: mudar uma ilha só não arrasta as outras.
  const perto = Math.abs(area / (LARGURA * ALTURA) - 1) < 0.12
  const lado = perto ? 1 : Math.sqrt(area / (LARGURA * ALTURA))
  let [largura, altura] = [LARGURA * lado, ALTURA * lado].map((v) => Math.max(v, 2 * (alcance + (tamanhos.length ? MAR_DO_PORTO : MAR_DO_PORTO * 0.8))))
  for (;;) {
    ;[largura, altura] = [Math.round(largura), Math.round(altura)]
    const folga = (v) => alcance + MAR_DO_PORTO * 0.8 + v
    const grande = arruma === 'soltas'
      ? fazer(0, entre(mistura(folga(0), largura - folga(0), sorte(semente, 36, 5)), folga(0), largura - folga(0)), entre(mistura(folga(0), altura - folga(0), sorte(semente, 36, 6)), folga(0), altura - folga(0)))
      : fazer(0, entre(largura / 2 + (q(1) * 36 * largura) / LARGURA, folga(0), largura - folga(0)), entre(altura / 2 + (q(2) * 26 * altura) / ALTURA, folga(0), altura - folga(0)))
    const ilhas = jeito.forma === 'natural' && arruma === 'volta' ? espalharIlhas(semente, grande, tamanhos, largura, altura, distancia) : soltarNoMapa(semente, fazer, grande, tamanhos.length, largura, altura, distancia, arruma)
    if (ilhas.length > tamanhos.length) return { largura, altura, ilhas }
    largura *= 1.06
    altura *= 1.06
  }
}

/** Como `espalharIlhas`, medindo de beira a beira: serve para ilha de qualquer forma. */
function soltarNoMapa(semente, fazer, grande, quantas, largura, altura, vao, arruma) {
  const medir = (ilha) => {
    const alcance = alcanceDaIlha(ilha)
    // Um ponto a cada 4 ou 5 quadrados da beira: com menos, duas ilhas grandes se tocavam no meio de dois pontos.
    return { ilha, x: ilha.x, y: ilha.y, p: ilha.contorno(Math.round(entre(alcance * 1.4, 30, 160)), 1), alcance }
  }
  const ilhas = [grande]
  const postas = [medir(grande)]
  for (let k = 1; k <= quantas; k += 1) {
    const molde = medir(fazer(k, 0, 0))
    const m = molde.alcance + 7
    const alvo = vao + 6 + sorte(semente, 34, k - 1) * 12
    let melhor = null
    for (let t = 0; t < 90; t += 1) {
      const [x, y] = [mistura(m, largura - m, sorte(semente, 32, k - 1, t)), mistura(m, altura - m, sorte(semente, 33, k - 1, t))]
      if (x < m || y < m || x > largura - m || y > altura - m) continue
      const solta = arruma === 'soltas' ? sorte(semente, 34, k - 1, t) : null
      if (solta !== null && melhor && solta >= melhor.nota) continue
      // Lugar que já não ganha do melhor não precisa ser medido até o fim: a planta acompanha a alça.
      const basta = solta === null && melhor ? Math.max(vao, alvo - melhor.nota) : vao
      let longe = Infinity
      for (const o of postas) {
        longe = Math.min(longe, vaoEntre(o, molde, x, y, vao))
        if (longe < basta) break
      }
      if (longe < basta) continue
      const nota = solta ?? Math.abs(longe - alvo)
      if (!melhor || nota < melhor.nota) melhor = { nota, x, y }
    }
    if (!melhor) return ilhas
    const ilha = fazer(k, melhor.x, melhor.y)
    ilhas.push(ilha)
    postas.push(medir(ilha))
  }
  return ilhas
}

/** O mar entre a ilha posta e o molde da outra, se ela ficasse em `x, y`; de longe basta a conta das duas rodas. */
function vaoEntre(o, molde, x, y, vao) {
  const roda = comprimento(o.x - x, o.y - y) - o.alcance - molde.alcance
  if (roda > vao + 26) return roda
  // Uma dentro da outra também está longe da beira dela.
  const rumo = Math.atan2(y - o.y, x - o.x)
  if (comprimento(o.x - x, o.y - y) < o.ilha.largo(rumo) + molde.ilha.largo(rumo + Math.PI) * 0.5) return 0
  // Nem na lagoa do atol: a água dela é cavada e levaria um pedaço da outra.
  if (dentroDoContorno(o.p, x, y) || dentroDoContorno(molde.p, o.x - x, o.y - y)) return 0
  let menor = (vao + 26) ** 2
  const perto = molde.alcance + vao + 26
  for (const [ax, ay] of o.p) {
    if (comprimento(ax - x, ay - y) > perto) continue
    for (const [bx, by] of molde.p) menor = Math.min(menor, (ax - bx - x) ** 2 + (ay - by - y) ** 2)
  }
  // De ponto a ponto a conta sobra um pouco: a beira passa por fora deles.
  return Math.sqrt(menor) - 1.5
}

/** Uma atrás da outra, num colar que vira a cada fileira. O mapa sai do tamanho dele: sempre cabe. */
function emFila(semente, fazer, quantas, vao) {
  const ordem = Array.from({ length: quantas - 1 }, (_, k) => k + 1).sort((a, b) => sorte(semente, 34, a) - sorte(semente, 34, b))
  ordem.splice(Math.floor(quantas / 2), 0, 0)
  const rumo = (k) => (sorte(semente, 33, k, 7) - 0.5) * 0.7
  const caixas = ordem.map((k) => {
    const p = fazer(k, 0, 0, rumo(k)).contorno(30, 1)
    const [xs, ys] = [p.map((v) => v[0]), p.map((v) => v[1])]
    const mar = k ? 0 : MAR_DO_PORTO * 0.5
    return { k, x0: Math.min(...xs) - mar, x1: Math.max(...xs) + mar, y0: Math.min(...ys) - mar, y1: Math.max(...ys) + mar }
  })
  const larga = (c) => c.x1 - c.x0
  const area = caixas.reduce((s, c) => s + (larga(c) + vao) * (c.y1 - c.y0 + vao), 0)
  const limite = Math.max(...caixas.map(larga), Math.sqrt(area * 1.5)) + vao
  const fileiras = [[]]
  let usado = 0
  for (const c of caixas) {
    if (usado && usado + larga(c) > limite) {
      fileiras.push([])
      usado = 0
    }
    fileiras[fileiras.length - 1].push(c)
    usado += larga(c) + vao
  }
  const comprida = (f) => f.reduce((s, c) => s + larga(c) + vao, -vao)
  const largura = Math.ceil(Math.max(...fileiras.map(comprida)) + 28)
  let y = 14
  const ilhas = []
  fileiras.forEach((fileira, n) => {
    const alta = Math.max(...fileira.map((c) => c.y1 - c.y0))
    let x = (largura - comprida(fileira)) / 2
    const daVez = n % 2 ? [...fileira].reverse() : fileira
    daVez.forEach((c, i) => {
      const sobra = alta - (c.y1 - c.y0)
      const onda = 0.5 + 0.42 * Math.sin(i * 1.25 + sorte(semente, 33, n, 8) * VOLTA)
      ilhas.push(fazer(c.k, x - c.x0, y + sobra * onda - c.y0, rumo(c.k)))
      x += larga(c) + vao
    })
    y += alta + vao
  })
  ilhas.sort((a, b) => a.k - b.k)
  return { largura, altura: Math.ceil(y - vao + 14), ilhas }
}
