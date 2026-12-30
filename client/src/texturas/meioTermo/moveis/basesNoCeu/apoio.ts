/**
 * O QUE AS PEÇAS DAS BASES NO CÉU TÊM EM COMUM (30/12/2026): a cúpula em gomos com o verdete escorrido, o telhado em cone, a mansarda com a
 * janela em arco acesa, a balaustrada de latão e a água que brilha. Na obra em fatias das máquinas a vapor (`../vapor/apoio.ts`): px de 56
 * por casa, a origem no meio da peça e o y para baixo.
 */
import { fbm, misturar, passoSuave, type Rgb } from '../../../ruido'
import type { Obra, Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { beira, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, uniao, type Forma } from '../formas'
import { FULIGEM, porRebites, rebitesEmRoda } from '../vapor/apoio'

export const VOLTA = Math.PI * 2
/** O vidro aceso visto de fora, e o apagado. */
export const VIDRO_ACESO: Rgb = [0xff, 0xc8, 0x6a]
const MIOLO_ACESO: Rgb = [0xff, 0xec, 0xb8]
export const VIDRO_APAGADO: Rgb = [0x55, 0x62, 0x6c]
const VERDETE: Rgb = [0x9c, 0xc4, 0xb0]
const ESCORRIDO: Rgb = [0x6a, 0x54, 0x40]

/** O sorteio de 0 a 1 de cada peça solta: dois números vizinhos caem longe um do outro, e nada sai em fila. */
export function sorte(n: number): number {
  let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  return ((h ^ (h >>> 13)) >>> 0) / 0x100000000
}

/** O sorteio liso no ponto, em volta de zero, para a mancha que não se repete na peça. */
const mancha = (x: number, y: number, base: number, n: number): number => fbm(x / 900 + 0.5, y / 900 + 0.5, base, 3, n)

/** O cobre que o tempo esverdeou: manchas claras no alto e o escorrido pardo descendo do meio para a beira. */
export const comVerdete = (cx: number, cy: number, quanto: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [dx, dy] = [x - cx, y - cy]
  const a = Math.atan2(dy, dx) / VOLTA + 0.5
  puxar(s, VERDETE, quanto * passoSuave(-0.05, 0.5, mancha(x, y, 34, n)))
  puxar(s, ESCORRIDO, quanto * 0.7 * passoSuave(0.12, 0.6, fbm(a, Math.hypot(dx, dy) / 1400, 46, 2, n + 7)))
}

/** As costuras de uma cobertura redonda: `quantos` gomos com o friso de metal, e as fiadas nos raios dados (partes de `r`). */
export const emGomos = (cx: number, cy: number, r: number, quantos: number, fiadas: readonly number[], friso: Rgb | null, meia = 1.3): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [dx, dy] = [x - cx, y - cy]
  const d = Math.hypot(dx, dy)
  const setor = VOLTA / quantos
  const fora = ((Math.atan2(dy, dx) % setor) + setor) % setor
  const lado = Math.min(fora, setor - fora) * d
  // Cada gomo é um pouco abaulado: escurece perto da costura.
  s[3] -= 0.1 * dentro(lado - meia - 3, 5)
  for (const f of fiadas) s[3] -= 0.16 * dentro(Math.abs(d - f * r) - 0.6, 1)
  if (friso !== null) {
    puxar(s, friso, dentro(lado - meia, 0.8))
    s[3] += 0.12 * dentro(lado - meia * 0.4, 0.8)
  } else s[3] -= 0.2 * dentro(lado - meia * 0.5, 0.9)
}

/** A luz de um cone: cada água do telhado pega a luz do lado dela, por igual do alto à beira. */
export const noCone = (cx: number, cy: number, forca: number, aguas = 0): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  let a = Math.atan2(y - cy, x - cx)
  if (aguas > 0) a = (Math.floor((a / VOLTA) * aguas) + 0.5) * (VOLTA / aguas)
  s[3] -= forca * (0.79 * Math.cos(a) + 0.61 * Math.sin(a))
}

/** As telhas em fiadas de uma cobertura redonda, desencontradas. */
export const emTelhas = (cx: number, cy: number, fiada: number, telha: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [dx, dy] = [x - cx, y - cy]
  const d = Math.hypot(dx, dy)
  const f = Math.floor(d / fiada)
  const quantas = Math.max(6, Math.round((VOLTA * (f + 0.5) * fiada) / telha))
  const u = (Math.atan2(dy, dx) / VOLTA + 0.5) * quantas + (f % 2) * 0.5
  const t = Math.floor(u)
  const sorte = ((Math.imul(t + f * 131 + n, 0x9e3779b1) >>> 12) & 255) / 255
  s[3] += (sorte - 0.5) * 0.16 - 0.2 * dentro(Math.min(u - t, t + 1 - u) * telha - 0.5, 1) - 0.24 * passoSuave(0.7, 1, d / fiada - f)
}

/** O vidro aceso: o miolo claro e a cor que não apaga na sombra. */
export const aceso = (cx: number, cy: number, r: number, forca = 0.75): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const d = Math.hypot(x - cx, y - cy) / r
  puxar(s, MIOLO_ACESO, 0.85 * Math.max(0, 1 - d))
  s[4] = Math.max(s[4], forca)
}

export const corDoVidro = (ligado: boolean): Rgb => (ligado ? VIDRO_ACESO : VIDRO_APAGADO)

/**
 * A mansarda: a janela em arco que sai do telhado e olha para fora, no raio `r` e no ângulo `ang`. De cima vê-se o telhadinho dela e o vidro
 * deitado na beira.
 */
export function porMansarda(o: Obra, r: number, ang: number, z: number, { telha, metal, ligado, k = 1 }: { telha: Cor; metal: Cor; ligado: boolean; k?: number }, n: number, camada: number): void {
  const q = o.em(Math.cos(ang) * r, Math.sin(ang) * r, ang)
  const vidro = uniao(caixa(1 * k, -7 * k, 8 * k, 7 * k), elipse(8 * k, 0, 6 * k, 7 * k))
  if (ligado) q.chapa(elipse(20 * k, 0, 16 * k, 14 * k), z + 0.3, VIDRO_ACESO, n, { camada, alfa: 0.34, contorno: 0, bisel: 0, suave: 7, pincel: (_x, _y, s) => { s[4] = 0.8 } })
  q.bloco(caixa(-15 * k, -10 * k, 4 * k, 10 * k, 2), z, z + 7, telha, n + 1, { camada, bisel: 2.2, contorno: 0.46, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] += (y > 0 ? -0.2 : 0.1) - 0.2 * dentro(Math.abs(y) - 0.7, 0.9) } })
  q.bloco(beira(vidro, 1.6 * k, -1), z, z + 6, metal, n + 2, { camada, bisel: 0.8, contorno: 0.46, metal: 0.34 })
  q.chapa(vidro, z + 6.2, corDoVidro(ligado), n + 3, { camada, contorno: 0.36, ...(ligado ? { pincel: aceso(6 * k, 0, 9 * k) } : {}) })
  q.chapa(uniao(barra(1 * k, 0, 13 * k, 0, 1.1), barra(7 * k, -7 * k, 7 * k, 7 * k, 1.1)), z + 6.6, FULIGEM, n + 4, { camada, contorno: 0.2, alfa: 0.8 })
}

/** A balaustrada em volta: o corrimão de latão e os balaústres. `corte` = o vão da entrada, em que não há corrimão. */
export function porBalaustrada(o: Obra, r: number, z: number, cor: Cor, n: number, camada: number, quantos: number, corte?: Forma): void {
  const aro = anel(0, 0, r + 1.8, r + 1.8, r - 1.8, r - 1.8)
  porRebites(o, rebitesEmRoda(0, 0, r, quantos, 3), z + 4, cor, n, camada)
  const forma = corte === undefined ? aro : { b: aro.b, d: (x: number, y: number) => Math.max(aro.d(x, y), -corte.d(x, y)) }
  o.bloco(forma, z + 6, z + 9, cor, n + 1, { camada, bisel: 1.1, contorno: 0.46, metal: 0.36 })
}

/** A bola dourada do alto, com a haste. */
export function porPonteira(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, n: number, camada: number): void {
  o.bloco(elipse(x, y, r * 1.7, r * 1.7), z, z + 2, cor, n, { camada, bisel: 1, contorno: 0.46, metal: 0.3 })
  o.bloco(elipse(x, y, r, r), z, z + 6, cor, n + 1, { camada, bisel: r * 0.8, contorno: 0.48, metal: 0.4 })
  o.chapa(elipse(x - r * 0.3, y - r * 0.3, r * 0.34, r * 0.34), z + 6.4, [0xff, 0xf2, 0xc8], n + 2, { camada, contorno: 0, alfa: 0.8 })
}

/** A cor da água acesa: a do Material, com a saturação e a luz de quem brilha. */
export function aguaViva(cor: Cor): Rgb {
  const [r, g, b] = rgbDe(cor)
  const cinza = (r + g + b) / 3
  const vivo = (v: number): number => cinza + (v - cinza) * 2.7
  // No azul, o verde sobe junto: a água acesa puxa para o ciano, e não para o anil.
  const claro: Rgb = [vivo(r), b >= g && g >= r ? Math.max(vivo(g), 0.76 * vivo(b)) : vivo(g), vivo(b)]
  const alto = Math.max(...claro, 1)
  return misturar([(claro[0] * 236) / alto, (claro[1] * 236) / alto, (claro[2] * 236) / alto], [0xff, 0xff, 0xff], 0.16)
}

export const ESPUMA: Rgb = [0xf2, 0xfb, 0xff]
