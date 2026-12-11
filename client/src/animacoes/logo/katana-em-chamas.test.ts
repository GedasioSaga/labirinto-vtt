import * as THREE from 'three'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import criar, {
  ANGULO_DA_FLECHA_GRAUS,
  ANGULO_DA_KATANA_GRAUS,
  BORDA_DA_LUZ,
  CORTES,
  CORTES_NA_RAJADA,
  EIXOS_DO_EMBLEMA,
  estadoDaKatana,
  FOLGA_ANTES_DO_FINAL_S,
  PONTOS_DO_EMBLEMA,
  RECUO_DA_LUZ,
  ROTEIRO_DA_KATANA,
} from './katana-em-chamas'
import meta from './katana-em-chamas.json'

/**
 * Katana em chamas (pedido de 04/11/2026, com os ajustes do mesmo dia: katana
 * inclinada, logo preta, flecha de fogo em X, rasgos de tela inteira e final
 * em luz; v3: katana e flecha surgem e acendem juntas, o emblema inteiro
 * vibra, a flecha queima mais forte e a rajada acelera até o rasgo final
 * colado). Sem WebGL: a cena é montada com um canvas 2D falso e um `Path2D`
 * que aceita tudo, e o que se confere é o estado que ela entrega à GPU
 * (uniforms, malhas, câmera e o buffer das fagulhas), amostrado pelo tempo (o
 * "gráfico do movimento").
 */

/** jsdom não tem canvas 2D: um contexto que aceita tudo (getImageData volta zerado). */
function contextoFalso(): CanvasRenderingContext2D {
  const alvo: Record<string | symbol, unknown> = {
    getImageData: (_x: number, _y: number, largura: number, altura: number) => ({ data: new Uint8ClampedArray(largura * altura * 4) }),
  }
  // Proxy que responde a qualquer método do contexto 2D: o tipo inteiro não cabe num objeto literal de teste.
  return new Proxy(alvo, { get: (o, chave) => (chave in o ? o[chave] : () => undefined) }) as unknown as CanvasRenderingContext2D
}

/** jsdom também não tem `Path2D` (o desenho da logo). */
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

/** O material da logo (o que tem o campo do fogo). */
function materialDaLogo(cena: Cena): THREE.ShaderMaterial {
  let achado: THREE.ShaderMaterial | null = null
  cena.scene.traverse((objeto) => {
    const material = (objeto as THREE.Mesh).material
    if (material instanceof THREE.ShaderMaterial && 'uFogoCampo' in material.uniforms) achado = material
  })
  if (!achado) throw new Error('logo não encontrada na cena')
  return achado
}

/** Um uniform numérico da logo, lido da própria cena. */
const uniformDaLogo = (cena: Cena, nome: string): number => materialDaLogo(cena).uniforms[nome].value as number

/** As malhas da cena com este nome. */
function malhas(cena: Cena, nome: string): THREE.Mesh[] {
  const lista: THREE.Mesh[] = []
  cena.scene.traverse((objeto) => {
    if (objeto.name === nome) lista.push(objeto as THREE.Mesh)
  })
  return lista
}

/** O grupo da logo (o que vibra): o pai da malha com o uniform do fogo. */
function emblema(cena: Cena): THREE.Object3D {
  let grupo: THREE.Object3D | null = null
  cena.scene.traverse((objeto) => {
    const material = (objeto as THREE.Mesh).material
    if (material instanceof THREE.ShaderMaterial && 'uFogoCampo' in material.uniforms) grupo = objeto.parent
  })
  if (!grupo) throw new Error('logo não encontrada na cena')
  return grupo
}

/**
 * As duas pontas de um rasgo em coordenadas de tela (NDC: a tela vai de -1 a
 * 1 nos dois eixos). O rasgo é um quadro preso à câmera a 1 de distância:
 * centro, giro e comprimento (scale.x) dizem onde ele começa e acaba.
 */
function pontasNaTela(m: THREE.Mesh, cena: Cena): [number, number][] {
  const tan = Math.tan((cena.camera.fov * Math.PI) / 360)
  const meio = m.scale.x / 2
  const c = Math.cos(m.rotation.z)
  const s = Math.sin(m.rotation.z)
  return [-1, 1].map((lado) => [(m.position.x + lado * meio * c) / (tan * cena.camera.aspect), (m.position.y + lado * meio * s) / tan])
}
const foraDaTela = ([x, y]: [number, number]) => Math.max(Math.abs(x), Math.abs(y)) > 1
const centroNaTela = (m: THREE.Mesh, cena: Cena) => {
  const tan = Math.tan((cena.camera.fov * Math.PI) / 360)
  return Math.abs(m.position.x / (tan * cena.camera.aspect)) < 1 && Math.abs(m.position.y / tan) < 1
}

const R = ROTEIRO_DA_KATANA
/** Amostras a cada 0,05 s (o gráfico do movimento). */
const amostras = (ate: number, passo = 0.05) => Array.from({ length: Math.round(ate / passo) + 1 }, (_, i) => Math.round(i * passo * 1000) / 1000)
const ASPECTOS = { 'tela larga 16:9': 16 / 9, 'tela estreita 390x844': 390 / 844 } as const

describe('Katana em chamas', () => {
  it('o .json e o roteiro dizem a mesma duração (entre 3,6 e 4,4 s), sem loop, e a miniatura cai nas duas em chamas, antes dos rasgos', () => {
    expect(meta.duracaoNaturalS).toBe(R.fim)
    expect(R.fim).toBeGreaterThanOrEqual(3.6)
    expect(R.fim).toBeLessThanOrEqual(4.4)
    expect('loopInicioS' in meta).toBe(false)
    expect('loopPeriodoS' in meta).toBe(false)
    expect(meta.quadroDaMiniaturaS).toBeGreaterThanOrEqual(R.ignicaoFim)
    expect(meta.quadroDaMiniaturaS).toBeLessThan(R.corte1)
    const e = estadoDaKatana(meta.quadroDaMiniaturaS, false)
    expect(e.fogo).toBeGreaterThanOrEqual(0.9)
    expect(e.flecha).toBeGreaterThanOrEqual(e.fogo)
    expect(e.cortes).toBe(0)
  })

  it('o roteiro dos rasgos: 1º em ~1,5 s, 2º em ~1,8 s, rajada de 25 ou mais que só acelera (0,10 a 0,02 s) e o rasgo final colado no último corte', () => {
    expect(CORTES_NA_RAJADA).toBeGreaterThanOrEqual(25)
    expect(CORTES.length).toBe(2 + CORTES_NA_RAJADA)
    expect(CORTES[0].inicio).toBe(R.corte1)
    expect(CORTES[1].inicio).toBe(R.corte2)
    expect(R.corte1).toBeCloseTo(1.5, 1)
    expect(R.corte2).toBeCloseTo(1.8, 1)
    const rajada = CORTES.slice(2)
    expect(rajada[0].inicio).toBeCloseTo(R.rajadaInicio, 9)
    expect(rajada[rajada.length - 1].inicio).toBe(R.rajadaFim)
    // Os intervalos entre cortes seguidos (do 1º rasgo ao último da rajada) caem sempre: nenhuma pausa, nenhum respiro.
    const intervalos = CORTES.slice(1).map((c, k) => c.inicio - CORTES[k].inicio)
    for (let k = 1; k < intervalos.length; k++) expect(intervalos[k]).toBeLessThan(intervalos[k - 1])
    const daRajada = intervalos.slice(2)
    expect(daRajada[0]).toBeGreaterThanOrEqual(0.08)
    expect(daRajada[0]).toBeLessThanOrEqual(0.12)
    expect(daRajada[daRajada.length - 1]).toBeGreaterThanOrEqual(0.015)
    expect(daRajada[daRajada.length - 1]).toBeLessThanOrEqual(0.025)
    // 25 ou mais cortes rápidos antes do rasgo final, e o final entra logo depois do último (folga de no máximo 0,05 s).
    expect(rajada.filter((c) => c.inicio < R.rasgoFinal).length).toBeGreaterThanOrEqual(25)
    const folga = R.rasgoFinal - rajada[rajada.length - 1].inicio
    expect(folga).toBeGreaterThan(0)
    expect(folga).toBeLessThanOrEqual(0.05)
    expect(folga).toBeCloseTo(FOLGA_ANTES_DO_FINAL_S, 9)
    // Na cena: entre o último corte rápido e o rasgo final não há instante sem nada novo na tela.
    expect(estadoDaKatana(R.rasgoFinal - 0.001, false).cortes).toBe(CORTES.length)
  })

  it('atualizar é determinístico: o mesmo t dá o mesmo quadro, venha de onde vier', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of [0.2, 0.7, 1.02, 1.2, 1.6, 2.05, 2.6, 3.3, 3.49, 3.75, 4.1, R.fim]) {
        cena.atualizar(t)
        const antes = retrato(cena)
        cena.atualizar(t * 0.37 + 0.11)
        cena.atualizar(t + 1.3)
        cena.atualizar(t)
        expect(retrato(cena)).toEqual(antes)
      }
      // Outra montagem, mesmo t: mesmo quadro (sementes fixas).
      const outra = criar(THREE, { reduzirMovimento })
      for (const t of [1.1, 3.2, 4.0]) {
        cena.atualizar(t)
        outra.atualizar(t)
        expect(retrato(outra)).toEqual(retrato(cena))
      }
      cena.descartar()
      outra.descartar()
    }
  })

  it('o fade fica em [0, 1]: preto só no começo, 0 do fim da cortina até o último instante (o fim é a luz da cena)', () => {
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

  it('o desenho: katana a 45 graus (ponta acima à direita), flecha na diagonal oposta (135, ponta acima à esquerda), cruzando no meio da lâmina', () => {
    // No desenho y cresce para baixo: o ângulo matemático usa -dy.
    const angulo = (de: readonly number[], para: readonly number[]) => (Math.atan2(-(para[1] - de[1]), para[0] - de[0]) * 180) / Math.PI
    const { katana, flecha, meioDaLamina } = EIXOS_DO_EMBLEMA
    expect(ANGULO_DA_KATANA_GRAUS).toBe(45)
    expect(ANGULO_DA_FLECHA_GRAUS).toBe(135)
    expect(angulo(katana.pe, katana.ponta)).toBeCloseTo(45, 6)
    expect(angulo(flecha.cauda, flecha.ponta)).toBeCloseTo(135, 6)
    expect(katana.ponta[0]).toBeGreaterThan(katana.pe[0])
    expect(katana.ponta[1]).toBeLessThan(katana.pe[1])
    expect(flecha.ponta[0]).toBeLessThan(flecha.cauda[0])
    expect(flecha.ponta[1]).toBeLessThan(flecha.cauda[1])
    // O eixo da flecha passa pelo meio da lâmina (a menos de 1 unidade de 1024)...
    const s = [flecha.ponta[0] - flecha.cauda[0], flecha.ponta[1] - flecha.cauda[1]]
    const distanciaAoEixo = Math.abs((meioDaLamina[0] - flecha.cauda[0]) * s[1] - (meioDaLamina[1] - flecha.cauda[1]) * s[0]) / Math.hypot(s[0], s[1])
    expect(distanciaAoEixo).toBeLessThan(1)
    // ...e o meio da lâmina fica a ~1/3 da espada a partir da ponta (a lâmina vai da ponta à habaki;
    // fora do eixo reto só o quanto o sori curva, menos de 30 unidades).
    const r = [katana.pe[0] - katana.ponta[0], katana.pe[1] - katana.ponta[1]]
    const ao = ((meioDaLamina[0] - katana.ponta[0]) * r[0] + (meioDaLamina[1] - katana.ponta[1]) * r[1]) / (r[0] * r[0] + r[1] * r[1])
    expect(ao).toBeGreaterThan(0.29)
    expect(ao).toBeLessThan(0.35)
    const foraDoEixo = Math.abs((meioDaLamina[0] - katana.ponta[0]) * r[1] - (meioDaLamina[1] - katana.ponta[1]) * r[0]) / Math.hypot(r[0], r[1])
    expect(foraDoEixo).toBeLessThan(30)
  })

  it('katana e flecha aparecem juntas: a mesma visibilidade em todo instante, no estado e na cena', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of amostras(R.fim, 0.01)) {
        cena.atualizar(t)
        const e = estadoDaKatana(t, reduzirMovimento)
        expect(e.acesoDaFlecha).toBe(e.aceso)
        expect(uniformDaLogo(cena, 'uAcesoFlecha')).toBe(uniformDaLogo(cena, 'uAceso'))
        // A flecha não depende de nada que venha depois: já está inteira quando a katana está.
        if (t >= R.surgeFim) expect(uniformDaLogo(cena, 'uAcesoFlecha')).toBe(1)
      }
      const meio = estadoDaKatana(R.surgeFim / 2, reduzirMovimento)
      expect(meio.aceso).toBeGreaterThan(0)
      expect(meio.aceso).toBeLessThan(1)
      expect(estadoDaKatana(0, reduzirMovimento).acesoDaFlecha).toBe(0)
      cena.descartar()
    }
  })

  it('a vibração move o emblema inteiro: cabo, tsuba e flecha andam igual à lâmina (e não zero), e a amplitude só cresce entre 0,4 e 1,0 s', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const [logo] = malhas(cena, 'logo')
    // Tudo o que é do emblema está no mesmo grupo da logo: o rastro e os brilhos da flecha tremem junto.
    for (const nome of ['rastro-da-flecha', 'contraluz-da-flecha', 'estouro-da-flecha']) expect(malhas(cena, nome)[0].parent).toBe(logo.parent)
    const deslocamento = (p: readonly [number, number]) => new THREE.Vector3(p[0], p[1], 0).applyMatrix4(logo.matrixWorld).sub(new THREE.Vector3(p[0], p[1], 0))
    let maior = 0
    const grafico = amostras(1.6, 0.01).map((t) => {
      cena.atualizar(t)
      cena.scene.updateMatrixWorld(true)
      const e = estadoDaKatana(t, false)
      const daLamina = deslocamento(PONTOS_DO_EMBLEMA.meioDaLamina)
      for (const ponto of Object.values(PONTOS_DO_EMBLEMA)) {
        const d = deslocamento(ponto)
        expect(d.x).toBeCloseTo(daLamina.x, 9)
        expect(d.y).toBeCloseTo(daLamina.y, 9)
      }
      expect(Math.hypot(daLamina.x, daLamina.y)).toBeLessThanOrEqual(e.vibracao * Math.SQRT2 + 1e-12)
      if (t > R.vibraInicio && t <= R.vibraFim) maior = Math.max(maior, Math.hypot(daLamina.x, daLamina.y))
      if (t <= R.vibraInicio) expect(Math.hypot(daLamina.x, daLamina.y)).toBe(0)
      return [t, e.vibracao, e.tremor] as const
    })
    // O cabo anda tanto quanto a lâmina: mais de 0,02 de mundo (~5 px em 1080p) no pico do tremor.
    expect(maior).toBeGreaterThan(0.02)
    for (const [t, a] of grafico) if (t <= R.vibraInicio) expect(a).toBe(0)
    const subindo = grafico.filter(([t]) => t > R.vibraInicio && t <= R.vibraFim)
    for (let i = 1; i < subindo.length; i++) {
      expect(subindo[i][1]).toBeGreaterThan(subindo[i - 1][1])
      // A câmera treme junto, crescendo.
      expect(subindo[i][2]).toBeGreaterThan(subindo[i - 1][2])
    }
    const pico = estadoDaKatana(R.vibraFim, false).vibracao
    expect(pico).toBeGreaterThan(0.04)
    // Fora da janela a amplitude nunca passa do pico; depois do estouro o tremor do emblema some depressa.
    for (const [, a] of grafico) expect(a).toBeLessThanOrEqual(pico)
    expect(estadoDaKatana(R.ignicaoFim, false).vibracao).toBeLessThan(pico * 0.1)
    cena.descartar()
  })

  it('ignição junta: katana e flecha apagadas até 1,0 s, as duas acesas no mesmo estouro, e a flecha queima sempre mais forte que a katana', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const fogos = (t: number) => {
      cena.atualizar(t)
      return { katana: uniformDaLogo(cena, 'uFogo'), flecha: uniformDaLogo(cena, 'uFlecha') }
    }
    for (const t of amostras(R.ignicao)) {
      const f = fogos(t)
      expect(f.katana).toBe(0)
      expect(f.flecha).toBe(0)
    }
    // O mesmo estouro: 0,02 s depois da ignição as duas já queimam.
    const logo = fogos(R.ignicao + 0.02)
    expect(logo.katana).toBeGreaterThan(0.3)
    expect(logo.flecha).toBeGreaterThan(0.3)
    // O estouro passa do cheio nas duas, e a flecha passa mais.
    expect(fogos(R.ignicao + 0.07).flecha).toBeGreaterThan(1.5)
    expect(fogos(R.ignicao + 0.1).katana).toBeGreaterThan(1)
    // Do primeiro instante da ignição até o fim: flecha >= katana, e as duas seguem acesas.
    for (const t of amostras(R.fim, 0.01).filter((x) => x > R.ignicao)) {
      const f = fogos(t)
      expect(f.flecha).toBeGreaterThanOrEqual(f.katana)
      if (t >= R.ignicaoFim) {
        expect(f.katana).toBeGreaterThanOrEqual(0.9)
        expect(f.flecha).toBeGreaterThanOrEqual(1.1)
      }
    }
    // O impacto da flecha na ignição: clarão branco, onda de choque própria, contraluz e o rastro saindo das penas.
    cena.atualizar(R.ignicao + 0.05)
    for (const nome of ['estouro-da-flecha', 'onda-da-flecha', 'contraluz-da-flecha', 'rastro-da-flecha']) expect(malhas(cena, nome)[0].visible).toBe(true)
    const e = estadoDaKatana(R.ignicao + 0.015, false)
    expect(e.estouroDaFlecha).toBeGreaterThan(0.9)
    expect(e.clarao).toBeGreaterThan(0.6)
    // O clarão da flecha passa e a contraluz assenta; o rastro sai inteiro em 0,2 s.
    cena.atualizar(R.ignicaoFim + 0.2)
    expect(malhas(cena, 'estouro-da-flecha')[0].visible).toBe(false)
    expect(malhas(cena, 'onda-da-flecha')[0].visible).toBe(false)
    expect(malhas(cena, 'contraluz-da-flecha')[0].visible).toBe(true)
    expect(estadoDaKatana(R.ignicao + 0.2, false).rastro).toBeCloseTo(1, 9)
    for (const t of amostras(R.ignicao)) expect(estadoDaKatana(t, false).rastro).toBe(0)
    cena.descartar()
  })

  for (const [nome, aspecto] of Object.entries(ASPECTOS)) {
    it(`cada rasgo atravessa a tela de borda a borda (${nome}), inclusive o final, na diagonal`, () => {
      const cena = criar(THREE, { reduzirMovimento: false })
      cena.ajustarTela(aspecto)
      CORTES.forEach((c, k) => {
        cena.atualizar(c.inicio + 0.2)
        const m = malhas(cena, 'corte')[k]
        expect(m.visible).toBe(true)
        expect(centroNaTela(m, cena)).toBe(true)
        for (const ponta of pontasNaTela(m, cena)) expect(foraDaTela(ponta)).toBe(true)
      })
      cena.atualizar(R.rasgoFinal + 0.2)
      const [final] = malhas(cena, 'rasgo-final')
      expect(final.visible).toBe(true)
      const pontas = pontasNaTela(final, cena)
      for (const ponta of pontas) expect(foraDaTela(ponta)).toBe(true)
      // Na diagonal da tela: as duas pontas passam dos cantos opostos (baixo-esquerda e cima-direita).
      const [a, b] = pontas
      expect(Math.sign(a[0])).toBe(-Math.sign(b[0]))
      expect(Math.sign(a[1])).toBe(Math.sign(a[0]))
      expect(Math.abs(Math.abs(b[1] / b[0]) - 1)).toBeLessThan(1e-9)
      cena.descartar()
    })
  }

  it('contagem de rasgos: 1 depois do 1º, 2 depois do 2º, 2 + 25 ou mais no fim da rajada, e a cena mostra os mesmos (a tela enche de marcas)', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const visiveis = (t: number) => {
      cena.atualizar(t)
      return malhas(cena, 'corte').filter((m) => m.visible).length
    }
    expect(estadoDaKatana(R.corte1 - 0.01, false).cortes).toBe(0)
    expect(visiveis(R.corte1 - 0.01)).toBe(0)
    expect(estadoDaKatana(R.corte1 + 0.05, false).cortes).toBe(1)
    expect(visiveis(R.corte1 + 0.05)).toBe(1)
    expect(estadoDaKatana(R.corte2 + 0.05, false).cortes).toBe(2)
    expect(visiveis(R.corte2 + 0.05)).toBe(2)
    const fimDaRajada = R.rajadaFim + 0.01
    expect(estadoDaKatana(fimDaRajada, false).cortes).toBe(2 + CORTES_NA_RAJADA)
    expect(estadoDaKatana(fimDaRajada, false).cortes - 2).toBeGreaterThanOrEqual(25)
    expect(visiveis(fimDaRajada)).toBe(estadoDaKatana(fimDaRajada, false).cortes)
    // A rajada acelera: na segunda metade dela entram mais cortes que na primeira.
    const meioDaRajada = (R.rajadaInicio + R.rajadaFim) / 2
    const primeiraMetade = estadoDaKatana(meioDaRajada, false).cortes - estadoDaKatana(R.rajadaInicio - 0.001, false).cortes
    const segundaMetade = estadoDaKatana(R.rajadaFim, false).cortes - estadoDaKatana(meioDaRajada, false).cortes
    expect(segundaMetade).toBeGreaterThan(1.5 * primeiraMetade)
    let antes = 0
    for (const t of amostras(R.fim, 0.01)) {
      const n = estadoDaKatana(t, false).cortes
      expect(n).toBeGreaterThanOrEqual(antes)
      antes = n
    }
    cena.descartar()
  })

  it('gráfico da cobertura do final: 0 antes do rasgo final, cresce enquanto a luz abre e cobre a tela inteira no último instante', () => {
    for (const reduzirMovimento of [false, true]) {
      let antes = 0
      for (const t of amostras(R.fim, 0.01)) {
        const c = estadoDaKatana(t, reduzirMovimento).cobertura
        if (t <= R.rasgoFinal) expect(c).toBe(0)
        expect(c).toBeGreaterThanOrEqual(antes)
        if (t >= R.rasgoFinal + 0.15 && t <= R.coberturaFim) expect(c).toBeGreaterThan(antes)
        antes = c
      }
      expect(estadoDaKatana(R.fim, reduzirMovimento).cobertura).toBeGreaterThanOrEqual(0.999)
    }
    // A luz na cena, no último quadro: visível, cobrindo a tela (quadro maior que ela) e com o raio passando do canto mais longe mesmo onde a frente recua.
    for (const aspecto of Object.values(ASPECTOS)) {
      const cena = criar(THREE, { reduzirMovimento: false })
      cena.ajustarTela(aspecto)
      cena.atualizar(R.fim)
      const [luz] = malhas(cena, 'luz-final')
      expect(luz.visible).toBe(true)
      const tan = Math.tan((cena.camera.fov * Math.PI) / 360)
      expect(luz.scale.x).toBeGreaterThan(2 * tan * aspecto)
      expect(luz.scale.y).toBeGreaterThan(2 * tan)
      const u = (luz.material as THREE.ShaderMaterial).uniforms
      const normal = u.uNormal.value as THREE.Vector2
      const cantoMaisLonge = Math.max(...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => Math.abs(sx * aspecto * normal.x + sy * normal.y))))
      expect((u.uRaio.value as number) - RECUO_DA_LUZ - BORDA_DA_LUZ).toBeGreaterThan(cantoMaisLonge)
      cena.descartar()
    }
  })

  it('movimento reduzido: as duas surgem e acendem juntas no lugar, sem tremor nem deslocamento; os 2 rasgos ficam parados e o final esmaece em laranja', () => {
    const cena = criar(THREE, { reduzirMovimento: true })
    const posicoes = new Set<string>()
    let maiorFogo = 0
    let maiorFlecha = 0
    for (const t of amostras(R.fim)) {
      cena.atualizar(t)
      const e = estadoDaKatana(t, true)
      expect(e.vibracao).toBe(0)
      expect(e.tremor).toBe(0)
      expect(e.clarao).toBe(0)
      expect(e.cortes).toBeLessThanOrEqual(2)
      expect(e.acesoDaFlecha).toBe(e.aceso)
      posicoes.add([...cena.camera.position.toArray(), ...emblema(cena).position.toArray(), emblema(cena).rotation.z].join(','))
      maiorFogo = Math.max(maiorFogo, uniformDaLogo(cena, 'uFogo'))
      maiorFlecha = Math.max(maiorFlecha, uniformDaLogo(cena, 'uFlecha'))
      // As duas acendem juntas e a flecha nunca fica abaixo da katana.
      expect(uniformDaLogo(cena, 'uFlecha')).toBeGreaterThanOrEqual(uniformDaLogo(cena, 'uFogo'))
      if (t <= R.ignicao) expect(uniformDaLogo(cena, 'uFlecha')).toBe(0)
      // O fogo não rola: o tempo do shader fica parado.
      expect(uniformDaLogo(cena, 'uTempo')).toBe(0)
      // Nada desliza: os deslizes dos rasgos ficam em zero.
      for (const v of materialDaLogo(cena).uniforms.uRasgos.value as THREE.Vector4[]) expect(v.w).toBe(0)
      for (const m of malhas(cena, 'corte').filter((r) => r.visible)) {
        const u = (m.material as THREE.ShaderMaterial).uniforms
        expect(u.uDesenho.value).toBe(1)
        expect(u.uForca.value).toBe(0)
      }
      expect(malhas(cena, 'rasgo-final')[0].visible).toBe(false)
      // Sem clarão nem onda de choque da flecha.
      for (const nome of ['estouro-da-flecha', 'onda-da-flecha', 'contraluz-da-flecha', 'onda']) expect(malhas(cena, nome)[0].visible).toBe(false)
    }
    expect(posicoes.size).toBe(1)
    expect(maiorFogo).toBeGreaterThan(0.5)
    expect(maiorFogo).toBeLessThanOrEqual(1)
    // A flecha acende sem estouro.
    expect(maiorFlecha).toBeGreaterThan(0.5)
    expect(maiorFlecha).toBeLessThanOrEqual(1)
    expect(malhas(cena, 'corte').length).toBe(2)
    // O final cobre por igual (esmaecer), sem frente andando.
    const [luz] = malhas(cena, 'luz-final')
    expect((luz.material as THREE.ShaderMaterial).uniforms.uSuave.value).toBe(1)
    expect(luz.visible).toBe(true)
    let aditivasVisiveis = 0
    cena.scene.traverse((objeto) => {
      const malha = objeto as THREE.Mesh
      if (malha.name !== 'corte' && malha.material instanceof THREE.ShaderMaterial && malha.material.blending === THREE.AdditiveBlending && malha.visible) aditivasVisiveis++
    })
    expect(aditivasVisiveis).toBe(0)
    cena.descartar()
  })
})
