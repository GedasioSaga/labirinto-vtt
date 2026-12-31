/**
 * O QUE AS PEÇAS DE FORA DA BASE DE TRANSMISSÃO TÊM EM COMUM (30/12/2026): a pedra caiada e suja de tempo, a faixa pintada em volta da torre,
 * as ameias, o medalhão com o emblema da casa e os mastros pintados em segmentos. Na obra em fatias das máquinas a vapor
 * (`../vapor/apoio.ts`): px de 56 por casa, a origem no meio da peça e o y para baixo.
 *
 * AS DUAS TINTAS SÃO DO MESTRE: tudo aqui lê `m.corpo` e `m.faixa`, que o índice (`../index.ts`) tira da cor do objeto
 * (`lib/mobilia/pinturaDoObjeto.ts`). Medidas e referências em `docs/planos/transmissao-por-fora/LISTA.md`.
 */
import { fbm, passoSuave, type Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, LATAO, noEmblema, puxar } from '../apoioDaTransmissao'
import { sorte, VOLTA } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, caixa, capsula, cadeia, elipse, menos, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, porRebites, rebitesEmRoda } from '../vapor/apoio'

/** A folha seca, o musgo e a poeira que o tempo põe na pedra branca. */
const LIMO: Rgb = [0x74, 0x7c, 0x58]
const POEIRA: Rgb = [0xa4, 0x96, 0x7e]
/** O concreto cru dos pés e das sapatas. */
export const CONCRETO: Rgb = [0xa8, 0xa5, 0x9b]
export const FERRO: Rgb = [0x5c, 0x62, 0x6a]
export const VERMELHO: Rgb = [0xa8, 0x5c, 0x4e]
/** O vidro da lanterna acesa, e o dela apagada. */
export const LUZ_DA_LANTERNA: Rgb = [0xff, 0xe2, 0x9e]
export const LANTERNA_APAGADA: Rgb = [0x8c, 0x9c, 0xa0]

/** A mancha de borda macia passa da forma dela: a caixa cresce junto, e a imagem não a corta. */
export const comFolga = (forma: Forma, folga: number): Forma => ({ b: [forma.b[0] - folga, forma.b[1] - folga, forma.b[2] + folga, forma.b[3] + folga], d: forma.d })

/** A sujeira da pedra branca: a poeira em manchas largas e, na gasta, o limo que escorre. `quanto` de 0 a 1. */
export const comTempo = (quanto: number, n: number): Pincel => (x, y, s, z, topo) => {
  const [u, v] = topo ? [x, y] : [x, y + z * 1.4]
  const larga = fbm(u / 900 + 0.5, v / 900 + 0.5, 30, 3, 6100 + n)
  puxar(s, POEIRA, (0.1 + 0.26 * quanto) * passoSuave(-0.1, 0.5, larga))
  if (quanto <= 0) return
  puxar(s, LIMO, 0.62 * quanto * passoSuave(0.12, 0.42, fbm(u / 900 + 0.5, v / 900 + 0.5, 22, 3, 6200 + n)))
  s[3] -= 0.12 * quanto * passoSuave(0.1, 0.5, larga)
}

/** As lajes em volta: fiadas da beira para o meio, desencontradas, cada pedra num tom. */
export const emLajes = (raio: number, fiada: number, pedra: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const d = Math.hypot(x, y)
  const f = Math.floor((raio - d) / fiada)
  const quantas = Math.max(6, Math.round((VOLTA * (raio - (f + 0.5) * fiada)) / pedra))
  const u = (Math.atan2(y, x) / VOLTA + 0.5) * quantas + (f % 2) * 0.5
  s[3] -= 0.15 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * ((d * VOLTA) / quantas) - 0.5, 1) + 0.15 * dentro(fiada / 2 - Math.abs(naRepeticao(raio - d, fiada) - fiada / 2) - 0.5, 1)
  s[3] += (sorte(Math.floor(u) * 7 + f * 131 + n) - 0.5) * 0.09
}

/** Os blocos retos do alto de um muro: as juntas a cada `bloco` px ao comprido, com um risco pelo meio. */
export const emBlocos = (bloco: number, n: number): Pincel => (x, _y, s, z, topo) => {
  const fiada = topo ? 0 : Math.floor(z / 9)
  const u = x / bloco + (fiada % 2) * 0.5
  s[3] -= 0.17 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * bloco - 0.5, 1)
  if (!topo) s[3] -= 0.12 * dentro(naRepeticao(z, 9) - 0.6, 1)
  s[3] += (sorte(Math.floor(u) * 13 + fiada * 57 + n) - 0.5) * 0.08
}

/** A faixa pintada em volta, entre dois raios, com a beira gasta de pincel. */
export const faixaEmRoda = (r0: number, r1: number, cor: Cor, gasta = 0): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const d = Math.hypot(x, y)
  const roida = gasta <= 0 ? 0 : gasta * passoSuave(0.14, 0.4, fbm(x / 900 + 0.5, y / 900 + 0.5, 84, 3, 6303))
  puxar(s, rgbDe(cor), dentro(Math.abs(d - (r0 + r1) / 2) - (r1 - r0) / 2, 1.2) * (0.94 - roida))
}

/** A faixa na parede de fora, da altura `z0` à `z1`: é o que a vista de frente mostra. */
export const faixaNoLado = (z0: number, z1: number, cor: Cor): Pincel => (_x, _y, s, z, topo) => {
  if (!topo && z >= z0 && z <= z1) puxar(s, rgbDe(cor), 0.94)
}

/** A faixa reta no alto, em volta da linha do meio (`v` = o lado de través). */
export const faixaReta = (meia: number, cor: Cor, gasta = 0): Pincel => (x, y, s, z, topo) => {
  const roida = gasta <= 0 ? 0 : gasta * passoSuave(0.14, 0.4, fbm(x / 900 + 0.5, y / 900 + 0.5, 84, 3, 6311))
  if (topo) puxar(s, rgbDe(cor), dentro(Math.abs(y) - meia, 1.2) * (0.94 - roida))
  else if (z > 8 && z < 15) puxar(s, rgbDe(cor), 0.94 - roida)
}

/** O mastro pintado em segmentos, corpo e faixa, ao comprido do x. */
export const emSegmentos = (passo: number, cor: Cor): Pincel => (x, _y, s) => { puxar(s, rgbDe(cor), dentro(Math.abs(naRepeticao(x, passo * 2) - passo * 1.5) - passo / 2, 1) * 0.94) }

interface DasAmeias {
  readonly raio: number
  readonly fundo: number
  readonly quantas: number
  readonly z: readonly [number, number]
  readonly camada: number
  readonly faltam?: readonly number[]
  readonly gasta?: number
}

/** Os merlões em roda, com o tampo claro e a sombra curta que cada um joga para dentro. */
export function porAmeias(o: Obra, { raio, fundo, quantas, z, camada, faltam = [], gasta = 0 }: DasAmeias, cor: Cor, n: number): void {
  const meia = ((VOLTA * raio) / quantas) * 0.29
  for (let i = 0; i < quantas; i += 1) {
    const q = o.em(0, 0, ((i + 0.5) / quantas) * VOLTA)
    const toco = faltam.includes(i)
    const alto = toco ? z[0] + (z[1] - z[0]) * 0.28 : z[1]
    const forma = toco ? menos(caixa(raio - fundo, -meia, raio, meia, 2), elipse(raio - fundo * 0.4, meia * 0.5, fundo * 0.5, meia * 0.7)) : caixa(raio - fundo, -meia, raio, meia, 2)
    if (!toco) q.chapa(caixa(raio - fundo - 5, -meia - 1, raio - fundo + 1, meia + 1, 2), z[0] + 0.3, FULIGEM, n + i, { camada, alfa: 0.26, contorno: 0, bisel: 0, suave: 2.4 })
    q.bloco(forma, z[0], alto, mais(cor, [0xff, 0xff, 0xf6], 0.12), n + 20 + i, { camada, bisel: 1.7, contorno: 0.5, pincel: comTempo(gasta, n + i) })
  }
}

/** O medalhão: o disco na cor da faixa com o aro de latão. `'imagem'` deixa o disco liso, e a imagem do mestre entra por cima. */
export function porMedalhao(o: Obra, x: number, y: number, r: number, z: number, corpo: Cor, faixa: Cor, dentroDele: 'emblema' | 'imagem', n: number, camada: number): void {
  const q = o.em(x, y)
  q.bloco(elipse(0, 0, r + 3, r + 3), z, z + 1.6, LATAO, n, { camada, bisel: 1.2, contorno: 0.48, metal: 0.36 })
  q.chapa(elipse(0, 0, r, r), z + 1.8, dentroDele === 'emblema' ? faixa : corpo, n + 1, {
    camada, contorno: 0.36, bisel: 0.4,
    pincel: (px, py, s) => { if (dentroDele === 'emblema') puxar(s, rgbDe(corpo), noEmblema(px, py, r * 0.92) * 0.94) },
  })
  porRebites(q, rebitesEmRoda(0, 0, r + 1.5, 12, 0.9), z + 1.6, LATAO, n + 2, camada)
}

/** O claro que a luz joga no que está embaixo. */
export function porClarao(o: Obra, forma: Forma, z: number, n: number, camada: number, alfa = 0.3): void {
  o.chapa(comFolga(forma, 14), z + 0.2, LUZ_DA_LANTERNA, n, { camada, alfa, contorno: 0, bisel: 0, suave: 8, pincel: (_x, _y, s) => { s[4] = 0.7 } })
}

/** Tufos de mato na junta: a gasta não é só suja, é esquecida. */
export function porMato(o: Obra, pontos: readonly Ponto[], z: number, n: number, camada: number): void {
  for (const [i, [x, y]] of pontos.entries()) {
    for (let j = 0; j < 7; j += 1) {
      const a = (j / 7) * VOLTA + sorte(n + i * 9 + j)
      const longe = 5 + sorte(n + i * 17 + j * 3) * 6
      o.chapa(capsula(x + Math.cos(a) * 2, y + Math.sin(a) * 2, x + Math.cos(a) * longe, y + Math.sin(a) * longe, 1.5), z + 0.4 + j * 0.2, j % 2 === 0 ? [0x74, 0x86, 0x56] : [0x8c, 0x98, 0x62], n + i * 9 + j, { camada, contorno: 0.34 })
    }
  }
}

/** Pedras caídas no chão, do tamanho de um palmo. */
export function porEntulho(o: Obra, pontos: readonly Ponto[], cor: Cor, z: number, n: number, camada: number): void {
  for (const [i, [x, y]] of pontos.entries()) {
    const r = 3.4 + sorte(n + i * 5) * 4
    o.sombra(elipse(x, y, r, r * 0.8), 3, 0.2)
    o.em(x, y, sorte(n + i) * 3).bloco(uniao(caixa(-r, -r * 0.7, r * 0.8, r * 0.7, 1.6), elipse(r * 0.3, 0, r * 0.8, r * 0.8)), z, z + r, cor, n + i, { camada, bisel: 1.6, contorno: 0.46, pincel: comTempo(0.6, n + i) })
  }
}

/** Os elos da corrente pela fila de pontos: um deitado, um de quina. */
export function porCorrente(o: Obra, pontos: readonly Ponto[], alturas: (t: number) => number, elo: number, cor: Cor, n: number, camada: number): void {
  const trechos = pontos.slice(1).map((p, i) => Math.hypot(p[0] - pontos[i][0], p[1] - pontos[i][1]))
  const total = trechos.reduce((soma, t) => soma + t, 0)
  const quantos = Math.max(2, Math.round(total / elo))
  for (let i = 0; i < quantos; i += 1) {
    const t = (i + 0.5) / quantos
    let [resta, j] = [t * total, 0]
    while (j < trechos.length - 1 && resta > trechos[j]) { resta -= trechos[j]; j += 1 }
    const [[ax, ay], [bx, by]] = [pontos[j], pontos[j + 1]]
    const k = resta / Math.max(trechos[j], 0.001)
    const q = o.em(ax + (bx - ax) * k, ay + (by - ay) * k, Math.atan2(by - ay, bx - ax))
    const z = alturas(t)
    if (i % 2 === 0) q.bloco(anel(0, 0, elo * 0.64, elo * 0.4, elo * 0.36, elo * 0.14), z, z + 1.8, cor, n + i, { camada, bisel: 0.9, contorno: 0.5, metal: 0.34 })
    else q.bloco(capsula(-elo * 0.5, 0, elo * 0.5, 0, elo * 0.15), z + 0.6, z + 2.8, cor, n + i, { camada, bisel: 0.8, contorno: 0.5, metal: 0.4 })
  }
}

/** A curva mole entre dois pontos, que cai para o lado: a corda, o cabo solto, a corrente frouxa. */
export function pendente([ax, ay]: Ponto, [bx, by]: Ponto, barriga: number, passos = 10): Ponto[] {
  return Array.from({ length: passos + 1 }, (_nada, i): Ponto => {
    const t = i / passos
    return [ax + (bx - ax) * t, ay + (by - ay) * t + barriga * Math.sin(Math.PI * t)]
  })
}

/** O cabo de aço esticado: o fio claro com a sombra fina dele no chão. */
export function porTirante(o: Obra, a: Ponto, b: Ponto, z: number, n: number, camada: number, r = 1.1): void {
  o.sombra(capsula(a[0], a[1], b[0], b[1], r), 9, 0.16, true)
  o.chapa(cadeia([a, b], r), z, [0x6e, 0x72, 0x76], n, { camada, contorno: 0.3, bisel: 0.5 })
}
