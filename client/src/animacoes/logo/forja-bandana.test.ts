import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import criar, {
  ALCANCE_DAS_PONTAS_NO_MUNDO,
  AMOSTRAS_DA_PONTA,
  anguloDaPonta,
  CAIXA_DA_BANDANA_NO_MUNDO,
  deslocamentoDasPontas,
  ESTOURO_S,
  estadoDaForja,
  FORCA_DOS_RAIOS,
  FRENTE_CHEIA,
  GOLPES_S,
  HIT_STOP_S,
  IMPACTOS,
  medidasDasPontas,
  MIOLO_DO_FOGO,
  PONTOS_DA_FORJA,
  PRETO,
  RAIOS,
  RECUO_DO_FOGO,
  ROTEIRO_DA_FORJA,
  VISTA_DA_CENA,
} from './forja-bandana'
import meta from './forja-bandana.json'

/**
 * Forja e bandana (pedido de 04/11/2026): martelo e bigorna pretos, três
 * golpes que aceleram com raios roxos crescendo, o estouro de raio roxo que
 * apaga a forja, a bandana preta surgindo, a ignição agressiva em fogo
 * laranja com raios roxos dentro e o fogo cobrindo a tela inteira. Sem WebGL:
 * a cena é montada com um canvas 2D falso e um `Path2D` que aceita tudo, e o
 * que se confere é o estado que ela entrega à GPU (uniforms, malhas, câmera e
 * os buffers das fagulhas e dos raios), amostrado pelo tempo (o "gráfico do
 * movimento").
 */

/** jsdom não tem canvas 2D: um contexto que aceita tudo (getImageData volta zerado). */
function contextoFalso(): CanvasRenderingContext2D {
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4) }),
  }
  // Proxy que responde a qualquer método do contexto 2D: o tipo inteiro não cabe num objeto literal de teste.
  return new Proxy(alvo, { get: (o, chave) => (chave in o ? o[chave] : () => undefined) }) as unknown as CanvasRenderingContext2D
}

/** jsdom também não tem `Path2D` (o desenho das peças). */
function Path2DFalso(): object {
  return new Proxy({}, { get: () => () => undefined })
}

const getContextOriginal = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')
beforeAll(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: contextoFalso, configurable: true, writable: true })
  vi.stubGlobal('Path2D', Path2DFalso)
})
afterAll(() => {
  if (getContextOriginal) Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', getContextOriginal)
  vi.unstubAllGlobals()
})

type Cena = ReturnType<typeof criar>

/** Tudo o que a cena entrega para desenhar, achatado em números. */
function retrato(cena: Cena): number[] {
  const numeros: number[] = []
  const anotar = (valor: unknown) => {
    if (typeof valor === 'number') numeros.push(valor)
    else if (typeof valor === 'boolean') numeros.push(valor ? 1 : 0)
    else if (valor instanceof THREE.Vector2 || valor instanceof THREE.Vector3 || valor instanceof THREE.Vector4) numeros.push(...valor.toArray())
    else if (Array.isArray(valor)) valor.forEach(anotar)
  }
  cena.scene.traverse((objeto) => {
    anotar(objeto.visible)
    numeros.push(...objeto.position.toArray(), ...objeto.scale.toArray(), objeto.rotation.x, objeto.rotation.y, objeto.rotation.z)
    const malha = objeto as THREE.Mesh
    if (malha.material instanceof THREE.ShaderMaterial) {
      for (const nome of Object.keys(malha.material.uniforms).sort()) anotar(malha.material.uniforms[nome].value)
    }
    if (malha.geometry) {
      for (const nome of ['position', 'cor']) {
        const atributo = malha.geometry.getAttribute(nome)
        if (atributo instanceof THREE.BufferAttribute && atributo.usage === THREE.DynamicDrawUsage) numeros.push(...Array.from(atributo.array as Float32Array))
      }
    }
  })
  return numeros
}

/** A malha com este nome. */
function malha(cena: Cena, nome: string): THREE.Mesh {
  let achada: THREE.Mesh | null = null
  cena.scene.traverse((objeto) => {
    if (objeto.name === nome && !achada) achada = objeto as THREE.Mesh
  })
  if (!achada) throw new Error(`malha ${nome} não encontrada`)
  return achada
}
const uniforms = (cena: Cena, nome: string) => (malha(cena, nome).material as THREE.ShaderMaterial).uniforms
const uniformDe = (cena: Cena, nome: string, uniform: string) => uniforms(cena, nome)[uniform].value as number

const R = ROTEIRO_DA_FORJA
const TODOS = [...GOLPES_S, ESTOURO_S]
/** Amostras a cada `passo` s (o gráfico do movimento). */
const amostras = (ate: number, passo = 0.05) => Array.from({ length: Math.round(ate / passo) + 1 }, (_, i) => Math.round(i * passo * 1000) / 1000)
const ASPECTOS = { 'tela larga 16:9': 16 / 9, 'tela estreita 390x844': 390 / 844 } as const

describe('Forja e bandana', () => {
  it('o .json e o roteiro dizem a mesma duração (~4,5 s), sem loop, e a miniatura cai na bandana em chamas antes de o fogo tomar a tela', () => {
    expect(meta.duracaoNaturalS).toBe(R.fim)
    expect(R.fim).toBeGreaterThanOrEqual(4.2)
    expect(R.fim).toBeLessThanOrEqual(4.8)
    expect('loopInicioS' in meta).toBe(false)
    expect('loopPeriodoS' in meta).toBe(false)
    expect(meta.quadroDaMiniaturaS).toBeGreaterThan(R.ignicao)
    const e = estadoDaForja(meta.quadroDaMiniaturaS, false)
    expect(e.bandana).toBe(1)
    expect(e.fogo).toBeGreaterThanOrEqual(1)
    expect(e.cobertura).toBeLessThan(0.1)
  })

  it('3 golpes nos tempos pedidos (~0,5 / 0,95 / 1,35 s) e o estouro em ~1,7 s, com intervalos sempre menores (acelera)', () => {
    expect(GOLPES_S.length).toBe(3)
    expect(GOLPES_S[0]).toBeCloseTo(0.5, 1)
    expect(GOLPES_S[1]).toBeCloseTo(0.95, 1)
    expect(GOLPES_S[2]).toBeCloseTo(1.35, 1)
    expect(ESTOURO_S).toBeCloseTo(1.7, 1)
    const intervalos = TODOS.slice(1).map((g, k) => g - TODOS[k])
    for (let k = 1; k < intervalos.length; k++) expect(intervalos[k]).toBeLessThan(intervalos[k - 1])
    // O índice do golpe: -1 antes do 1º, depois 0, 1, 2 e 3 (o estouro), nunca voltando.
    let antes = -1
    for (const t of amostras(R.fim, 0.01)) {
      const g = estadoDaForja(t, false).golpe
      expect(g).toBeGreaterThanOrEqual(antes)
      antes = g
    }
    expect(estadoDaForja(GOLPES_S[0] - 0.01, false).golpe).toBe(-1)
    TODOS.forEach((g, k) => expect(estadoDaForja(g + 0.005, false).golpe).toBe(k))
  })

  it('o martelo sobe com antecipação, desce rápido, encosta no golpe e fica parado no hit-stop; cada subida é mais alta', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const pivo = (t: number) => {
      cena.atualizar(t)
      let grupo: THREE.Object3D | null = null
      cena.scene.traverse((o) => {
        if (o.name === 'pivo-do-martelo') grupo = o
      })
      if (!grupo) throw new Error('pivô do martelo não encontrado')
      return grupo as THREE.Object3D
    }
    let maiorAntes = 0
    TODOS.forEach((g, k) => {
      // No contato o martelo está encostado e fica parado durante o hit-stop.
      expect(estadoDaForja(g, false).martelo).toBe(0)
      expect(estadoDaForja(g + HIT_STOP_S * 0.9, false).martelo).toBe(0)
      expect(pivo(g + 0.01).rotation.z).toBeCloseTo(0, 9)
      // Desce rápido: 60 ms antes do golpe ainda está alto, e a descida acelera (a última metade cobre mais ângulo).
      const a = estadoDaForja(g - 0.08, false).martelo
      const b = estadoDaForja(g - 0.04, false).martelo
      const c = estadoDaForja(g - 0.001, false).martelo
      expect(a).toBeGreaterThan(40)
      expect(a - b).toBeLessThan(b - c)
      // Erguido: o pivô gira no sentido horário (o martelo sobe pela direita).
      expect(pivo(g - 0.1).rotation.z).toBeLessThan(-0.5)
      const alto = Math.max(...amostras(g, 0.005).filter((t) => t > (k === 0 ? 0 : TODOS[k - 1])).map((t) => estadoDaForja(t, false).martelo))
      expect(alto).toBeGreaterThan(maiorAntes)
      maiorAntes = alto
    })
    cena.descartar()
  })

  it('atualizar é determinístico: o mesmo t dá o mesmo quadro, venha de onde vier', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of [0.2, 0.52, 0.97, 1.36, 1.72, 1.8, 2.05, 2.42, 2.7, 3.2, 3.9, R.fim]) {
        cena.atualizar(t)
        const antes = retrato(cena)
        cena.atualizar(t * 0.37 + 0.11)
        cena.atualizar(ESTOURO_S + 0.02)
        cena.atualizar(t)
        expect(retrato(cena)).toEqual(antes)
      }
      const outra = criar(THREE, { reduzirMovimento })
      for (const t of [0.96, 1.71, 2.45, 4.0]) {
        cena.atualizar(t)
        outra.atualizar(t)
        expect(retrato(outra)).toEqual(retrato(cena))
      }
      cena.descartar()
      outra.descartar()
    }
  })

  it('o fade fica em [0, 1]: preto só no começo, 0 do fim da cortina até o último instante (o fim é o fogo da cena)', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      expect(cena.atualizar(0).fade).toBe(1)
      for (const t of amostras(R.fim, 0.01)) {
        const { fade } = cena.atualizar(t)
        expect(fade).toBeGreaterThanOrEqual(0)
        expect(fade).toBeLessThanOrEqual(1)
        if (t >= R.cortinaFim) expect(fade).toBe(0)
      }
      expect(cena.atualizar(R.fim).fade).toBe(0)
      cena.descartar()
    }
  })

  it('os raios crescem golpe a golpe: a intensidade, a quantidade e o alcance sobem a cada golpe e o estouro é o maior de todos', () => {
    for (let k = 1; k < FORCA_DOS_RAIOS.length; k++) expect(FORCA_DOS_RAIOS[k]).toBeGreaterThan(FORCA_DOS_RAIOS[k - 1])
    const doGolpe = TODOS.map((g) => RAIOS.filter((r) => Math.abs(r.inicio - g) < 0.05 && r.x === PONTOS_DA_FORJA.golpe[0]))
    for (let k = 0; k < TODOS.length; k++) {
      const e = estadoDaForja(TODOS[k] + 0.01, false)
      expect(e.raios).toBeGreaterThan(0.9 * FORCA_DOS_RAIOS[k])
      if (k > 0) {
        expect(e.raios).toBeGreaterThan(estadoDaForja(TODOS[k - 1] + 0.01, false).raios)
        expect(doGolpe[k].length).toBeGreaterThan(doGolpe[k - 1].length)
        expect(Math.max(...doGolpe[k].map((r) => r.comprimento))).toBeGreaterThan(Math.max(...doGolpe[k - 1].map((r) => r.comprimento)))
      }
    }
    // Na cena: a malha dos raios acende no golpe, com mais tiras a cada golpe.
    const cena = criar(THREE, { reduzirMovimento: false })
    const tiras = (t: number) => {
      cena.atualizar(t)
      return malha(cena, 'raios').geometry.drawRange.count / 6
    }
    const contagens = TODOS.map((g) => tiras(g + 0.04))
    for (let k = 1; k < contagens.length; k++) expect(contagens[k]).toBeGreaterThan(contagens[k - 1])
    cena.descartar()
  })

  it('martelo e bigorna: visíveis do surgimento até o estouro e invisíveis depois dele; a bandana: invisível antes de surgir e visível depois', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      const sumiu = ESTOURO_S + (reduzirMovimento ? 0.31 : 0.11)
      for (const t of amostras(R.fim, 0.01)) {
        cena.atualizar(t)
        const e = estadoDaForja(t, reduzirMovimento)
        if (t >= R.surgeFim && t <= ESTOURO_S) {
          expect(e.forja).toBe(1)
          expect(malha(cena, 'bigorna').visible).toBe(true)
          expect(malha(cena, 'martelo').visible).toBe(true)
        }
        if (t >= sumiu) {
          expect(e.forja).toBe(0)
          expect(malha(cena, 'bigorna').visible).toBe(false)
          expect(malha(cena, 'martelo').visible).toBe(false)
        }
        if (t < R.bandanaInicio) {
          expect(e.bandana).toBe(0)
          expect(malha(cena, 'bandana').visible).toBe(false)
        }
        if (t >= R.bandanaFim) {
          expect(e.bandana).toBe(1)
          expect(malha(cena, 'bandana').visible).toBe(true)
        }
      }
      cena.descartar()
    }
  })

  it('a bandana fica preta por dentro o tempo todo: a cor do corpo nunca clareia, nem no fogo', () => {
    const limite = Math.max(...PRETO) + 1e-9
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of amostras(R.fim, 0.02)) {
        cena.atualizar(t)
        for (const peca of ['bandana', 'pontas-da-bandana', 'bigorna', 'martelo']) {
          const corpo = uniforms(cena, peca).uCorpo.value as THREE.Vector3
          expect(Math.max(corpo.x, corpo.y, corpo.z)).toBeLessThanOrEqual(limite)
        }
      }
      cena.descartar()
    }
  })

  it('ignição agressiva: o fogo da bandana é 0 até 2,4 s e salta acima do cheio em 0,06 s; a bandana treme inteira e a câmera dá um tranco', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of amostras(R.ignicao)) {
      cena.atualizar(t)
      expect(uniformDe(cena, 'bandana', 'uFogo')).toBe(0)
    }
    cena.atualizar(R.ignicao + 0.06)
    expect(uniformDe(cena, 'bandana', 'uFogo')).toBeGreaterThan(1.3)
    const e = estadoDaForja(R.ignicao + 0.02, false)
    expect(e.vibracaoDaBandana).toBeGreaterThan(0.03)
    expect(e.tremor).toBeGreaterThan(0.04)
    expect(e.clarao).toBeGreaterThan(0.3)
    expect(malha(cena, 'onda-da-ignicao').visible).toBe(true)
    // Raios roxos estalando dentro do fogo do começo da ignição até o fim.
    for (const t of amostras(R.fim - 0.1, 0.1).filter((x) => x > R.ignicao + 0.1)) {
      const vivos = RAIOS.filter((r) => r.inicio <= t + 0.08 && r.inicio + r.vida >= t - 0.08)
      expect(vivos.length).toBeGreaterThan(0)
    }
    // Depois de assentar o fogo continua forte e cresce quando toma a tela.
    expect(estadoDaForja(R.ignicaoFim, false).fogo).toBeGreaterThanOrEqual(1)
    expect(estadoDaForja(R.ignicaoFim + 0.7, false).fogo).toBeGreaterThan(estadoDaForja(R.ignicaoFim, false).fogo)
    cena.descartar()
  })

  it('gráfico da cobertura do fogo: 0 antes, crescendo, e a tela inteira coberta no último instante (16:9 e 390x844)', () => {
    for (const reduzirMovimento of [false, true]) {
      let antes = 0
      for (const t of amostras(R.fim, 0.01)) {
        const c = estadoDaForja(t, reduzirMovimento).cobertura
        expect(c).toBeGreaterThanOrEqual(0)
        expect(c).toBeLessThanOrEqual(1)
        if (t <= R.coberturaInicio) expect(c).toBe(0)
        expect(c).toBeGreaterThanOrEqual(antes)
        if (t > R.coberturaInicio + 0.02 && t <= R.coberturaFim) expect(c).toBeGreaterThan(antes)
        antes = c
      }
      expect(estadoDaForja(R.fim, reduzirMovimento).cobertura).toBeGreaterThanOrEqual(0.999)
    }
    // Na cena, no último quadro: o fogo visível, maior que a tela, e a frente passando do topo mesmo onde mais recua.
    for (const aspecto of Object.values(ASPECTOS)) {
      const cena = criar(THREE, { reduzirMovimento: false })
      cena.ajustarTela(aspecto)
      cena.atualizar(R.fim)
      const fogo = malha(cena, 'fogo-da-tela')
      expect(fogo.visible).toBe(true)
      const tan = Math.tan((cena.camera.fov * Math.PI) / 360)
      expect(fogo.scale.x).toBeGreaterThan(2 * tan * aspecto)
      expect(fogo.scale.y).toBeGreaterThan(2 * tan)
      const frente = uniformDe(cena, 'fogo-da-tela', 'uFrente')
      expect(frente).toBeCloseTo(FRENTE_CHEIA, 9)
      // O topo da tela (y = 1) fica dentro do miolo do fogo mesmo com o maior recuo.
      expect(frente - RECUO_DO_FOGO - 1).toBeGreaterThan(MIOLO_DO_FOGO)
      // O clarão não está aceso no fim (nada clareando o laranja).
      expect(malha(cena, 'clarao').visible).toBe(false)
      cena.descartar()
    }
  })

  it('movimento reduzido: nada treme nem gira, sem clarão, anéis, ondas nem faíscas; golpes viram pulsos de brilho; raios curtos e parados; o fogo cobre a tela esmaecendo', () => {
    const cena = criar(THREE, { reduzirMovimento: true })
    const posicoes = new Set<string>()
    const pulsos: number[] = []
    for (const t of amostras(R.fim, 0.01)) {
      cena.atualizar(t)
      const e = estadoDaForja(t, true)
      expect(e.tremor).toBe(0)
      expect(e.clarao).toBe(0)
      expect(e.vibracaoDaBandana).toBe(0)
      expect(e.escalaDaBandana).toBe(1)
      let pivo: THREE.Object3D | null = null
      let grupo: THREE.Object3D | null = null
      cena.scene.traverse((o) => {
        if (o.name === 'pivo-do-martelo') pivo = o
        if (o.name === 'grupo-da-bandana') grupo = o
      })
      const p = pivo as unknown as THREE.Object3D
      const g = grupo as unknown as THREE.Object3D
      posicoes.add([...cena.camera.position.toArray(), cena.camera.rotation.z, p.rotation.z, ...g.position.toArray(), ...g.scale.toArray()].join(','))
      for (const nome of ['clarao', 'aneis', 'onda-do-estouro', 'onda-da-ignicao', 'descarga', 'brilho-do-golpe', 'fagulhas']) expect(malha(cena, nome).visible).toBe(false)
      expect(uniformDe(cena, 'bandana', 'uTempo')).toBe(0)
      expect(uniformDe(cena, 'bandana', 'uFogo')).toBeLessThanOrEqual(1)
      pulsos.push(uniformDe(cena, 'bigorna', 'uPulso'))
    }
    expect(posicoes.size).toBe(1)
    // Os golpes viram pulsos de brilho no contorno, nos mesmos tempos.
    for (const g of GOLPES_S) expect(estadoDaForja(g + 0.01, true).pulso).toBeGreaterThan(0.4)
    expect(Math.max(...pulsos)).toBeGreaterThan(0.4)
    // Raios curtos e parados: com os mesmos raios vivos em dois instantes, o desenho é o mesmo (só a força muda).
    const vivos = (t: number) =>
      RAIOS.map((x, i) => (t >= x.inicio + 0.005 && t <= x.inicio + x.vida * 0.8 ? i : -1))
        .filter((i) => i >= 0)
        .join(',')
    const t1 = amostras(R.fim - 0.1, 0.005).find((t) => t > GOLPES_S[2] && vivos(t) !== '' && vivos(t) === vivos(t + 0.03))
    if (t1 === undefined) throw new Error('nenhum par de instantes com os mesmos raios vivos')
    const posicaoDosRaios = (t: number) => {
      cena.atualizar(t)
      return Array.from((malha(cena, 'raios').geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array)
    }
    const p1 = posicaoDosRaios(t1)
    expect(p1.some((v) => v !== 0)).toBe(true)
    expect(posicaoDosRaios(t1 + 0.03)).toEqual(p1)
    // O fogo cobre esmaecendo (sem frente andando) e chega à tela inteira.
    expect(uniformDe(cena, 'fogo-da-tela', 'uSuave')).toBe(1)
    cena.atualizar(R.fim)
    expect(uniformDe(cena, 'fogo-da-tela', 'uCobertura')).toBeGreaterThanOrEqual(0.999)
    cena.descartar()
  })

  it('impact frames: branco (A) e negativo (B) em cada um dos 5 impactos, curtos nos golpes 1-2, longos no 3º golpe, no estouro e na ignição, e nenhum fora dessas janelas', () => {
    const CONTATOS = [...TODOS, R.ignicao]
    expect(IMPACTOS.map((x) => x.quando)).toEqual(CONTATOS)
    const passo = 0.0005
    const fases = IMPACTOS.map(() => ({ branco: 0, negativo: 0 }))
    for (let i = 0; i <= Math.round(R.fim / passo); i++) {
      const t = i * passo
      const e = estadoDaForja(t, false)
      if (e.impacto === 0) {
        expect(e.qualImpacto).toBe(-1)
        continue
      }
      // Só logo depois de um contato (no máximo 0,13 s), e o branco sempre antes do negativo.
      const k = e.qualImpacto
      expect(t - CONTATOS[k]).toBeGreaterThanOrEqual(0)
      expect(t - CONTATOS[k]).toBeLessThan(0.13)
      expect(e.impacto).toBe(t < CONTATOS[k] + IMPACTOS[k].branco ? 1 : 2)
      if (e.impacto === 1) fases[k].branco += passo
      else fases[k].negativo += passo
    }
    fases.forEach((f, k) => {
      expect(f.branco).toBeGreaterThan(0.01)
      expect(f.negativo).toBeGreaterThan(0.01)
      const total = f.branco + f.negativo
      if (k < 2) {
        expect(total).toBeGreaterThanOrEqual(0.04)
        expect(total).toBeLessThanOrEqual(0.06)
      } else {
        expect(total).toBeGreaterThanOrEqual(0.09)
        expect(total).toBeLessThanOrEqual(0.13)
      }
    })
    // Começa no contato exato (alinhado com o hit-stop e o clang).
    for (const g of CONTATOS) {
      expect(estadoDaForja(g, false).impacto).toBe(1)
      expect(estadoDaForja(g - 0.001, false).impacto).toBe(0)
    }
    // Nos quadros da gravação (60 fps) e do GIF (30 fps), cada impacto tem pelo menos 1 quadro branco e 1 negativo.
    for (const fps of [60, 30]) {
      const vistos = IMPACTOS.map(() => new Set<number>())
      for (let i = 0; i <= Math.round(R.fim * fps); i++) {
        const e = estadoDaForja(i / fps, false)
        if (e.impacto > 0) vistos[e.qualImpacto].add(e.impacto)
      }
      for (const v of vistos) expect([...v].sort()).toEqual([1, 2])
    }
  })

  it('na cena, o impact frame vira silhueta: o corpo continua PRETO no A e no B, as luzes somem, contornos e linhas de velocidade só no B; no movimento reduzido nada disso', () => {
    const limite = Math.max(...PRETO) + 1e-9
    const luzes = ['clarao', 'brilho-do-golpe', 'descarga', 'contraluz-da-bandana']
    const contornos = ['bigorna-contorno', 'martelo-contorno', 'bandana-contorno', 'pontas-da-bandana-contorno', 'raios-contorno', 'fagulhas-contorno', 'aneis-contorno', 'onda-do-estouro-contorno', 'onda-da-ignicao-contorno']
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const x of IMPACTOS) {
      for (const t of [x.quando, x.quando + x.branco / 2, x.quando + x.branco + 0.001, x.quando + x.branco + x.negativo - 0.002]) {
        cena.atualizar(t)
        const fase = estadoDaForja(t, false).impacto
        expect(fase).toBeGreaterThan(0)
        for (const peca of ['bandana', 'pontas-da-bandana', 'bigorna', 'martelo']) {
          const u = uniforms(cena, peca)
          expect(u.uImpacto.value).toBe(fase)
          const corpo = u.uCorpo.value as THREE.Vector3
          expect(Math.max(corpo.x, corpo.y, corpo.z)).toBeLessThanOrEqual(limite)
        }
        expect(uniformDe(cena, 'raios', 'uImpacto')).toBe(fase)
        expect(uniformDe(cena, 'fagulhas', 'uImpacto')).toBe(fase)
        for (const nome of luzes) expect(malha(cena, nome).visible).toBe(false)
        for (const nome of contornos) expect(malha(cena, nome).visible).toBe(fase === 2)
        expect(malha(cena, 'linhas-de-velocidade').visible).toBe(fase === 2)
        // A silhueta do impacto está em cena no começo dele: a forja nos golpes, a bandana na ignição.
        if (t <= x.quando + x.branco + 0.001) expect(malha(cena, x.onde === 'golpe' ? 'martelo' : 'bandana').visible).toBe(true)
      }
    }
    // As linhas de velocidade convergem para o ponto do impacto (perto do meio da tela) e trocam de desenho.
    cena.atualizar(ESTOURO_S + 0.06)
    const centro = uniforms(cena, 'linhas-de-velocidade').uCentro.value as THREE.Vector2
    expect(centro.length()).toBeLessThan(0.6)
    const semente = uniformDe(cena, 'linhas-de-velocidade', 'uSemente')
    cena.atualizar(ESTOURO_S + 0.1)
    expect(uniformDe(cena, 'linhas-de-velocidade', 'uSemente')).not.toBe(semente)
    // Fora do impacto, tudo volta ao normal.
    cena.atualizar(GOLPES_S[0] + 0.1)
    expect(uniformDe(cena, 'bigorna', 'uImpacto')).toBe(0)
    for (const nome of contornos) expect(malha(cena, nome).visible).toBe(false)
    expect(malha(cena, 'linhas-de-velocidade').visible).toBe(false)
    cena.descartar()
    // Movimento reduzido: nenhum impact frame (nenhum flash de tela cheia).
    const calma = criar(THREE, { reduzirMovimento: true })
    for (const t of amostras(R.fim, 0.0025)) {
      expect(estadoDaForja(t, true).impacto).toBe(0)
      calma.atualizar(t)
      expect(uniformDe(calma, 'bigorna', 'uImpacto')).toBe(0)
      expect(malha(calma, 'linhas-de-velocidade').visible).toBe(false)
    }
    calma.descartar()
  })

  it('as pontas soltas da bandana: o dobro do comprimento (>= 1,8x o desenho anterior) e mais largas, e a bandana inteira, com as pontas balançando, cabe em 16:9 e em 390x844', () => {
    // O desenho anterior (04/11/2026): pontas de ~248,6 e ~246,4 de comprimento e 62 e 58 de largura no nó.
    const COMPRIMENTO_ANTIGO = [248.6, 246.4]
    const LARGURA_ANTIGA = [62, 58]
    medidasDasPontas().forEach((m, k) => {
      expect(m.comprimento).toBeGreaterThanOrEqual(1.8 * COMPRIMENTO_ANTIGO[k])
      expect(m.largura).toBeGreaterThan(LARGURA_ANTIGA[k])
    })
    const c = CAIXA_DA_BANDANA_NO_MUNDO
    expect(c.x1 - c.x0).toBeLessThanOrEqual(VISTA_DA_CENA.largura)
    for (const aspecto of Object.values(ASPECTOS)) {
      const cena = criar(THREE, { reduzirMovimento: true })
      cena.ajustarTela(aspecto)
      cena.atualizar(R.ignicao - 0.05)
      cena.camera.updateMatrixWorld()
      // A bandana em repouso e o retângulo por onde as pontas passam balançando (o chicote as joga para a direita).
      const p = ALCANCE_DAS_PONTAS_NO_MUNDO
      for (const [x, y] of [
        [c.x0, c.y0],
        [c.x0, c.y1],
        [c.x1, c.y0],
        [c.x1, c.y1],
        [p.x0, p.y0],
        [p.x0, p.y1],
        [p.x1, p.y0],
        [p.x1, p.y1],
      ]) {
        const v = new THREE.Vector3(x, y, 0).project(cena.camera)
        expect(Math.abs(v.x)).toBeLessThanOrEqual(1)
        expect(Math.abs(v.y)).toBeLessThanOrEqual(1)
      }
      cena.descartar()
    }
  })

  it('as pontas balançam: paradas antes de a bandana surgir, ondulando leve até a ignição, chicoteando e tremulando bem mais forte no fogo, presas no nó; no movimento reduzido, paradas', () => {
    let antesDaIgnicao = 0
    let noFogo = 0
    for (const t of amostras(R.fim, 0.005)) {
      const d = deslocamentoDasPontas(t, false)
      if (t <= R.bandanaInicio) expect(d).toBe(0)
      else if (t < R.ignicao) antesDaIgnicao = Math.max(antesDaIgnicao, d)
      else if (t <= R.coberturaFim) noFogo = Math.max(noFogo, d)
      expect(deslocamentoDasPontas(t, true)).toBe(0)
      for (const qual of [0, 1]) expect(Math.abs(anguloDaPonta(t, 0, qual, false))).toBe(0)
    }
    // Leve mas visível antes da ignição (mundo; a tela tem ~4,3 de altura) e bem maior no fogo.
    expect(antesDaIgnicao).toBeGreaterThan(0.03)
    expect(antesDaIgnicao).toBeLessThan(0.25)
    expect(noFogo).toBeGreaterThan(3 * antesDaIgnicao)
    // O chicote: logo depois da ignição a ponta sobe forte (positivo = para cima e para trás), e o pico chega
    // depois na ponta do que no meio dela (a onda corre do nó para a ponta).
    const quandoPico = (s: number) => {
      let maior = Number.NEGATIVE_INFINITY
      let quando = 0
      for (const dt of amostras(0.3, 0.002)) {
        const a = anguloDaPonta(R.ignicao + dt, s, 0, false)
        if (a > maior) {
          maior = a
          quando = dt
        }
      }
      return { maior, quando }
    }
    expect(quandoPico(1).maior).toBeGreaterThan(0.4)
    expect(quandoPico(1).quando).toBeGreaterThan(quandoPico(0.4).quando)
    // Na cena: a malha das pontas recebe exatamente esses ângulos.
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [1.8, 2.05, 2.45, 3.1]) {
      cena.atualizar(t)
      const u = uniforms(cena, 'pontas-da-bandana')
      for (const [nome, qual] of [
        ['uAngA', 0],
        ['uAngB', 1],
      ] as const) {
        expect(u[nome].value).toEqual(Array.from({ length: AMOSTRAS_DA_PONTA }, (_, i) => anguloDaPonta(t, i / (AMOSTRAS_DA_PONTA - 1), qual, false)))
      }
    }
    cena.descartar()
  })
})
