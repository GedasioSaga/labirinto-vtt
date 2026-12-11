import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import criar, {
  ANEIS_DO_ALVO,
  ARCO_DO_BALDE,
  bordaDaPoca,
  bordaDura,
  CAIXA_NO_MUNDO,
  CENTRO,
  envoltoriaDoLoop,
  estadoDaPistolaGirassol,
  frequenciasDoLoop,
  IMPACTO,
  JANELA_DO_MAPA,
  LARGURA_DA_LAMINA,
  LINHA_DA_PISTOLA,
  mapaDoEmblema,
  noMundo,
  OBJETOS,
  partituraDaPistola,
  RAIO_DO_ALVO,
  raioDaPoca,
  rampaSuave,
  RESPINGOS,
  SALA_S,
  SOM_DO_LOOP,
  type EstadoDaPistolaGirassol,
} from './pistola-girassol'
import meta from './pistola-girassol.json'

/**
 * Pistola e girassol, v2 (pedido de 05/11/2026: "mais fluido como um balde de
 * tinta e pintura a óleo"). O X preto surge, uma lâmina de tinta voa de fora
 * da tela e bate atrás do cruzamento, a poça se espalha com dedos, a cor sobe
 * pelo X seguindo a forma de cada peça e a poça vira os quatro anéis do alvo.
 * Sem WebGL: a cena é montada com um canvas 2D falso e um `Path2D` que aceita
 * tudo; o que se confere é o estado puro, o mapa de tempo da tinta (calculado
 * sem canvas), a partitura do som e o que a cena entrega à GPU.
 */

/** Qualquer coisa que o contexto 2D devolva (degradês, padrões): aceita toda chamada e devolve outra igual. */
function objetoFalso(): object {
  const alvo = function () {}
  return new Proxy(alvo, { get: () => objetoFalso(), apply: () => objetoFalso(), set: () => true })
}

/** jsdom não tem canvas 2D: um contexto que aceita tudo (getImageData e createImageData voltam zerados). */
function contextoFalso(): CanvasRenderingContext2D {
  const dados = (largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4), width: largura, height: altura })
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => dados(largura, altura),
    createImageData: (largura: number, altura: number) => dados(largura, altura),
  }
  // Proxy que responde a qualquer método do contexto 2D: o tipo inteiro não cabe num objeto literal de teste.
  return new Proxy(alvo, {
    get: (o, chave) => (chave in o ? o[chave] : () => objetoFalso()),
    set: (o, chave, valor) => {
      o[chave] = valor
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}

/** jsdom também não tem `Path2D`. */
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

/** Tudo o que a cena entrega para desenhar, achatado em números (uniforms em `ignorar` ficam de fora). */
function retrato(cena: Cena, ignorar: ReadonlySet<string> = new Set()): number[] {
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
      for (const nome of Object.keys(malha.material.uniforms).sort()) if (!ignorar.has(nome)) anotar(malha.material.uniforms[nome].value)
    }
  })
  return numeros
}

function malha(cena: Cena, nome: string): THREE.Mesh {
  const achada = cena.scene.getObjectByName(nome)
  if (!(achada instanceof THREE.Mesh)) throw new Error(`malha ${nome} não encontrada`)
  return achada
}
const uniforme = (cena: Cena, nome: string, u: string): unknown => (malha(cena, nome).material as THREE.ShaderMaterial).uniforms[u].value

const amostras = (ate: number, passo = 0.05, de = 0) => Array.from({ length: Math.round((ate - de) / passo) + 1 }, (_, i) => Math.round((de + i * passo) * 1000) / 1000)
const ASPECTOS = { 'tela larga 16:9': 16 / 9, 'tela estreita 390x844': 390 / 844 } as const
const L = LINHA_DA_PISTOLA
const opcoes = (reduzirMovimento: boolean) => ({ reduzirMovimento, nome: 'teste' })
const estado = (t: number, reduzir = false) => estadoDaPistolaGirassol(t, reduzir)

/** Todos os números do estado, numa ordem fixa. */
function numerosDoEstado(e: EstadoDaPistolaGirassol): number[] {
  return [
    e.fade,
    e.aparece,
    e.escala,
    ...e.posicao,
    e.fio,
    e.balde,
    e.cabeca,
    e.cauda,
    e.poca,
    e.irregularidade,
    e.respingos,
    ...OBJETOS.flatMap((o) => [e.pintura[o], e.detalhe[o]]),
    e.pecas.cor,
    e.pecas.detalhe,
    e.alvo,
    e.escorrida,
    e.molhado,
    e.brilho,
    e.luzDoBrilho,
    e.balanco,
    e.angulos.petalas,
    e.angulos.corrente,
    e.angulos.pingente,
    e.angulos.borla,
    e.revelado,
  ]
}

/** O que se vê mexer (sem a fase da luz do brilho, que é um ângulo e dá a volta): a soma das variações é o "movimento". */
function visivel(e: EstadoDaPistolaGirassol): number[] {
  return [
    e.aparece,
    e.escala,
    e.fio,
    e.balde,
    e.cabeca,
    e.cauda,
    e.poca,
    e.irregularidade,
    e.respingos,
    ...OBJETOS.flatMap((o) => [e.pintura[o], e.detalhe[o]]),
    e.pecas.cor,
    e.pecas.detalhe,
    e.alvo,
    e.escorrida,
    e.molhado,
    e.brilho,
    e.angulos.petalas,
    e.angulos.corrente,
    e.angulos.pingente,
    e.angulos.borla,
  ]
}

/** FLUIDEZ: em qualquer janela de 0,1 s, a cena mexe pelo menos isto (soma das variações do que se vê). Sem paradas. */
const MOVIMENTO_MINIMO_EM_0_1S = 0.005
/** FLUIDEZ: a velocidade da revelação não salta mais que isto (por s) entre passos de 0,01 s. Sem trancos. */
const LIMITE_SALTO_DE_VELOCIDADE = 0.06
/**
 * SEM BORDA RETA: fração máxima da borda da tinta que é dura (parada, com salto
 * de tempo > MEDIDA_DA_BORDA.salto), em cada instante e na média dos instantes.
 * A régua é a mesma na v1 (docs/design/pistola-girassol/prova-borda-v1.cjs):
 * a v1 dá média de 0,057 a 0,39 por objeto e camada, e reprova.
 */
const BORDA_DURA_MAXIMA = 0.04
const BORDA_DURA_MEDIA_MAXIMA = 0.02
/** Os instantes da medida: quando cada objeto tem esta fração da área pintada. */
const FRACOES_DA_BORDA = [0.1, 0.25, 0.5, 0.75, 0.9] as const
/** O mapa de cada objeto segue a curva de área da linha do tempo com esta folga (fração da área). */
const FOLGA_DA_AREA = 0.02
/** A tinta parte do impacto: o primeiro pixel pintado fica a menos que isto dele (unidades de desenho). */
const RAIO_DA_SEMENTE = 40
const MAPA_PX = 1024

describe('pistola e girassol: metadados', () => {
  it('dura 10 s e a miniatura é o primeiro quadro do loop (a logo pronta)', () => {
    expect(meta.nome).toBe('Pistola e girassol')
    expect(meta.duracaoNaturalS).toBe(10)
    expect(meta.quadroDaMiniaturaS).toBe(7)
    expect(L.fim).toBe(meta.duracaoNaturalS)
    expect(L.respira + L.periodo).toBe(L.fim)
  })
})

describe('pistola e girassol: estado puro', () => {
  const tempos = amostras(L.fim, 0.01)

  it('é determinístico (o mesmo t dá o mesmo estado, em qualquer ordem)', () => {
    for (const reduzir of [false, true]) {
      const ida = tempos.map((t) => numerosDoEstado(estado(t, reduzir)))
      const volta = [...tempos].reverse().map((t) => numerosDoEstado(estado(t, reduzir)))
      expect(volta.reverse()).toEqual(ida)
    }
  })

  it('o fade fica em [0, 1], abre no começo e é 0 do fim da cortina até o fim (sem clarão: nunca volta a subir)', () => {
    for (const t of tempos) {
      const { fade } = estado(t)
      expect(fade).toBeGreaterThanOrEqual(0)
      expect(fade).toBeLessThanOrEqual(1)
      if (t >= L.cortinaFim) expect(fade).toBe(0)
    }
    expect(estado(0).fade).toBe(1)
  })

  it('o X fica preto até a tinta bater: nenhuma cor antes do impacto', () => {
    for (const t of tempos.filter((t) => t <= L.poca[0])) {
      const e = estado(t)
      for (const o of OBJETOS) expect([e.pintura[o], e.detalhe[o]]).toEqual([0, 0])
      expect(e.pecas).toEqual({ cor: 0, detalhe: 0 })
      expect([e.poca, e.alvo, e.respingos, e.escorrida]).toEqual([0, 0, 0, 0])
    }
    // E surge do escuro: opacidade e escala sobem até 0,6 s, devagar no fim.
    expect(estado(0).aparece).toBe(0)
    expect(estado(0).escala).toBeCloseTo(0.98, 6)
    expect(estado(L.surgeFim).aparece).toBe(1)
    expect(estado(L.surgeFim).escala).toBe(1)
  })

  it('BALDE: a lâmina sai de fora da tela, a cabeça bate no impacto em 1,1 s e a cauda chega em 1,3 s', () => {
    expect(estado(L.cabeca[0]).cabeca).toBe(0)
    expect(estado(L.cabeca[1]).cabeca).toBe(1)
    expect(estado(L.cauda[1]).cauda).toBe(1)
    expect(L.cabeca[1]).toBe(L.poca[0])
    expect(L.cauda[1]).toBe(L.balde[1])
    let antes = estado(0)
    for (const t of tempos.slice(1)) {
      const e = estado(t)
      // A cauda nunca passa a cabeça, e as duas só avançam.
      expect(e.cauda).toBeLessThanOrEqual(e.cabeca)
      expect(e.cabeca).toBeGreaterThanOrEqual(antes.cabeca)
      expect(e.cauda).toBeGreaterThanOrEqual(antes.cauda)
      antes = e
    }
    // O arco começa fora da tela (embaixo à esquerda) nas duas telas, contando a largura da lâmina.
    const cena = criar(THREE, opcoes(false))
    try {
      for (const aspecto of Object.values(ASPECTOS)) {
        cena.ajustarTela(aspecto)
        cena.camera.updateMatrixWorld()
        const folga = LARGURA_DA_LAMINA * 1.3
        for (const [dx, dy] of [
          [-folga, -folga],
          [folga, -folga],
          [-folga, folga],
          [folga, folga],
        ]) {
          const [x, y] = noMundo(ARCO_DO_BALDE.inicio[0] + dx, ARCO_DO_BALDE.inicio[1] + dy)
          const p = new THREE.Vector3(x, y, 0).project(cena.camera)
          expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeGreaterThan(1)
        }
      }
      // E termina exatamente no impacto, atrás do cruzamento.
      const fim = ARCO_DO_BALDE.anguloInicial + ARCO_DO_BALDE.varredura
      expect(ARCO_DO_BALDE.centro[0] + ARCO_DO_BALDE.raio * Math.cos(fim)).toBeCloseTo(IMPACTO[0], 6)
      expect(ARCO_DO_BALDE.centro[1] + ARCO_DO_BALDE.raio * Math.sin(fim)).toBeCloseTo(IMPACTO[1], 6)
    } finally {
      cena.descartar()
    }
  })

  it('a tinta nunca sai: poça, cor, detalhe, peças, alvo, respingos e escorrida nunca decrescem', () => {
    for (const reduzir of [false, true]) {
      let antes = estado(0, reduzir)
      for (const t of tempos.slice(1)) {
        const e = estado(t, reduzir)
        for (const o of OBJETOS) {
          expect(e.pintura[o]).toBeGreaterThanOrEqual(antes.pintura[o])
          expect(e.detalhe[o]).toBeGreaterThanOrEqual(antes.detalhe[o])
        }
        for (const k of ['poca', 'alvo', 'respingos', 'escorrida', 'revelado'] as const) expect(e[k]).toBeGreaterThanOrEqual(antes[k])
        expect(e.pecas.cor).toBeGreaterThanOrEqual(antes.pecas.cor)
        expect(e.pecas.detalhe).toBeGreaterThanOrEqual(antes.pecas.detalhe)
        antes = e
      }
    }
  })

  it('a pintura se forma a partir do impacto: começa depois da batida, e o detalhe vem 0,6 s atrás na mesma onda', () => {
    for (const o of OBJETOS) {
      const comeco = tempos.find((t) => estado(t).pintura[o] > 0) ?? Infinity
      expect(comeco).toBeGreaterThan(L.poca[0])
      for (const t of amostras(L.fim, 0.1)) expect(estado(t).detalhe[o]).toBeCloseTo(estado(t - L.atrasoDoDetalhe).pintura[o], 12)
    }
    const e = estado(L.pintura.girassol[1])
    for (const o of OBJETOS) expect(e.pintura[o]).toBe(1)
    expect(estado(L.pintura.girassol[1] + L.atrasoDoDetalhe).detalhe.girassol).toBe(1)
    expect(estado(L.pecas[1] + L.atrasoDoDetalhe).pecas).toEqual({ cor: 1, detalhe: 1 })
    expect(estado(L.respira).revelado).toBe(1)
  })

  it('POÇA VIRA ALVO: os dedos crescem até 1,6 s, só alisam depois e somem em 6,6 s, quando a poça tem o raio do alvo', () => {
    const pico = estado(L.dedos).irregularidade
    expect(pico).toBeGreaterThan(0.9)
    for (const t of tempos) expect(estado(t).irregularidade).toBeLessThanOrEqual(pico + 1e-12)
    let antes = pico
    for (const t of tempos.filter((t) => t > L.dedos)) {
      const agora = estado(t).irregularidade
      expect(agora).toBeLessThanOrEqual(antes + 1e-12)
      antes = agora
    }
    expect(estado(L.alvo[1]).irregularidade).toBe(0)
    expect(estado(L.alvo[1]).alvo).toBe(1)
    expect(raioDaPoca(1, 1)).toBe(RAIO_DO_ALVO)
    // Os dedos de verdade: a borda varia bastante no pico e fica redonda no fim.
    const bordas = amostras(Math.PI * 2, 0.01).map((a) => bordaDaPoca(a, 1))
    expect(Math.max(...bordas) - Math.min(...bordas)).toBeGreaterThan(0.1)
    for (const a of amostras(Math.PI * 2, 0.1)) expect(bordaDaPoca(a, 0)).toBe(1)
    // Os quatro anéis encostam (a poça inteira vira alvo) e as cores vêm de fora para dentro: roxo, creme, ouro, roxo escuro.
    expect(ANEIS_DO_ALVO[0].dentro).toBe(0)
    for (let k = 1; k < ANEIS_DO_ALVO.length; k++) expect(ANEIS_DO_ALVO[k].dentro).toBe(ANEIS_DO_ALVO[k - 1].fora)
    expect(ANEIS_DO_ALVO.map((a) => a.cor)).toEqual(['#2e1245', '#d9a43c', '#ebdcb8', '#7c4ead'])
    // Os respingos pousam em volta do alvo, antes de a poça acalmar.
    for (const r of RESPINGOS) {
      expect(Math.hypot(r.x - CENTRO[0], r.y - CENTRO[1])).toBeGreaterThan(RAIO_DO_ALVO)
      expect(r.pousa).toBeLessThanOrEqual(L.respingos[1])
    }
  })

  it('FLUIDEZ: sem paradas (tudo mexe em toda janela de 0,1 s) e sem trancos na velocidade da revelação', () => {
    for (const t of amostras(L.fim - 0.1, 0.01)) {
      const a = visivel(estado(t))
      const b = visivel(estado(t + 0.1))
      const movimento = a.reduce((soma, v, i) => soma + Math.abs(b[i] - v), 0)
      expect(movimento, `parada em ${t} s`).toBeGreaterThanOrEqual(MOVIMENTO_MINIMO_EM_0_1S)
    }
    const passo = 0.01
    const velocidade = amostras(L.fim - passo, passo).map((t) => (estado(t + passo).revelado - estado(t).revelado) / passo)
    for (let i = 1; i < velocidade.length; i++) expect(Math.abs(velocidade[i] - velocidade[i - 1]), `tranco em ${i * passo} s`).toBeLessThanOrEqual(LIMITE_SALTO_DE_VELOCIDADE)
    // As fases se emendam: cada uma começa antes de a anterior acabar.
    expect(L.poca[0]).toBeLessThan(L.balde[1])
    expect(L.pintura.arma[0]).toBeLessThan(L.poca[1])
    expect(L.alvo[0]).toBeLessThan(L.pintura.girassol[1])
    expect(L.escorrida[0]).toBeLessThan(L.alvo[1])
    expect(L.escorrida[1]).toBeGreaterThan(L.assenta[0])
  })

  it('o brilho molhado seca entre 6,6 e 7,0 s e o balanço chega cheio em 7,0', () => {
    expect(estado(L.assenta[0]).molhado).toBe(1)
    expect(estado(L.respira).molhado).toBe(0)
    expect(estado(L.balancoInicio - 0.01).balanco).toBe(0)
    expect(estado(L.respira).balanco).toBe(1)
  })

  it('loop sem emenda: o estado em 7,0 s é o mesmo de 10,0 s, e tudo tem período de 3 s', () => {
    const a = numerosDoEstado(estado(L.respira))
    const b = numerosDoEstado(estado(L.fim))
    a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 9))
    for (const t of amostras(3, 0.1)) {
      const x = numerosDoEstado(estado(L.respira + t))
      const y = numerosDoEstado(estado(L.respira + t + L.periodo))
      x.forEach((v, i) => expect(y[i]).toBeCloseTo(v, 9))
    }
    // E respira de verdade: os ângulos e o brilho úmido mudam dentro do loop, com o brilho em 0 nas emendas.
    const angulos = amostras(3, 0.25).map((t) => estado(L.respira + t).angulos.borla)
    expect(Math.max(...angulos) - Math.min(...angulos)).toBeGreaterThan(0.05)
    expect(estado(L.respira).brilho).toBeCloseTo(0, 12)
    expect(estado(L.respira + L.periodo / 2).brilho).toBeGreaterThan(0.5)
  })

  it('o balanço é leve e contínuo (nada salta entre amostras de 0,01 s) e o emblema não treme', () => {
    let antes = estado(0)
    for (const t of tempos.slice(1)) {
      const e = estado(t)
      for (const k of ['petalas', 'corrente', 'pingente', 'borla'] as const) {
        expect(Math.abs(e.angulos[k])).toBeLessThan(0.15)
        expect(Math.abs(e.angulos[k] - antes.angulos[k])).toBeLessThan(0.004)
      }
      expect(Math.abs(e.escala - antes.escala)).toBeLessThan(0.002)
      expect(e.posicao).toEqual([0, 0])
      antes = e
    }
  })

  it('movimento reduzido: sem voo do balde (a poça esmaece), sem dedos, sem brilho, sem balanço e sem escala', () => {
    for (const t of tempos) {
      const e = estado(t, true)
      expect([e.balde, e.cabeca, e.cauda, e.irregularidade, e.molhado, e.brilho, e.balanco]).toEqual([0, 0, 0, 0, 0, 0, 0])
      expect(e.escala).toBe(1)
      expect(Object.values(e.angulos).every((v) => v === 0)).toBe(true)
      expect(e.pintura.arma).toBe(e.pintura.girassol)
      expect(e.detalhe.arma).toBe(e.detalhe.girassol)
    }
    const fim = estado(L.respira, true)
    expect([fim.poca, fim.pintura.arma, fim.detalhe.arma, fim.alvo, fim.escorrida]).toEqual([1, 1, 1, 1, 1])
  })
})

describe('pistola e girassol: o mapa da tinta', () => {
  const mapa = mapaDoEmblema(MAPA_PX)
  const n = MAPA_PX * MAPA_PX
  const deObjeto = (k: number) => {
    const lista: number[] = []
    for (let i = 0; i < n; i++) if (mapa.objeto[i] === k + 1) lista.push(mapa.tempo[i])
    return lista
  }
  const tempos = OBJETOS.map((_, k) => deObjeto(k))

  it('cobre o X inteiro, dentro da janela da pintura', () => {
    // Um expect por pixel (~1 milhão de chamadas) passava perto do limite de 5 s do vitest: junta os
    // pixels fora da janela e confere uma vez só (se falhar, a lista mostra os tempos errados).
    for (const lista of tempos) {
      expect(lista.length).toBeGreaterThan(10000)
      const foraDaJanela = lista.filter((t) => !Number.isFinite(t) || t < JANELA_DO_MAPA[0] - 1e-6 || t > JANELA_DO_MAPA[1] + 1e-6)
      expect(foraDaJanela).toEqual([])
    }
  })

  it('a tinta parte do impacto: o primeiro pixel pintado está no ponto onde o balde bate', () => {
    let primeiro = -1
    for (let i = 0; i < n; i++) if (mapa.objeto[i] && (primeiro < 0 || mapa.tempo[i] < mapa.tempo[primeiro])) primeiro = i
    const x = ((primeiro % MAPA_PX) + 0.5) * (1024 / MAPA_PX)
    const y = (Math.floor(primeiro / MAPA_PX) + 0.5) * (1024 / MAPA_PX)
    expect(Math.hypot(x - IMPACTO[0], y - IMPACTO[1])).toBeLessThan(RAIO_DA_SEMENTE)
  })

  it('a área pintada de cada objeto segue a curva lisa da linha do tempo (o shader e o estado contam a mesma história)', () => {
    OBJETOS.forEach((o, k) => {
      const ordenados = Float64Array.from(tempos[k]).sort()
      const janela = L.pintura[o]
      for (const f of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        const t = ordenados[Math.floor(f * (ordenados.length - 1))]
        const u = (t - janela[0]) / (janela[1] - janela[0])
        expect(Math.abs(rampaSuave(Math.min(1, Math.max(0, u))) - f)).toBeLessThan(FOLGA_DA_AREA)
      }
    })
  })

  it('SEM BORDA RETA: a tinta escorre numa frente contínua, sem a borda parada de cada pincelada (a v1 reprova nesta mesma régua)', () => {
    OBJETOS.forEach((o, k) => {
      const ordenados = Float64Array.from(tempos[k]).sort()
      const fracoes = FRACOES_DA_BORDA.map((f) => {
        const t = ordenados[Math.floor(f * (ordenados.length - 1))]
        const dura = bordaDura(mapa.tempo, mapa.objeto, MAPA_PX, k + 1, t)
        expect(dura, `${o} com ${f * 100}% pintado`).toBeLessThanOrEqual(BORDA_DURA_MAXIMA)
        return dura
      })
      expect(fracoes.reduce((s, v) => s + v, 0) / fracoes.length, `${o}, média`).toBeLessThanOrEqual(BORDA_DURA_MEDIA_MAXIMA)
    })
  })
})

describe('pistola e girassol: o som', () => {
  it('SOM EM LOOP: cada oscilador do loop fecha em 3 s, o ruído tem 3 s e a envoltória fica constante antes de 7,0 s', () => {
    for (const f of frequenciasDoLoop()) {
      const voltas = f * L.periodo
      expect(Math.abs(voltas - Math.round(voltas)), `${f} Hz`).toBeLessThan(1e-9)
      expect(Math.round(voltas)).toBeGreaterThan(0)
    }
    expect(SOM_DO_LOOP.ruidoS).toBe(L.periodo)
    const ultimo = SOM_DO_LOOP.envoltoria[SOM_DO_LOOP.envoltoria.length - 1]
    expect(ultimo[0]).toBeLessThan(L.respira)
    for (const t of amostras(L.fim, 0.05, L.respira)) expect(envoltoriaDoLoop(t)).toBe(ultimo[1])
    expect(envoltoriaDoLoop(SOM_DO_LOOP.envoltoria[0][0])).toBe(0)
    expect(SOM_DO_LOOP.quando).toBeLessThanOrEqual(SOM_DO_LOOP.envoltoria[0][0])
  })

  it('SOM EM LOOP: nada de antes do loop soa dentro dele (nem a cauda da sala)', () => {
    for (const reduzir of [false, true]) {
      for (const e of partituraDaPistola(reduzir)) {
        expect(e.fim, e.nome).toBeGreaterThan(e.quando)
        expect(e.quando, e.nome).toBeGreaterThanOrEqual(0)
        expect(e.fim + (e.sala > 0 ? SALA_S : 0), e.nome).toBeLessThanOrEqual(L.respira)
      }
    }
  })

  it('o som acompanha a imagem: assobio no voo, chapada no impacto, gotas quando os respingos pousam, tinta na pintura', () => {
    const p = partituraDaPistola(false)
    const de = (nome: string) => {
      const e = p.find((x) => x.nome === nome)
      if (!e) throw new Error(`sem ${nome}`)
      return e
    }
    expect(de('arremesso').quando).toBe(L.cabeca[0])
    expect(de('chapada').quando).toBe(L.cabeca[1])
    expect(de('tinta').quando).toBeLessThan(L.pintura.arma[0])
    expect(de('redemoinho').quando).toBe(L.alvo[0])
    const pousos = new Set(RESPINGOS.map((r) => r.pousa))
    const gotas = p.filter((e) => e.nome.startsWith('gota-'))
    expect(gotas.length).toBeGreaterThan(0)
    for (const g of gotas) expect(pousos.has(g.quando)).toBe(true)
    // No movimento reduzido não há voo: nem assobio, nem chapada.
    expect(partituraDaPistola(true).map((e) => e.nome)).not.toContain('arremesso')
    expect(partituraDaPistola(true).map((e) => e.nome)).not.toContain('chapada')
  })
})

describe('pistola e girassol: a cena', () => {
  it('é determinística: o mesmo t dá o mesmo retrato, mesmo depois de pular no tempo, e numa segunda cena', () => {
    const cena = criar(THREE, opcoes(false))
    const outra = criar(THREE, opcoes(false))
    try {
      const instantes = [0, 0.3, 0.8, 1.15, 1.6, 2.6, 3.9, 4.6, 5.4, 6.2, 6.8, 8.1, 9.7]
      const ida = instantes.map((t) => {
        cena.atualizar(t)
        return retrato(cena)
      })
      cena.atualizar(9.9)
      cena.atualizar(0.05)
      const volta = [...instantes].reverse().map((t) => {
        cena.atualizar(t)
        return retrato(cena)
      })
      expect(volta.reverse()).toEqual(ida)
      for (const [i, t] of instantes.entries()) {
        outra.atualizar(t)
        expect(retrato(outra)).toEqual(ida[i])
      }
    } finally {
      cena.descartar()
      outra.descartar()
    }
  })

  it('nada é criado por quadro: os mesmos objetos e uniforms do começo ao fim', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      const contar = () => {
        let objetos = 0
        cena.scene.traverse(() => {
          objetos++
        })
        return [objetos, retrato(cena).length]
      }
      const antes = contar()
      for (const t of amostras(L.fim, 0.05)) cena.atualizar(t)
      expect(contar()).toEqual(antes)
    } finally {
      cena.descartar()
    }
  })

  it('o loop fecha também no que vai para a GPU: 7,0 s e 10,0 s só diferem no relógio do shader', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      const semRelogio = new Set(['uT'])
      cena.atualizar(L.respira)
      const a = retrato(cena, semRelogio)
      cena.atualizar(L.fim)
      const b = retrato(cena, semRelogio)
      expect(b.length).toBe(a.length)
      a.forEach((v, i) => expect(b[i]).toBeCloseTo(v, 9))
      expect(cena.atualizar(L.fim).fade).toBe(0)
    } finally {
      cena.descartar()
    }
  })

  it('ordem de desenho: fundo, poça/alvo, lâmina do balde, X e as peças penduradas na frente', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      const ordem = ['fundo', 'alvo', 'balde', 'logo'].map((nome) => malha(cena, nome).renderOrder)
      expect([...ordem].sort((x, y) => x - y)).toEqual(ordem)
      expect(new Set(ordem).size).toBe(ordem.length)
      const logo = malha(cena, 'logo')
      expect(malha(cena, 'alvo').position.z).toBeLessThan(logo.position.z)
      expect(malha(cena, 'balde').position.z).toBeLessThan(logo.position.z)
      for (const nome of ['corrente', 'pingente', 'borla']) {
        const peca = malha(cena, nome)
        expect(peca.renderOrder).toBeGreaterThan(logo.renderOrder)
        expect(peca.position.z).toBeGreaterThan(logo.position.z)
      }
    } finally {
      cena.descartar()
    }
  })

  it('BALDE na GPU: a lâmina só existe durante o voo, e a poça só depois do impacto', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      for (const t of amostras(L.fim, 0.05)) {
        cena.atualizar(t)
        const voando = t > L.cabeca[0] && t < L.cauda[1]
        expect(malha(cena, 'balde').visible, `balde em ${t}`).toBe(voando)
        expect(uniforme(cena, 'alvo', 'uVisivel'), `poça em ${t}`).toBe(t >= L.poca[0] ? 1 : 0)
      }
    } finally {
      cena.descartar()
    }
  })

  it('as peças penduradas caem pela gravidade: paradas em pé até o balanço, e a borla pendura do pingente', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      cena.atualizar(4.0)
      for (const nome of ['corrente', 'pingente', 'borla']) expect(malha(cena, nome).rotation.z).toBe(0)
      const corrente = malha(cena, 'corrente').position
      const pingente = malha(cena, 'pingente').position
      const borla = malha(cena, 'borla').position
      expect(pingente.x).toBeCloseTo(corrente.x, 9)
      expect(borla.x).toBeCloseTo(corrente.x, 9)
      expect(pingente.y).toBeLessThan(corrente.y)
      expect(borla.y).toBeLessThan(pingente.y)
      cena.atualizar(8.0)
      expect(Math.abs(malha(cena, 'borla').rotation.z)).toBeGreaterThan(0)
    } finally {
      cena.descartar()
    }
  })

  for (const [nome, aspecto] of Object.entries(ASPECTOS)) {
    it(`câmera parada e a logo inteira (poça com dedos, respingos, escorrida, X e peças) cabe na ${nome}`, () => {
      const cena = criar(THREE, opcoes(false))
      try {
        cena.ajustarTela(aspecto)
        const cantos = [
          [CAIXA_NO_MUNDO.x0, CAIXA_NO_MUNDO.y0],
          [CAIXA_NO_MUNDO.x1, CAIXA_NO_MUNDO.y0],
          [CAIXA_NO_MUNDO.x0, CAIXA_NO_MUNDO.y1],
          [CAIXA_NO_MUNDO.x1, CAIXA_NO_MUNDO.y1],
        ]
        let camera: number[] | null = null
        for (const t of amostras(L.fim, 0.25)) {
          cena.atualizar(t)
          const agora = [...cena.camera.position.toArray(), cena.camera.rotation.x, cena.camera.rotation.y, cena.camera.rotation.z]
          if (camera) expect(agora).toEqual(camera)
          camera = agora
          cena.camera.updateMatrixWorld()
          for (const [x, y] of cantos) {
            const p = new THREE.Vector3(x, y, 0).project(cena.camera)
            expect(Math.abs(p.x)).toBeLessThanOrEqual(1)
            expect(Math.abs(p.y)).toBeLessThanOrEqual(1)
          }
        }
      } finally {
        cena.descartar()
      }
    })
  }

  it('o emblema não salta: posição e escala contínuas a cada 0,01 s', () => {
    const cena = criar(THREE, opcoes(false))
    try {
      const emblema = cena.scene.getObjectByName('emblema')
      if (!emblema) throw new Error('sem emblema')
      let antes: number[] | null = null
      for (const t of amostras(L.fim, 0.01)) {
        cena.atualizar(t)
        const agora = [...emblema.position.toArray(), emblema.scale.x]
        if (antes) agora.forEach((v, i) => expect(Math.abs(v - (antes as number[])[i])).toBeLessThan(0.002))
        antes = agora
      }
    } finally {
      cena.descartar()
    }
  })

  it('movimento reduzido chega à GPU: sem lâmina, peças paradas, sem balanço', () => {
    const cena = criar(THREE, opcoes(true))
    try {
      for (const t of amostras(L.fim, 0.1)) {
        cena.atualizar(t)
        expect(malha(cena, 'balde').visible).toBe(false)
        for (const nome of ['corrente', 'pingente', 'borla']) expect(malha(cena, nome).rotation.z).toBe(0)
        expect(uniforme(cena, 'logo', 'uBalanco')).toBe(0)
      }
      expect(uniforme(cena, 'logo', 'uReduzir')).toBe(1)
      expect(uniforme(cena, 'alvo', 'uReduzir')).toBe(1)
    } finally {
      cena.descartar()
    }
  })
})
