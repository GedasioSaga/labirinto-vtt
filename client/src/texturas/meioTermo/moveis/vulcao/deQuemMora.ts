/**
 * O QUE SE CONSTRÓI JUNTO DO VULCÃO (30/12/2026): o altar com a lava correndo no canal da mesa, a forja que usa a lava como fogo, o canal que
 * a leva de um lugar a outro, a estátua de pedra negra e a casa soterrada na cinza. Medidas e referências em `docs/planos/vulcoes/LISTA.md`.
 */
import { hash, limitar01, misturar, passoSuave, type Rgb } from '../../../ruido'
import { LUZ_X, LUZ_Y } from '../../../../carimbos/pintados/_folha'
import type { AnimacaoDoMovel } from '../../../../lib/mobilia/animadores'
import type { Obra, Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { contornoDaPedra, porPedra, porPedrinhas, porViga, roida } from '../apoioDoSubsolo'
import type { ContextoDoMovel } from '../contexto'
import { anel, barra, cadeia, caixa, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { naTela } from '../pilhaDeFatias'
import { quartosDoGiro } from '../pipaDeitada'
import { juntos, naMedida, porRachadura, type Desenho, type PecaDaVersao, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { acesaEm, CARVAO_DE_MADEIRA, fiadas, JUNTA_FRIA, LAVA_CLARA, lavaEmPlacas, LAVA_FUNDA, LAVA_VIVA, pedraDoVulcao, pintarFogo, porCinza } from './apoio'

const escurecida = (m: MaterialDaPeca, quanto = 0.45): MaterialDaPeca => ({ ...m, rgb: misturar(m.rgb, [0x4a, 0x43, 0x48], quanto) })

/** O clarão que a lava joga na pedra em volta de `forma`, até `ate` px. */
const clarao = (forma: Forma, ate: number, forca: number, acesa: boolean): Pincel => (x, y, s) => {
  if (acesa) puxar(s, LAVA_VIVA, forca * passoSuave(ate, 0, forma.d(x, y)))
}

/** O sulco cavado na pedra com a lava dentro: a beira escura do corte e as placas miúdas no fundo. */
function porSulco(o: Obra, q: number, forma: Forma, z: number, n: number, acesa: boolean, passo = 8, camada = 4): void {
  o.chapa({ b: [forma.b[0] - 1.6, forma.b[1] - 1.6, forma.b[2] + 1.6, forma.b[3] + 1.6], d: (x, y) => forma.d(x, y) - 1.6 }, z + 0.2, JUNTA_FRIA, n, { camada, contorno: 0.2, bisel: 0, alfa: 0.86 })
  o.chapa(forma, z + 0.4, LAVA_FUNDA, n + 1, { camada, contorno: 0.24, bisel: 0, pincel: lavaEmPlacas({ passo, n, calor: () => 0.78, acesa, q }) })
}

// ---------- o altar ----------

const ALTAR = naMedida(2, 1.4)

const altar = (como: 'aceso' | 'apagado' | 'rachado'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const acesa = como !== 'apagado' && acesaEm(c)
  const pedra = escurecida(c.m.pedra)
  const [x, y] = [a - 9, b - 9]
  const degrau = caixa(-a + 3, -b + 3, a - 3, b - 3, 4)
  o.sombra(degrau, 5, 0.24)
  o.bloco(degrau, 0, 5, pedra, 1, { camada: 1, bisel: 1.8, contorno: 0.46, frente: 0.78, pincel: fiadas(18, 26, 3) })
  // O canal da mesa: a roda no meio, os dois braços e a bica da frente, por onde a lava desce.
  const canal = [anel(0, -1, 15.5, 13.5, 11, 9), barra(-x + 9, -1, -13, -1, 4.6), barra(13, -1, x - 9, -1, 4.6), barra(0, 11, 0, y, 5), elipse(-x + 10, -1, 5, 5), elipse(x - 10, -1, 5, 5)].reduce(uniao)
  const mesa = caixa(-x, -y, x, y, 3)
  o.sombra(mesa, 17, 0.3)
  o.bloco(caixa(-x + 4, -y + 4, x - 4, y - 4, 2), 5, 20, pedra, 2, { camada: 2, contorno: 0.4, frente: 0.7 })
  o.bloco(mesa, 20, 26, pedra, 3, {
    camada: 3, bisel: 2, contorno: 0.5, frente: 0.82,
    pincel: juntos((px, py, s, _z, topo) => {
      if (!topo) return
      const naBeira = Math.min(x - Math.abs(px), y - Math.abs(py))
      s[3] += ruido(px * 0.1, py * 0.1) * 0.2 + ruido(px * 0.4, py * 0.4) * 0.12 - 0.2 * dentro(Math.abs(naBeira - 5) - 0.5, 0.8)
      // Os entalhes na moldura: traços curtos, sem escrita nenhuma.
      const passo = (((Math.abs(px) > x - 5 ? py : px) % 9) + 9) % 9
      if (naBeira < 4 && naBeira > 1.4 && passo < 2) s[3] -= 0.24
    }, clarao(canal, 11, 0.5, acesa)),
  })
  porSulco(o, q, canal, 26, 5, acesa)
  // A lava que desceu a frente e juntou no degrau.
  const poca = roida(elipse(0, b - 8, 13, 5.4), 1.6, 6)
  o.chapa(poca, 5.4, LAVA_FUNDA, 8, { camada: 1, contorno: 0.4, bisel: 0, pincel: lavaEmPlacas({ passo: 9, n: 8, calor: () => 0.55, acesa, q }) })
  if (como === 'rachado') {
    const racha: readonly Ponto[] = [[-26, -y - 1], [-18, -14], [-24, -2], [-12, 8], [-17, y + 1]]
    porRachadura(o, racha, 26.4, 12, { camada: 5, r: 1.2 })
    o.chapa(cadeia(racha, 0.9), 26.9, JUNTA_FRIA, 14, { camada: 5, contorno: 0, bisel: 0, pincel: (_px, _py, s) => pintarFogo(s, 0.62, 0.3, acesa) })
    const escada = pedraDoVulcao(c.m.pedra)
    for (const [i, [px, py, r]] of ([[-a + 8, b - 8, 5.6], [-a + 22, b - 5, 4], [a - 9, -b + 9, 4.6]] as const).entries()) porPedra(o, q, px, py, r, escada, 90 + i, { camada: 2, z0: 4 })
  }
}
export const altarDeLava: VersoesDaMaquina = { aceso: ALTAR.versao(altar('aceso')), apagado: ALTAR.versao(altar('apagado')), rachado: ALTAR.versao(altar('rachado')) }

// ---------- a forja ----------

const FORJA = naMedida(2.4, 2)
const FERRO_NEGRO: Rgb = [0x4a, 0x4c, 0x52]

const forja = (como: 'acesa' | 'emBrasa' | 'apagada'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const acesa = como !== 'apagada' && acesaEm(c)
  const pedra = escurecida(c.m.pedra)
  const [x, y] = [a - 5, b - 5]
  const boca = roida(elipse(0, -8, 27, 20), 1.4, 4)
  const corpo = menos(caixa(-x, -y, x, y - 14, 5), caixa(-17, y - 30, 17, y, 3))
  o.sombra(corpo, 24, 0.3)
  // O lastro do vão, onde o ferreiro fica, com a cinza que caiu.
  o.chapa(caixa(-17, y - 32, 17, y - 14), 0.4, JUNTA_FRIA, 1, { camada: 1, contorno: 0.2, alfa: 0.55 })
  o.bloco(corpo, 0, 22, pedra, 2, { camada: 2, bisel: 2.2, contorno: 0.5, frente: 0.76, pincel: juntos(fiadas(17, 25, 5), clarao(boca, 15, 0.5, acesa)) })
  // O aro de pedra da boca, em aduelas.
  const aro = menos({ b: [-36, -37, 36, 21], d: (px, py) => boca.d(px, py) - 8 }, boca)
  o.bloco(aro, 22, 28, pedra, 4, {
    camada: 3, bisel: 2, contorno: 0.5, frente: 0.8,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const ang = (Math.atan2((py + 8) * 1.32, px) / (Math.PI * 2)) * 14
      const naJunta = Math.abs(ang - Math.round(ang))
      s[3] += (hash(Math.round(ang + 0.5), 0, 6420) - 0.5) * 0.2 + ruido(px * 0.3, py * 0.3) * 0.16 - (naJunta < 0.045 ? 0.34 : 0)
      if (acesa) puxar(s, LAVA_VIVA, 0.62 * passoSuave(6, 0, boca.d(px, py)))
    },
  })
  o.chapa(boca, 23, LAVA_FUNDA, 5, {
    camada: 3, contorno: 0.5, bisel: 0,
    pincel: juntos(lavaEmPlacas({ passo: como === 'acesa' ? 13 : 16, n: 14, calor: (px, py) => (como === 'acesa' ? 0.72 : 0.26) + 0.3 * passoSuave(24, 0, Math.hypot(px + 5, py + 6)), acesa, q }), (px, py, s) => { s[3] -= 0.22 * passoSuave(4.4, 0, -boca.d(px, py)) }),
  })
  // A coifa de ferro em cima dos fundos, com a boca do fumo.
  const ferro: MaterialDaPeca = c.m.metal
  const coifa = poligono([[-34, -y - 1], [34, -y - 1], [25, -y + 17], [-25, -y + 17]])
  o.bloco(coifa, 34, 44, ferro, 6, { camada: 5, bisel: 1.6, contorno: 0.5, frente: 0.74, metal: 0.2, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += (py + y - 8) * -0.012 + ruido(px * 0.24, py * 0.24) * 0.16 } })
  o.bloco(caixa(-10, -y, 10, -y + 12, 2), 44, 52, ferro, 7, { camada: 6, bisel: 1.4, contorno: 0.5, metal: 0.26 })
  o.chapa(caixa(-6.6, -y + 3, 6.6, -y + 9, 1), 52.3, JUNTA_FRIA, 8, { camada: 6, contorno: 0.4 })
  // À direita, a bigorna no cepo da bancada; à esquerda, a tina de têmpera; na frente, a peça que está no fogo.
  const bigorna = [caixa(39, -6, 55, 4, 1.4), poligono([[55, -5], [63, -1], [55, 3]]), caixa(43, -9, 51, 7, 1.6)].reduce(uniao)
  o.sombra(bigorna, 30, 0.2, true)
  o.bloco(bigorna, 22, 31, FERRO_NEGRO, 9, { camada: 4, bisel: 1.4, contorno: 0.5, metal: 0.36 })
  o.bloco(anel(-47, 2, 11.6, 10.6, 8.6, 7.6), 22, 29, ferro, 10, { camada: 4, bisel: 1.2, contorno: 0.48, metal: 0.24 })
  o.chapa(elipse(-47, 2, 8.6, 7.6), 27, [0x3e, 0x50, 0x58], 11, { camada: 4, contorno: 0.4, pincel: (px, py, s) => { s[3] += (Math.hypot(px + 50, py + 1) < 2.6 ? 0.34 : 0) + ruido(px * 0.4, py * 0.4) * 0.14 } })
  if (como !== 'apagada') {
    o.bloco(cadeia([[8, 22], [3, 4], [1, -8]], 1.8), 29, 32, FERRO_NEGRO, 12, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.3, pincel: (px, py, s) => { if (acesa) { const k = passoSuave(8, -6, py + px * 0.2); puxar(s, misturar(LAVA_VIVA, LAVA_CLARA, k * 0.7), k); s[4] = Math.max(s[4], k * 0.8) } } })
  }
  for (const [i, px] of [28, 34, 40].entries()) o.em(px, y - 22, 0.12 * (i - 1)).bloco(uniao(barra(0, -9, 0, 7, 2.2), caixa(-3, -12, 3, -8, 1)), 22, 25, i === 1 ? c.m.metal : CARVAO_DE_MADEIRA, 14 + i, { camada: 4, bisel: 0.8, contorno: 0.44 })
  porCinza(o, q, elipse(-26, y - 4, 24, 6), 30, { alfa: 0.7 })
}
export const forjaDeLava: VersoesDaMaquina = { acesa: FORJA.versao(forja('acesa')), emBrasa: FORJA.versao(forja('emBrasa')), apagada: FORJA.versao(forja('apagada')) }

// ---------- o canal ----------

const LARGO_DO_CANAL = 3
const CANAL = naMedida(LARGO_DO_CANAL, 1.2)
/** A grossura da mureta, em px. */
const MURETA = 11
/** Onde a comporta corta o canal, em partes do meio comprimento. */
const NA_COMPORTA = 0.16
const LEVAS_DO_CANAL = 3
const VOLTA_DO_CANAL_MS = 14_000
const CURSO_DO_CANAL = 0.9

const canal = (como: 'correndo' | 'comComporta' | 'seco'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const acesa = como !== 'seco' && acesaEm(c)
  const pedra = escurecida(c.m.pedra)
  const leito = caixa(-a, -b + MURETA - 1, a, b - MURETA + 1)
  const ate = como === 'comComporta' ? a * NA_COMPORTA : a
  o.chapa(leito, 0.4, JUNTA_FRIA, 1, {
    camada: 1, contorno: 0, bisel: 0,
    pincel: (x, y, s) => {
      // O leito vazio: a pedra manchada de lava velha, com a beira de crosta que ficou agarrada.
      puxar(s, misturar([0x3c, 0x34, 0x35], [0x5c, 0x50, 0x4e], limitar01(0.45 + ruido(x * 0.09, y * 0.16) + ruido(x * 0.32, y * 0.32) * 0.5)), 1)
      s[3] = ruido(x * 0.2, y * 0.3) * 0.3 - 0.24 * passoSuave(7, 0, b - MURETA + 1 - Math.abs(y))
    },
  })
  if (como !== 'seco') {
    const corre = lavaEmPlacas({ passo: 13, n: 21, calor: (_x, y) => 0.36 + 0.4 * passoSuave(b * 0.6, 0, Math.abs(y)), acesa, q, estica: 1.7 })
    o.chapa(caixa(-a, -b + MURETA - 1, ate, b - MURETA + 1), 1.4, LAVA_FUNDA, 2, {
      camada: 1, contorno: 0, bisel: 0,
      pincel: (x, y, s, z, topo) => { corre(x, y, s, z, topo); const naBeira = b - MURETA - Math.abs(y); s[3] -= 0.26 * passoSuave(5, 0, naBeira); s[4] *= 1 - 0.4 * passoSuave(4, 0, naBeira) },
    })
  }
  for (const lado of [-1, 1]) {
    const mureta = caixa(-a, lado < 0 ? -b + 1 : b - MURETA, a, lado < 0 ? -b + MURETA : b - 1, 1.4)
    o.sombra(mureta, 9, 0.24)
    o.bloco(mureta, 0, 9, pedra, 4 + lado, {
      camada: 2, bisel: 1.6, contorno: 0.46, frente: 0.76,
      pincel: (x, y, s, _z, topo) => {
        if (!topo) return
        const [u, bloco] = [x + (lado < 0 ? 9 : 0) + 400, Math.floor((x + (lado < 0 ? 9 : 0) + 400) / 25)]
        const junta = Math.min(u - bloco * 25, (bloco + 1) * 25 - u)
        s[3] += (hash(bloco, lado, 6430) - 0.5) * 0.24 + ruido(x * 0.28, y * 0.28) * 0.2 - (junta < 1.4 ? 0.36 * (1 - junta / 1.4) : 0)
        if (acesa && x < ate) puxar(s, LAVA_VIVA, 0.5 * passoSuave(6.4, 0, Math.abs(y) - (b - MURETA)))
      },
    })
  }
  if (como === 'comComporta') {
    // A comporta de ferro no trilho das duas muretas, com o volante em cima.
    const [x, meia] = [ate, b - 3]
    o.sombra(caixa(x - 3, -meia, x + 3, meia), 26, 0.28)
    o.bloco(caixa(x - 3.4, -meia, x + 3.4, meia, 1), 0, 24, c.m.metal, 8, { camada: 3, bisel: 1.2, contorno: 0.5, frente: 0.78, metal: 0.28, pincel: (px, _py, s) => { if (acesa && px < x - 1.6) puxar(s, LAVA_VIVA, 0.4) } })
    for (const y of [-meia + 3, meia - 3]) o.bloco(caixa(x - 7, y - 4, x + 7, y + 4, 1), 0, 28, pedra, 10, { camada: 3, bisel: 1.4, contorno: 0.48, frente: 0.78 })
    o.bloco(anel(x, 0, 9, 9, 6.4, 6.4), 28, 31, c.m.metal, 12, { camada: 5, bisel: 1, contorno: 0.5, metal: 0.36 })
    o.bloco(uniao(barra(x - 8, 0, x + 8, 0, 2), barra(x, -8, x, 8, 2)), 28, 30, c.m.metal, 13, { camada: 5, bisel: 0.8, contorno: 0.46, metal: 0.34 })
  }
}

/** Uma leva de placas de crosta que desce o canal, por cima da lava desenhada. */
const placasQueCorrem = (qual: number, ate: number): PecaDaVersao => ({
  desenhar: (o: Obra, a: number, b: number, c: ContextoDoMovel): void => {
    const acesa = acesaEm(c)
    const quantas = Math.max(3, Math.round(a / 20))
    for (let i = 0; i < quantas; i += 1) {
      const n = 7100 + qual * 40 + i
      const [x, y, r] = [(hash(n, 1, 6440) - 0.5) * a * 0.62 + (ate - 1) * a * 0.42, (hash(n, 2, 6440) - 0.5) * (b - MURETA - 5) * 1.7, 4 + hash(n, 3, 6440) * 4.6]
      const placa = contornoDaPedra(x, y, r * 1.6, r, n, 7, 0.8)
      o.chapa(placa, 1.9, LAVA_CLARA, 20 + i, { camada: 1, contorno: 0, bisel: 0, alfa: 0.9, suave: 1.6, pincel: (px, py, s) => { pintarFogo(s, 0.72, 0.5, acesa); s[5] = 0.8 * passoSuave(0, -1.6, placa.d(px, py)) } })
      o.chapa({ b: placa.b, d: (px, py) => placa.d(px, py) + 1.5 }, 2, [0x3a, 0x30, 0x30], 40 + i, { camada: 1, contorno: 0, bisel: 0.9, alfa: 0.94, suave: 0.9, pincel: (px, py, s) => { s[3] += ruido(px * 0.4, py * 0.4) * 0.3 } })
    }
  },
  animacao: { animador: 'passa', pivo: { x: 0.5, y: 0.5 }, periodoMs: VOLTA_DO_CANAL_MS, curso: { x: CURSO_DO_CANAL * ((1 + ate) / 2), y: 0, parte: qual / LEVAS_DO_CANAL } } satisfies AnimacaoDoMovel,
})

/** O canal acompanha o comprimento que o mestre der: as placas também. */
const naPegadaInteira = (versao: VersaoDaMaquina): VersaoDaMaquina => ({ ...versao, mexe: versao.mexe === null ? null : { ...versao.mexe, pecas: versao.mexe.pecas.map((p) => ({ ...p, escala: 'pegada' as const })) } })
const placasAte = (ate: number): readonly PecaDaVersao[] => Array.from({ length: LEVAS_DO_CANAL }, (_, i) => placasQueCorrem(i, ate))

export const canalDeLava: VersoesDaMaquina = {
  correndo: naPegadaInteira(CANAL.versao(canal('correndo'), { pecas: placasAte(1) })),
  comComporta: naPegadaInteira(CANAL.versao(canal('comComporta'), { pecas: placasAte(NA_COMPORTA) })),
  seco: CANAL.versao(canal('seco')),
}

// ---------- a estátua ----------

const ESTATUA = naMedida(1.6, 1.6)

/** A pedra polida: a luz larga do volume, um risco de reflexo e o fundo quase preto. `meio` e `raios` são os do volume. */
const polida = ([cx, cy]: Ponto, [rx, ry]: Ponto, q: number, forca = 0.5): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const [ux, uy] = [(x - cx) / rx, (y - cy) / ry]
  const [nx, ny] = naTela(ux, uy, q)
  s[3] += (nx * LUZ_X + ny * LUZ_Y) * forca - (ux * ux + uy * uy) * 0.16 + ruido(x * 0.2, y * 0.2) * 0.14
  const [bx, by] = [nx - LUZ_X * 0.42, ny - LUZ_Y * 0.42]
  const reflexo = Math.exp(-(bx * bx + by * by) * 13) * 84
  s[0] += reflexo
  s[1] += reflexo
  s[2] += reflexo * 1.06
}

const estatua = (como: 'guardiao' | 'olhosAcesos' | 'partida'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const acesa = como === 'olhosAcesos' && acesaEm(c)
  // O vidro negro do vulcão só se lê com o reflexo e com o pedestal mais claro que ele.
  const pedra: MaterialDaPeca = { classe: 'liso', rgb: misturar(c.m.pedra.rgb, [0x6e, 0x68, 0x7e], 0.36) }
  const doPedestal: MaterialDaPeca = { ...c.m.pedra, rgb: misturar(c.m.pedra.rgb, [0x92, 0x88, 0x8a], 0.62) }
  const [x, y] = [a - 5, b - 5]
  const base = caixa(-x, -y, x, y, 3)
  o.sombra(base, 8, 0.28)
  o.bloco(base, 0, 7, doPedestal, 1, { camada: 1, bisel: 2, contorno: 0.5, frente: 0.8, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += ruido(px * 0.12, py * 0.12) * 0.2 - 0.24 * dentro(Math.abs(Math.min(x - Math.abs(px), y - Math.abs(py)) - 6) - 0.5, 0.8) } })
  o.bloco(caixa(-x + 8, -y + 8, x - 8, y - 8, 3), 7, 13, doPedestal, 2, { camada: 2, bisel: 1.8, contorno: 0.46, frente: 0.8 })
  if (como === 'partida') {
    // Sobraram os pés e a barra do manto; a cabeça e um ombro estão no chão, ao lado.
    const toco = roida(elipse(0, 0, 16, 12), 2, 4)
    o.bloco(toco, 13, 24, pedra, 3, { camada: 3, bisel: 1.4, contorno: 0.5, frente: 0.76, pincel: (px, py, s, _z, topo) => { if (topo) s[3] += ruido(px * 0.3, py * 0.3) * 0.7 - 0.06 } })
    const cabeca = o.em(-24, 22, 0.42)
    cabeca.sombra(elipse(0, 0, 11, 10.4), 14, 0.26)
    for (const lado of [-1, 1]) cabeca.bloco(cadeia([[lado * 7, -4], [lado * 15, -9], [lado * 18, -1]], 2.5), 7, 12, pedra, 20 + lado, { camada: 2, bisel: 1, contorno: 0.5, frente: 0.78 })
    cabeca.bloco(elipse(0, 0, 10.6, 10), 0, 15, pedra, 22, { camada: 3, bisel: 1.6, contorno: 0.5, frente: 0.74, pincel: polida([0, 0], [10.6, 10], q) })
    for (const lado of [-1, 1]) cabeca.chapa(elipse(lado * 4, 5, 2.4, 1.7), 15.3, JUNTA_FRIA, 24 + lado, { camada: 4, contorno: 0.2, bisel: 0 })
    // O peito com os ombros, tombado para o outro lado, e a espada solta.
    const peito = o.em(23, 21, -0.5)
    const tronco = roida([elipse(-10, 0, 9, 8), elipse(10, 1, 9, 8), caixa(-10, -7, 10, 9, 3)].reduce(uniao), 1.2, 7)
    peito.sombra(tronco, 12, 0.26)
    peito.bloco(tronco, 0, 12, pedra, 26, { camada: 2, bisel: 1.6, contorno: 0.5, frente: 0.74, pincel: polida([0, 0], [26, 13], q, 0.7) })
    o.em(20, -22, 0.7).bloco(uniao(barra(-17, 0, 15, 0, 3.4), barra(7, -6, 7, 6, 3)), 0, 4, c.m.metal, 28, { camada: 2, bisel: 1.1, contorno: 0.5, metal: 0.34 })
    porPedrinhas(o, q, [[4, 33, 3.4], [-8, -30, 2.8], [36, 6, 3.2]], pedraDoVulcao(c.m.pedra, 0.7), 60, 2)
    return
  }
  // O manto que desce aberto, os ombros largos, os braços cruzados no punho da espada e a cabeça com dois chifres.
  const manto = poligono([[-20, -13], [20, -13], [24, 6], [17, 17], [0, 20], [-17, 17], [-24, 6]])
  o.sombra(manto, 60, 0.3)
  o.bloco(roida(manto, 1, 3), 13, 40, pedra, 3, { camada: 3, contorno: 0.5, bisel: 1.6, frente: 0.72, pincel: juntos(polida([0, 2], [25, 19], q, 0.36), (px, py, s, _z, topo) => { if (topo && py > 3) s[3] += Math.sin(px * 0.72) * 0.16 }) })
  for (const lado of [-1, 1]) o.bloco(elipse(lado * 16, -3, 9.6, 8.6), 40, 50, pedra, 5 + lado, { camada: 4, bisel: 1.4, contorno: 0.5, frente: 0.78, pincel: polida([lado * 16, -3], [9.6, 8.6], q) })
  o.bloco(elipse(0, -3, 13, 9), 40, 50, pedra, 7, { camada: 4, bisel: 1.4, contorno: 0.36, frente: 0.78, pincel: polida([0, -3], [16, 10], q, 0.3) })
  for (const lado of [-1, 1]) o.bloco(cadeia([[lado * 18, 0], [lado * 13, 9], [lado * 2, 12]], 3.8), 40, 48, pedra, 9 + lado, { camada: 5, bisel: 1.6, contorno: 0.48, frente: 0.78 })
  o.bloco(uniao(barra(0, 9, 0, 31, 3.4), barra(-7, 15, 7, 15, 3)), 38, 46, c.m.metal, 12, { camada: 6, bisel: 1.1, contorno: 0.5, metal: 0.34 })
  const cabeca = elipse(0, -5, 8.4, 8)
  o.sombra(cabeca, 14, 0.2, true)
  for (const lado of [-1, 1]) o.bloco(cadeia([[lado * 6, -7], [lado * 13, -11], [lado * 16, -5]], 2.2), 58, 64, pedra, 14 + lado, { camada: 7, bisel: 1, contorno: 0.5, frente: 0.78 })
  o.bloco(cabeca, 50, 66, pedra, 16, { camada: 7, bisel: 1.4, contorno: 0.5, frente: 0.76, pincel: polida([0, -5], [8.4, 8], q, 0.6) })
  for (const lado of [-1, 1]) {
    o.chapa(elipse(lado * 3.4, 0.4, 2, 1.5), 66.4, JUNTA_FRIA, 18 + lado, { camada: 8, contorno: 0.2, bisel: 0, pincel: (_x, _y, s) => { if (acesa) { puxar(s, LAVA_CLARA, 0.92); s[3] = 0; s[4] = 0.95 } } })
  }
  if (acesa) {
    const veio = cadeia([[-1, 2], [-3, 8], [2, 12], [-2, 19]], 0.9)
    o.chapa(veio, 50.4, LAVA_VIVA, 22, { camada: 6, contorno: 0, bisel: 0, pincel: (_x, _y, s) => pintarFogo(s, 0.7, 0.5, true) })
  }
}
export const estatuaDePedraNegra: VersoesDaMaquina = { guardiao: ESTATUA.versao(estatua('guardiao')), olhosAcesos: ESTATUA.versao(estatua('olhosAcesos')), partida: ESTATUA.versao(estatua('partida')) }

// ---------- a casa na cinza ----------

const CASA = naMedida(4, 3)

const TELHA = 8.4
const FIADA = 11

/** O telhado de duas águas visto de cima, com as telhas em fiadas. `y0` a `y1` = da beira à cumeeira. */
const nasTelhas = (y0: number, y1: number, n: number, queimado: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const longe = Math.abs(y - y1)
  const meio = ((((x + 300) % TELHA) + TELHA) % TELHA) / TELHA - 0.5
  const telha = Math.floor((x + 300) / TELHA)
  // A telha de barro em canal: o lombo de cada fila desce da cumeeira à beira, e a ponta de cada uma é redonda.
  const naFila = longe + meio * meio * 9 + (hash(telha, 1, 6450 + n) - 0.5) * 2
  const fiada = Math.floor(naFila / FIADA)
  const daFiada = naFila - fiada * FIADA
  s[3] += (y0 < y1 ? 0.12 : -0.24) + (hash(telha, fiada, 6451 + n) - 0.5) * 0.2 - meio * 0.42 - meio * meio * 0.9 - 0.34 * passoSuave(FIADA - 2, FIADA - 0.4, daFiada)
  puxar(s, CARVAO_DE_MADEIRA, queimado * passoSuave(-0.3, 0.3, ruido(x * 0.03 + n, y * 0.04) + ruido(x * 0.12, y * 0.12 + n) * 0.5))
}

const casa = (como: 'soterrada' | 'queimada' | 'soAsVigas'): Desenho => (o, a, b, c) => {
  const q = quartosDoGiro(c.giro)
  const [x, y] = [a - 17, b - 13]
  const [alto, cumeeira] = [26, 40]
  // A cinza que cercou a casa: alta contra a parede, sumindo para fora.
  porCinza(o, q, roida(elipse(0, 2, a - 1, b - 1), 6, 4), 2, { alfa: 1 })
  const madeira = como === 'soterrada' ? c.m.madeira : { ...c.m.madeira, rgb: misturar(c.m.madeira.rgb, CARVAO_DE_MADEIRA, 0.72) }
  const buraco = roida(elipse(x * 0.4, -y * 0.34, 25, 17), 5, 6)
  const deCima = como === 'soterrada' ? caixa(-x, -y, x, 0) : menos(caixa(-x, -y, x, 0), buraco)
  const deBaixo = como === 'soterrada' ? caixa(-x, 0, x, y) : menos(caixa(-x, 0, x, y), roida(elipse(-x * 0.5, y * 0.8, 24, 14), 4, 8))
  if (como === 'soAsVigas') {
    const parede = menos(caixa(-x, -y, x, y, 1), caixa(-x + 6, -y + 6, x - 6, y - 6))
    const caiu = [elipse(x * 0.7, y, 20, 12), elipse(-x, -y * 0.2, 9, 16), elipse(-x * 0.2, -y, 14, 8)].reduce(uniao)
    o.chapa(caixa(-x + 5, -y + 5, x - 5, y - 5), 0.8, CARVAO_DE_MADEIRA, 3, { camada: 1, contorno: 0, pincel: (px, py, s) => { puxar(s, [0x7c, 0x74, 0x71], limitar01(0.62 + ruido(px * 0.05, py * 0.05) * 1.3)); s[3] += ruido(px * 0.3, py * 0.3) * 0.2 } })
    const muro = menos(parede, roida(caiu, 3, 5))
    o.sombra(muro, 12, 0.28)
    o.bloco(muro, 0, 11, escurecida(c.m.pedra, 0.5), 4, { camada: 2, bisel: 1.4, contorno: 0.5, frente: 0.74, pincel: (px, py, s) => { s[3] += ruido(px * 0.24, py * 0.24) * 0.4 } })
    for (const [i, px] of [-0.78, -0.42, -0.06, 0.3, 0.7].entries()) {
      const torto = (hash(i, 2, 6460) - 0.5) * 12
      const curta = i === 1 || i === 4
      porViga(o, [px * x, -y + 2], [px * x + torto, curta ? -y * 0.1 : y - 2], 6.4, [i === 3 ? 12 : 20, i === 3 ? 17 : 26], madeira, 10 + i, { camada: 4, ...(curta ? { partida: 'fim' as const } : {}) })
    }
    porViga(o, [-x - 2, 2], [x * 0.62, -1], 7.4, [27, 33], madeira, 20, { camada: 5, partida: 'fim' })
    porViga(o, [-x * 0.4, y * 0.86], [x * 0.5, y * 0.3], 6, [1, 7], madeira, 22, { camada: 3 })
  } else {
    if (como === 'queimada') {
      o.chapa(caixa(-x + 2, -y + 2, x - 2, y - 2), 6, JUNTA_FRIA, 3, { camada: 1, contorno: 0, pincel: (px, py, s) => { s[3] += ruido(px * 0.1, py * 0.1) * 0.4 } })
      for (const [i, px] of [0.16, 0.42, 0.66].entries()) porViga(o, [px * x, -y + 3], [px * x + 2, 0], 5, [16, 22], madeira, 30 + i, { camada: 2 })
    }
    const telhado = caixa(-x, -y, x, y)
    o.sombra(telhado, alto, 0.32)
    const [queimado, telha] = [como === 'queimada' ? 0.86 : 0.16, c.m.telha]
    o.bloco(deCima, como === 'queimada' ? 22 : 4, alto, telha, 5, { camada: 3, bisel: 1.2, contorno: 0.5, frente: 0.7, pincel: nasTelhas(-y, 0, 3, queimado) })
    o.bloco(deBaixo, como === 'queimada' ? 22 : 4, alto, telha, 6, { camada: 3, bisel: 1.2, contorno: 0.5, frente: 0.7, pincel: nasTelhas(y, 0, 5, queimado) })
    if (como === 'soterrada') porViga(o, [-x - 2, 0], [x + 2, 0], 6.4, [alto, alto + 4], madeira, 8, { camada: 4 })
    else porViga(o, [-x - 2, 0], [x * 0.24, 0], 6.4, [alto, alto + 4], madeira, 8, { camada: 4, partida: 'fim' })
    // A chaminé, que é o que mais sobra para fora.
    const chamine = menos(caixa(-x + 12, -y + 12, -x + 31, -y + 29, 1.4), caixa(-x + 17, -y + 17, -x + 26, -y + 24, 1))
    o.sombra(chamine, cumeeira - alto, 0.24, true)
    o.bloco(chamine, alto, cumeeira, escurecida(c.m.pedra, 0.2), 9, { camada: 5, bisel: 1.6, contorno: 0.5, frente: 0.76, pincel: fiadas(6, 9, 7) })
    o.chapa(caixa(-x + 17, -y + 17, -x + 26, -y + 24, 1), cumeeira - 3, JUNTA_FRIA, 10, { camada: 5, contorno: 0.4 })
    // A cinza que pousou no telhado: mais grossa na água de cima, em línguas até a beira.
    const pousada: readonly (readonly [Forma, number])[] = [[roida(elipse(x * 0.34, -y * 0.5, x * 0.5, y * 0.42), 7, 14), 0.24], [roida(elipse(-x * 0.3, -y * 0.16, x * 0.4, y * 0.2), 5, 15), 0.2], [roida(elipse(x * 0.1, y * 0.72, x * 0.62, y * 0.24), 6, 16), 0]]
    for (const [i, [forma, tom]] of pousada.entries()) if (como === 'soterrada' || i !== 0) porCinza(o, q, forma, 40 + i, { z: alto + 0.6, camada: 4, alfa: como === 'soterrada' ? 0.94 : 0.6, tom })
  }
  // A que subiu contra a parede tampa a beira do telhado, dos dois lados e na frente.
  const nivel = como === 'soterrada' ? alto + 1 : 8
  const encosta = como === 'soterrada'
    ? [elipse(-x + 2, y * 0.62, 34, 34), elipse(x * 0.3, y + 5, 66, 21), elipse(x + 4, -y * 0.2, 21, 46), elipse(-x * 0.36, -y - 3, 46, 13)].reduce(uniao)
    : [elipse(-x, y * 0.5, 17, 34), elipse(x * 0.4, y + 2, 50, 12), elipse(x + 2, -y * 0.3, 12, 36)].reduce(uniao)
  porCinza(o, q, encosta, 50, { z: nivel, camada: como === 'soterrada' ? 5 : 2, alfa: 1, tom: 0.06 })
  porPedrinhas(o, q, [[-a + 12, b - 16, 5], [a - 14, -b + 18, 4.4], [a - 24, b - 9, 3.8]], pedraDoVulcao(c.m.pedra), 70)
}
export const casaNaCinza: VersoesDaMaquina = { soterrada: CASA.versao(casa('soterrada')), queimada: CASA.versao(casa('queimada')), soAsVigas: CASA.versao(casa('soAsVigas')) }
