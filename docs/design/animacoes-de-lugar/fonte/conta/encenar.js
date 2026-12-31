// A ENCENAÇÃO: junta a animação, a imagem, o palco e as escolhas numa lista de passos de pintura. Não toca na tela: o motor da página e o olhar.py
// pintam a mesma lista, e o teste confere a lista sem abrir nada.
import { andar, corDe, gaveta, mistura, mola, prende, sorteio, suave, trecho } from './curvas.js'
import { cobrir, compor, entreRetangulos } from './composicao.js'
import { LETREIROS } from '../pintura/letreiros.js'

/** A partir daqui nada mais se mexe: os últimos 3% são a imagem parada, limpa e inteira. */
export const REPOUSO = 0.97
export const CURTA_S = 1
export const CALMA_S = 2.2
export const DURACAO_MIN_S = 3
export const DURACAO_MAX_S = 8

export const OPCOES_DE_FABRICA = { nome: '', linha: '', duracaoS: null, forca: 1, cor: null, letreiro: null, particulas: 1, camera: 'propria', curta: false, reduzirMovimento: false, volume: 1 }
export const CAMERAS = { propria: 'A da animação', longe: 'De longe', perto: 'De perto', cima: 'De cima', baixo: 'De baixo', esquerda: 'Da esquerda', direita: 'Da direita' }

export function duracaoDe(estilo, o) {
  if (o.reduzirMovimento) return CALMA_S
  if (o.curta) return CURTA_S
  return prende(o.duracaoS ?? estilo.info.duracaoS, DURACAO_MIN_S, DURACAO_MAX_S)
}
/** O instante da animação (0 a 1) no segundo `t`. A versão curta começa logo antes do instante forte e assenta. */
export function instanteEm(estilo, o, t) {
  const x = prende(t / duracaoDe(estilo, o))
  if (o.reduzirMovimento) return x >= REPOUSO ? 1 : x
  const u = o.curta ? mistura(estilo.info.curta, 1, gaveta(x)) : x
  return u >= REPOUSO ? 1 : u / REPOUSO
}

const CANTO_CHEIO = [0, 0, 1, 1]
/** Uma peça de pé: x e y são o meio. */
export function peca(x, y, w, h, { giro = 0, uv = CANTO_CHEIO, cor = [1, 1, 1, 1], mais = [1, 0, 0, 0], ancora = [0.5, 0.5] } = {}) {
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  const canto = (a, b) => { const [px, py] = [(a - ancora[0]) * w, (b - ancora[1]) * h]; return [x + px * c - py * s, y + px * s + py * c, 1] }
  return [...canto(0, 0), ...canto(1, 0), ...canto(0, 1), ...canto(1, 1), ...uv, ...cor, ...mais]
}
/** Uma folha com dobradiça: gira em volta de uma das bordas, com a perspectiva de quem está no meio do palco. `ang` em radianos, 0 = de frente. */
export function folhaComDobradica(k, [x, y, w, h], lado, ang, { uv = CANTO_CHEIO, cor = [1, 1, 1, 1], mais = [1, 0, 0, 0] } = {}) {
  const foco = k.H * 1.7
  const [c, s] = [Math.cos(ang), Math.sin(ang)]
  const ponto = (px, py, z) => { const w1 = Math.max(0.08, (foco + z) / foco); return [k.W / 2 + (px - k.W / 2) / w1, k.H / 2 + (py - k.H / 2) / w1, w1] }
  const canto = (a, b) => {
    if (lado === 'esquerda') return ponto(x + a * w * c, y + b * h, a * w * s)
    if (lado === 'direita') return ponto(x + w - (1 - a) * w * c, y + b * h, (1 - a) * w * s)
    return ponto(x + a * w, y + b * h * c, b * h * s)
  }
  return [...canto(0, 0), ...canto(1, 0), ...canto(0, 1), ...canto(1, 1), ...uv, ...cor, ...mais]
}
/** Poeira, fagulha, gota: cada grão é uma conta do instante, então pular e voltar dá sempre o mesmo quadro. */
export function graos(k, { n, semente = 1, de = 0, ate = 0.9, vida = 0.3, area, tam = [2, 6], cor, vel = [0, -60], abre = 0, balanco = 14, duro = 1.6, cheio = 0, alfa = 0.8 }) {
  const r = sorteio(semente)
  const s = []
  const total = Math.round(n * k.particulas)
  for (let i = 0; i < total; i++) {
    const [a, b, c, d, e, f] = [r(), r(), r(), r(), r(), r()]
    const v = vida * (0.6 + 0.8 * c)
    const idade = (k.u - (de + a * Math.max(0, ate - de - v))) / v
    if (idade <= 0 || idade >= 1) continue
    const x = area[0] + b * area[2]
    const y = area[1] + d * area[3]
    const g = idade * (0.6 + 0.8 * e)
    const px = x + (vel[0] + (b - 0.5) * abre + Math.sin(idade * 5 + f * 6.3) * balanco) * g * k.pt
    const py = y + vel[1] * g * k.pt + (d - 0.5) * abre * g * 0.6 * k.pt
    const t = mistura(tam[0], tam[1], f ** 2) * k.pt
    s.push(...peca(px, py, t * 2, t * 2, { cor: [...cor, alfa * Math.sin(Math.PI * idade) ** 0.8], mais: [duro, cheio, 0, 0] }))
  }
  return s
}

const DE_ONDE = { longe: { zoom: 0.62, solto: true }, perto: { zoom: 2 }, cima: { zoom: 1.45, fy: 0.1, dy: -1 }, baixo: { zoom: 1.45, fy: 0.9, dy: 1 }, esquerda: { zoom: 1.45, fx: 0.08, dx: -1 }, direita: { zoom: 1.45, fx: 0.92, dx: 1 } }
/** A câmera que olha a imagem: começa cobrindo o palco e termina com a imagem inteira no lugar dela. */
export function camera(k, { zoom = 1.2, fx = 0.5, fy = 0.5, dx = 0, dy = -1, de = 0, ate = 0.92, curva = andar, fundo = 46 } = {}) {
  const c = { zoom, fx, fy, dx, dy, ...DE_ONDE[k.camera] }
  const e = curva(trecho(k.u, de, ate))
  const z = 1 + (c.zoom - 1) * k.forca
  const [x, y, w, h] = k.I
  const inicio = c.solto ? [x + w * (1 - c.zoom) / 2, y + h * (1 - c.zoom) / 2, w * c.zoom, h * c.zoom] : cobrir(k.W, k.H, k.proporcao, Math.max(1, z), c.fx, c.fy)
  const volta = (1 - e) * fundo * k.pt * k.forca
  return { uR: entreRetangulos(inicio, k.I, e), uDesvio: [c.dx * volta, c.dy * volta], uMacia: (1 - e) * 110 * k.pt, e }
}
/** A câmera de cena montada (mesa, parede): o palco inteiro aproxima e recua. Devolve o que o desenho usa e a conta para as peças. */
export function cena(k, { zoom = 1.4, fx = 0.5, fy = 0.5, dx = 0, dy = -1, de = 0, ate = 0.9, curva = andar, fundo = 30 } = {}) {
  const c = { zoom, fx, fy, dx, dy, ...DE_ONDE[k.camera] }
  const e = curva(trecho(k.u, de, ate))
  const z = c.solto ? c.zoom ** (1 - e) : (1 + (c.zoom - 1) * k.forca) ** (1 - e)
  const alvo = [k.I[0] + k.I[2] * c.fx, k.I[1] + k.I[3] * c.fy]
  const m = [mistura(alvo[0], k.W / 2, e), mistura(alvo[1], k.H / 2, e)]
  const em = ([x, y, w, h]) => [k.W / 2 + (x - m[0]) * z, k.H / 2 + (y - m[1]) * z, w * z, h * z]
  const volta = (1 - e) * fundo * k.pt * k.forca
  return { uMundo: [z, m[0], m[1]], uR: em(k.I), uDesvio: [c.dx * volta, c.dy * volta], em, z, e }
}

/** O letreiro no lugar dele, ou em `onde`. `revela` de 0 a 1; `brilho` corre a luz pela placa. */
export function letreiro(k, revela, { onde = k.L, brilho = 0, clara = 1, para = null } = {}) {
  if (!k.L || (revela <= 0 && !k.letra.placa)) return []
  const l = k.letra
  return [{ p: 'letreiro', para, limpa: Boolean(para), area: para ? null : onde, u: { uL: para ? [0, 0, k.L[2], k.L[3]] : onde, uModo: l.modo, uTemPlaca: l.placa ? 1 : 0, uRevela: suave(revela) * 0.35 + prende(revela) * 0.65, uBase: k.linha ? 1 : 0, uBrilho: brilho, uTinta: corDe(l.tinta), uLinha: corDe(l.linha), uClara: clara }, t: { uLetra: 'letra', uPlaca: l.placa ? 'placa' : 'ruido' } }]
}
/** A placa que chega girando na dobradiça e trava. */
export function placaQueGira(k, u, { onde = k.L, lado = k.deLado ? 'esquerda' : 'alto', revela, brilho = 0, clara = 1 }) {
  if (!k.L || u <= 0) return []
  const ang = (1 - mola(u, 1.5, 5)) * 1.45
  return [...letreiro(k, revela, { brilho, clara, para: 'viva' }), { p: 'peca', t: { uTex: 'viva' }, s: folhaComDobradica(k, onde, lado, ang, { mais: [1 - Math.abs(Math.sin(ang)) * 0.6, 0, 0, 0] }) }]
}

/** Menos movimento: nada anda. O lugar sai da sombra por planos, do perto para o longe, e o nome acende junto. */
function passagemCalma(k) {
  const u = suave(k.u)
  return [{ p: 'calma', mistura: 'cheia', u: { uAbre: u, uR: k.I, uDesvio: [0, 0] } }, ...letreiro(k, 1, {}).map((p) => ({ ...p, u: { ...p.u, uClara: 0.3 + 0.7 * u } })), { p: 'veu', u: { uVeu: [0.03, 0.025, 0.02, 0.9 * (1 - suave(k.u * 1.6))] }, area: k.L ?? [0, 0, 1, 1] }]
}

/**
 * Monta tudo o que não muda a cada quadro. `letra` diz ao dono da tela como escrever o nome (ele tem a fonte; aqui não há tela).
 * `alvos` são as texturas a criar; `assados`, os passos que as pintam uma vez; `quadro(t)`, a lista do segundo `t`.
 */
export function encenar(estilo, { W, H, proporcao, tons, opcoes }) {
  const o = { ...OPCOES_DE_FABRICA, ...opcoes }
  const nome = String(o.nome ?? '').trim()
  const linha = String(o.linha ?? '').trim()
  const idDaLetra = LETREIROS[o.letreiro] ? o.letreiro : estilo.info.letreiro
  const pt = Math.min(W, H * 1.6) / 1728 * 1.6
  const lugar = compor(W, H, proporcao, nome !== '', linha !== '', (estilo.info.folga ?? 0) * pt)
  const k = {
    W, H, pt, I: lugar.imagem, L: lugar.letreiro, deLado: lugar.deLado, sem: lugar.semImagem, proporcao: proporcao ?? W / H, tons, linha,
    forca: prende(o.forca, 0.2, 1.8), particulas: prende(o.particulas, 0, 2), camera: o.camera, cor: corDe(o.cor ?? estilo.info.cor), letra: { ...LETREIROS[idDaLetra], id: idDaLetra },
  }
  const alvos = { ruido: { w: 512, h: 512, mip: true, repete: true } }
  const assados = [{ p: 'assarRuido', para: 'ruido', mistura: 'cheia' }]
  const assar = (id, p, w, h, u = {}, mais = {}) => { alvos[id] = { w: Math.max(2, Math.round(w)), h: Math.max(2, Math.round(h)), mip: true, ...mais }; assados.push({ p, para: id, mistura: 'cheia', u: { uCor: k.cor, uSemente: 0, ...u } }) }
  if (k.L) {
    alvos.viva = { w: Math.round(k.L[2]), h: Math.round(k.L[3]) }
    if (k.letra.placa) assar('placa', 'assarPlaca', k.L[2], k.L[3], { uTipo: k.letra.placa, uCor: corDe(k.letra.base ?? '#8a7458') })
  }
  if (!o.reduzirMovimento) estilo.assar?.(k, assar)
  const D = duracaoDe(estilo, o)
  const comuns = { uPt: pt, uForca: k.forca, uCor: k.cor, uFim: k.I, uSem: k.sem ? 1 : 0, uR: k.I, uDesvio: [0, 0], uMacia: 0 }
  return {
    k, alvos, assados, comuns, duracaoS: D,
    letra: k.L ? { w: Math.round(k.L[2]), h: Math.round(k.L[3]), ...k.letra, alcance: Math.max(3, k.L[3] * 0.045), nome: k.letra.maiusculas ? nome.toLocaleUpperCase('pt-BR') : nome, linha } : null,
    quadro(tS) {
      const u = instanteEm(estilo, o, tS)
      const agora = { ...k, u, s: Math.min(tS, D * REPOUSO) }
      return { u, comuns: { ...comuns, uU: u, uS: agora.s }, passos: o.reduzirMovimento ? passagemCalma(agora) : estilo.quadro(agora) }
    },
  }
}
