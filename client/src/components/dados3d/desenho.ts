/**
 * DADOS 3D, o desenho num canvas 2D: sombra, faces com luz própria, o número levado ao plano da face por uma
 * afim (exata para o plano) e o destaque do 20/1 natural. Só CanvasRenderingContext2D, sem WebGL.
 * Porte de docs/design/dado-de-teste/dados-3d.html:1667-1797.
 */
import { LUZ, MEIO, OLHO, SEN, projetar, type Cena } from '../../lib/dados3d/camera'
import type { Material } from '../../lib/dados3d/estilos'
import { profundidade, saidaSuave, type Arremesso, type CorpoNaMesa, type Pose } from '../../lib/dados3d/lance'
import type { PlanoDaMarca } from '../../lib/dados3d/solidos'
import { escalar, girar, normalizar, ponto, somar, subtrair, type Vetor } from '../../lib/dados3d/vetores'

/** O destaque do 20 natural (raios de latão) e do 1 natural (anel de brasa); `p` de 0 a 1. */
export interface DestaqueNatural {
  tipo: 20 | 1
  p: number
}

type PontoNaTela = readonly [number, number]
type Afim = [number, number, number, number, number, number]

function desenharSombra(ctx: CanvasRenderingContext2D, cena: Cena, corpo: CorpoNaMesa, pose: Pose): void {
  const { pos } = pose
  const subida = Math.max(0, pos[1] - corpo.solido.inraio * corpo.escala)
  const chao = projetar([pos[0] + 0.12 * corpo.escala + 0.42 * subida, 0, pos[2] + 0.1 * corpo.escala + 0.3 * subida], cena)
  const raio = cena.px * chao[2] * corpo.solido.raio * corpo.escala * (1.05 + 0.2 * subida)
  const forca = (0.55 / (1 + 0.9 * subida)) * pose.opacidade
  ctx.save()
  ctx.translate(chao[0], chao[1])
  ctx.scale(1, SEN * 0.92)
  const sombra = ctx.createRadialGradient(0, 0, 0, 0, 0, raio)
  sombra.addColorStop(0, `rgba(0,0,0,${forca})`)
  sombra.addColorStop(0.5, `rgba(0,0,0,${forca * 0.5})`)
  sombra.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sombra
  ctx.beginPath()
  ctx.arc(0, 0, raio, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A afim que leva o triângulo do plano da marca ao triângulo na tela. */
function afim(L: PlanoDaMarca, S: readonly [PontoNaTela, PontoNaTela, PontoNaTela]): Afim {
  const l1x = L[1][0] - L[0][0]
  const l1y = L[1][1] - L[0][1]
  const l2x = L[2][0] - L[0][0]
  const l2y = L[2][1] - L[0][1]
  const s1x = S[1][0] - S[0][0]
  const s1y = S[1][1] - S[0][1]
  const s2x = S[2][0] - S[0][0]
  const s2y = S[2][1] - S[0][1]
  const det = l1x * l2y - l2x * l1y
  const a = (s1x * l2y - s2x * l1y) / det
  const c = (s2x * l1x - s1x * l2x) / det
  const b = (s1y * l2y - s2y * l1y) / det
  const d = (s2y * l1x - s1y * l2x) / det
  return [a, b, c, d, S[0][0] - a * L[0][0] - c * L[0][1], S[0][1] - b * L[0][0] - d * L[0][1]]
}

/** Um dado: faces de frente com luz própria; o número levado ao plano da face pela afim. */
function desenharCorpo(ctx: CanvasRenderingContext2D, cena: Cena, corpo: CorpoNaMesa, pose: Pose, mat: Material): void {
  const { solido, escala } = corpo
  const { pos, q } = pose
  const { dpr } = cena
  const pontos: Vetor[] = solido.vertices.map((v) => projetar(somar(escalar(girar(q, v), escala), pos), cena))
  const naTela = (i: number): PontoNaTela => [pontos[i][0], pontos[i][1]]
  ctx.lineJoin = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const traco = 1.3 * Math.max(0.75, Math.min(1, escala))
  for (const face of solido.faces) {
    const n = girar(q, face.normal)
    const centro = somar(escalar(girar(q, face.centro), escala), pos)
    const frente = ponto(n, normalizar(subtrair(OLHO, centro)))
    if (frente <= 0) continue
    const luz = mat.amb + mat.kd * Math.max(0, ponto(n, LUZ))
    const brilho = Math.max(0, ponto(n, MEIO)) ** mat.brilho * mat.ks
    const cor = mat.base.map((k) => Math.min(255, Math.round(k * luz + 255 * brilho)))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalAlpha = pose.opacidade
    ctx.beginPath()
    face.indices.forEach((i, k) => (k === 0 ? ctx.moveTo(pontos[i][0], pontos[i][1]) : ctx.lineTo(pontos[i][0], pontos[i][1])))
    ctx.closePath()
    ctx.fillStyle = `rgb(${cor[0]},${cor[1]},${cor[2]})`
    ctx.fill()
    ctx.strokeStyle = mat.contorno
    ctx.lineWidth = traco
    ctx.stroke()
    // O número some de leve nas faces quase de lado (ficaria um borrão).
    const nitidez = Math.min(1, Math.max(0, (frente - 0.12) / 0.3))
    if (nitidez <= 0) continue
    const tela: readonly [PontoNaTela, PontoNaTela, PontoNaTela] = [naTela(face.indices[0]), naTela(face.indices[1]), naTela(face.indices[2])]
    ctx.globalAlpha = pose.opacidade * nitidez
    ctx.fillStyle = mat.tinta
    for (const m of face.marcas) {
      const a = afim(m.local, tela)
      ctx.setTransform(a[0] * dpr, a[1] * dpr, a[2] * dpr, a[3] * dpr, a[4] * dpr, a[5] * dpr)
      ctx.font = m.fonte
      ctx.fillText(m.texto, 0, m.tamanho * 0.06)
      if (m.sublinhar) ctx.fillRect(-0.18 * m.tamanho, 0.44 * m.tamanho, 0.36 * m.tamanho, 0.072 * m.tamanho)
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalAlpha = 1
}

/** 20 natural: raios de latão; 1 natural: um anel de brasa. Só no teste, em volta do único dado. */
function desenharDestaque(ctx: CanvasRenderingContext2D, cena: Cena, centro: Vetor, destaque: DestaqueNatural, camada: 'atras' | 'frente'): void {
  const p = destaque.p
  if (p <= 0 || p >= 1) return
  const r = cena.px * centro[2]
  ctx.save()
  ctx.translate(centro[0], centro[1])
  if (destaque.tipo === 20 && camada === 'atras') {
    const halo = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.2)
    halo.addColorStop(0, `rgba(243,186,102,${0.32 * (1 - p)})`)
    halo.addColorStop(1, 'rgba(243,186,102,0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2)
    ctx.fill()
  }
  if (destaque.tipo === 20 && camada === 'frente') {
    const sai = saidaSuave(p)
    ctx.strokeStyle = `rgba(243,186,102,${1 - p})`
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + 0.13
      const de = r * (1.25 + 0.35 * sai)
      const ate = r * (1.45 + 0.85 * sai)
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * de, Math.sin(a) * de * 0.85)
      ctx.lineTo(Math.cos(a) * ate, Math.sin(a) * ate * 0.85)
      ctx.stroke()
    }
  }
  if (destaque.tipo === 1 && camada === 'frente') {
    const raio = r * (1.15 + 0.35 * saidaSuave(p))
    ctx.strokeStyle = `rgba(226,100,90,${0.75 * (1 - p)})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, r * 0.15, raio, raio * SEN, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/** A mesa inteira num instante: limpa, sombras, destaque de trás, dados do fundo para a frente, destaque da frente. */
export function desenharMesa(ctx: CanvasRenderingContext2D, cena: Cena, A: Arremesso | null, poses: readonly Pose[] | null, mat: Material, destaque: DestaqueNatural | null): void {
  ctx.setTransform(cena.dpr, 0, 0, cena.dpr, 0, 0)
  ctx.clearRect(0, 0, cena.largura, cena.altura)
  if (!A || !poses) return
  ctx.fontStretch = 'condensed'
  A.lances.forEach((L, i) => desenharSombra(ctx, cena, L.corpo, poses[i]))
  const centro = destaque ? projetar(poses[0].pos, cena) : null
  if (destaque && centro) desenharDestaque(ctx, cena, centro, destaque, 'atras')
  const ordem = poses.map((_, i) => i).sort((a, b) => profundidade(poses[a]) - profundidade(poses[b]))
  for (const i of ordem) desenharCorpo(ctx, cena, A.lances[i].corpo, poses[i], mat)
  if (destaque && centro) desenharDestaque(ctx, cena, centro, destaque, 'frente')
}
