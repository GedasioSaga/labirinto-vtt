import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import criar, {
  ALMAS,
  ALMAS_Z,
  CENTRO_DA_MASCARA,
  FREQUENCIAS_DO_PAD,
  GRITOS_DAS_ALMAS,
  IMPACTOS_DA_CAVEIRA,
  MASCARA_Z,
  MEIA_VISTA_PADRAO,
  ROTEIRO_DA_MASCARA,
  dentroDaMascara,
  estadoDaAlma,
  estadoDaMascara,
  estadoDoSom,
  impactoEm,
  posicaoDaAlma,
} from './mascara-caveira'
import meta from './mascara-caveira.json'
import PECAS from './mascara-caveira/pecas.json'

/**
 * Máscara e caveira, v2 (06/11/2026): as peças são ilustrações (SDXL local) e a
 * cena só as anima. Sem WebGL nem imagem carregada (jsdom): o que se confere é o
 * estado que a cena entrega à GPU (uniforms, malhas, câmera) e o estado puro de
 * cada instante.
 */

// Limites (segundos, salvo indicação).
const PASSO_S = 0.05
const PASSO_FINO_S = 0.01
const VIBRA_DE = 0.6
const VIBRA_ATE = 3.6
const ALMAS_DESDE = 1.0
const ALMAS_ATE = 3.6
const SOMEM_DESDE = 4.0
const IMPACTOS_DE = 4.0
const IMPACTOS_ATE = 6.4
const N_IMPACTOS = 6
const INTERVALO_MIN_ENTRE_IMPACTOS_S = 0.34
const JANELA_DE_FLASH_S = 1.0
const MAX_IMPACTOS_POR_JANELA = 3
const LOOP_INICIO_S = 7
const LOOP_PERIODO_S = 3
const FIM_S = 10
const TOLERANCIA = 1e-6
// Pedido da v2: "14 a 20 almas", "algumas saem da tela", "só parte converge".
const MIN_ALMAS = 14
const MAX_ALMAS = 20
const MIN_QUE_SAEM_DA_TELA = 3
const MIN_QUE_NAO_CONVERGEM = 3
const MIN_QUE_CONVERGEM = 3
const CAVEIRA_DESDE = 2.4
const CAVEIRA_ATE = 7.0
/** A câmera treme até ~0,05 na mordida: a caveira guarda essa folga da beira. */
const FOLGA_DA_BEIRA = 0.06
/** Caveira final: folga em cima e embaixo, em fração da altura do quadro (pedido de 06/11/2026), e altura mínima do desenho. */
const FOLGA_DA_FINAL = 0.06
const ALTURA_MIN_DA_FINAL = 0.7
/** O grito nasce com a alma (o som acompanha o que se vê). */
const GRITO_ATRASO_MAX_S = 0.05
/** Um quadro a 60 fps: o passo para procurar degrau (corte seco). */
const QUADRO_60_S = 1 / 60
/** Maior mudança por quadro de um parâmetro da caveira de 0 a 1: um corte seco muda ~1 num quadro só. */
const MAIOR_PASSO_POR_QUADRO = 0.12
/** Até aqui a caveira da abertura é só fumaça (a máscara aparece através dela). */
const SO_FUMACA_ATE_S = 2.8
/** Sólida pelo menos esse tempo antes de a mandíbula começar a fechar ("pouco antes da mordida"). */
const SOLIDA_ANTES_DA_MORDIDA_S = 0.05
/** O endurecer tem de se ver: tempo mínimo com a caveira entre fumaça e nanquim. */
const ENDURECER_MIN_S = 0.3

type Cena = ReturnType<typeof criar>

/** Tudo o que a cena entrega para desenhar, achatado em números. */
function retrato(cena: Cena): number[] {
  const numeros: number[] = []
  const anotar = (valor: unknown): void => {
    if (typeof valor === 'number') numeros.push(valor)
    else if (typeof valor === 'boolean') numeros.push(valor ? 1 : 0)
    else if (valor instanceof THREE.Vector2 || valor instanceof THREE.Vector3 || valor instanceof THREE.Vector4) numeros.push(...valor.toArray())
    else if (valor instanceof THREE.Matrix3 || valor instanceof THREE.Matrix4) numeros.push(...valor.elements)
    else if (valor instanceof THREE.Color) numeros.push(valor.r, valor.g, valor.b)
    else if (valor instanceof Float32Array) numeros.push(...Array.from(valor))
    else if (Array.isArray(valor)) for (const item of valor) anotar(item)
  }
  numeros.push(...cena.camera.position.toArray(), cena.camera.fov, cena.camera.zoom)
  cena.scene.traverse((objeto) => {
    anotar(objeto.visible)
    numeros.push(objeto.renderOrder, ...objeto.position.toArray(), ...objeto.scale.toArray(), objeto.rotation.x, objeto.rotation.y, objeto.rotation.z)
    const malha = objeto as THREE.Mesh
    if (malha.material instanceof THREE.ShaderMaterial) {
      for (const nome of Object.keys(malha.material.uniforms).sort()) anotar(malha.material.uniforms[nome].value)
    }
  })
  return numeros
}

/** Maior diferença entre dois retratos (do mesmo tamanho). */
function maiorDiferenca(a: number[], b: number[]): number {
  expect(a.length).toBe(b.length)
  return a.reduce((maior, valor, i) => Math.max(maior, Math.abs(valor - b[i])), 0)
}

/** Valores numéricos de um objeto de estado, na ordem das chaves. */
function numerosDe(estado: object): number[] {
  return Object.keys(estado)
    .sort()
    .map((chave) => (estado as Record<string, unknown>)[chave])
    .filter((v): v is number => typeof v === 'number')
}

const amostras = (de: number, ate: number, passo: number, incluirFim = false): number[] => {
  const lista: number[] = []
  const n = Math.round((ate - de) / passo)
  for (let i = 0; i <= n; i++) {
    const t = Math.round((de + i * passo) * 1e6) / 1e6
    if (t < ate || (incluirFim && t <= ate)) lista.push(t)
  }
  return lista
}

const R = ROTEIRO_DA_MASCARA

function objeto(cena: Cena, nome: string): THREE.Object3D {
  const achado = cena.scene.getObjectByName(nome)
  if (!achado) throw new Error(`a cena não tem o objeto "${nome}"`)
  return achado
}

/** Opacidade que a malha manda para a GPU (0 se invisível). */
function opacidadeNaCena(cena: Cena, nome: string): number {
  const malha = objeto(cena, nome) as THREE.Mesh
  if (!malha.visible) return 0
  const material = malha.material as THREE.ShaderMaterial
  return material.uniforms.uOpacidade.value as number
}

/** Caixa (mundo) do quadro da malha: os 4 cantos do plano 1 x 1 pela matrixWorld. */
function caixaDaMalha(malha: THREE.Object3D): { x0: number; y0: number; x1: number; y1: number } {
  malha.updateWorldMatrix(true, false)
  const xs: number[] = []
  const ys: number[] = []
  for (const [u, v] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ]) {
    const p = new THREE.Vector3(u, v, 0).applyMatrix4(malha.matrixWorld)
    xs.push(p.x)
    ys.push(p.y)
  }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

/** Caixa (mundo) do DESENHO da máscara: o quadro sem a margem transparente do recorte. */
function desenhoDaMascara(cena: Cena): { x0: number; y0: number; x1: number; y1: number } {
  const m = objeto(cena, 'mascara')
  const { conteudo: c, largura, altura } = PECAS.mascara
  return {
    x0: m.position.x + m.scale.x * (c.x0 / largura - 0.5),
    x1: m.position.x + m.scale.x * (c.x1 / largura - 0.5),
    y0: m.position.y + m.scale.y * (0.5 - c.y1 / altura),
    y1: m.position.y + m.scale.y * (0.5 - c.y0 / altura),
  }
}

/** Caixa (mundo) do DESENHO da caveira: o crânio sem a margem do recorte, até onde a mandíbula caiu. */
function desenhoDaCaveira(cena: Cena): { x0: number; y0: number; x1: number; y1: number } {
  const cranio = objeto(cena, 'cranio')
  const c = PECAS.caveira.conteudo
  const mandibula = caixaDaMalha(objeto(cena, 'mandibula'))
  return {
    x0: cranio.position.x + cranio.scale.x * (c.x0 - 0.5),
    x1: cranio.position.x + cranio.scale.x * (c.x1 - 0.5),
    y0: Math.min(cranio.position.y + cranio.scale.y * (0.5 - c.y1), mandibula.y0),
    y1: cranio.position.y + cranio.scale.y * (0.5 - c.y0),
  }
}

/** Caixa (mundo) do DESENHO da caveira final: o recorte sem a margem da borda violeta. */
function desenhoDaFinal(cena: Cena): { x0: number; y0: number; x1: number; y1: number } {
  const m = objeto(cena, 'caveiraFinal')
  const c = PECAS.final.conteudo
  return {
    x0: m.position.x + m.scale.x * (c.x0 - 0.5),
    x1: m.position.x + m.scale.x * (c.x1 - 0.5),
    y0: m.position.y + m.scale.y * (0.5 - c.y1),
    y1: m.position.y + m.scale.y * (0.5 - c.y0),
  }
}

describe('Máscara e caveira (v2, ilustrações)', () => {
  it('o .json e o roteiro da cena dizem a mesma duração e o mesmo loop', () => {
    expect(meta.duracaoNaturalS).toBe(FIM_S)
    expect(meta.loopInicioS).toBe(LOOP_INICIO_S)
    expect(meta.loopPeriodoS).toBe(LOOP_PERIODO_S)
    expect(R.loopInicio).toBe(meta.loopInicioS)
    expect(R.loopPeriodo).toBe(meta.loopPeriodoS)
    expect(R.fim).toBe(meta.duracaoNaturalS)
    expect(meta.quadroDaMiniaturaS).toBeGreaterThanOrEqual(R.loopInicio)
    expect(meta.quadroDaMiniaturaS).toBeLessThan(R.fim)
  })

  it('a cena promete `pronta` (as imagens carregam antes do relógio)', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    expect(cena.pronta).toBeInstanceOf(Promise)
    cena.descartar()
  })

  it('DETERMINISMO: a mesma semente e o mesmo t dão o mesmo quadro, venha de onde vier', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of [0.3, 1.2, 2.0, 2.9, 3.65, 4.02, 4.45, 5.25, 6.1, 6.7, 8.4, 9.99]) {
        cena.atualizar(t)
        const antes = retrato(cena)
        cena.atualizar(t * 0.37 + 0.11)
        cena.atualizar(t + 2.9)
        cena.atualizar(t)
        expect(maiorDiferenca(retrato(cena), antes)).toBe(0)
      }
      const outra = criar(THREE, { reduzirMovimento })
      for (const t of [1.7, 4.0, 6.0]) {
        cena.atualizar(t)
        outra.atualizar(t)
        expect(maiorDiferenca(retrato(outra), retrato(cena))).toBe(0)
      }
      for (const t of [0.8, 2.6, 5.5]) expect(numerosDe(estadoDaMascara(t, reduzirMovimento))).toEqual(numerosDe(estadoDaMascara(t, reduzirMovimento)))
      cena.descartar()
      outra.descartar()
    }
  })

  it('o fade fica em [0, 1]: preto no começo e a cena à vista depois da cortina', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      expect(cena.atualizar(0).fade).toBe(1)
      for (const t of amostras(0, FIM_S, PASSO_S, true)) {
        const { fade } = cena.atualizar(t)
        expect(fade).toBeGreaterThanOrEqual(0)
        expect(fade).toBeLessThanOrEqual(1)
        if (t >= R.cortinaFim) expect(fade).toBe(0)
      }
      cena.descartar()
    }
  })

  it('VIBRAÇÃO: a máscara se desloca entre 0,6 e 3,6 s; a pá não se desloca nunca (0 a 10 s)', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const mascara = objeto(cena, 'mascara')
    cena.atualizar(0)
    const repouso = mascara.position.clone()
    const giroEmRepouso = mascara.rotation.z
    for (const t of amostras(VIBRA_DE + PASSO_S, VIBRA_ATE, PASSO_S)) {
      expect(estadoDaMascara(t, false).deslocamentoDaMascara).toBeGreaterThan(0)
      cena.atualizar(t)
      const andou = mascara.position.distanceTo(repouso) + Math.abs(mascara.rotation.z - giroEmRepouso)
      expect(andou).toBeGreaterThan(0)
    }
    const pa = objeto(cena, 'pa')
    cena.atualizar(0)
    const ondeEsta = [...pa.getWorldPosition(new THREE.Vector3()).toArray(), pa.rotation.x, pa.rotation.y, pa.rotation.z, ...pa.scale.toArray()]
    for (const t of amostras(0, FIM_S, PASSO_FINO_S, true)) {
      expect(estadoDaMascara(t, false).deslocamentoDaPa).toBe(0)
      cena.atualizar(t)
      const agora = [...pa.getWorldPosition(new THREE.Vector3()).toArray(), pa.rotation.x, pa.rotation.y, pa.rotation.z, ...pa.scale.toArray()]
      expect(agora).toEqual(ondeEsta)
    }
    cena.descartar()
  })

  it('A PÁ: a lâmina encosta na lateral direita da máscara e o cabo desce para baixo à direita', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    cena.atualizar(1.0)
    const pa = objeto(cena, 'pa')
    const mascara = caixaDaMalha(objeto(cena, 'mascara'))
    pa.updateWorldMatrix(true, false)
    // No desenho da pá (plano 1 x 1), a lâmina fica embaixo (v < 0) e o cabo em T em cima (v > 0).
    const lamina = new THREE.Vector3(0, -0.33, 0).applyMatrix4(pa.matrixWorld)
    const cabo = new THREE.Vector3(0, 0.43, 0).applyMatrix4(pa.matrixWorld)
    const meioDaMascara = (mascara.x0 + mascara.x1) / 2
    expect(lamina.x).toBeGreaterThan(meioDaMascara)
    expect(cabo.x).toBeGreaterThan(lamina.x)
    expect(cabo.y).toBeLessThan(lamina.y)
    // A lâmina encosta na lateral: o meio dela fica logo depois da beira direita do desenho da máscara, na altura dele.
    const desenho = desenhoDaMascara(cena)
    expect(lamina.x).toBeGreaterThan(desenho.x1)
    expect(lamina.x - desenho.x1).toBeLessThan(0.15 * (desenho.y1 - desenho.y0))
    expect(lamina.y).toBeGreaterThan(desenho.y0)
    expect(lamina.y).toBeLessThan(desenho.y1)
    // A pá inteira no quadro (o plano dela, com a margem transparente).
    const [mx, my] = MEIA_VISTA_PADRAO
    const caixa = caixaDaMalha(pa)
    expect(caixa.x0).toBeGreaterThanOrEqual(-mx)
    expect(caixa.x1).toBeLessThanOrEqual(mx)
    expect(caixa.y0).toBeGreaterThanOrEqual(-my)
    expect(caixa.y1).toBeLessThanOrEqual(my)
    cena.descartar()
  })

  it('MÁSCARA, a estrela da abertura: 58 a 62% da altura do quadro, centro entre 50 e 56% (de cima); fio, luz e poço acesos de 0,4 s em diante', () => {
    const [, my] = MEIA_VISTA_PADRAO
    const cena = criar(THREE, { reduzirMovimento: false })
    cena.atualizar(0.4)
    const m = desenhoDaMascara(cena)
    const altura = (m.y1 - m.y0) / (2 * my)
    const deCima = (my - (m.y0 + m.y1) / 2) / (2 * my)
    expect(altura).toBeGreaterThanOrEqual(0.58)
    expect(altura).toBeLessThanOrEqual(0.62)
    expect(deCima).toBeGreaterThanOrEqual(0.5)
    expect(deCima).toBeLessThanOrEqual(0.56)
    const uniforms = ((objeto(cena, 'mascara') as THREE.Mesh).material as THREE.ShaderMaterial).uniforms
    for (const t of amostras(0.4, ALMAS_DESDE, PASSO_FINO_S, true)) {
      cena.atualizar(t)
      const e = estadoDaMascara(t, false)
      expect(e.opacidadeMascara).toBeGreaterThan(0.95)
      // O fio já revelado da base ao topo (a janela do revelar tem 0,12) e aceso acima do repouso.
      expect(uniforms.uRevela.value).toBeGreaterThanOrEqual(1.12)
      expect(uniforms.uBrilho.value).toBeGreaterThanOrEqual(1.3)
      // A contraluz e o poço violeta atrás: o preto da máscara só se lê contra eles.
      expect(e.luzDosOlhos).toBeGreaterThanOrEqual(0.5)
      expect(e.poco).toBeGreaterThanOrEqual(0.6)
    }
    cena.descartar()
  })

  it('CAVEIRA da abertura: forma-se na frente e em volta da máscara, maior que ela, inteira com 4% de folga de 2,4 a 4,0 s; na mordida cobre a máscara e a lâmina', () => {
    const [mx, my] = MEIA_VISTA_PADRAO
    const folga = 0.04 * 2 * my
    const cena = criar(THREE, { reduzirMovimento: false })
    let vistas = 0
    for (const t of amostras(CAVEIRA_DESDE, R.paineisInicio, PASSO_FINO_S)) {
      cena.atualizar(t)
      if (!objeto(cena, 'cranio').visible) continue
      vistas++
      // Relativa à câmera (ela treme depois da mordida).
      const c = desenhoDaCaveira(cena)
      const { x: cx, y: cy } = cena.camera.position
      expect(c.y1 - cy).toBeLessThanOrEqual(my - folga)
      expect(c.y0 - cy).toBeGreaterThanOrEqual(-my + folga)
      expect(c.x0 - cx).toBeGreaterThanOrEqual(-mx + folga)
      expect(c.x1 - cx).toBeLessThanOrEqual(mx - folga)
    }
    expect(vistas).toBeGreaterThan(0)
    cena.atualizar(R.formaFim)
    const m = desenhoDaMascara(cena)
    const formada = desenhoDaCaveira(cena)
    expect(formada.y1 - formada.y0).toBeGreaterThan(m.y1 - m.y0)
    expect(formada.x0).toBeLessThan(m.x0)
    expect(formada.x1).toBeGreaterThan(m.x1)
    expect(formada.y1).toBeGreaterThan(m.y1)
    expect(formada.y0).toBeLessThan(m.y0)
    // Na frente da máscara já formada (antes ela ficava atrás e parecia um capacete).
    expect(objeto(cena, 'cranio').renderOrder).toBeGreaterThan(objeto(cena, 'mascara').renderOrder)
    const pa = objeto(cena, 'pa')
    pa.updateWorldMatrix(true, false)
    const lamina = new THREE.Vector3(0, -0.33, 0).applyMatrix4(pa.matrixWorld)
    for (const t of amostras(R.fechaInicio, R.fecha, PASSO_FINO_S)) {
      cena.atualizar(t)
      const c = desenhoDaCaveira(cena)
      expect(objeto(cena, 'cranio').renderOrder).toBeGreaterThan(objeto(cena, 'mascara').renderOrder)
      expect(c.x0).toBeLessThanOrEqual(m.x0)
      expect(c.x1).toBeGreaterThanOrEqual(Math.max(m.x1, lamina.x))
      expect(c.y0).toBeLessThanOrEqual(m.y0)
      expect(c.y1).toBeGreaterThanOrEqual(m.y1)
    }
    cena.descartar()
  })

  it('CAVEIRA de fumaça: na frente da máscara e da pá desde que aparece, sem trocar de ordem; translúcida no começo, endurece aos poucos e fica sólida antes da mordida, sem degrau de 1 quadro', () => {
    // Pedido de 06/11/2026: atrás da máscara ela parecia um capacete cinza (~2,8 a 3,58 s) e passava para a
    // frente num corte seco de 1 quadro em 3,6 s. Agora nasce de fumaça na frente e endurece em nanquim.
    let antes = 0
    let quadrosEndurecendo = 0
    for (const t of amostras(CAVEIRA_DESDE, R.paineisInicio, QUADRO_60_S)) {
      const { solido } = estadoDaMascara(t, false)
      expect(solido).toBeGreaterThanOrEqual(antes)
      expect(solido - antes).toBeLessThanOrEqual(MAIOR_PASSO_POR_QUADRO)
      if (solido > 0.1 && solido < 0.9) quadrosEndurecendo++
      antes = solido
    }
    expect(estadoDaMascara(SO_FUMACA_ATE_S, false).solido).toBe(0)
    expect(estadoDaMascara(R.fechaInicio - SOLIDA_ANTES_DA_MORDIDA_S, false).solido).toBe(1)
    // Endurece até perto da mordida, não de uma vez logo depois de formar.
    expect(estadoDaMascara(R.fechaInicio - 0.4, false).solido).toBeLessThan(1)
    expect(quadrosEndurecendo * QUADRO_60_S).toBeGreaterThanOrEqual(ENDURECER_MIN_S)
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      const ordens = new Set<string>()
      let anterior: number[] | null = null
      let vistas = 0
      for (const t of amostras(CAVEIRA_DESDE, R.paineisInicio, QUADRO_60_S)) {
        cena.atualizar(t)
        const cranio = objeto(cena, 'cranio') as THREE.Mesh
        if (!cranio.visible) continue
        vistas++
        const mandibula = objeto(cena, 'mandibula')
        const boca = objeto(cena, 'boca')
        for (const nome of ['mascara', 'pa']) {
          const ordem = objeto(cena, nome).renderOrder
          expect(cranio.renderOrder).toBeGreaterThan(ordem)
          expect(mandibula.renderOrder).toBeGreaterThan(ordem)
          expect(boca.renderOrder).toBeGreaterThan(ordem)
        }
        expect(boca.renderOrder).toBeLessThan(cranio.renderOrder)
        ordens.add([cranio.renderOrder, mandibula.renderOrder, boca.renderOrder].join(','))
        const u = (cranio.material as THREE.ShaderMaterial).uniforms
        const um = ((mandibula as THREE.Mesh).material as THREE.ShaderMaterial).uniforms
        expect(u.uSolido.value).toBe(estadoDaMascara(t, reduzirMovimento).solido)
        expect(um.uSolido.value).toBe(u.uSolido.value)
        // Da formação até o bote, o que o shader recebe muda aos poucos (o bote e a mordida, de 3,6 a 3,74 s, são
        // rápidos de propósito e não mudaram; o endurecer já acabou antes).
        const agora = [u.uSolido.value, u.uOsso.value, u.uAro.value, u.uOpacidade.value, opacidadeNaCena(cena, 'mandibula'), opacidadeNaCena(cena, 'boca')] as number[]
        if (anterior && t < R.investida) for (let k = 0; k < agora.length; k++) expect(Math.abs(agora[k] - anterior[k])).toBeLessThanOrEqual(MAIOR_PASSO_POR_QUADRO)
        anterior = agora
      }
      expect(vistas).toBeGreaterThan(0)
      // Uma ordem só do começo ao fim: nada de passar para a frente num quadro.
      expect(ordens.size).toBe(1)
      cena.descartar()
    }
  })

  it('ALMAS: de 14 a 20, a partir de 1,0 s, todas nascem atrás da máscara (dentro da silhueta, z e ordem de render atrás)', () => {
    expect(ALMAS.length).toBeGreaterThanOrEqual(MIN_ALMAS)
    expect(ALMAS.length).toBeLessThanOrEqual(MAX_ALMAS)
    for (const t of amostras(ALMAS_DESDE, ALMAS_ATE, PASSO_S)) expect(estadoDaMascara(t, false).almasVivas).toBeGreaterThan(0)
    for (const t of amostras(0, ALMAS_DESDE, PASSO_S)) expect(estadoDaMascara(t, false).almasVivas).toBe(0)
    expect(ALMAS_Z).toBeLessThan(MASCARA_Z)
    const cena = criar(THREE, { reduzirMovimento: false })
    const ordemDaMascara = objeto(cena, 'mascara').renderOrder
    for (const [i, alma] of ALMAS.entries()) {
      expect(alma.nasce).toBeGreaterThanOrEqual(ALMAS_DESDE)
      expect(dentroDaMascara(alma.x0, alma.y0)).toBe(true)
      const [x, y] = posicaoDaAlma(i, alma.nasce, false)
      expect(Math.hypot(x - alma.x0, y - alma.y0)).toBeLessThan(TOLERANCIA)
      cena.atualizar(alma.nasce + 0.001)
      const malha = objeto(cena, `alma-${i}`)
      expect(malha.renderOrder).toBeLessThan(ordemDaMascara)
      expect(malha.position.z).toBeLessThan(objeto(cena, 'mascara').position.z)
    }
    cena.descartar()
  })

  it('ALMAS giram em volta da máscara: pelo menos 3 saem da tela, só parte converge para a caveira e o resto roda até a mordida', () => {
    const [mx, my] = MEIA_VISTA_PADRAO
    let saem = 0
    let convergem = 0
    let rodam = 0
    for (const [i, alma] of ALMAS.entries()) {
      let saiu = false
      for (const t of amostras(alma.nasce, R.fecha, PASSO_FINO_S)) {
        const a = estadoDaAlma(i, t, false)
        // Conta só se ela ainda está acesa quando passa inteira da beira (sair apagada não é sair da tela).
        if (a.brilho > 0 && (Math.abs(a.x) - a.raio > mx || Math.abs(a.y) - a.raio > my)) saiu = true
      }
      if (saiu) saem++
      if (alma.destino === 'caveira') {
        convergem++
        // Some dentro da caveira antes da mordida.
        expect(estadoDaAlma(i, R.investida, false).brilho).toBe(0)
      } else if (alma.destino === 'orbita') {
        rodam++
        // Continua no ar, girando, até a mordida.
        const antes = estadoDaAlma(i, R.investida - 0.4, false)
        const depois = estadoDaAlma(i, R.investida, false)
        expect(depois.brilho).toBeGreaterThan(0)
        const [cx, cy] = CENTRO_DA_MASCARA
        const giro = Math.abs(Math.atan2(depois.y - cy, depois.x - cx) - Math.atan2(antes.y - cy, antes.x - cx))
        expect(Math.min(giro, 2 * Math.PI - giro)).toBeGreaterThan(0.3)
      }
    }
    expect(saem).toBeGreaterThanOrEqual(MIN_QUE_SAEM_DA_TELA)
    expect(convergem).toBeGreaterThanOrEqual(MIN_QUE_CONVERGEM)
    expect(ALMAS.length - convergem).toBeGreaterThanOrEqual(MIN_QUE_NAO_CONVERGEM)
    expect(rodam).toBeGreaterThan(0)
  })

  it('CAVEIRA inteira dentro do quadro de 2,4 a 7,0 s (16:9), com folga para o tremor da câmera', () => {
    const [mx, my] = MEIA_VISTA_PADRAO
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      let vistas = 0
      for (const t of amostras(CAVEIRA_DESDE, CAVEIRA_ATE, PASSO_FINO_S, true)) {
        cena.atualizar(t)
        for (const nome of ['cranio', 'mandibula', 'caveiraFinal']) {
          const malha = objeto(cena, nome)
          if (!malha.visible) continue
          vistas++
          const c = caixaDaMalha(malha)
          expect(c.x0).toBeGreaterThanOrEqual(-mx + FOLGA_DA_BEIRA)
          expect(c.x1).toBeLessThanOrEqual(mx - FOLGA_DA_BEIRA)
          expect(c.y0).toBeGreaterThanOrEqual(-my + FOLGA_DA_BEIRA)
          expect(c.y1).toBeLessThanOrEqual(my - FOLGA_DA_BEIRA)
        }
      }
      expect(vistas).toBeGreaterThan(0)
      cena.descartar()
    }
  })

  it('CAVEIRA FINAL inteira, grande e com 6% de folga da altura do quadro em cima e embaixo, de 6,4 a 10 s (16:9)', () => {
    // Pedido de 06/11/2026: "o topo do crânio encosta no topo"; a caveira inteira no quadro, folga >= 6%.
    const [mx, my] = MEIA_VISTA_PADRAO
    const folga = FOLGA_DA_FINAL * 2 * my
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of amostras(R.paineisFim, FIM_S, PASSO_S, true)) {
        cena.atualizar(t)
        expect(objeto(cena, 'caveiraFinal').visible).toBe(true)
        const d = desenhoDaFinal(cena)
        expect(d.y1).toBeLessThanOrEqual(my - folga)
        expect(d.y0).toBeGreaterThanOrEqual(-my + folga)
        expect(d.x0).toBeGreaterThanOrEqual(-mx + folga)
        expect(d.x1).toBeLessThanOrEqual(mx - folga)
        // A estrela do final: o desenho ocupa pelo menos 70% da altura do quadro.
        expect(d.y1 - d.y0).toBeGreaterThanOrEqual(ALTURA_MIN_DA_FINAL * 2 * my)
      }
      cena.descartar()
    }
  })

  it('CAVEIRA FINAL cabe também no celular em pé (390 x 844), com a mesma folga de 6% dos quatro lados', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    cena.ajustarTela(390 / 844)
    const my = Math.tan((cena.camera.fov * Math.PI) / 360) * cena.camera.position.z
    const mx = my * cena.camera.aspect
    for (const t of amostras(R.paineisFim, FIM_S, PASSO_S, true)) {
      cena.atualizar(t)
      const d = desenhoDaFinal(cena)
      expect(d.x0).toBeGreaterThanOrEqual(-mx * (1 - 2 * FOLGA_DA_FINAL) - 1e-9)
      expect(d.x1).toBeLessThanOrEqual(mx * (1 - 2 * FOLGA_DA_FINAL) + 1e-9)
      expect(d.y0).toBeGreaterThanOrEqual(-my * (1 - 2 * FOLGA_DA_FINAL) - 1e-9)
      expect(d.y1).toBeLessThanOrEqual(my * (1 - 2 * FOLGA_DA_FINAL) + 1e-9)
    }
    cena.descartar()
  })

  it('FINAL sem retângulo: a nuvem de nanquim cobre a vista inteira (a beira da página fica fora do quadro; a tinta se desfaz antes, rasgada no desenho)', () => {
    const [mx, my] = MEIA_VISTA_PADRAO
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [R.paineisFim, 7.0, 8.5, 9.99]) {
      cena.atualizar(t)
      const nuvem = objeto(cena, 'nanquimFinal')
      expect(nuvem.visible).toBe(true)
      const c = caixaDaMalha(nuvem)
      expect(c.x0).toBeLessThanOrEqual(-mx)
      expect(c.x1).toBeGreaterThanOrEqual(mx)
      expect(c.y0).toBeLessThanOrEqual(-my)
      expect(c.y1).toBeGreaterThanOrEqual(my)
      // Atrás da caveira (ordem de render) e invisível antes do final.
      expect(nuvem.renderOrder).toBeLessThan(objeto(cena, 'caveiraFinal').renderOrder)
    }
    cena.atualizar(5.0)
    expect(objeto(cena, 'nanquimFinal').visible).toBe(false)
    cena.descartar()
  })

  it('PASSAGEM para o final sem degrau: moldura, chuva e respingos do painel 6 mudam sem salto de 6,2 a 7,2 s', () => {
    // O impacto do painel 6 (6,0 a 6,108 s) apaga chuva e respingos de propósito; depois dele nada pode saltar num quadro.
    const PASSO_DE_QUADRO_S = 1 / 240
    const SALTO_MAX = 0.05
    for (const reduzirMovimento of [false, true]) {
      let antes = estadoDaMascara(6.2, reduzirMovimento)
      for (const t of amostras(6.2 + PASSO_DE_QUADRO_S, 7.2, PASSO_DE_QUADRO_S, true)) {
        const agora = estadoDaMascara(t, reduzirMovimento)
        for (const chave of ['moldura', 'chuva', 'respingos'] as const) expect(Math.abs(agora[chave] - antes[chave]), `${chave} em ${t} s`).toBeLessThan(SALTO_MAX)
        antes = agora
      }
    }
  })

  it('QUEIMA da página: de 0 a 1 entre 6,4 e 6,9 s, sempre para a frente, e mais devagar onde come o papel branco', () => {
    // Medido no MP4 de 06/11/2026: com a frente da queima em ritmo linear, a luma média caía até 8,95 por quadro
    // enquanto a queima ia de 0,33 a 0,5 (o papel branco dos lados); o limite fora dos impactos é 7,65.
    const PASSO = 1 / 600
    const RITMO_LINEAR = 1 / 0.5
    const FAIXA_DO_PAPEL: readonly [number, number] = [0.33, 0.5]
    const RITMO_MAX_NA_FAIXA = 0.8 * RITMO_LINEAR
    expect(estadoDaMascara(R.paineisFim, false).queima).toBe(0)
    let antes = 0
    for (const t of amostras(R.paineisFim + PASSO, R.paineisFim + 0.5, PASSO)) {
      const q = estadoDaMascara(t, false).queima
      expect(q).toBeGreaterThanOrEqual(antes)
      expect(q).toBeLessThanOrEqual(1)
      if (antes >= FAIXA_DO_PAPEL[0] && q <= FAIXA_DO_PAPEL[1]) expect((q - antes) / PASSO, `ritmo em ${t} s`).toBeLessThanOrEqual(RITMO_MAX_NA_FAIXA)
      antes = q
    }
    expect(antes).toBeGreaterThan(0.99)
  })

  it('MORDIDA: a máscara e a pá ficam com opacidade 0 de 4,0 s em diante', () => {
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of amostras(SOMEM_DESDE, FIM_S, PASSO_FINO_S, true)) {
        const e = estadoDaMascara(t, reduzirMovimento)
        expect(e.opacidadeMascara).toBe(0)
        expect(e.opacidadePa).toBe(0)
        cena.atualizar(t)
        expect(opacidadeNaCena(cena, 'mascara')).toBe(0)
        expect(opacidadeNaCena(cena, 'pa')).toBe(0)
      }
      // Antes da mordida as duas estão à vista.
      cena.atualizar(2.0)
      expect(opacidadeNaCena(cena, 'mascara')).toBe(1)
      expect(opacidadeNaCena(cena, 'pa')).toBe(1)
      cena.descartar()
    }
  })

  it('IMPACTOS: exatamente 6 entre 4,0 e 6,4 s, com 0,34 s ou mais entre eles e no máximo 3 em qualquer janela de 1 s', () => {
    expect(IMPACTOS_DA_CAVEIRA.length).toBe(N_IMPACTOS)
    const quandos = IMPACTOS_DA_CAVEIRA.map((i) => i.quando)
    for (const q of quandos) {
      expect(q).toBeGreaterThanOrEqual(IMPACTOS_DE)
      expect(q).toBeLessThanOrEqual(IMPACTOS_ATE)
    }
    for (let i = 1; i < quandos.length; i++) expect(quandos[i] - quandos[i - 1]).toBeGreaterThanOrEqual(INTERVALO_MIN_ENTRE_IMPACTOS_S)
    for (const w of amostras(0, FIM_S, PASSO_FINO_S, true)) {
      const naJanela = quandos.filter((q) => q >= w && q < w + JANELA_DE_FLASH_S).length
      expect(naJanela).toBeLessThanOrEqual(MAX_IMPACTOS_POR_JANELA)
    }
    // Cada impacto abre com o quadro branco e passa ao negativo; fora deles não há inversão.
    for (const [k, impacto] of IMPACTOS_DA_CAVEIRA.entries()) {
      expect(impactoEm(impacto.quando, false)).toMatchObject({ fase: 1, indice: k })
      expect(impactoEm(impacto.quando + impacto.branco + 0.001, false)).toMatchObject({ fase: 2, indice: k })
      expect(impactoEm(impacto.quando + impacto.branco + impacto.negativo + 0.001, false).fase).toBe(0)
    }
    let invertidos = 0
    for (const t of amostras(0, FIM_S, 1 / 240, true)) if (impactoEm(t, false).fase !== 0) invertidos++
    const esperado = IMPACTOS_DA_CAVEIRA.reduce((soma, i) => soma + (i.branco + i.negativo) * 240, 0)
    expect(Math.abs(invertidos - esperado)).toBeLessThanOrEqual(N_IMPACTOS * 2)
  })

  it('PAINÉIS: cada um dos 6 aparece no seu intervalo, um de cada vez', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const [k, impacto] of IMPACTOS_DA_CAVEIRA.entries()) {
      cena.atualizar(impacto.quando + 0.2)
      for (let j = 0; j < IMPACTOS_DA_CAVEIRA.length; j++) expect(objeto(cena, `painel-${j}`).visible).toBe(j === k)
    }
    cena.atualizar(3.0)
    for (let j = 0; j < IMPACTOS_DA_CAVEIRA.length; j++) expect(objeto(cena, `painel-${j}`).visible).toBe(false)
    cena.descartar()
  })

  it('LOOP VIVO: estado(t) == estado(t + 3) em [7, 10), na cena, no estado e nos parâmetros do som', () => {
    for (const f of FREQUENCIAS_DO_PAD) expect(Math.abs(f * LOOP_PERIODO_S - Math.round(f * LOOP_PERIODO_S))).toBeLessThan(1e-9)
    for (const reduzirMovimento of [false, true]) {
      const cena = criar(THREE, { reduzirMovimento })
      for (const t of [...amostras(LOOP_INICIO_S, FIM_S, PASSO_S), 7.013, 8.777, 9.999]) {
        cena.atualizar(t)
        const primeira = retrato(cena)
        for (const volta of [1, 2]) {
          cena.atualizar(t + volta * LOOP_PERIODO_S)
          expect(maiorDiferenca(retrato(cena), primeira)).toBeLessThan(TOLERANCIA)
        }
        const a = numerosDe(estadoDaMascara(t, reduzirMovimento))
        const b = numerosDe(estadoDaMascara(t + LOOP_PERIODO_S, reduzirMovimento))
        expect(maiorDiferenca(a, b)).toBeLessThan(TOLERANCIA)
        const somA = numerosDe(estadoDoSom(t, reduzirMovimento))
        const somB = numerosDe(estadoDoSom(t + LOOP_PERIODO_S, reduzirMovimento))
        expect(somA.length).toBeGreaterThan(0)
        expect(maiorDiferenca(somA, somB)).toBeLessThan(TOLERANCIA)
      }
      cena.descartar()
    }
  })

  it('o som cresce com a vibração e se cala antes do loop, menos o pad', () => {
    let antes = -1
    for (const t of amostras(VIBRA_DE, 2.4, PASSO_S, true)) {
      const { zumbido } = estadoDoSom(t, false)
      expect(zumbido).toBeGreaterThanOrEqual(antes)
      antes = zumbido
    }
    expect(estadoDoSom(2.4, false).zumbido).toBeGreaterThan(estadoDoSom(1.0, false).zumbido)
    for (const t of amostras(LOOP_INICIO_S, FIM_S, PASSO_S)) {
      const s = estadoDoSom(t, false)
      expect(s.zumbido).toBe(0)
      expect(s.sussurros).toBe(0)
      expect(s.pad).toBeGreaterThan(0)
    }
  })

  it('GRITOS: cada alma grita quando sai de trás da máscara, e nenhum grito passa da mordida', () => {
    expect(GRITOS_DAS_ALMAS.length).toBe(ALMAS.length)
    for (const [i, alma] of ALMAS.entries()) {
      const grito = GRITOS_DAS_ALMAS.find((g) => g.alma === i)
      expect(grito).toBeDefined()
      if (!grito) continue
      expect(grito.quando - alma.nasce).toBeGreaterThanOrEqual(0)
      expect(grito.quando - alma.nasce).toBeLessThanOrEqual(GRITO_ATRASO_MAX_S)
      expect(grito.quando + grito.duracao).toBeLessThanOrEqual(R.fecha + 0.3)
    }
  })

  it('movimento reduzido: sem vibração, sem flash e câmera parada; almas e caveira ainda aparecem', () => {
    const cena = criar(THREE, { reduzirMovimento: true })
    const posicoes = new Set<string>()
    for (const t of amostras(0, FIM_S, PASSO_S, true)) {
      const e = estadoDaMascara(t, true)
      expect(e.deslocamentoDaMascara).toBe(0)
      expect(impactoEm(t, true).fase).toBe(0)
      cena.atualizar(t)
      posicoes.add(cena.camera.position.toArray().join(','))
    }
    expect(posicoes.size).toBe(1)
    expect(estadoDaMascara(2.0, true).almasVivas).toBeGreaterThan(0)
    expect(estadoDaMascara(8.0, true).final).toBe(1)
    cena.descartar()
  })
})
