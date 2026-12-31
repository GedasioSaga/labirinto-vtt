import { describe, expect, it } from 'vitest'
import { comAparenciaDoMovel } from '../lib/doMobilia/mudancasDoMovel'
import { criarMovel } from '../lib/mobilia'
import { efeitosDaVersao, temEfeitos, type MudancaDosEfeitos } from '../lib/mobilia/efeitosDaPeca'
import { ehRelogioDaCena } from '../lib/mobilia/relogioECorrida'
import { TIPOS_MOBILIA } from '../lib/mobilia/tipos'
import { normalizarVersaoDoMovel, versoesDoMovel } from '../lib/mobilia/versoes'
import { anguloDoFacho } from '../lib/fachoDoFarol'
import { luzDoObjeto } from '../lib/luzDoFogo'
import { faseDoId } from '../lib/ritmoDaLuz'
import { movelQueMexe, vaporDoMovel } from '../texturas/meioTermo/moveis/pecasQueMexem'
import type { Prop, TipoMobilia } from '../types/map'
import type { ModuloDoRaster } from './drawPropSilhouettes'
import { andaAlgo, aplicarPoseDoMovel, criarMovelQueMexe, montarPecas, type MovelQueMexeNoPalco } from './pecasQueMexem'

/**
 * AS MÁQUINAS ANDANDO (29/12/2026): o gráfico do movimento, amostrado a cada 0,1 s sem pintar nada. O motor é o caso mais difícil: o volante
 * gira, a biela sai do pino dele e a cruzeta corre na linha do eixo, tudo preso um no outro.
 */

const GRADE = 50
const PASSO_MS = 100

/** O módulo dos móveis sem as imagens: o que anda não depende delas. */
const SEM_IMAGENS = {
  movelQueMexe,
  vaporDoMovel,
  desvioDaSombraDaPeca: () => null,
  subidaDoVaporNaTresQuartos: () => 0,
  rasterDosMoveis: () => ({ abrirPassada: () => {}, fecharPassada: () => {}, imagemParaDesenhar: () => null, soltarDono: () => {}, marcarColada: () => {} }),
} as unknown as ModuloDoRaster

const montar = (movel: MovelQueMexeNoPalco): void => montarPecas(movel, SEM_IMAGENS)
const maquina = (tipo: TipoMobilia, efeitos: MudancaDosEfeitos = {}): Prop => comAparenciaDoMovel(criarMovel(tipo, { x: 0, y: 0 }, GRADE, tipo), { efeitos })
/** A máquina montada no palco. A fase zero põe todas na mesma hora, para as contas de cada uma baterem. */
function noPalco(tipo: TipoMobilia, efeitos?: MudancaDosEfeitos): MovelQueMexeNoPalco {
  const movel = criarMovelQueMexe(maquina(tipo, efeitos), { cameraScale: 1 }, 0)
  montar(movel)
  return movel
}
/** A ficha mudou no meio do jogo. */
function mudar(movel: MovelQueMexeNoPalco, efeitos: MudancaDosEfeitos): void {
  movel.prop = comAparenciaDoMovel(maquina(movel.prop.mobilia ?? 'mesa'), { efeitos })
  montar(movel)
}

interface Quadro { readonly volante: number; readonly pino: { x: number; y: number }; readonly giroDaHaste: number; readonly cruzeta: { x: number; y: number } }

function quadroDoMotor(movel: MovelQueMexeNoPalco, tempoMs: number, parada = false): Quadro {
  aplicarPoseDoMovel(movel, tempoMs, parada)
  const [volante, haste, cruzeta] = movel.pecas
  return { volante: volante.pivo.rotation, pino: { x: haste.pivo.x, y: haste.pivo.y }, giroDaHaste: haste.pivo.rotation, cruzeta: { x: cruzeta.pivo.x, y: cruzeta.pivo.y } }
}
/** Quanto o ângulo andou, sem o salto da volta. */
const andou = (de: number, ate: number): number => Math.atan2(Math.sin(ate - de), Math.cos(ate - de))
const quadros = (movel: MovelQueMexeNoPalco, deMs: number, ateMs: number): Quadro[] => Array.from({ length: Math.round((ateMs - deMs) / PASSO_MS) + 1 }, (_, i) => quadroDoMotor(movel, deMs + i * PASSO_MS))

describe('as máquinas a vapor andando (29/12/2026)', () => {
  it('no motor a haste nunca estica: vai do pino do volante à cruzeta, e a cruzeta só corre na linha do eixo', () => {
    const movel = noPalco('motorAVapor')
    const [volante, haste] = movel.pecas
    const { raio = 0, haste: comprida = 0 } = haste.animacao.biela ?? {}
    const [r, L] = [raio * haste.regua.x, comprida * haste.regua.x]
    expect([r > 5, L > 2 * r]).toEqual([true, true])
    const eixo = { x: volante.base.x, y: volante.base.y }
    const vistos = quadros(movel, 0, 4000)
    for (const { volante: ang, pino, giroDaHaste, cruzeta } of vistos) {
      expect(Math.hypot(cruzeta.x - pino.x, cruzeta.y - pino.y)).toBeCloseTo(L, 6)
      expect([pino.x - eixo.x, pino.y - eixo.y].map((v) => v / r)).toEqual([expect.closeTo(Math.cos(ang), 6), expect.closeTo(Math.sin(ang), 6)])
      expect([pino.x + L * Math.cos(giroDaHaste), pino.y + L * Math.sin(giroDaHaste)]).toEqual([expect.closeTo(cruzeta.x, 6), expect.closeTo(eixo.y, 6)])
    }
    const curso = vistos.map(({ cruzeta }) => cruzeta.x)
    expect(Math.max(...curso) - Math.min(...curso), 'o curso é o dobro do pino').toBeCloseTo(2 * r, 0)
  })

  it('ao contrário tudo volta pelo mesmo caminho, mais rápido anda mais, e a nuvem do vapor sobe do mesmo jeito', () => {
    const [normal, contrario, rapido] = [noPalco('motorAVapor'), noPalco('motorAVapor', { giro: { aoContrario: true } }), noPalco('motorAVapor', { giro: { valor: 2 } })]
    const nuvens = (movel: MovelQueMexeNoPalco): number[] => (movel.vapor?.nuvens ?? []).map((nuvem) => nuvem.y)
    let antes: number[] = []
    let [deMs, daRapida] = [0, 0]
    for (let t = 0; t <= 6000; t += PASSO_MS) {
      const [a, b, c] = [normal, contrario, rapido].map((movel) => quadroDoMotor(movel, t))
      expect(andou(0, a.volante + b.volante)).toBeCloseTo(0, 6)
      expect([b.pino.x, b.pino.y - b.cruzeta.y]).toEqual([expect.closeTo(a.pino.x, 6), expect.closeTo(-(a.pino.y - a.cruzeta.y), 6)])
      if (t > 0) expect(andou(daRapida, c.volante)).toBeCloseTo(2 * andou(deMs, a.volante), 6)
      ;[deMs, daRapida] = [a.volante, c.volante]
      const agora = nuvens(contrario)
      expect(agora).toEqual(nuvens(normal))
      // Sobe sempre; só a que se desfez lá no alto recomeça na boca.
      agora.forEach((y, i) => { if (antes[i] !== undefined && y > antes[i]) expect(y, 'a que recomeça sai da boca').toBeGreaterThan(-6) })
      antes = agora
    }
  })

  it('desligar para onde está e religar segue dali, sem pulo; os pistões batem dentro do curso, e com menos movimento tudo volta ao repouso', () => {
    const movel = noPalco('motorAVapor')
    const porPasso = andou(quadroDoMotor(movel, 0).volante, quadroDoMotor(movel, PASSO_MS).volante)
    const antes = quadroDoMotor(movel, 900)
    mudar(movel, { giro: { desligado: true }, vapor: { desligado: true } })
    const parou = quadroDoMotor(movel, 1000)
    expect(andou(antes.volante, parou.volante)).toBeCloseTo(porPasso, 6)
    expect(quadros(movel, 1100, 9000).every(({ volante }) => volante === parou.volante)).toBe(true)
    expect(andaAlgo(movel), 'parada, ela não pede quadro').toBe(false)
    mudar(movel, {})
    expect(quadroDoMotor(movel, 9100).volante).toBeCloseTo(parou.volante, 6)
    expect(andou(parou.volante, quadroDoMotor(movel, 9200).volante)).toBeCloseTo(porPasso, 6)
    expect(andaAlgo(movel)).toBe(true)

    const pistoes = noPalco('pistoesEmFila')
    const [primeiro, segundo] = pistoes.pecas
    const curso = (primeiro.animacao.curso?.y ?? 0) * primeiro.regua.y
    // O pistão nasce embaixo e sobe para dentro do cilindro.
    expect(curso).toBeLessThan(-4)
    let maior = 0
    for (let t = 0; t <= 4000; t += PASSO_MS) {
      aplicarPoseDoMovel(pistoes, t, false)
      const [a, b] = [primeiro, segundo].map((p) => (p.pivo.y - p.base.y) / curso)
      expect(Math.min(a, b)).toBeGreaterThanOrEqual(-1e-9)
      expect(a + b, 'um desce enquanto o vizinho sobe').toBeCloseTo(1, 6)
      maior = Math.max(maior, a)
    }
    expect(maior).toBeGreaterThan(0.95)

    for (const tipo of ['motorAVapor', 'pistoesEmFila', 'relogioDeEngrenagens', 'holofoteGiratorio'] as const) {
      const quieta = noPalco(tipo)
      aplicarPoseDoMovel(quieta, 3456, true)
      for (const { pivo, base } of quieta.pecas) expect([pivo.rotation, pivo.x, pivo.y], tipo).toEqual([0, base.x, base.y])
    }

    // A chave e o que ela mexe andam juntas em toda versão: nem chave que não faz nada, nem peça que mexe sem chave.
    for (const tipo of TIPOS_MOBILIA.filter(temEfeitos)) {
      for (const { id } of versoesDoMovel(tipo)?.opcoes ?? []) {
        const [versao, efeitos] = [normalizarVersaoDoMovel(tipo, id), efeitosDaVersao(tipo, id)]
        // O metal derretido do forno corre com a chave da fornalha: ela também clareia, e nem toda fornalha tem o que corra.
        const comMetal = efeitos?.fornalha !== undefined && movelQueMexe(tipo, versao)?.pecas.some(({ efeito }) => efeito === 'fornalha') === true
        // O ponteiro do relógio da cena (31/12/2026) não tem efeito: quem o para é a chave da hora, na ficha dele.
        const comPeca = comMetal || ehRelogioDaCena(tipo) || efeitos?.giro !== undefined || efeitos?.bandeira !== undefined || (efeitos?.faisca !== undefined && efeitos.faisca.pontos === undefined)
        expect([movelQueMexe(tipo, versao) !== null, vaporDoMovel(tipo, versao) !== null], `${tipo}/${id}`).toEqual([comPeca, efeitos?.vapor !== undefined || efeitos?.fumaca !== undefined])
      }
    }
  })

  it('o holofote de vigia varre: a cabeça e a luz apontam juntas a cada 0,1 s, dentro de 50 graus, e param com a chave desligada', () => {
    const LADO = (50 * Math.PI) / 180
    const vigia = noPalco('holofoteDeVigia')
    const facho = luzDoObjeto(vigia.prop)?.facho
    if (facho?.rumo === undefined) throw new Error('o holofote não tem facho')
    const giros: number[] = []
    for (let t = 0; t <= facho.voltaEmSegundos * 1000; t += PASSO_MS) {
      aplicarPoseDoMovel(vigia, t, false)
      const giro = vigia.pecas[0].pivo.rotation
      expect(giro, `em ${t} ms`).toBeCloseTo(anguloDoFacho(t, facho, faseDoId(vigia.prop.id)) - facho.rumo, 9)
      expect(Math.abs(giro)).toBeLessThanOrEqual(LADO + 1e-9)
      giros.push(giro)
    }
    // Vai de uma beira à outra, e volta: cobre os dois lados numa volta só.
    expect([Math.min(...giros), Math.max(...giros)].map((g) => Math.round((g * 180) / Math.PI))).toEqual([-50, 50])
    const parado = noPalco('holofoteDeVigia', { giro: { desligado: true } })
    for (const t of [0, 1300, 5200]) {
      aplicarPoseDoMovel(parado, t, false)
      const luz = luzDoObjeto(parado.prop)?.facho
      expect([parado.pecas[0].pivo.rotation, luz === undefined ? null : anguloDoFacho(t, luz, 0.4) - (luz.rumo ?? 0)]).toEqual([0, 0])
    }
  })
})
