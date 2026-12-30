import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { pivoNoObjeto } from '../../../lib/mobilia/animadores'
import { LADO_DO_BAFO, OCUPA_DO_BAFO, pixelsDoBafo } from '../../../pixi/maquinas/bafo'
import { alphaDaPeca, escreverPoseDoVapor, giroDaPeca, novaPoseDoVapor } from '../../../pixi/pecasQueMexem'
import { G } from './contexto'
import { colar, emPng, escrever, novaTela, type Tela } from './folhaDeContato.testkit'
import { montarCena, pintarMovel, type DesenhoDoMovel, type TipoComTextura } from './index'
import { desvioDaProjecao } from './motor'
import { perfilDoTresQuartos, subidaDoPontoNaTresQuartos } from './tresQuartos'
import { movelQueMexe, vaporDoMovel } from './pecasQueMexem'

/**
 * FOLHA DE CONTATO DOS MÓVEIS QUE MEXEM (I0-e ligado na tela, 29/11/2026; regra de teste de jogos, item 3): cada
 * fileira é UM ciclo de um móvel em 14 quadros, com o tempo embaixo de cada um. A parte parada e cada peça saem do
 * MESMO raster do app (`DesenhoDoMovel.parte`); aqui a peça é girada (ou acesa) por software, no pivô do registro,
 * como o nó da tela faz (`pixi/pecasQueMexem.ts`). O vapor é a mesma pose e o mesmo bafo, sem o giro dele.
 *
 * Não é teste: só pinta. Rode de `client/` (PowerShell):
 *   $env:FOLHA_DAS_PECAS='C:/dev/labirinto/docs/design/arte-temas/folhas/animadores-ligados.png'; rtk proxy npx vitest run src/texturas/meioTermo/moveis/folhaDasPecasQueMexem.test.ts
 */

const SAIDA: unknown = import.meta.env.FOLHA_DAS_PECAS
const PEDIDA = typeof SAIDA === 'string' && SAIDA !== ''

const QUADROS = 14
/** Pixels da folha por px do protótipo: 2 casas = 2 x 56 px do protótipo = 168 px na folha. */
const S = 1.5
const QUADRO_PX = 190
const RODAPE = 20
const FUNDO: readonly [number, number, number] = [64, 60, 54]
const CHAO: readonly [number, number, number] = [96, 90, 80]
const LETRA: readonly [number, number, number] = [226, 220, 206]

interface Fileira {
  readonly nome: string
  readonly tipo: TipoComTextura
  readonly versao?: string
  readonly casasW: number
  readonly casasH: number
  /** O tempo que a fileira cobre (um ciclo da peça principal, ou um trecho dele no ponteiro lento). */
  readonly duracaoMs: number
  /** Na vista 3/4 (29/11/2026): a imagem inteira, sem peça solta; só o vapor sobe, da boca levantada. */
  readonly tresQuartos?: boolean
}

const FILEIRAS: readonly Fileira[] = [
  { nome: 'ENGRENAGEM PAR', tipo: 'engrenagem', versao: 'par', casasW: 2, casasH: 2, duracaoMs: 12000 },
  { nome: 'RELOGIO DE PE', tipo: 'relogioDePe', casasW: 1, casasH: 1, duracaoMs: 2000 },
  { nome: 'LAMINA BALANCANDO', tipo: 'laminaPendular', versao: 'balancando', casasW: 2, casasH: 1.5, duracaoMs: 2600 },
  { nome: 'SEMAFORO CICLO', tipo: 'semaforo', versao: 'ciclo', casasW: 1, casasH: 0.5, duracaoMs: 8000 },
  { nome: 'CALDEIRA LIGADA', tipo: 'caldeiraAVapor', casasW: 2, casasH: 1.5, duracaoMs: 4800 },
  { nome: 'CALDEIRA LIGADA 3/4', tipo: 'caldeiraAVapor', casasW: 2, casasH: 1.5, duracaoMs: 4800, tresQuartos: true },
]

function desenho(f: Fileira, parte?: DesenhoDoMovel['parte']): DesenhoDoMovel {
  return {
    tipo: f.tipo, lado: 'frente', materiais: [], casasW: f.casasW, casasH: f.casasH, semente: 11,
    ...(f.versao !== undefined ? { versao: f.versao } : {}), ...(parte !== undefined ? { parte } : {}), ...(f.tresQuartos === true ? { vista: 'tres-quartos' as const } : {}),
  }
}

/** Para onde cai a sombra da peça (px do protótipo): a maior distância das partes dela, como na tela. */
function desvioDaSombra(f: Fileira, i: number): { x: number; y: number } {
  let dist = 0
  for (const parte of montarCena(desenho(f, `peca:${i}`)).partes) if (parte.projeta !== undefined) dist = Math.max(dist, parte.projeta.dist)
  return desvioDaProjecao(dist)
}

/** Cola a imagem girada `angulo` (rad) em volta de `pivo` (px do protótipo, do meio do móvel), com o meio em (cx, cy). */
function colarGirado(tela: Tela, img: ReturnType<typeof pintarMovel>, cx: number, cy: number, pivo: { x: number; y: number }, angulo: number, alpha: number): void {
  if (alpha <= 0) return
  const { limites, pixels } = img
  const cos = Math.cos(-angulo)
  const sin = Math.sin(-angulo)
  const raio = Math.hypot(limites.W, limites.H) / S + Math.hypot(pivo.x, pivo.y)
  for (let ty = Math.floor(cy - raio * S); ty < cy + raio * S; ty += 1) {
    if (ty < 0 || ty >= tela.altura) continue
    for (let tx = Math.floor(cx - raio * S); tx < cx + raio * S; tx += 1) {
      if (tx < 0 || tx >= tela.largura) continue
      const px = (tx + 0.5 - cx) / S - pivo.x
      const py = (ty + 0.5 - cy) / S - pivo.y
      const sx = pivo.x + px * cos - py * sin
      const sy = pivo.y + px * sin + py * cos
      const i = Math.floor((sx - limites.x0) * S)
      const j = Math.floor((sy - limites.y0) * S)
      if (i < 0 || j < 0 || i >= limites.W || j >= limites.H) continue
      const o = (j * limites.W + i) * 4
      const a = (pixels[o + 3] / 255) * alpha
      if (a <= 0) continue
      const d = (ty * tela.largura + tx) * 3
      for (let c = 0; c < 3; c += 1) tela.rgb[d + c] = Math.round(pixels[o + c] * a + tela.rgb[d + c] * (1 - a))
    }
  }
}

/** Um bafo claro e ralo do vapor, de diâmetro `d` px da folha. */
function nuvem(tela: Tela, qual: number, x: number, y: number, d: number, alpha: number, cor: number): void {
  const rgb = [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
  const bafo = pixelsDoBafo(qual, 'claro')
  const lado = d / OCUPA_DO_BAFO
  for (let ty = Math.floor(y - lado / 2); ty <= y + lado / 2; ty += 1) {
    for (let tx = Math.floor(x - lado / 2); tx <= x + lado / 2; tx += 1) {
      const i = Math.floor(((tx + 0.5 - x) / lado + 0.5) * LADO_DO_BAFO)
      const j = Math.floor(((ty + 0.5 - y) / lado + 0.5) * LADO_DO_BAFO)
      if (tx < 0 || ty < 0 || tx >= tela.largura || ty >= tela.altura || i < 0 || j < 0 || i >= LADO_DO_BAFO || j >= LADO_DO_BAFO) continue
      const de = (j * LADO_DO_BAFO + i) * 4
      const k = (bafo[de + 3] / 255) * alpha
      const o = (ty * tela.largura + tx) * 3
      for (let c = 0; c < 3; c += 1) tela.rgb[o + c] = Math.round(((rgb[c] * bafo[de + c]) / 255) * k + tela.rgb[o + c] * (1 - k))
    }
  }
}

function emSegundos(ms: number): string {
  return `${(ms / 1000).toFixed(1).replace('.', ',')}`
}

it.skipIf(!PEDIDA)('pinta a folha de contato dos móveis que mexem', { timeout: 300_000 }, () => {
  const tela = novaTela(QUADROS * QUADRO_PX, FILEIRAS.length * (QUADRO_PX + RODAPE + 14), FUNDO)
  FILEIRAS.forEach((f, linha) => {
    const topo = linha * (QUADRO_PX + RODAPE + 14)
    escrever(tela, f.nome, 6, topo + 3, 1, LETRA)
    // Na 3/4 a imagem é a inteira (as peças ficam paradas nela), como na tela.
    const mexe = f.tresQuartos === true ? null : movelQueMexe(f.tipo, f.versao)
    const vapor = vaporDoMovel(f.tipo, f.versao)
    const parada = pintarMovel(desenho(f, mexe === null ? undefined : 'parada'), S)
    // A sombra de cada peça (29/11/2026) gira junto, em volta do pivô deslocado pelo desvio dela.
    const pecas = (mexe?.pecas ?? []).map((p, i) => ({ p, img: pintarMovel(desenho(f, `peca:${i}`), S), sombra: pintarMovel(desenho(f, `sombra:${i}`), S), desvio: desvioDaSombra(f, i) }))
    const w = f.casasW * G
    const h = f.casasH * G
    // Na 3/4 a boca sobe o que o desenho dela sobe (`subidaDoPontoNaTresQuartos`, a mesma conta da tela).
    const boca = vapor === null ? null : pivoNoObjeto(vapor.animacao, vapor.escala, w, h)
    const sobe = f.tresQuartos === true && boca !== null ? subidaDoPontoNaTresQuartos(montarCena(desenho({ ...f, tresQuartos: false })), perfilDoTresQuartos(f.tipo, 'frente'), boca.x, boca.y) : 0
    for (let q = 0; q < QUADROS; q += 1) {
      const t = (q * f.duracaoMs) / QUADROS
      const x0 = q * QUADRO_PX
      const y0 = topo + 14
      for (let j = y0 + 2; j < y0 + QUADRO_PX - 2; j += 1) for (let i = x0 + 2; i < x0 + QUADRO_PX - 2; i += 1) tela.rgb.set(CHAO, (j * tela.largura + i) * 3)
      const cx = x0 + QUADRO_PX / 2
      const cy = y0 + QUADRO_PX / 2 + (vapor === null ? 0 : 30) + sobe * S * 0.5
      colar(tela, parada.pixels, parada.limites.W, parada.limites.H, Math.round(cx + parada.limites.x0 * S), Math.round(cy + parada.limites.y0 * S))
      for (const { p, img, sombra, desvio } of pecas) {
        const pivo = pivoNoObjeto(p.animacao, p.escala, w, h)
        const angulo = giroDaPeca(p.animacao, p.sentido, t, false)
        const alpha = alphaDaPeca(p.animacao, t, false)
        colarGirado(tela, sombra, cx, cy, { x: pivo.x + desvio.x, y: pivo.y + desvio.y }, angulo, alpha)
        colarGirado(tela, img, cx, cy, pivo, angulo, alpha)
      }
      if (vapor !== null) {
        const pivo = pivoNoObjeto(vapor.animacao, vapor.escala, w, h)
        for (const [qual, n] of escreverPoseDoVapor(vapor.animacao, t, Math.min(w, h), false, novaPoseDoVapor()).entries()) {
          if (n.alpha > 0) nuvem(tela, qual, cx + (pivo.x + n.x) * S, cy + (pivo.y - sobe + n.y) * S, n.diametro * S, n.alpha, vapor.cor)
        }
      }
      escrever(tela, `${emSegundos(t)} S`, x0 + 6, y0 + QUADRO_PX + 4, 2, LETRA)
    }
  })
  if (typeof SAIDA === 'string') writeFileSync(SAIDA, emPng(tela))
})
