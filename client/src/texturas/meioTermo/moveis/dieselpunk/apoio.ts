/**
 * O QUE AS PEÇAS DO DIESELPUNK TÊM EM COMUM (31/12/2026, `docs/planos/dieselpunk/LISTA.md`): o concreto manchado, o tijolo com fuligem, a chapa
 * pintada que descasca, o óleo, a roda de borracha, a lagarta e a lâmpada. Na obra em fatias das máquinas a vapor (`../vapor/apoio.ts`): px de
 * 56 por casa, a origem no meio da peça, o y para baixo e a luz de cima à esquerda.
 */
import type { AnimacaoDoMovel } from '../../../../lib/mobilia/animadores'
import { fbm, passoSuave, type Rgb } from '../../../ruido'
import { ACO, naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, FERRUGEM, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import type { Cor } from '../dirigiveis/apoio'
import { anel, caixa, capsula, elipse, poligono, type Forma, type Ponto } from '../formas'
import { FULIGEM, naCupula, noTubo, type Estado } from '../vapor/apoio'

export const CONCRETO_SUJO: Rgb = [0x94, 0x90, 0x86]
export const TIJOLO_VELHO: Rgb = [0x86, 0x54, 0x42]
export const ACO_ESCURO: Rgb = [0x54, 0x58, 0x5c]
export const BORRACHA: Rgb = [0x44, 0x42, 0x42]
export const OLEO_GROSSO: Rgb = [0x2e, 0x2a, 0x27]
/** A lâmpada amarela e a verde, acesas, e o vidro das duas apagado. */
export const LAMPADA: Rgb = [0xf4, 0xca, 0x7a]
export const LAMPADA_VERDE: Rgb = [0xa6, 0xd2, 0x8e]
export const VIDRO_SEM_LUZ: Rgb = [0x6c, 0x78, 0x76]
export const METAL_LIQUIDO: Rgb = [0xf0, 0x9a, 0x4a]
export const METAL_CLARO: Rgb = [0xff, 0xd8, 0x8c]

export const CARGA_DE_MADEIRA: Rgb = [0x9c, 0x7a, 0x52]

const onde = (x: number, y: number, de: number, semente: number): number => fbm(x / 900 + 0.5, y / 900 + 0.5, de, 3, semente)

/** O sujo da casa: a mancha larga de fuligem e, na gasta, a ferrugem em volta. `quanto` de 0 a 1. */
export const encardido = (quanto: number, n: number): Pincel => (x, y, s, z, topo) => {
  const v = topo ? y : y + z * 1.4
  puxar(s, FULIGEM, (0.14 + 0.3 * quanto) * passoSuave(0, 0.5, onde(x, v, 26, 8100 + n)))
  if (quanto > 0) puxar(s, FERRUGEM, 0.66 * quanto * passoSuave(0.16, 0.42, onde(x, v, 34, 8200 + n)))
}

/** Quanto cada estado encarde. */
export const sujo = (estado: Estado, n: number): Pincel => encardido(estado === 'nova' ? 0 : estado === 'gasta' ? 0.7 : 1, n)

/** O concreto: o grão largo, o risco das tábuas da forma e a mancha de óleo. */
export const noConcreto = (estado: Estado, n: number): Pincel => (x, y, s, z, topo) => {
  s[3] += 0.1 * onde(x, topo ? y : z, 60, 8300 + n)
  if (topo) s[3] -= 0.07 * dentro(Math.abs(naRepeticao(y, 14) - 7) - 0.4, 0.8)
  puxar(s, OLEO_GROSSO, (estado === 'nova' ? 0.2 : 0.5) * passoSuave(0.24, 0.5, onde(x, y, 30, 8400 + n)))
}

/** As fiadas de tijolo em roda: a chaminé e o forno redondo, vistos de cima. */
export const tijolosEmRoda = (r: number, fiada: number, tijolo: number, n: number): Pincel => (x, y, s, z, topo) => {
  const d = topo ? Math.hypot(x, y) : r
  const f = topo ? Math.floor((r - d) / fiada) : Math.floor(z / fiada)
  const quantos = Math.max(8, Math.round((VOLTA * Math.max(d, 8)) / tijolo))
  const u = (Math.atan2(y, x) / VOLTA + 0.5) * quantos + (((f % 2) + 2) % 2) * 0.5
  const beira = Math.min(u - Math.floor(u), Math.ceil(u) - u) * tijolo
  const alto = naRepeticao(topo ? r - d : z, fiada)
  s[3] -= 0.2 * dentro(beira - 0.5, 0.9) + 0.22 * dentro(Math.min(alto, fiada - alto) - 0.4, 0.9)
  s[3] += (sorte(Math.floor(u) * 7 + f * 31 + n) - 0.5) * 0.18
}

/** As fiadas retas de um corpo de tijolo. */
export const emTijolos = (n: number): Pincel => (x, y, s, z, topo) => {
  const v = topo ? y : y + z
  const f = Math.floor(v / 8)
  const u = x / 17 + (((f % 2) + 2) % 2) * 0.5
  s[3] -= 0.2 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * 17 - 0.5, 0.9) + 0.2 * dentro(Math.min(naRepeticao(v, 8), 8 - naRepeticao(v, 8)) - 0.4, 0.9)
  s[3] += (sorte(Math.floor(u) * 13 + f * 57 + n) - 0.5) * 0.16
}

/** A luz de um cone que desce para fora: clara em cima à esquerda, escura embaixo à direita. */
export const noConeAlto = (r: number, forca = 0.22): Pincel => (x, y, s, _z, topo) => { if (topo) s[3] -= (forca * (x + y)) / (r * 1.4) }

/** O degrau de concreto em que a máquina pesada assenta, com os chumbadores nos cantos. */
export function porSapata(o: Obra, meiaX: number, meiaY: number, alto: number, estado: Estado, n: number, cor: Cor = CONCRETO_SUJO): void {
  o.sombra(caixa(-meiaX, -meiaY, meiaX, meiaY, 4), alto + 2)
  o.bloco(caixa(-meiaX, -meiaY, meiaX, meiaY, 4), 0, alto, cor, n, { camada: 1, bisel: 2, contorno: 0.46, pincel: noConcreto(estado, n) })
  for (const [i, [x, y]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) o.bloco(elipse(x * (meiaX - 7), y * (meiaY - 7), 2.8, 2.8), alto, alto + 2, ACO_ESCURO, n + 1 + i, { camada: 1, bisel: 1, contorno: 0.44, metal: 0.3 })
}

/** O óleo no chão, grosso e escuro, com o reflexo. */
export function porPocaDeOleo(o: Obra, x: number, y: number, r: number, n: number, z = 0.3, camada = 1): void {
  const lobo = (k: number): Forma => elipse(x + Math.cos(n + k * 2.1) * r * 0.5, y + Math.sin(n * 1.7 + k * 1.9) * r * 0.34, r * (0.42 + 0.3 * sorte(n + k)), r * (0.32 + 0.2 * sorte(n + k + 9)))
  for (const k of [0, 1, 2, 3]) o.chapa(lobo(k), z + k * 0.02, OLEO_GROSSO, n + k, { camada, alfa: 0.62, contorno: 0, bisel: 0, suave: 1.6 })
  o.chapa(elipseDeBrilho(x - r * 0.16, y - r * 0.14, r * 0.3), z + 0.2, [0x7c, 0x82, 0x86], n + 5, { camada, alfa: 0.36, contorno: 0, bisel: 0, suave: 2 })
}
const elipseDeBrilho = (x: number, y: number, r: number): Forma => elipse(x, y, r, r * 0.3)

/** A roda deitada de lado, vista de cima: a banda de borracha com os gomos. `meiaX` corre no rumo do carro. */
export function porPneu(o: Obra, x: number, y: number, [meiaX, meiaY]: Ponto, z: number, n: number, camada: number, vazio = false): void {
  o.bloco(caixa(x - meiaX, y - meiaY, x + meiaX, y + meiaY, meiaY * 0.6), z, z + 10, BORRACHA, n, {
    camada, bisel: 2.4, contorno: 0.4,
    pincel: (px, py, s, _z, topo) => { if (topo) s[3] -= 0.2 * dentro(naRepeticao(px + (py > y ? 2.6 : 0), 5.2) - 1.5, 0.8) + (vazio ? 0.14 : 0) },
  })
}

/** A lagarta de um lado, de `x0` a `x1`: os elos largos com o pino, e a ponta redonda que mostra a roda. */
export function porLagarta(o: Obra, [x0, x1]: Ponto, y: number, meia: number, z: number, n: number, camada: number, estado: Estado = 'nova'): void {
  o.bloco(caixa(x0, y - meia, x1, y + meia, meia * 0.55), z, z + 12, [0x5a, 0x57, 0x53], n, {
    camada, bisel: 2.6, contorno: 0.46, metal: 0.2,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const u = naRepeticao(px, 9)
      s[3] -= 0.34 * dentro(u - 1.6, 0.8)
      s[3] += 0.14 * dentro(Math.abs(u - 5.4) - 1.2, 0.8)
      s[3] -= 0.18 * dentro(Math.abs(Math.abs(py - y) - meia * 0.5) - 0.9, 0.8)
      if (estado !== 'nova') puxar(s, FERRUGEM, 0.5 * passoSuave(0.1, 0.4, onde(px, py, 40, 8500 + n)))
    },
  })
}

/** O farol redondo: a cuba de metal e o vidro, com o clarão quando está aceso. */
export function porFarol(o: Obra, x: number, y: number, r: number, z: number, n: number, camada: number, aceso: boolean, cor: Rgb = LAMPADA): void {
  o.bloco(elipse(x, y, r, r), z, z + 5, ACO, n, { camada, bisel: 1.4, contorno: 0.46, metal: 0.4 })
  o.chapa(elipse(x, y, r * 0.68, r * 0.68), z + 5.3, aceso ? cor : VIDRO_SEM_LUZ, n + 1, { camada, contorno: 0.4, pincel: naCupula(x, y, r * 0.68, r * 0.68, undefined, 0.24) })
}

/** O vidro de um painel ou de uma janela: aceso é a lâmpada por trás, apagado reflete o céu num corte. */
export function porVidro(o: Obra, [x0, y0, x1, y1]: readonly [number, number, number, number], z: number, n: number, camada: number, aceso: boolean, cor: Rgb = LAMPADA): void {
  o.chapa(caixa(x0, y0, x1, y1, 1.4), z, aceso ? cor : VIDRO_SEM_LUZ, n, {
    camada, contorno: 0.44, bisel: 0.3,
    pincel: (x, y, s) => {
      if (aceso) s[3] += 0.1 - 0.16 * (Math.abs(x - (x0 + x1) / 2) / Math.max(1, x1 - x0) + Math.abs(y - (y0 + y1) / 2) / Math.max(1, y1 - y0))
      else s[3] += 0.16 * dentro(Math.abs(x - x0 - (y - y0) * 0.7 - (x1 - x0) * 0.4) - 2, 1)
    },
  })
}

/** As grades de arejar da chapa: riscos fundos, lado a lado. */
export function porFrestas(o: Obra, [x0, y0, x1, y1]: readonly [number, number, number, number], quantas: number, z: number, n: number, camada: number): void {
  const passo = (x1 - x0) / quantas
  for (let i = 0; i < quantas; i += 1) o.chapa(caixa(x0 + i * passo + passo * 0.28, y0, x0 + (i + 1) * passo - passo * 0.18, y1, 0.8), z, FULIGEM, n + i, { camada, contorno: 0.26 })
}

/** A chapa que faltou: o buraco de beira rasgada, com o escuro de dentro. */
export function porRombo(o: Obra, x: number, y: number, r: number, z: number, n: number, camada: number, cor: Cor): void {
  const volta = (raio: number, k: number): Forma => poligono(Array.from({ length: 11 }, (_nada, i): Ponto => {
    const a = (i / 11) * VOLTA
    const longe = raio * (0.7 + 0.5 * sorte(n + k + i * 7))
    return [x + Math.cos(a) * longe, y + Math.sin(a) * longe * 0.86]
  }))
  o.chapa(volta(r + 3, 0), z + 0.3, cor, n, { camada, contorno: 0.42, pincel: (_x, _y, s) => { s[3] += 0.16 } })
  o.chapa(volta(r, 0), z + 0.6, [0x2c, 0x28, 0x28], n + 1, { camada, contorno: 0.5 })
}

/** Os pedaços de chapa ou de tijolo caídos em volta. */
export function porCacos(o: Obra, pontos: readonly Ponto[], cor: Cor, n: number, camada: number, tamanho = 7): void {
  for (const [i, [x, y]] of pontos.entries()) {
    const r = tamanho * (0.7 + 0.7 * sorte(n + i * 5))
    const q = o.em(x, y, sorte(n + i) * 6)
    const forma = poligono([[-r, -r * 0.5], [r * 0.5, -r * 0.7], [r, r * 0.1], [r * 0.2, r * 0.7], [-r * 0.8, r * 0.5]])
    q.sombra(forma, 3, 0.2)
    q.bloco(forma, 0, 4, cor, n + i, { camada, bisel: 1.2, contorno: 0.46, pincel: encardido(0.4, n + i) })
  }
}

/** O arco em pé visto de cima: a cinta de aço, de lado a lado, que segura a lona ou o telhado curvo. */
export const noArco = (meia: number, forca = 0.4): Pincel => (_x, y, s, _z, topo) => { if (topo) s[3] -= forca * Math.sign(y) * (Math.abs(y) / meia) ** 2 * 0.7 + 0.06 }

/** O corrimão de tubo pelos pontos, com o pé em cada um. */
export function porCorrimao(o: Obra, pontos: readonly Ponto[], z: number, n: number, camada: number, cor: Cor = ACO): void {
  for (const [i, [x, y]] of pontos.entries()) {
    o.bloco(elipse(x, y, 2, 2), z - 6, z + 1, cor, n + i, { camada, bisel: 0.8, contorno: 0.44, metal: 0.36 })
    const b = pontos[i + 1]
    if (b !== undefined) o.bloco(capsula(x, y, b[0], b[1], 1.3), z, z + 1.8, cor, n + 20 + i, { camada, bisel: 0.7, contorno: 0.44, metal: 0.4, pincel: noTubo([[x, y], b], 1.3) })
  }
}

/** A boca do cano ou da chaminé: o anel e o escuro de dentro. */
export function porBoca(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, n: number, camada: number): void {
  o.bloco(anel(x, y, r, r, r * 0.68, r * 0.68), z, z + 3, cor, n, { camada, bisel: 1, contorno: 0.48, metal: 0.24 })
  o.chapa(elipse(x, y, r * 0.68, r * 0.68), z + 0.4, [0x24, 0x21, 0x20], n + 1, { camada, contorno: 0.4 })
}

/**
 * A peça que atravessa o curso e recomeça sem sumir nas pontas (a carga da esteira, os elos): em repouso está no ponto `parte` dele, e quem a esconde
 * no fim é a tampa desenhada por cima. `[largura, altura]` = a pegada de fábrica, em casas.
 */
export const corre = ([largura, altura]: Ponto, [x, y]: Ponto, segundos: number, parte = 0): AnimacaoDoMovel => ({
  animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: segundos * 1000, curso: { x: x / (largura * 56), y: y / (altura * 56), parte, inteira: true },
})
/** O reflexo que dá a volta no eixo que gira: nasce numa beira e some na outra. */
export const reflexo = ([largura, altura]: Ponto, meia: number, segundos: number, parte: number): AnimacaoDoMovel => ({
  animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: segundos * 1000, curso: { x: 0, y: (2 * meia) / (altura * 56), parte },
})
/** A pancada: desce de uma vez, segura e sobe devagar. */
export const bate = ([largura, altura]: Ponto, [x, y]: Ponto, segundos: number, parte = 0): AnimacaoDoMovel => ({
  animador: 'vaiEVem', pivo: { x: 0.5, y: 0.5 }, periodoMs: segundos * 1000, curso: { x: x / (largura * 56), y: y / (altura * 56), parte, batida: true },
})
/** A lâmpada que acende e apaga. */
export const pisca = ([largura, altura]: Ponto, [x, y]: Ponto, segundos: number): AnimacaoDoMovel => ({
  animador: 'piscar', pivo: { x: 0.5 + x / (largura * 56), y: 0.5 + y / (altura * 56) }, periodoMs: segundos * 1000,
})
