import * as THREE from 'three'
import { afterAll, describe, expect, it } from 'vitest'
import type { CriarCena, KitDeSom } from '../../transicoes/tipos'
import criarA from './escada-enferrujada'
import metaA from './escada-enferrujada.json'
import criarB from './escada-enferrujada-b'
import metaB from './escada-enferrujada-b.json'
import { momentoDaMao, momentoDoPouso, pistasDoSom, ROTEIRO_DA_ESCADA_ENFERRUJADA as R } from './_escadaEnferrujada'

/**
 * O ritmo da "Escada enferrujada" (pedido do mestre em 07/12/2026): descer uma
 * escada de mão de ferro degrau por degrau, devagar, com uma pausa em cada
 * gesto (mão, pé, mão), no escuro, e o preto no fim. A = primeira pessoa
 * (a câmera desce), B = a figura desce e a câmera acompanha de fora.
 */

/** jsdom não tem canvas 2D: um contexto que aceita tudo basta para montar as texturas. */
function contextoFalso(): CanvasRenderingContext2D {
  const gradiente = { addColorStop: () => undefined }
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4) }),
    createRadialGradient: () => gradiente,
    createLinearGradient: () => gradiente,
  }
  return new Proxy(alvo, { get: (o, chave) => (chave in o ? o[chave] : () => undefined) }) as unknown as CanvasRenderingContext2D
}

// Já na carga do arquivo: as amostras são tiradas na coleta do `describe`, antes de qualquer `beforeAll`.
const getContextOriginal = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: contextoFalso, configurable: true, writable: true })
afterAll(() => {
  if (getContextOriginal) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', getContextOriginal)
})

interface Amostra {
  t: number
  /** Câmera. */
  x: number
  y: number
  inclinacao: number
  rolagem: number
  /** Quem desce: o olho (A) ou o quadril da figura (B). */
  corpo: number
  /** Altura das mãos (A: luvas; B: as duas mãos da figura não têm nome, fica a câmera). */
  maoEsquerda: number
  maoDireita: number
  fade: number
}

function abrir(criar: CriarCena, reduzirMovimento: boolean) {
  const cena = criar(THREE, { reduzirMovimento })
  cena.ajustarTela(16 / 9)
  const luz = cena.scene.getObjectByName('luz-do-alto')
  if (!luz) throw new Error('cena sem "luz-do-alto"')
  const quadril = cena.scene.getObjectByName('quadril')
  const esquerda = cena.scene.getObjectByName('mao-esquerda')
  const direita = cena.scene.getObjectByName('mao-direita')
  const direitaDaCamera = new THREE.Vector3()
  return {
    cena,
    em(t: number): Amostra {
      const { fade } = cena.atualizar(t)
      const { position, rotation, quaternion } = cena.camera
      // Rolagem de verdade: o quanto o "lado direito" da câmera sai da horizontal (vale para giro e para lookAt).
      direitaDaCamera.set(1, 0, 0).applyQuaternion(quaternion)
      return {
        t,
        x: position.x,
        y: position.y,
        inclinacao: rotation.x,
        rolagem: Math.asin(direitaDaCamera.y),
        corpo: quadril ? quadril.position.y : position.y,
        maoEsquerda: esquerda ? esquerda.position.y : NaN,
        maoDireita: direita ? direita.position.y : NaN,
        fade,
      }
    },
    fechar: () => cena.descartar(),
  }
}

/** Roda a cena de 0,01 em 0,01 s, como o motor faria. */
function amostrar(criar: CriarCena, reduzirMovimento: boolean): Amostra[] {
  const cena = abrir(criar, reduzirMovimento)
  const amostras = Array.from({ length: Math.round(R.fim * 100) + 1 }, (_, i) => cena.em(i / 100))
  cena.fechar()
  return amostras
}

const inicioDoDegrau = (k: number) => R.inicioDaDescida + k * R.duracaoDoDegrau
const dentroDe = (t: number, k: number, janela: readonly [number, number]) => t > inicioDoDegrau(k) + janela[0] + 1e-9 && t < inicioDoDegrau(k) + janela[1] - 1e-9
const emAlgumaJanela = (t: number, janela: readonly [number, number]) => Array.from({ length: R.degraus }, (_, k) => dentroDe(t, k, janela)).some(Boolean)

const VARIANTES = [
  ['A (primeira pessoa)', criarA],
  ['B (vista de fora)', criarB],
] as const

describe('Escada enferrujada', () => {
  it('as metas batem com o roteiro: 11,4 s (na faixa de 9 a 12 s das escadas) e a miniatura com a cena visível', () => {
    expect(metaA.nome).toBe('Escada enferrujada')
    expect(metaB.nome).toBe('Escada enferrujada (vista de fora)')
    for (const [meta, criar] of [
      [metaA, criarA],
      [metaB, criarB],
    ] as const) {
      expect(meta.duracaoNaturalS).toBe(R.fim)
      expect(meta.duracaoNaturalS).toBeGreaterThanOrEqual(9)
      expect(meta.duracaoNaturalS).toBeLessThanOrEqual(12)
      const cena = abrir(criar, false)
      expect(cena.em(meta.quadroDaMiniaturaS).fade).toBe(0)
      cena.fechar()
    }
  })

  it.each(VARIANTES)('%s: quem desce nunca sobe, e desce exatamente um degrau (0,30 m) por ciclo', (_nome, criar) => {
    const amostras = amostrar(criar, false)
    for (let i = 1; i < amostras.length; i++) expect(amostras[i].corpo).toBeLessThanOrEqual(amostras[i - 1].corpo + 1e-12)
    const cena = abrir(criar, false)
    const marcos = Array.from({ length: R.degraus + 1 }, (_, k) => cena.em(inicioDoDegrau(k)).corpo)
    cena.fechar()
    for (let k = 0; k < R.degraus; k++) expect(marcos[k + 1] - marcos[k]).toBeCloseTo(-R.espaco, 9)
    expect(amostras[amostras.length - 1].corpo - amostras[0].corpo).toBeCloseTo(-R.degraus * R.espaco, 9)
  })

  it.each(VARIANTES)('%s: o corpo só desce na janela do pé: parado enquanto as mãos trocam e nas pausas', (_nome, criar) => {
    const amostras = amostrar(criar, false)
    for (let i = 1; i < amostras.length; i++) {
      const [a, b] = [amostras[i - 1], amostras[i]]
      if (b.corpo !== a.corpo) expect(emAlgumaJanela(b.t, R.pe) || emAlgumaJanela(a.t, R.pe), `corpo andou em ${b.t.toFixed(2)} s`).toBe(true)
    }
  })

  it('A: mão, pé, mão: cada luva só se mexe na janela dela e desce um degrau por ciclo', () => {
    const amostras = amostrar(criarA, false)
    for (let i = 1; i < amostras.length; i++) {
      const [a, b] = [amostras[i - 1], amostras[i]]
      if (b.maoEsquerda !== a.maoEsquerda) expect(emAlgumaJanela(b.t, R.maoEsquerda) || emAlgumaJanela(a.t, R.maoEsquerda), `mão esquerda em ${b.t}`).toBe(true)
      if (b.maoDireita !== a.maoDireita) expect(emAlgumaJanela(b.t, R.maoDireita) || emAlgumaJanela(a.t, R.maoDireita), `mão direita em ${b.t}`).toBe(true)
    }
    const cena = abrir(criarA, false)
    for (let k = 0; k <= R.degraus; k++) {
      const a = cena.em(inicioDoDegrau(k))
      // No começo de cada ciclo as duas luvas estão no mesmo degrau, 3 acima do pé.
      expect(a.maoEsquerda).toBeCloseTo((3 - k) * R.espaco, 9)
      expect(a.maoDireita).toBeCloseTo((3 - k) * R.espaco, 9)
    }
    cena.fechar()
  })

  it('A: o corpo pende para o lado da mão que desce e volta ao meio nas pausas', () => {
    const cena = abrir(criarA, false)
    for (let k = 0; k < R.degraus; k++) {
      const esquerda = cena.em(inicioDoDegrau(k) + (R.maoEsquerda[0] + R.maoEsquerda[1]) / 2)
      const direita = cena.em(inicioDoDegrau(k) + (R.maoDireita[0] + R.maoDireita[1]) / 2)
      expect(esquerda.x).toBeLessThan(-0.01)
      expect(esquerda.rolagem).toBeGreaterThan(0.005)
      expect(direita.x).toBeGreaterThan(0.01)
      expect(direita.rolagem).toBeLessThan(-0.005)
      const pausa = cena.em(inicioDoDegrau(k) + (R.pe[1] + R.maoDireita[0]) / 2 + 0.06)
      expect(pausa.x).toBe(0)
    }
    cena.fechar()
  })

  it.each(VARIANTES)('%s: preto nas pontas, a cena inteira visível no meio, e a cortina só abre no começo e só fecha no fim', (_nome, criar) => {
    const amostras = amostrar(criar, false)
    expect(amostras[0].fade).toBe(1)
    expect(amostras[amostras.length - 1].fade).toBe(1)
    for (const a of amostras.filter((a) => a.t >= R.fadeEntradaFim && a.t <= R.fadeSaidaInicio)) expect(a.fade).toBe(0)
    for (let i = 1; i < amostras.length; i++) {
      const delta = amostras[i].fade - amostras[i - 1].fade
      if (amostras[i].t <= R.fadeEntradaFim) expect(delta).toBeLessThanOrEqual(1e-12)
      else expect(delta).toBeGreaterThanOrEqual(-1e-12)
    }
  })

  it.each(VARIANTES)('%s: nada salta entre quadros: câmera, corpo, mãos, giro e cortina andam aos poucos', (_nome, criar) => {
    // A 0,01 s por amostra: 2 cm de câmera e de corpo (o pé desce 0,30 m em 0,48 s, pico ~1 m/s),
    // 3 cm de mão (desce 0,30 m em ~0,17 s), 0,01 rad de giro e 1,5% de cortina.
    const amostras = amostrar(criar, false)
    for (let i = 1; i < amostras.length; i++) {
      const [a, b] = [amostras[i - 1], amostras[i]]
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(0.02)
      expect(Math.abs(b.corpo - a.corpo)).toBeLessThan(0.02)
      if (!Number.isNaN(a.maoEsquerda)) {
        expect(Math.abs(b.maoEsquerda - a.maoEsquerda)).toBeLessThan(0.03)
        expect(Math.abs(b.maoDireita - a.maoDireita)).toBeLessThan(0.03)
      }
      expect(Math.abs(b.rolagem - a.rolagem)).toBeLessThan(0.01)
      expect(Math.abs(b.inclinacao - a.inclinacao)).toBeLessThan(0.01)
      expect(Math.abs(b.fade - a.fade)).toBeLessThan(0.015)
    }
  })

  it.each(VARIANTES)('%s, reduzir movimento: câmera sem balanço e um corte seco só, no meio, para o mesmo fim', (_nome, criar) => {
    const reduzido = amostrar(criar, true)
    const normal = amostrar(criar, false)
    const cortes: number[] = []
    reduzido.forEach((a, i) => {
      expect(a.rolagem).toBeCloseTo(0, 12)
      if (i === 0) return
      const antes = reduzido[i - 1]
      if (a.y !== antes.y || a.corpo !== antes.corpo || a.x !== antes.x || a.inclinacao !== antes.inclinacao) cortes.push(a.t)
      // Nem a câmera nem quem desce anda: ou fica parado, ou corta.
    })
    expect(cortes).toHaveLength(1)
    expect(cortes[0]).toBeCloseTo(R.corteReduzido, 2)
    const [ultimoR, ultimoN] = [reduzido[reduzido.length - 1], normal[normal.length - 1]]
    expect(ultimoR.corpo).toBeCloseTo(ultimoN.corpo, 9)
    expect(ultimoR.y).toBeCloseTo(ultimoN.y, 9)
    reduzido.forEach((a, i) => expect(a.fade).toBe(normal[i].fade))
  })

  it('metas fixas, escritas à mão (não saem do roteiro): 7 degraus de 1,4 s, a bota pousa em 1,66 + k·1,4 s, as mãos em 1,06 e 2,06 + k·1,4 s', () => {
    expect(R.degraus).toBe(7)
    expect(R.duracaoDoDegrau).toBe(1.4)
    expect(R.fim).toBe(11.4)
    for (let k = 0; k < 7; k++) {
      expect(momentoDoPouso(k)).toBeCloseTo(1.66 + k * 1.4, 9)
      expect(momentoDaMao(k, -1)).toBeCloseTo(1.06 + k * 1.4, 9)
      expect(momentoDaMao(k, 1)).toBeCloseTo(2.06 + k * 1.4, 9)
    }
    // A última bota pousa com a cena ainda visível; a última mão, já na saída.
    expect(momentoDoPouso(6)).toBeLessThan(R.fadeSaidaInicio + 0.1)
  })
})

// ---------------------------------------------------------------------------
// Som
// ---------------------------------------------------------------------------

interface AlvoFalso {
  alvo: number
  em: number
  constante: number
}

/** O valor de um parâmetro no instante `t`, refazendo os `setTargetAtTime` do Web Audio. */
function valorDoParametro(inicial: number, alvos: AlvoFalso[], t: number): number {
  let [valor, alvo, desde, constante] = [inicial, inicial, 0, 1]
  for (const e of alvos) {
    if (e.em > t) break
    valor = alvo + (valor - alvo) * Math.exp(-(e.em - desde) / constante)
    ;[alvo, desde, constante] = [e.alvo, e.em, e.constante]
  }
  return alvo + (valor - alvo) * Math.exp(-(t - desde) / constante)
}

interface NoFalso {
  fabrica: string
  type?: string
  buffer?: { duracao: number }
  inicio?: number
  parada?: number
  gain: { value: number; alvos: AlvoFalso[] }
}

/** Contexto de áudio de mentira: anota cada nó criado, quando começa e quando para. */
function kitFalso() {
  let agora = 0
  const nos: NoFalso[] = []
  const parametro = () => {
    const p = {
      value: 0,
      alvos: [] as AlvoFalso[],
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
      setTargetAtTime: (alvo: number, em: number, constante: number) => {
        p.alvos.push({ alvo, em, constante })
      },
    }
    return p
  }
  const no = (fabrica: string) => {
    const criado: Record<string, unknown> & NoFalso = {
      fabrica,
      connect: <T>(destino: T) => destino,
      start: (quando?: number) => {
        criado.inicio = quando ?? agora
      },
      stop: (quando?: number) => {
        criado.parada = quando ?? agora
      },
      gain: parametro(),
      frequency: parametro(),
      Q: parametro(),
      delayTime: parametro(),
      pan: parametro(),
    }
    nos.push(criado)
    return criado
  }
  const ctx = new Proxy({}, { get: (_alvo, chave) => (chave === 'currentTime' ? agora : () => no(String(chave))) })
  const ruido = (duracao: number) => ({ duracao }) as unknown as AudioBuffer
  const kit: KitDeSom = { ctx: ctx as unknown as AudioContext, destino: no('destino') as unknown as AudioNode, ruido }
  return {
    kit,
    nos,
    avancar: (t: number) => {
      agora = t
    },
  }
}

describe('Escada enferrujada: som', () => {
  it.each(VARIANTES)('%s: cada gesto soa uma vez, no instante dele: a luva ao fechar, a bota e o rangido ao pousar; de novo depois de reiniciar', (_nome, criar) => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const { kit, nos, avancar } = kitFalso()
    const som = cena.criarSom?.(kit)
    if (!som) throw new Error('cena sem som')
    const pistas = pistasDoSom()
    expect(pistas).toHaveLength(3 * R.degraus)
    const quadro = 1 / 60
    const volta = () => {
      const desde = nos.length
      for (let i = 0; i * quadro <= R.fim; i++) {
        avancar(i * quadro)
        som.atualizar(i * quadro)
      }
      return nos.slice(desde)
    }
    for (const criados of [volta(), (som.reiniciar(), volta())]) {
      const osciladores = criados.filter((n) => n.fabrica === 'createOscillator')
      const rangidos = osciladores.filter((n) => n.type === 'sawtooth')
      const batidas = osciladores.filter((n) => n.type === 'sine' && n.parada !== undefined && n.inicio !== undefined && n.parada - n.inicio > 0.33 && n.parada - n.inicio < 0.35)
      expect(rangidos).toHaveLength(R.degraus)
      expect(batidas).toHaveLength(R.degraus)
      batidas.forEach((b, k) => expect(b.inicio).toBeCloseTo(momentoDoPouso(k), 9))
      rangidos.forEach((r, k) => expect(r.inicio).toBeCloseTo(momentoDoPouso(k) + 0.02, 9))
      // Cada luva: um toque de ruído curto (0,06 s) exatamente no instante em que a mão fecha.
      const toques = criados.filter((n) => n.fabrica === 'createBufferSource' && n.buffer?.duracao === 0.06)
      expect(toques.map((n) => n.inicio)).toEqual(
        pistas.filter((p) => p.tipo === 'mao').map((p) => expect.closeTo(p.t, 9) as unknown as number),
      )
      // A ferrugem raspa ANTES do toque (luva e bota): começa antes e acaba logo depois.
      const raspados = criados.filter((n) => n.fabrica === 'createBufferSource' && n.buffer !== undefined && n.buffer.duracao > 0.1 && n.buffer.duracao < 0.2)
      expect(raspados).toHaveLength(3 * R.degraus)
    }
    cena.descartar()
  })

  it('o fim chega ao silêncio antes do motor fechar o som: mixagem e ar a -30 dB 0,4 s antes do fim, nada tocando depois', () => {
    const cena = criarA(THREE, { reduzirMovimento: false })
    const { kit, nos, avancar } = kitFalso()
    const som = cena.criarSom?.(kit)
    if (!som) throw new Error('cena sem som')
    for (let i = 0; i * (1 / 60) <= R.fim; i++) {
      avancar(i / 60)
      som.atualizar(i / 60)
    }
    const conduzidos = nos.filter((n) => n.fabrica === 'createGain' && n.gain.alvos.length > 0)
    // A mixagem (criada primeiro) e o ar do poço: os dois volumes que a cena conduz.
    expect(conduzidos).toHaveLength(2)
    for (const no of conduzidos) {
      const noMeio = valorDoParametro(0, no.gain.alvos, R.fim / 2)
      expect(noMeio).toBeGreaterThan(0.1)
      expect(valorDoParametro(0, no.gain.alvos, R.fim - 0.4) / noMeio).toBeLessThan(10 ** (-30 / 20))
    }
    const ultimaParada = Math.max(...nos.map((n) => n.parada ?? 0), ...nos.filter((n) => n.inicio !== undefined && n.buffer && n.fabrica === 'createBufferSource' && n.buffer.duracao < 1).map((n) => (n.inicio ?? 0) + (n.buffer?.duracao ?? 0)))
    expect(ultimaParada).toBeLessThan(R.fim - 0.5)
    cena.descartar()
  })
})
