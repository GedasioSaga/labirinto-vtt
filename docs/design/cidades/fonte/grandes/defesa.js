/** A DEFESA DE FORA: uma segunda muralha em volta da primeira (lisa, em dentes ou em estrela), com a vala e o barranco. */
import { comprimento, curto, dentroDoContorno, distanciaDoRetangulo, pontoMaisPerto } from '../contas.js'
import { cantosDoMonumento } from '../imperio/obstaculos.js'
import { deFabrica, faixa, intocaveis, liga, medida, opcoes, quadrados } from './controles.js'
import { afastar, aoRedor, voltaDaCidade } from './muros.js'

export const ESCOLHAS_DA_DEFESA = [
  opcoes('feitio', 'Traçado', [['dupla', 'Muralha dupla'], ['dentes', 'Em dentes'], ['estrela', 'Em estrela']], 'dupla', { aVista: true }),
  opcoes('vala', 'Vala', [['nao', 'Sem vala'], ['seca', 'Seca'], ['agua', 'Com água']], 'agua', { aVista: true }),
  medida('longe', 'Distância da primeira', [8, 26, 1], 12, { dizer: quadrados }),
  medida('cada', 'Uma ponta a cada', [16, 60, 2], 28, { aVista: true, dizer: quadrados }),
  medida('largura', 'Largura do muro', [1.5, 4, 0.5], 2, { dizer: quadrados }),
  faixa('larga', 'Largura da vala', ['Estreita', 'Larga'], 0.4),
  liga('dique', 'Barranco', 'Terra alta e gramada do lado de fora', true),
]
const DE_FABRICA = deFabrica(ESCOLHAS_DA_DEFESA)
/** Mais perto que isto as duas muralhas se encostariam. */
const MENOR_DISTANCIA = 5
const valaDe = (e) => 1.6 + e.larga * 2.2

export function assentar(estado, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const anel = voltaDaCidade(estado)
  if (!anel) return null
  const { largura: L, altura: A } = estado
  // O cemitério e o acampamento ficam do lado de fora: a obra passa por dentro deles, nunca por cima.
  const deFora = (estado.monumentos || []).filter((m) => !dentroDoContorno(anel.p, m.x, m.y)).map((m) => cantosDoMonumento(m))
  const livre = ({ linhas }) => !linhas.some(([p, r]) => deFora.some((P) => p.some((b, i) => i && distanciaDoRetangulo(P, p[i - 1], b) < r + 1)))
  // Onde não há espaço a obra inteira encolhe: primeiro sai o barranco, depois a vala, e a segunda muralha chega mais perto.
  const folga = Math.min(...anel.p.map(([x, y]) => Math.min(x, y, L - x, A - y))) - 5
  const temVala = e.vala !== 'nao'
  for (const aperto of deFora.length ? [1, 0.7, 0.5] : [1]) for (const [comVala, comDique] of [[temVala, e.dique], [temVala, false], [false, false]]) {
    const teto = folga * aperto - e.largura / 2 - (comVala ? valaDe(e) * 2 + 2 : 0) - (comDique ? 4.6 : 0)
    const r = teto < MENOR_DISTANCIA ? null : porFora(estado, anel, e, { teto, comVala, comDique })
    if (r && livre(r)) return r
  }
  return e.feitio === 'dupla' && !anel.varias ? porDentro(estado, anel, e) : null
}

function porFora({ largura: L, altura: A }, anel, escolhas, { teto, comVala, comDique }) {
  const e = { ...escolhas, teto, longe: Math.min(escolhas.longe, escolhas.feitio === 'dupla' ? teto : teto - 3) }
  const volta = aoRedor(anel.p, L, A)
  const p = e.feitio === 'dupla' ? afastar(anel.p, e.longe, L, A) : e.feitio === 'dentes' ? dentes(volta, e) : estrela(volta, e)
  if (!p) return null
  const muro = { p, fechada: true, largura: e.largura, cadaTorre: e.feitio === 'dupla' ? 24 : 999, quina: { dupla: 28, dentes: 40, estrela: 178 }[e.feitio] }
  // A vala acompanha as pontas de longe, sem entrar em cada dente.
  const [deQuem, fora] = { dupla: [anel.p, e.longe], dentes: [anel.p, e.longe + 6], estrela: [p, 0] }[e.feitio]
  const daVala = !comVala ? null : afastar(deQuem, fora + e.largura / 2 + valaDe(e) + 1.2, L, A)
  const doDique = !comDique ? null : afastar(deQuem, fora + e.largura / 2 + (daVala ? valaDe(e) * 2 + 1.2 : 0) + 3, L, A)
  const fechar = (v) => [...v, v[0]]
  return {
    posta: { x: p[0][0], y: p[0][1], r: 0, p, vala: daVala, dique: doDique },
    muralhas: [muro],
    formas: daVala && e.vala === 'agua' ? [{ faz: 'agua', p: fechar(daVala), raio: curto(valaDe(e)), beira: 'cais' }] : [],
    linhas: [[fechar(p), e.largura / 2 + 1.4], ...(daVala ? [[fechar(daVala), valaDe(e) + 1]] : []), ...(doDique ? [[fechar(doDique), 2]] : [])],
  }
}

/** Sem espaço do lado de fora, a que já existe vira a de fora, e a segunda nasce dentro dela, com a vala no meio. */
function porDentro(estado, anel, e) {
  const { largura: L, altura: A } = estado
  const p = afastar(anel.p, -e.longe, L, A)
  if (!p || p.length < 6) return null
  const volta = [...p, p[0]]
  if (intocaveis(estado).some(([x, y, r]) => pontoMaisPerto(volta, x, y).d < r + e.largura)) return null
  const vao = e.longe - anel.largura / 2 - e.largura / 2
  const raio = Math.min(valaDe(e), vao / 2 - 1.4)
  const vala = e.vala === 'nao' || raio < 1 ? null : afastar(anel.p, -(anel.largura / 2 + vao / 2), L, A)
  const daVala = vala && [...vala, vala[0]]
  return {
    posta: { x: p[0][0], y: p[0][1], r: 0, p, vala, dique: null, raio: curto(raio) },
    muralhas: [{ p, fechada: true, largura: e.largura, cadaTorre: 24, quina: 28 }],
    formas: daVala && e.vala === 'agua' ? [{ faz: 'agua', p: daVala, raio: curto(raio), beira: 'cais' }] : [],
    linhas: [[volta, e.longe / 2 + 1.5], ...(daVala ? [[daVala, vao / 2 + 0.5]] : [])],
  }
}

/** Um dente depois do outro: as pontas para fora, as covas quase na primeira muralha. */
function dentes(volta, e) {
  const n = Math.max(6, Math.round(volta.total / e.cada)) * 2
  return Array.from({ length: n }, (_, k) => volta.em((volta.total * k) / n, k % 2 ? Math.max(4, e.longe - 6) : e.longe + 3))
}
/** Os baluartes: pontas de flecha largas, ligadas por muros retos. */
function estrela(volta, e) {
  const n = Math.max(4, Math.round(volta.total / Math.max(26, e.cada * 1.6)))
  const cada = volta.total / n
  const perto = Math.min(Math.max(4, e.longe * 0.42), e.teto * 0.45)
  const meia = Math.min(cada * 0.34, 17, (e.teto - perto) / 1.15)
  return Array.from({ length: n }, (_, k) => {
    const s = (k + 0.5) * cada
    return [[-meia * 0.62, perto], [-meia, perto + meia * 0.55], [0, perto + meia * 1.15], [meia, perto + meia * 0.55], [meia * 0.62, perto]].map(([ds, fora]) => volta.em(s + ds, fora))
  }).flat().filter((v, i, todos) => i === 0 || comprimento(v[0] - todos[i - 1][0], v[1] - todos[i - 1][1]) > 1)
}

export function pecas({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  const o = []
  const raio = posta.raio ?? valaDe(e)
  const fechar = (v) => [...v, v[0]]
  if (posta.vala && e.vala === 'seca') {
    o.push({ f: 'faixa', p: fechar(posta.vala), a: curto(raio * 2 + 1), z0: 0, z1: 0, m: 'terra', c: [124, 100, 70], chao: true, semSombra: true })
    o.push({ f: 'faixa', p: fechar(posta.vala), a: curto(raio * 1.1), z0: 0, z1: 0, m: 'terra', c: [82, 66, 48], chao: true, semSombra: true })
  }
  if (posta.dique) {
    o.push({ f: 'faixa', p: fechar(posta.dique), a: 3.4, z0: 0, z1: 1.2, m: 'grama', c: [108, 128, 68], chao: true })
    o.push({ f: 'faixa', p: fechar(posta.dique), a: 1.3, z0: 0, z1: 0.5, m: 'grama', c: [138, 156, 88], chao: true })
  }
  return o
}
