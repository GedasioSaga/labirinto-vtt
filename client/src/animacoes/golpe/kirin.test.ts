import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import type { KitDeSom } from '../../transicoes/tipos'
import criar, {
  ARCOS_QUE_CONVERGEM,
  PULSOS_DA_CARGA,
  PEDRAS_DO_KIRIN,
  PISTAS_DO_SOM_DO_KIRIN,
  criarSomDoKirin,
  estadoDoSomDoKirin,
  pistasDoSomDoKirin,
  PAINEL_BRANCO_S,
  PAINEL_NEGATIVO_S,
  DESTROCOS_DO_KIRIN,
  FAISCAS_DA_CRATERA,
  PONTO_DO_IMPACTO_DO_KIRIN,
  RAMOS_DA_COLUNA,
  RESPINGO_DO_KIRIN,
  impactoEm,
  ARCOS_ATE_A_SERRA,
  ARCOS_DA_BOLA,
  ARCOS_NA_SUPERFICIE,
  INCLINACAO_DA_COLUNA_GRAUS,
  PAINEIS_DA_BOLA,
  janelasDeClarao,
  painelEm,
  CHEGADAS_DOS_ARCOS,
  DEGRAU_DO_TREMOR_REDUZIDO_S,
  DEGRAU_DO_TREMOR_S,
  FAISCAS_DO_BOLSAO,
  JANELAS_DE_CLARAO_DO_KIRIN,
  LUZES_DO_CEU,
  RAIO_DA_BOLA_CHEIA,
  RAIO_DA_BOLA_NASCENDO,
  RELAMPAGOS_DO_CEU,
  ROTEIRO_DO_KIRIN,
  VISTA_ALTURA,
  VISTA_LARGURA,
  estadoDoKirin,
  raioDaBolaEm,
} from './kirin'
import meta from './kirin.json'

/**
 * Bola de raio no lugar do Kirin, etapa A1 (17/11/2026): a formação da bola (0 a 7 s) e o provisório de 7 a 14 s.
 * Sem WebGL (jsdom): o que se confere é o roteiro, o estado puro de cada instante (amostrado sem renderizar), os arcos
 * da bola e o que a cena entrega à GPU (malhas, atributos, uniforms). O miolo preto e a borda acesa se medem no quadro
 * gravado (docs/design/kirin/medir-bola.cjs), não aqui.
 */

const FIM_S = 14
const PASSO_S = 0.05
const PASSO_FINO_S = 0.01
const TOLERANCIA = 1e-6
/** Etapa A1: o trecho que ela constrói. */
const SAIDA_FIM_S = 7
const QUADRO_S = 1 / 60
/** O crescimento não pode parar: por passo de 0,05 s o raio sobe pelo menos isto (mundo), até 0,1 s antes de chegar. */
const CRESCE_MIN_POR_PASSO = 0.004
/** "Massiva": cheia, a bola tem pelo menos isto de diâmetro, em alturas da vista. */
const DIAMETRO_MIN_DA_BOLA_CHEIA = 0.6
/** Luz de relâmpago nunca sobe mais que isto por quadro a 60 fps (a rampa que segura a luma média). */
const SUBIDA_MAX_POR_QUADRO = 0.45
const SUBIDA_MAX_REDUZIDA = 0.1
const LUZ_MAX_REDUZIDA = 0.6
const JANELAS_MAX_POR_SEGUNDO = 3

/** Instantes de `inicio` a `fim` (os dois dentro), de `passo` em `passo`, sem acumular erro de soma. */
function amostras(inicio: number, fim: number, passo = PASSO_S): number[] {
  const n = Math.round((fim - inicio) / passo)
  return Array.from({ length: n + 1 }, (_, i) => inicio + i * passo)
}

/** O que há de errado numa lista de janelas de clarão (vazia = nada). */
function errosDasJanelas(janelas: readonly { inicio: number; fim: number }[]): string[] {
  const erros: string[] = []
  const ordenadas = [...janelas].sort((a, b) => a.inicio - b.inicio)
  ordenadas.forEach((j, i) => {
    if (!(j.fim > j.inicio)) erros.push(`janela ${i} sem duração`)
    if (j.inicio < 0 || j.fim > FIM_S) erros.push(`janela ${i} fora da cena`)
    if (i > 0 && j.inicio < ordenadas[i - 1].fim) erros.push(`janela ${i} começa dentro da anterior`)
    if (i > 0 && j.inicio - ordenadas[i - 1].inicio < INTERVALO_MIN_ENTRE_PAINEIS_S - TOLERANCIA) erros.push(`janela ${i} a menos de 0,34 s da anterior`)
    const noSegundo = ordenadas.filter((outra) => outra.inicio >= j.inicio && outra.inicio < j.inicio + 1)
    if (noSegundo.length > JANELAS_MAX_POR_SEGUNDO) erros.push(`mais de 3 janelas no segundo que começa na janela ${i}`)
  })
  return erros
}
/** O anime redesenha a 20 quadros por segundo. */
const DEGRAUS_POR_SEGUNDO = 20
/** A faísca acende antes de a bola nascer; painéis espaçados; branco que segura. */
const FAISCA_ANTES_DA_BOLA_S = 0.1
const INTERVALO_MIN_ENTRE_PAINEIS_S = 0.34
const BRANCO_MIN_S = 0.5
const BRANCO_MAX_S = 0.7

/**
 * As malhas da cena, na ordem em que são desenhadas. Etapa A1: saem o corpo, o traço, o olho, os raios, os raios do
 * rugido e o close dos painéis; entram os arcos da bola (atrás dela) e a bola. Etapa A2: os arcos que descem até as
 * serras (atrás delas: a crista tapa o pé), o crepitar na superfície (na frente da bola), as speed lines da queda e o
 * close dos painéis de mangá.
 */
const MALHAS_DA_CENA = [
  'fundo',
  'relampagos',
  'coluna',
  'ramosDaColuna',
  'fumaca',
  'anel',
  'arcosNaSerra',
  'serras',
  'respingo',
  'faiscasDoBolsao',
  'arcosDaBola',
  'bola',
  'crepitar',
  'destrocos',
  'veu',
  'riscosDaQueda',
  'chuva',
  'branco',
  'painel',
  'closeDoPainel',
  'serrasDoImpacto',
  'destrocosDoImpacto',
]
/** Todas as janelas de clarão da cena: os 3 painéis da carga (etapa A2) e as 2 do impacto. */
const TODAS_AS_JANELAS = JANELAS_DE_CLARAO_DO_KIRIN

/**
 * O kirin.ts como está no disco. Pela pasta de trabalho (client/), como em porta/pacoteCompilado.test.ts: com
 * `import.meta.url` neste arquivo o transform do vitest quebra ("Cannot split a chunk that has already been edited").
 */
async function lerFonteDaCena(): Promise<string> {
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { join } = await vi.importActual<{ join(...partes: string[]): string }>('node:path')
  const { cwd } = await vi.importActual<{ cwd(): string }>('node:process')
  return readFileSync(join(cwd(), 'src', 'animacoes', 'golpe', 'kirin.ts'), 'utf8')
}

type Cena = ReturnType<typeof criar>

/** Tudo o que a cena entrega para desenhar, achatado em números. */
function retrato(cena: Cena): number[] {
  const numeros: number[] = []
  const anotar = (valor: unknown): void => {
    if (typeof valor === 'number') numeros.push(valor)
    else if (typeof valor === 'boolean') numeros.push(valor ? 1 : 0)
    else if (valor instanceof THREE.Vector2 || valor instanceof THREE.Vector3 || valor instanceof THREE.Vector4) numeros.push(...valor.toArray())
    else if (Array.isArray(valor)) valor.forEach(anotar)
  }
  numeros.push(...cena.camera.position.toArray(), cena.camera.fov, cena.camera.zoom)
  cena.scene.traverse((objeto) => {
    anotar(objeto.visible)
    numeros.push(...objeto.position.toArray(), ...objeto.scale.toArray(), objeto.rotation.z)
    const material = (objeto as THREE.Mesh).material as THREE.ShaderMaterial | undefined
    if (material?.uniforms) for (const nome of Object.keys(material.uniforms).sort()) anotar(material.uniforms[nome].value)
  })
  return numeros
}

function uniformsDe(cena: Cena, nome: string): Record<string, THREE.IUniform> {
  const malha = cena.scene.getObjectByName(nome) as THREE.Mesh | undefined
  if (!malha) throw new Error(`a cena não tem a malha "${nome}"`)
  return (malha.material as THREE.ShaderMaterial).uniforms
}

describe('roteiro da cena', () => {
  it('bate com o .json: 14 s, nome e miniatura dentro da cena', () => {
    expect(meta.nome).toBe('Kirin')
    expect(meta.duracaoNaturalS).toBe(FIM_S)
    expect(ROTEIRO_DO_KIRIN.fim).toBe(meta.duracaoNaturalS)
    expect(meta.quadroDaMiniaturaS).toBe(8)
    expect(meta.quadroDaMiniaturaS).toBeGreaterThan(0)
    expect(meta.quadroDaMiniaturaS).toBeLessThan(ROTEIRO_DO_KIRIN.fim)
  })

  it('tem todas as batidas dos 14 s, na ordem do plano', () => {
    const R = ROTEIRO_DO_KIRIN
    const ordem = [
      R.tempestadeInicio,
      R.nuvemAcende,
      R.raioNaNuvem1,
      R.raioNaNuvem2,
      R.ramoNaSerra,
      R.bolsaoInicio,
      R.olhosAcendem,
      R.desenhoInicio,
      R.desenhoFim,
      R.cresceFim,
      R.bocaAbre,
      R.painel1,
      R.painel2,
      R.painel3,
      R.rugidoFim,
      R.mergulhoInicio,
      R.impacto,
      R.brancoFim,
      R.negativoFim,
      R.ceuAbreInicio,
      R.estrelasInicio,
      R.somePretoInicio,
      R.fim,
    ]
    for (let i = 1; i < ordem.length; i++) expect(ordem[i], `batida ${i}`).toBeGreaterThanOrEqual(ordem[i - 1])
    for (const valor of Object.values(R)) {
      expect(valor).toBeGreaterThanOrEqual(0)
      expect(valor).toBeLessThanOrEqual(R.fim)
    }
    // As cinco fases começam onde o plano manda.
    expect([R.tempestadeInicio, R.bolsaoInicio, R.rugidoInicio, R.recuoInicio, R.ceuAbreInicio]).toEqual([0, 3, 7, 9.5, 11.5])
    expect(R.cresceInicio).toBe(R.olhosAcendem)
    expect(R.cresceFim).toBe(R.rugidoInicio)
  })

  it('já respeita os critérios das próximas etapas (faísca antes da bola, painéis espaçados, branco que segura)', () => {
    const R = ROTEIRO_DO_KIRIN
    expect(R.desenhoInicio - R.olhosAcendem).toBeGreaterThanOrEqual(FAISCA_ANTES_DA_BOLA_S)
    expect(R.painel2 - R.painel1).toBeGreaterThanOrEqual(INTERVALO_MIN_ENTRE_PAINEIS_S)
    expect(R.painel3 - R.painel2).toBeGreaterThanOrEqual(INTERVALO_MIN_ENTRE_PAINEIS_S)
    expect(R.impacto - R.painel3).toBeGreaterThanOrEqual(INTERVALO_MIN_ENTRE_PAINEIS_S)
    expect(R.brancoFim - R.impacto).toBeGreaterThanOrEqual(BRANCO_MIN_S)
    expect(R.brancoFim - R.impacto).toBeLessThanOrEqual(BRANCO_MAX_S)
  })
})

describe('estado puro da cena', () => {
  it('mesmo t = mesmo estado, com e sem movimento reduzido', () => {
    for (const reduzir of [false, true]) {
      for (let t = 0; t <= FIM_S + TOLERANCIA; t += 0.37) {
        expect(estadoDoKirin(t, reduzir)).toEqual(estadoDoKirin(t, reduzir))
      }
    }
  })

  it('a cena não guarda relógio: voltar a um instante entrega o mesmo quadro', () => {
    const a = criar(THREE, { reduzirMovimento: false })
    const b = criar(THREE, { reduzirMovimento: false })
    for (const t of [0, 0.31, 2.02, 3.55, 5.3, 7.77, 9.9, 13.5]) {
      a.atualizar(t)
      const direto = retrato(a)
      b.atualizar(11.1)
      b.atualizar(0.07)
      b.atualizar(t)
      expect(retrato(b)).toEqual(direto)
    }
    a.descartar()
    b.descartar()
  })

  it('fade fica em [0, 1] de 0 a 14 s: abre do preto e some em preto', () => {
    for (const reduzir of [false, true]) {
      for (let t = 0; t <= FIM_S + TOLERANCIA; t += PASSO_FINO_S) {
        const { fade } = estadoDoKirin(t, reduzir)
        expect(fade).toBeGreaterThanOrEqual(0)
        expect(fade).toBeLessThanOrEqual(1)
      }
      expect(estadoDoKirin(0, reduzir).fade).toBe(1)
      expect(estadoDoKirin(ROTEIRO_DO_KIRIN.cortinaFim, reduzir).fade).toBeCloseTo(0, 6)
      expect(estadoDoKirin(8, reduzir).fade).toBe(0)
      expect(estadoDoKirin(ROTEIRO_DO_KIRIN.somePretoInicio, reduzir).fade).toBe(0)
      expect(estadoDoKirin(FIM_S, reduzir).fade).toBeCloseTo(1, 6)
      // Antes do 0 e depois do fim o estado fica preso nas pontas.
      expect(estadoDoKirin(-1, reduzir)).toEqual(estadoDoKirin(0, reduzir))
      expect(estadoDoKirin(FIM_S + 3, reduzir)).toEqual(estadoDoKirin(FIM_S, reduzir))
    }
  })

  it('todo o estado é número finito, em qualquer instante, com e sem movimento reduzido', () => {
    for (const reduzir of [false, true]) {
      for (const t of amostras(0, FIM_S)) {
        const { bola, ...resto } = estadoDoKirin(t, reduzir)
        for (const valor of [...Object.values(resto), bola.raio, bola.centro.x, bola.centro.y, bola.carga, bola.pulso, bola.faisca]) expect(Number.isFinite(valor), `t = ${t}`).toBe(true)
        expect(bola.raio).toBeGreaterThanOrEqual(0)
        for (const valor of [bola.carga, bola.pulso]) {
          expect(valor).toBeGreaterThanOrEqual(0)
          expect(valor).toBeLessThanOrEqual(1)
        }
      }
    }
  })

  it('o crepitar anda em degraus de 50 ms', () => {
    expect(DEGRAU_DO_TREMOR_S).toBeCloseTo(1 / DEGRAUS_POR_SEGUNDO, 9)
    expect(estadoDoKirin(0, false).degrau).toBe(0)
    expect(estadoDoKirin(0.049, false).degrau).toBe(0)
    expect(estadoDoKirin(0.051, false).degrau).toBe(1)
    // Em quadros de 60 e de 30 fps o degrau não depende do arredondamento da divisão.
    for (const fps of [30, 60]) {
      const degraus = new Set<number>()
      for (let quadro = 0; quadro < fps; quadro++) degraus.add(estadoDoKirin(quadro / fps, false).degrau)
      expect(degraus.size).toBe(DEGRAUS_POR_SEGUNDO)
    }
    let anterior = -1
    for (let t = 0; t <= FIM_S; t += PASSO_FINO_S) {
      const { degrau } = estadoDoKirin(t, false)
      expect(Number.isInteger(degrau)).toBe(true)
      expect(degrau).toBeGreaterThanOrEqual(anterior)
      anterior = degrau
    }
  })

  it('movimento reduzido acalma o crepitar: mais lento, sem câmera, sem pisca, pulso pela metade e plasma sem salto', () => {
    expect(DEGRAU_DO_TREMOR_REDUZIDO_S).toBeGreaterThan(DEGRAU_DO_TREMOR_S)
    const degrausCalmos = new Set<number>()
    const degrausNormais = new Set<number>()
    for (let t = 0; t <= FIM_S; t += PASSO_FINO_S) {
      const calmo = estadoDoKirin(t, true)
      const normal = estadoDoKirin(t, false)
      expect([calmo.cameraX, calmo.cameraY]).toEqual([0, 0])
      expect(calmo.brilho).toBe(1)
      expect(calmo.bola.pulso).toBeCloseTo(normal.bola.pulso / 2, 9)
      if (t < 1 - TOLERANCIA) {
        degrausCalmos.add(calmo.degrau)
        degrausNormais.add(normal.degrau)
      }
    }
    expect(degrausCalmos.size).toBeLessThanOrEqual(degrausNormais.size / 3)
    // Na cena: o plasma não salta por degrau e corre mais devagar; a câmera não treme.
    const cena = criar(THREE, { reduzirMovimento: true })
    cena.atualizar(6.5)
    const u = uniformsDe(cena, 'bola')
    expect((u.uSalto.value as THREE.Vector2).toArray()).toEqual([0, 0])
    expect(u.uBrilho.value).toBe(1)
    expect(u.uTempo.value).toBeLessThan(6.5)
    expect(cena.camera.position.x).toBe(0)
    expect(cena.camera.position.y).toBe(0)
    cena.descartar()
  })
})

describe('mergulho, impacto e céu abrindo (9,5 a 14 s), etapa 3b', () => {
  const R = ROTEIRO_DO_KIRIN
  const QUADROS = FIM_S * 60
  const naJanela = (t: number) => TODAS_AS_JANELAS.some((j) => t >= j.inicio - TOLERANCIA && t <= j.fim + TOLERANCIA)

  it('a bola segura cheia até 9,5 s, recua sem pausa (sobe pelo eixo e encolhe) e cai acelerando: o centro toca o chão em 10,3 s', () => {
    expect([R.recuoInicio, R.impacto]).toEqual([9.5, 10.3])
    // A carga máxima (7,0 a 9,5 s) tem o teste dela, na etapa A2.
    const partida = estadoDoKirin(R.recuoInicio, false)
    const recolhido = estadoDoKirin(R.mergulhoInicio, false)
    expect(partida.recuo).toBe(0)
    expect(recolhido.recuo).toBeCloseTo(1, 9)
    expect(recolhido.bola.raio).toBeLessThan(partida.bola.raio * 0.93)
    expect(recolhido.bola.centro.y).toBeGreaterThan(partida.bola.centro.y + 0.3)
    expect(recolhido.brilho).toBeGreaterThan(partida.brilho)
    // O céu em volta escurece: a luz dela nas nuvens cai.
    expect(recolhido.clarao).toBeLessThan(partida.clarao * 0.6)
    // Sem pausa morta: a cada 0,05 s o recuo anda (até 0,05 s antes de a queda partir).
    let anterior = partida
    for (const t of amostras(R.recuoInicio + PASSO_S, R.mergulhoInicio - PASSO_S)) {
      const e = estadoDoKirin(t, false)
      expect(e.recuo - anterior.recuo, `recuo em ${t}`).toBeGreaterThan(0.01)
      expect([e.coluna, e.mergulho]).toEqual([0, 0])
      anterior = e
    }
    // A queda é em linha: o centro anda pelo eixo da coluna (inclinação fixa), só desce, cada passo maior que o anterior.
    const inclinacao = (a: { x: number; y: number }, b: { x: number; y: number }) => (b.x - a.x) / (b.y - a.y)
    const eixo = inclinacao(recolhido.bola.centro, PONTO_DO_IMPACTO_DO_KIRIN)
    let passo = 0
    anterior = recolhido
    for (const t of amostras(R.mergulhoInicio + PASSO_S, R.impacto)) {
      const e = estadoDoKirin(t, false)
      const desceu = anterior.bola.centro.y - e.bola.centro.y
      expect(desceu, `queda em ${t}`).toBeGreaterThan(passo)
      expect(inclinacao(recolhido.bola.centro, e.bola.centro), `eixo em ${t}`).toBeCloseTo(eixo, 6)
      expect(e.pontaDaColuna).toBeGreaterThan(anterior.pontaDaColuna)
      expect(e.larguraDaColuna).toBeGreaterThan(anterior.larguraDaColuna)
      expect(e.coluna).toBeGreaterThan(0)
      passo = desceu
      anterior = e
    }
    // O centro toca o chão (o ponto de impacto, na crista) em 10,3 s, mais ou menos 1 quadro a 60 fps; antes, está acima dele.
    const quadros = Array.from({ length: FIM_S * 60 + 1 }, (_, k) => k / 60)
    const toque = quadros.find((t) => estadoDoKirin(t, false).bola.centro.y <= PONTO_DO_IMPACTO_DO_KIRIN.y + TOLERANCIA) ?? NaN
    expect(Math.abs(toque - R.impacto)).toBeLessThanOrEqual(QUADRO_S + TOLERANCIA)
    expect(estadoDoKirin(R.impacto, false).bola.centro).toEqual({ x: PONTO_DO_IMPACTO_DO_KIRIN.x, y: PONTO_DO_IMPACTO_DO_KIRIN.y })
    expect(estadoDoKirin(R.impacto - QUADRO_S, false).bola.raio).toBeGreaterThan(0)
    expect(estadoDoKirin(R.impacto, false).pontaDaColuna).toBe(1)
    expect(estadoDoKirin(R.impacto, false).mergulho).toBe(1)
    for (const t of amostras(R.impacto, FIM_S)) expect(estadoDoKirin(t, false).pontaDaColuna).toBe(1)
    // O ponto de impacto fica dentro da vista 16:9, na altura das serras.
    expect(Math.abs(PONTO_DO_IMPACTO_DO_KIRIN.x)).toBeLessThan((VISTA_ALTURA * 8) / 9)
    expect(PONTO_DO_IMPACTO_DO_KIRIN.y).toBeGreaterThan(-VISTA_ALTURA / 2)
    expect(PONTO_DO_IMPACTO_DO_KIRIN.y).toBeLessThan(-3)
  })

  it('o branco entra no toque e segura de 0,5 a 0,7 s; dele sai o impact frame (silhueta, depois negativo) e a cena volta', () => {
    const brancos: number[] = []
    const fases: number[] = []
    for (let quadro = 0; quadro <= QUADROS; quadro++) {
      const e = estadoDoKirin(quadro / 60, false)
      expect([0, 1]).toContain(e.branco)
      if (e.branco === 1) brancos.push(quadro)
      if (e.faseDoImpacto > 0) fases.push(e.faseDoImpacto)
      else expect(impactoEm(quadro / 60, false)).toBe(0)
      // O vulto das serras só se adivinha dentro do branco, e de leve.
      if (e.branco === 0) expect(e.vultoNoBranco).toBe(0)
      expect(e.vultoNoBranco).toBeLessThanOrEqual(0.25)
    }
    expect(brancos[0]).toBe(Math.round(R.impacto * 60))
    expect(brancos[brancos.length - 1] - brancos[0]).toBe(brancos.length - 1)
    expect(brancos.length / 60).toBeGreaterThanOrEqual(BRANCO_MIN_S)
    expect(brancos.length / 60).toBeLessThanOrEqual(BRANCO_MAX_S)
    // 3 quadros de silhueta preta sobre branco e 4 de negativo, logo depois do último quadro branco.
    expect(fases).toEqual([1, 1, 1, 2, 2, 2, 2])
    expect(estadoDoKirin((brancos[brancos.length - 1] + 1) / 60, false).faseDoImpacto).toBe(1)
    const cena = criar(THREE, { reduzirMovimento: false })
    const visivel = (nome: string) => cena.scene.getObjectByName(nome)?.visible
    cena.atualizar(10.5)
    expect([visivel('vivo'), visivel('branco'), visivel('paineis'), visivel('impacto')]).toEqual([false, true, false, false])
    cena.atualizar(10.8)
    expect([visivel('vivo'), visivel('branco'), visivel('impacto')]).toEqual([false, true, true])
    for (const [t, fase] of [[10.86, 1], [10.92, 2]] as const) {
      cena.atualizar(t)
      expect([visivel('vivo'), visivel('branco'), visivel('paineis'), visivel('impacto')], `t = ${t}`).toEqual([false, false, true, true])
      expect(uniformsDe(cena, 'serrasDoImpacto').uTinta.value).toBe(fase)
      expect(uniformsDe(cena, 'painel').uFase.value).toBe(fase)
    }
    cena.atualizar(11)
    expect([visivel('vivo'), visivel('branco'), visivel('paineis'), visivel('impacto')]).toEqual([true, false, false, false])
    // Etapa A2: os painéis da carga voltaram (closes da bola); o impact frame não aparece neles.
    cena.atualizar(7.31)
    expect([visivel('vivo'), visivel('paineis'), visivel('impacto')]).toEqual([false, true, false])
    cena.descartar()
  })

  it('janelas de clarão na cena inteira: 0,34 s ou mais entre elas, no máximo 3 em 1 s, e todo corte de tela cheia cai dentro de uma', () => {
    expect(errosDasJanelas(TODAS_AS_JANELAS)).toEqual([])
    expect(TODAS_AS_JANELAS).toHaveLength(5)
    const inicios = TODAS_AS_JANELAS.map((j) => j.inicio).sort((a, b) => a - b)
    for (let i = 1; i < inicios.length; i++) expect(inicios[i] - inicios[i - 1]).toBeGreaterThanOrEqual(INTERVALO_MIN_ENTRE_PAINEIS_S)
    for (const de of amostras(0, FIM_S - 1, PASSO_FINO_S)) expect(inicios.filter((x) => x >= de && x < de + 1).length, `de ${de}`).toBeLessThanOrEqual(JANELAS_MAX_POR_SEGUNDO)
    // Corte de tela cheia = painel, branco ou impact frame entrando ou saindo de um quadro para o outro.
    let cortes = 0
    let anterior = estadoDoKirin(0, false)
    for (let quadro = 1; quadro <= QUADROS; quadro++) {
      const e = estadoDoKirin(quadro / 60, false)
      if (e.branco !== anterior.branco || e.faseDoImpacto !== anterior.faseDoImpacto || e.faseDoPainel !== anterior.faseDoPainel) {
        cortes++
        expect(naJanela(quadro / 60) || naJanela((quadro - 1) / 60), `corte em ${quadro / 60}`).toBe(true)
      }
      anterior = e
    }
    // 3 por painel (quadro branco, negativo, cena volta) e 4 no impacto (branco entra, silhueta, negativo, cena volta).
    expect(cortes).toBe(3 * 3 + 4)
  })

  it('do toque em diante não há bola: raio, carga, pulso e faísca em 0 e a malha fora de cena', () => {
    expect(estadoDoKirin(R.mergulhoInicio, false).bola.raio).toBeGreaterThan(0)
    expect(estadoDoKirin(10.2, false).bola.raio).toBeGreaterThan(0)
    for (const reduzir of [false, true]) {
      for (const t of amostras(R.impacto, FIM_S)) {
        const { bola } = estadoDoKirin(t, reduzir)
        expect([bola.raio, bola.carga, bola.pulso, bola.faisca], `t = ${t}`).toEqual([0, 0, 0, 0])
      }
    }
    const cena = criar(THREE, { reduzirMovimento: false })
    const visivel = (nome: string) => cena.scene.getObjectByName(nome)?.visible
    for (const t of [9.6, 10.1]) {
      cena.atualizar(t)
      expect(visivel('bola'), `t = ${t}`).toBe(true)
    }
    for (const t of [10.3, 10.5, 10.9, 11, 12.3, 13.9]) {
      cena.atualizar(t)
      expect([visivel('bola'), visivel('arcosDaBola')], `t = ${t}`).toEqual([false, false])
    }
    cena.descartar()
  })

  it('depois do impact frame: anel abre, destroços no ar, tremor de câmera que decai, coluna residual afina e some, cratera aberta', () => {
    expect(estadoDoKirin(R.anelInicio - 0.01, false).forcaDoAnel).toBe(0)
    let anterior = estadoDoKirin(R.anelInicio, false)
    expect(anterior.forcaDoAnel).toBeGreaterThan(0.9)
    for (const t of amostras(R.anelInicio + PASSO_S, R.anelInicio + 0.7)) {
      const e = estadoDoKirin(t, false)
      expect(e.anel, `anel em ${t}`).toBeGreaterThan(anterior.anel)
      // A coluna residual afina até o fio mínimo (e a força dela chega a 0 em 11,45 s).
      expect(e.larguraDaColuna).toBeLessThanOrEqual(anterior.larguraDaColuna)
      anterior = e
    }
    expect(estadoDoKirin(R.anelInicio + 1, false).forcaDoAnel).toBe(0)
    // No impact frame os destroços já saltaram; antes do branco, não.
    expect(estadoDoKirin(R.impacto, false).destrocos).toBe(0)
    expect(estadoDoKirin(R.brancoFim, false).destrocos).toBeGreaterThan(0.1)
    // O tranco da câmera: forte na volta da cena, menor depois, zero a partir de ~1,1 s.
    const pico = (de: number, ate: number) => Math.max(...amostras(de, ate, PASSO_FINO_S).map((t) => Math.hypot(estadoDoKirin(t, false).cameraX, estadoDoKirin(t, false).cameraY)))
    expect(pico(R.negativoFim, R.negativoFim + 0.2)).toBeGreaterThan(0.08)
    expect(pico(R.negativoFim + 0.5, R.negativoFim + 0.9)).toBeLessThan(pico(R.negativoFim, R.negativoFim + 0.2) * 0.4)
    for (const t of amostras(12.1, FIM_S)) expect([estadoDoKirin(t, false).cameraX, estadoDoKirin(t, false).cameraY]).toEqual([0, 0])
    // Enquanto o branco segura e no impact frame a câmera não treme.
    for (const t of amostras(R.impacto, R.negativoFim - 0.01, PASSO_FINO_S)) expect([estadoDoKirin(t, false).cameraX, estadoDoKirin(t, false).cameraY], `t = ${t}`).toEqual([0, 0])
    expect(estadoDoKirin(11, false).coluna).toBeGreaterThan(0)
    for (const t of amostras(11.45, FIM_S)) expect(estadoDoKirin(t, false).coluna, `coluna em ${t}`).toBe(0)
    expect(estadoDoKirin(R.impacto, false).cratera).toBe(0)
    for (const t of amostras(R.brancoFim, FIM_S)) expect(estadoDoKirin(t, false).cratera).toBe(1)
    // A brasa da cratera só apaga; a fumaça só cresce.
    anterior = estadoDoKirin(R.negativoFim, false)
    for (const t of amostras(R.negativoFim + PASSO_S, FIM_S)) {
      const e = estadoDoKirin(t, false)
      expect(e.brasaDaCratera, `brasa em ${t}`).toBeLessThanOrEqual(anterior.brasaDaCratera)
      expect(e.fumaca).toBeGreaterThanOrEqual(anterior.fumaca)
      anterior = e
    }
    expect(anterior.brasaDaCratera).toBeGreaterThan(0)
    expect(anterior.fumaca).toBe(1)
  })

  it('o céu abre de 11,5 s em diante: as nuvens só diminuem, a chuva para, as estrelas entram e a cena some em preto', () => {
    for (const reduzir of [false, true]) {
      for (const t of amostras(0, R.ceuAbreInicio)) {
        const e = estadoDoKirin(t, reduzir)
        expect([e.nuvensNoCeu, e.estrelas, e.chuva], `t = ${t}`).toEqual([1, 0, 1])
      }
      let anterior = estadoDoKirin(R.ceuAbreInicio, reduzir)
      for (const t of amostras(R.ceuAbreInicio + PASSO_S, FIM_S)) {
        const e = estadoDoKirin(t, reduzir)
        expect(e.nuvensNoCeu, `nuvens em ${t}`).toBeLessThanOrEqual(anterior.nuvensNoCeu)
        expect(e.estrelas).toBeGreaterThanOrEqual(anterior.estrelas)
        expect(e.chuva).toBeLessThanOrEqual(anterior.chuva)
        anterior = e
      }
      expect(estadoDoKirin(12, reduzir).nuvensNoCeu).toBeLessThan(0.9)
      expect(estadoDoKirin(13.2, reduzir).nuvensNoCeu).toBeCloseTo(0, 9)
      expect(estadoDoKirin(13, reduzir).estrelas).toBeGreaterThanOrEqual(0.8)
      expect(estadoDoKirin(12.5, reduzir).chuva).toBeCloseTo(0, 9)
      // O fade: 0 da cortina de abertura até 13,2 s, só sobe daí em diante e fecha em 14,0 s.
      for (const t of amostras(R.cortinaFim + PASSO_S, R.somePretoInicio)) expect(estadoDoKirin(t, reduzir).fade, `fade em ${t}`).toBe(0)
      let fade = 0
      for (const t of amostras(R.somePretoInicio, FIM_S)) {
        expect(estadoDoKirin(t, reduzir).fade).toBeGreaterThanOrEqual(fade)
        fade = estadoDoKirin(t, reduzir).fade
      }
      expect(fade).toBeCloseTo(1, 6)
    }
    const cena = criar(THREE, { reduzirMovimento: false })
    cena.atualizar(11.4)
    expect((uniformsDe(cena, 'fundo').uAberto.value as THREE.Vector4).z).toBe(0)
    expect(uniformsDe(cena, 'fundo').uEstrelas.value).toBe(0)
    cena.atualizar(13)
    expect((uniformsDe(cena, 'fundo').uAberto.value as THREE.Vector4).z).toBeGreaterThan(15)
    expect(uniformsDe(cena, 'fundo').uEstrelas.value).toBeGreaterThanOrEqual(0.8)
    expect(uniformsDe(cena, 'chuva').uForca.value).toBeCloseTo(0, 9)
    expect((uniformsDe(cena, 'serras').uCratera.value as THREE.Vector4).w).toBe(1)
    cena.descartar()
  })

  it('movimento reduzido: sem branco seco de tela cheia (a luz sobe e desce devagar), sem impact frame, sem tremor de câmera', () => {
    let pico = 0
    let anterior = estadoDoKirin(9, true)
    for (let quadro = 9 * 60 + 1; quadro <= QUADROS; quadro++) {
      const e = estadoDoKirin(quadro / 60, true)
      expect(e.branco, `branco em ${quadro / 60}`).toBeLessThanOrEqual(0.6)
      // Por quadro o véu anda no máximo 2,5%: bem abaixo do salto de luma permitido (7,65 em 255).
      expect(Math.abs(e.branco - anterior.branco)).toBeLessThanOrEqual(0.025)
      expect([e.faseDoImpacto, e.vultoNoBranco, e.cameraX, e.cameraY]).toEqual([0, 0, 0, 0])
      expect(impactoEm(quadro / 60, true)).toBe(0)
      pico = Math.max(pico, e.branco)
      anterior = e
    }
    expect(pico).toBeGreaterThan(0.3)
    const cena = criar(THREE, { reduzirMovimento: true })
    for (const t of [10.3, 10.5, 10.86, 10.92, 11.1]) {
      cena.atualizar(t)
      expect([cena.scene.getObjectByName('vivo')?.visible, cena.scene.getObjectByName('paineis')?.visible, cena.scene.getObjectByName('impacto')?.visible], `t = ${t}`).toEqual([true, false, false])
      expect([cena.camera.position.x, cena.camera.position.y]).toEqual([0, 0])
    }
    cena.descartar()
  })

  it('ramos da coluna, respingo, faíscas da cratera e destroços saem do roteiro, por semente', () => {
    expect(RAMOS_DA_COLUNA.length).toBeGreaterThanOrEqual(26)
    for (const r of RAMOS_DA_COLUNA) {
      expect(r.inicio).toBeGreaterThanOrEqual(R.mergulhoInicio)
      expect(r.inicio).toBeLessThan(11.45)
    }
    // O respingo corre para os dois lados do ponto de impacto, rente ao chão, quando a cena volta.
    const pontas = RESPINGO_DO_KIRIN.map((r) => r.pontos[r.pontos.length - 2] - PONTO_DO_IMPACTO_DO_KIRIN.x)
    expect(Math.min(...pontas)).toBeLessThan(-5)
    expect(Math.max(...pontas)).toBeGreaterThan(5)
    for (const r of RESPINGO_DO_KIRIN) {
      expect(r.inicio).toBeGreaterThanOrEqual(R.anelInicio)
      expect(r.inicio).toBeLessThan(R.ceuAbreInicio)
      for (let i = 1; i < r.pontos.length; i += 2) expect(r.pontos[i]).toBeLessThan(-0.5)
    }
    // As faíscas da cratera estalam (80 a 180 ms) juntas no começo e rareiam até parar.
    expect(FAISCAS_DA_CRATERA.length).toBeGreaterThanOrEqual(8)
    const estalos = FAISCAS_DA_CRATERA.map((f) => f.inicio)
    for (let i = 1; i < estalos.length; i++) expect(estalos[i]).toBeGreaterThan(estalos[i - 1])
    expect(estalos[0]).toBeGreaterThan(R.anelInicio)
    expect(estalos[estalos.length - 1]).toBeLessThan(R.somePretoInicio)
    expect(estalos[estalos.length - 1] - estalos[estalos.length - 2]).toBeGreaterThan(estalos[1] - estalos[0])
    for (const f of FAISCAS_DA_CRATERA) {
      expect(f.vida).toBeGreaterThanOrEqual(0.08)
      expect(f.vida).toBeLessThanOrEqual(0.18)
    }
    expect(DESTROCOS_DO_KIRIN.length).toBeGreaterThanOrEqual(30)
    expect(DESTROCOS_DO_KIRIN.every((d) => d.vy > 0 && d.cantos.length === 8)).toBe(true)
    expect(DESTROCOS_DO_KIRIN.some((d) => d.vx < 0) && DESTROCOS_DO_KIRIN.some((d) => d.vx > 0)).toBe(true)
  })
})

/**
 * Kit de som de mentira (o jsdom não tem WebAudio): os nós aceitam qualquer ligação e o kit conta o que a cena agenda
 * (fontes que começam e rampas de parâmetro). O relógio do contexto é o que o teste mandar, como no motor.
 */
function kitFalso() {
  // Taxa baixa: os grãos e o eco são calculados em JS a cada criarSom, e o teste não ouve nada.
  const TAXA = 8000
  let agora = 0
  let agendado = 0
  const conta = () => {
    agendado++
  }
  const nada = () => undefined
  const parametro = () => ({ value: 0, setValueAtTime: conta, linearRampToValueAtTime: conta, exponentialRampToValueAtTime: conta, cancelScheduledValues: nada, cancelAndHoldAtTime: nada })
  const no = () => ({
    connect: <T>(destino: T) => destino,
    start: conta,
    stop: nada,
    buffer: null as unknown,
    curve: null as unknown,
    gain: parametro(),
    frequency: parametro(),
    Q: parametro(),
    pan: parametro(),
    threshold: parametro(),
    knee: parametro(),
    ratio: parametro(),
    attack: parametro(),
    release: parametro(),
  })
  const buffer = (canais: number, tamanho: number) => {
    const dados = Array.from({ length: canais }, () => new Float32Array(tamanho))
    return { duration: tamanho / TAXA, getChannelData: (canal: number) => dados[canal] }
  }
  const ctx = {
    get currentTime() {
      return agora
    },
    sampleRate: TAXA,
    createGain: no,
    createBiquadFilter: no,
    createBufferSource: no,
    createOscillator: no,
    createStereoPanner: no,
    createConvolver: no,
    createDynamicsCompressor: no,
    createWaveShaper: no,
    createBuffer: buffer,
  }
  const ruido = buffer(1, 8) as unknown as AudioBuffer
  const kit: KitDeSom = { ctx: ctx as unknown as AudioContext, destino: no() as unknown as AudioNode, ruido: () => ruido }
  return {
    kit,
    agendado: () => agendado,
    avancar: (t: number) => {
      agora = t
    },
  }
}

describe('som da bola de raio (etapa A3; a máquina é a do som do Kirin, etapa 4a)', () => {
  const L = ROTEIRO_DO_KIRIN
  const PISTAS = PISTAS_DO_SOM_DO_KIRIN
  const PULSOS_POR_S = 60
  const quandoDe = (nome: string, pistas = PISTAS) => {
    const pista = pistas.find((p) => p.nome === nome)
    if (!pista) throw new Error(`pista ausente: ${nome}`)
    return pista.quando
  }
  type SomDoKirin = ReturnType<typeof criarSomDoKirin>
  /** Uma passada no passo do motor (60 pulsos por segundo), com o relógio do contexto andando junto a partir de `relogio`. */
  function passada(som: SomDoKirin, avancar: (t: number) => void, de = 0, relogio = 0, aCadaPulso?: (t: number) => void) {
    for (let i = Math.round(de * PULSOS_POR_S); i <= FIM_S * PULSOS_POR_S; i++) {
      const t = i / PULSOS_POR_S
      avancar(relogio + t - de)
      som.atualizar(t)
      aCadaPulso?.(t)
    }
  }

  it('a cena entrega criarSom, que devolve atualizar e reiniciar', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const { kit } = kitFalso()
    const som = cena.criarSom?.(kit)
    if (!som) throw new Error('cena sem som')
    expect(typeof som.atualizar).toBe('function')
    expect(typeof som.reiniciar).toBe('function')
    cena.descartar()
  })

  it('há uma pista para cada batida do som, nos tempos do roteiro', () => {
    const esperadas: readonly (readonly [string, number])[] = [
      ['chuva', 0],
      ['trovao-distante', L.nuvemAcende],
      ['estalido-na-nuvem-1', L.raioNaNuvem1],
      ['estalido-na-nuvem-2', L.raioNaNuvem2],
      ['ramo-na-serra', L.ramoNaSerra],
      ['bolsao', L.bolsaoInicio],
      ['ignicao', 3.5],
      ['arcos-convergindo', 3.6],
      ['zumbido', L.desenhoInicio],
      ['zumbido-de-carga', 7.0],
      ['crepitar-da-carga', 7.0],
      ['golpe-do-painel-1', 7.3],
      ['golpe-do-painel-2', 7.75],
      ['golpe-do-painel-3', 8.2],
      ['succao', 9.5],
      ['queda', 9.8],
      ['estrondo', 10.3],
      ['quadro-de-impacto-1', 10.85],
      ['quadro-de-impacto-2', 10.892],
      ['onda-de-choque', 10.958],
      ['respingo-1', 10.958],
      ['respingo-2', 11.218],
      ['ribombo', 11.0],
      ['apaga', 13.2],
    ]
    for (const [nome, quando] of esperadas) expect(quandoDe(nome), nome).toBeCloseTo(quando, 9)
    // Os tempos saem do roteiro e das listas da imagem, não de números soltos.
    expect(quandoDe('ignicao')).toBe(L.olhosAcendem)
    expect(quandoDe('arcos-convergindo')).toBe(L.desenhoInicio)
    expect(quandoDe('zumbido-de-carga')).toBe(L.rugidoInicio)
    expect(quandoDe('succao')).toBe(L.recuoInicio)
    expect(quandoDe('queda')).toBe(L.mergulhoInicio)
    // Os arcos convergindo entram atrasados até a bola ficar cheia; o zumbido e o crepitar da carga, até o recuo.
    expect(PISTAS.find((p) => p.nome === 'arcos-convergindo')?.ate).toBe(L.cresceFim)
    expect(PISTAS.find((p) => p.nome === 'zumbido-de-carga')?.ate).toBe(L.recuoInicio)
    expect(PISTAS.find((p) => p.nome === 'crepitar-da-carga')?.ate).toBe(L.recuoInicio)
    // Um pulso de som por batida da carga, no instante da batida: a borda da imagem está no pico (carga 1) ali.
    const pulsos = PISTAS.filter((p) => p.nome.startsWith('pulso-da-carga-'))
    expect(pulsos.map((p) => p.quando)).toEqual([...PULSOS_DA_CARGA])
    expect(pulsos.length).toBeGreaterThanOrEqual(5)
    for (const p of pulsos) {
      expect(p.quando, p.nome).toBeGreaterThan(L.rugidoInicio)
      expect(p.quando, p.nome).toBeLessThan(L.recuoInicio)
      expect(estadoDoKirin(p.quando, false).bola.carga, p.nome).toBeCloseTo(1, 6)
    }
    ;[L.painel1, L.painel2, L.painel3].forEach((quando, k) => expect(quandoDe(`golpe-do-painel-${k + 1}`)).toBe(quando))
    expect(quandoDe('estrondo')).toBe(L.impacto)
    expect(quandoDe('quadro-de-impacto-1')).toBe(L.brancoFim)
    expect(quandoDe('quadro-de-impacto-2')).toBeCloseTo(L.brancoFim + PAINEL_BRANCO_S, 12)
    expect(impactoEm(quandoDe('quadro-de-impacto-1'), false)).toBe(1)
    expect(impactoEm(quandoDe('quadro-de-impacto-2'), false)).toBe(2)
    expect(quandoDe('onda-de-choque')).toBe(L.anelInicio)
    // O ribombo do ramo chega depois do estalo (a serra é longe), ainda antes de o bolsão acabar de abrir.
    expect(quandoDe('ribombo-do-ramo')).toBeGreaterThan(L.ramoNaSerra + 0.15)
    expect(quandoDe('ribombo-do-ramo')).toBeLessThan(L.bolsaoInicio + 0.2)
    // Os destroços saltam com o branco ainda na tela; as pedras só se ouvem com a cena de volta.
    expect(quandoDe('destrocos')).toBeCloseTo(L.brancoFim - 0.14, 9)
    expect(PEDRAS_DO_KIRIN.length).toBeGreaterThanOrEqual(6)
    for (const p of PEDRAS_DO_KIRIN) {
      expect(p.quando).toBeGreaterThan(L.anelInicio)
      expect(p.quando).toBeLessThan(L.somePretoInicio)
      expect(Math.abs(p.pan)).toBeLessThanOrEqual(0.9)
    }
    // A segunda leva do respingo: é quando os raios dela nascem na imagem.
    const segundaLeva = RESPINGO_DO_KIRIN.filter((r) => r.inicio >= quandoDe('respingo-2') && r.inicio < quandoDe('respingo-2') + 0.3)
    expect(segundaLeva.length).toBeGreaterThanOrEqual(8)
    // Uma faísca de som por faísca da cratera, no instante dela.
    const faiscas = PISTAS.filter((p) => p.nome.startsWith('faisca-da-cratera-'))
    expect(faiscas.map((p) => p.quando)).toEqual(FAISCAS_DA_CRATERA.map((f) => f.inicio))
    expect(faiscas.length).toBeGreaterThanOrEqual(8)
    // As rajadas do rugido: a primeira sai com a boca abrindo, cada painel devolve a cena numa rajada e não há 0,5 s sem uma (sem pausa morta).
    const rajadas = PISTAS.filter((p) => p.nome.startsWith('rajada-')).map((p) => p.quando)
    expect(rajadas.length).toBeGreaterThanOrEqual(8)
    expect(rajadas[0] - L.bocaAbre).toBeLessThan(0.05)
    for (const quando of [L.painel1, L.painel2, L.painel3]) expect(rajadas.some((r) => r > quando && r - quando < PAINEL_BRANCO_S + PAINEL_NEGATIVO_S + 0.03), `rajada depois do painel de ${quando}`).toBe(true)
    for (let k = 1; k < rajadas.length; k++) expect(rajadas[k] - rajadas[k - 1]).toBeLessThan(0.5)
    expect(rajadas[rajadas.length - 1]).toBeLessThan(L.rugidoFim)
    // Nomes únicos, em ordem de tempo, e a janela de cada uma não acaba antes de ela começar.
    expect(new Set(PISTAS.map((p) => p.nome)).size).toBe(PISTAS.length)
    for (let k = 1; k < PISTAS.length; k++) expect(PISTAS[k].quando).toBeGreaterThanOrEqual(PISTAS[k - 1].quando)
    for (const p of PISTAS) expect(p.ate, p.nome).toBeGreaterThan(p.quando)
  })

  it('nenhuma pista começa antes de 0 nem depois de 13,2 s (a cena some em preto e o som apaga com ela)', () => {
    for (const reduzir of [false, true]) {
      for (const p of pistasDoSomDoKirin(reduzir)) {
        expect(p.quando, p.nome).toBeGreaterThanOrEqual(0)
        expect(p.quando, p.nome).toBeLessThanOrEqual(L.somePretoInicio)
      }
    }
    expect(PISTAS[PISTAS.length - 1].nome).toBe('apaga')
  })

  it('nenhuma pista tem nome do Kirin: o que tocava o bicho (olho, traço, fôlego, rugido, boca, mergulho) virou som da bola', () => {
    const DO_KIRIN = /kirin|olho|tra[cç]o|f[oô]lego|rugido|boca|presa|galhada|mergulho/i
    for (const reduzir of [false, true]) for (const p of pistasDoSomDoKirin(reduzir)) expect(p.nome, p.nome).not.toMatch(DO_KIRIN)
    for (const nome of ['ignicao', 'arcos-convergindo', 'zumbido-de-carga', 'crepitar-da-carga', 'succao', 'queda']) expect(PISTAS.map((p) => p.nome), nome).toContain(nome)
  })

  it('cada pista dispara uma vez por passada, no primeiro pulso depois do instante dela, e de novo depois de reiniciar', () => {
    const { kit, agendado, avancar } = kitFalso()
    const som = criarSomDoKirin(kit, false)
    const nomes = PISTAS.map((p) => p.nome)
    const disparo = new Map<string, number>()
    let tocadasAntes = 0
    let agendadoAntes = agendado()
    passada(som, avancar, 0, 0, (t) => {
      const tocadas = som.pistasTocadas()
      for (let k = tocadasAntes; k < tocadas.length; k++) disparo.set(tocadas[k], t)
      // Quem dispara agenda alguma coisa de verdade (fonte ou rampa); pulso sem pista não agenda nada.
      expect(agendado() > agendadoAntes, `pulso de ${t} s`).toBe(tocadas.length > tocadasAntes)
      tocadasAntes = tocadas.length
      agendadoAntes = agendado()
    })
    // Uma entrada por disparo: mesma lista, sem repetição.
    expect([...som.pistasTocadas()].sort()).toEqual([...nomes].sort())
    for (const p of PISTAS) {
      const atraso = (disparo.get(p.nome) ?? Infinity) - p.quando
      expect(atraso, p.nome).toBeGreaterThanOrEqual(-1e-6)
      expect(atraso, p.nome).toBeLessThan(1 / PULSOS_POR_S + 1e-6)
    }
    // O estrondo dispara no pulso do toque (quadro 618 a 60 fps), não um quadro depois.
    expect(disparo.get('estrondo')).toBe(618 / PULSOS_POR_S)
    // Insistir no fim, ou voltar no tempo sem reiniciar, não toca nada de novo.
    const primeiraPassada = agendado()
    som.atualizar(FIM_S)
    som.atualizar(5)
    expect(agendado()).toBe(primeiraPassada)
    expect(som.pistasTocadas()).toHaveLength(nomes.length)
    // Reiniciar esquece o que tocou: a passada seguinte dispara tudo outra vez, e agenda exatamente o mesmo tanto.
    som.reiniciar()
    expect(som.pistasTocadas()).toHaveLength(0)
    const antesDaSegunda = agendado()
    passada(som, avancar, 0, 20)
    expect([...som.pistasTocadas()].sort()).toEqual([...nomes].sort())
    expect(agendado() - antesDaSegunda).toBe(primeiraPassada)
  })

  it('som ligado no meio: a chuva, o zumbido, o zumbido e o crepitar da carga entram atrasados; golpe que já passou não toca', () => {
    const { kit, avancar } = kitFalso()
    const som = criarSomDoKirin(kit, false)
    // 7,86 s: no meio da carga, entre duas rajadas, depois do primeiro pulso e com o painel 2 recém-saído da tela.
    avancar(3)
    som.atualizar(7.86)
    expect([...som.pistasTocadas()].sort()).toEqual(['chuva', 'crepitar-da-carga', 'zumbido', 'zumbido-de-carga'])
    passada(som, avancar, 7.86, 3)
    const tocadas = som.pistasTocadas()
    for (const nome of ['trovao-distante', 'bolsao', 'ignicao', 'arcos-convergindo', 'pulso-da-carga-1', 'golpe-do-painel-1', 'golpe-do-painel-2', 'rajada-1']) expect(tocadas, nome).not.toContain(nome)
    for (const nome of ['golpe-do-painel-3', 'pulso-da-carga-2', 'succao', 'queda', 'estrondo', 'quadro-de-impacto-1', 'quadro-de-impacto-2', 'onda-de-choque', 'ribombo', 'apaga']) expect(tocadas, nome).toContain(nome)
    // Ligado depois de tudo, só o apagar vale: o fim é sempre silêncio.
    const tarde = criarSomDoKirin(kit, false)
    tarde.atualizar(13.9)
    expect(tarde.pistasTocadas()).toEqual(['apaga'])
  })

  it('movimento reduzido: não soa o que a imagem não mostra (painéis, impact frame, recuo); o resto fica', () => {
    const cheias = PISTAS.map((p) => p.nome)
    const reduzidas = pistasDoSomDoKirin(true).map((p) => p.nome)
    const fora = cheias.filter((nome) => !reduzidas.includes(nome))
    expect(fora.sort()).toEqual(['golpe-do-painel-1', 'golpe-do-painel-2', 'golpe-do-painel-3', 'quadro-de-impacto-1', 'quadro-de-impacto-2', 'succao'])
    expect(reduzidas.filter((nome) => !cheias.includes(nome))).toEqual([])
    // É o que a imagem faz nesse modo: sem painel, sem impact frame, sem recuo.
    for (const quando of [L.painel1, L.painel2, L.painel3]) expect([estadoDoKirin(quando + 0.05, true).branco, estadoDoKirin(quando + 0.05, true).faseDoImpacto]).toEqual([0, 0])
    expect(impactoEm(L.brancoFim, true)).toBe(0)
    expect(estadoDoKirin(L.mergulhoInicio, true).recuo).toBe(0)
    // Os tempos do que fica não mudam, e a passada reduzida também dispara cada pista uma vez.
    for (const p of pistasDoSomDoKirin(true)) expect(p.quando, p.nome).toBe(quandoDe(p.nome))
    const { kit, avancar } = kitFalso()
    const som = criarSomDoKirin(kit, true)
    passada(som, avancar)
    expect([...som.pistasTocadas()].sort()).toEqual([...reduzidas].sort())
  })

  it('o estado do som segue a imagem: chuva em fade que zera em 12,4 s, zumbido que só cresce com a bola, carga de 7 a 9,8 s, queda até o toque', () => {
    const em = (t: number, reduzir = false) => estadoDoSomDoKirin(t, reduzir)
    for (const reduzir of [false, true]) {
      for (const t of amostras(0, FIM_S)) {
        for (const [nome, valor] of Object.entries(em(t, reduzir))) {
          expect(Number.isFinite(valor), `${nome} em ${t}`).toBe(true)
          expect(valor, `${nome} em ${t}`).toBeGreaterThanOrEqual(0)
        }
      }
    }
    // Chuva: entra do zero, fica cheia, some junto com a da imagem e não volta.
    expect(em(0).chuva).toBe(0)
    expect(em(2).chuva).toBeCloseTo(1, 9)
    const parando = amostras(L.ceuAbreInicio, L.chuvaFim)
    for (let k = 1; k < parando.length; k++) expect(em(parando[k]).chuva).toBeLessThanOrEqual(em(parando[k - 1]).chuva + TOLERANCIA)
    for (const t of amostras(L.chuvaFim, FIM_S)) expect(em(t).chuva, `chuva em ${t}`).toBe(0)
    // O vento fica depois da chuva: é a noite quieta.
    expect(em(13).vento).toBeGreaterThan(0.3)
    // No recuo o som é sugado: a chuva quase some por um instante (com movimento reduzido não há recuo).
    expect(em(L.mergulhoInicio - 0.01).chuva).toBeLessThan(0.3)
    expect(em(L.mergulhoInicio - 0.01, true).chuva).toBeCloseTo(1, 9)
    expect(em(L.impacto - 0.02).chuva).toBeCloseTo(1, 9)
    // Zumbido: nada antes do traço; de 3,6 a 7,0 s sobe de volume e de altura sem recuar.
    expect(em(L.desenhoInicio).zumbido).toBe(0)
    const saida = amostras(L.desenhoInicio, L.cresceFim)
    for (let k = 1; k < saida.length; k++) {
      expect(em(saida[k]).zumbido, `zumbido em ${saida[k]}`).toBeGreaterThanOrEqual(em(saida[k - 1]).zumbido - TOLERANCIA)
      expect(em(saida[k]).altura, `altura em ${saida[k]}`).toBeGreaterThanOrEqual(em(saida[k - 1]).altura - TOLERANCIA)
    }
    expect(em(L.cresceFim).zumbido).toBeGreaterThan(5 * em(L.desenhoInicio + 0.5).zumbido)
    expect(em(L.cresceFim).altura).toBeGreaterThan(1.5)
    // No recuo ele dispara (volume e altura) e some quando o mergulho parte.
    expect(em(L.mergulhoInicio).zumbido).toBeGreaterThan(em(L.recuoInicio).zumbido * 1.5)
    expect(em(L.mergulhoInicio).altura).toBeGreaterThan(em(L.recuoInicio).altura + 0.5)
    expect(em(L.mergulhoInicio + 0.2).zumbido).toBe(0)
    // Zumbido da carga: mudo até 7,0 s e do fim do recuo em diante; entra sem degrau (nenhum salto maior que 0,15 em 10 ms).
    for (const t of [...amostras(0, L.rugidoInicio), ...amostras(L.mergulhoInicio, FIM_S)]) expect(em(t).carga, `carga em ${t}`).toBe(0)
    const naCarga = amostras(L.rugidoInicio, L.mergulhoInicio, PASSO_FINO_S)
    for (let k = 1; k < naCarga.length; k++) expect(Math.abs(em(naCarga[k]).carga - em(naCarga[k - 1]).carga), `carga em ${naCarga[k]}`).toBeLessThan(0.15)
    // Sobe de 7 a 9,5 s: o volume médio do último meio segundo passa o do primeiro, e a altura só sobe (dispara no recuo).
    const media = (de: number, ate: number) => {
      const lista = amostras(de, ate, PASSO_FINO_S)
      return lista.reduce((s, t) => s + em(t).carga, 0) / lista.length
    }
    expect(media(L.recuoInicio - 0.6, L.recuoInicio)).toBeGreaterThan(1.4 * media(L.rugidoInicio + 0.3, L.rugidoInicio + 0.9))
    const subindo = amostras(L.rugidoInicio, L.mergulhoInicio, PASSO_FINO_S)
    for (let k = 1; k < subindo.length; k++) expect(em(subindo[k]).alturaDaCarga, `altura da carga em ${subindo[k]}`).toBeGreaterThanOrEqual(em(subindo[k - 1]).alturaDaCarga - TOLERANCIA)
    expect(em(L.recuoInicio).alturaDaCarga).toBeGreaterThan(1.8 * em(L.rugidoInicio).alturaDaCarga)
    // O pulso do som bate junto com o da imagem: cada batida é um pico local do zumbido da carga, e entre duas batidas ele cai.
    for (let k = 0; k < PULSOS_DA_CARGA.length; k++) {
      const p = PULSOS_DA_CARGA[k]
      for (const d of [-0.04, -0.02, 0.02, 0.04]) expect(em(p).carga, `pulso ${k + 1} contra ${d} s`).toBeGreaterThan(em(p + d).carga)
      if (k > 0) {
        const vale = (PULSOS_DA_CARGA[k - 1] + p) / 2
        expect(em(vale).carga, `vale antes do pulso ${k + 1}`).toBeLessThan(0.8 * em(p).carga)
        // Na imagem, o vale é o mesmo instante: a borda respira para baixo ali.
        expect(estadoDoKirin(vale, false).bola.carga).toBeLessThan(0.95)
      }
    }
    // O ritmo acelera de 1,6 para 3,2 batidas por segundo: cada intervalo é menor que o anterior, o primeiro perto de
    // 1/1,6 s (a frequência já subiu um pouco nele) e o último perto de 1/3,2 s.
    const intervalos = PULSOS_DA_CARGA.slice(1).map((p, k) => p - PULSOS_DA_CARGA[k])
    for (let k = 1; k < intervalos.length; k++) expect(intervalos[k]).toBeLessThan(intervalos[k - 1])
    expect(PULSOS_DA_CARGA[0] - L.rugidoInicio).toBeGreaterThan(0.45)
    expect(PULSOS_DA_CARGA[0] - L.rugidoInicio).toBeLessThan(1 / 1.6)
    expect(intervalos[intervalos.length - 1]).toBeGreaterThan(1 / 3.2)
    expect(intervalos[intervalos.length - 1]).toBeLessThan(0.4)
    // Movimento reduzido: a imagem respira pela metade, o som também (o vale fica mais raso).
    const valeDe = (reduzir: boolean) => em((PULSOS_DA_CARGA[1] + PULSOS_DA_CARGA[2]) / 2, reduzir).carga / em(PULSOS_DA_CARGA[2], reduzir).carga
    expect(valeDe(true)).toBeGreaterThan(valeDe(false))
    // Queda: o whoosh cresce acelerando de 9,8 s até o toque e acaba nele.
    expect(em(L.mergulhoInicio).queda).toBe(0)
    const caindo = amostras(L.mergulhoInicio, L.impacto - 0.01, PASSO_FINO_S)
    for (let k = 1; k < caindo.length; k++) expect(em(caindo[k]).queda).toBeGreaterThan(em(caindo[k - 1]).queda)
    expect(em(L.mergulhoInicio + 0.25).queda).toBeLessThan(0.5 * em(L.impacto - 0.01).queda)
    expect(em(L.impacto).queda).toBe(0)
  })

  it('os arcos convergindo seguem a imagem: um por arco que chega na bola, no lado de onde ele vem, mais fortes conforme ela cresce', () => {
    expect(ARCOS_QUE_CONVERGEM.length).toBeGreaterThan(15)
    // Cada arco que chega na imagem (a borda acende) tem o seu som, na mesma hora.
    expect(ARCOS_QUE_CONVERGEM.map((a) => a.chega)).toEqual([...CHEGADAS_DOS_ARCOS])
    for (let k = 0; k < ARCOS_QUE_CONVERGEM.length; k++) {
      const a = ARCOS_QUE_CONVERGEM[k]
      expect(a.nasce).toBeGreaterThanOrEqual(L.desenhoInicio)
      expect(a.chega).toBeGreaterThan(a.nasce)
      expect(a.chega).toBeLessThan(L.cresceFim)
      expect(a.forca).toBeGreaterThan(0)
      expect(a.forca).toBeLessThanOrEqual(1)
      expect(Math.abs(a.pan)).toBeLessThanOrEqual(0.9)
      // O lado: o do ponto onde o arco nasce na imagem.
      const tronco = ARCOS_DA_BOLA.find((r) => r.inicio === a.nasce && r.inicio + r.cresce === a.chega)
      if (!tronco) throw new Error(`arco sem tronco na imagem: ${a.nasce}`)
      if (Math.abs(tronco.pontos[0]) > 0.3) expect(Math.sign(a.pan), `lado do arco de ${a.nasce}`).toBe(Math.sign(tronco.pontos[0]))
      // Cresce com o raio da bola: nunca enfraquece de um arco para o seguinte.
      if (k > 0) expect(a.forca).toBeGreaterThanOrEqual(ARCOS_QUE_CONVERGEM[k - 1].forca)
    }
    const primeiro = ARCOS_QUE_CONVERGEM[0]
    const ultimo = ARCOS_QUE_CONVERGEM[ARCOS_QUE_CONVERGEM.length - 1]
    expect(ultimo.forca).toBeGreaterThan(2 * primeiro.forca)
    expect(ultimo.forca / primeiro.forca).toBeCloseTo((0.25 + raioDaBolaEm(ultimo.chega) / RAIO_DA_BOLA_CHEIA) / (0.25 + raioDaBolaEm(primeiro.chega) / RAIO_DA_BOLA_CHEIA), 6)
  })

  it('sem acaso solto: montar e tocar o som inteiro não chama Math.random', () => {
    const espia = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('Math.random no som do Kirin')
    })
    try {
      for (const reduzir of [false, true]) {
        const { kit, avancar } = kitFalso()
        const som = criarSomDoKirin(kit, reduzir)
        passada(som, avancar)
        som.reiniciar()
      }
      expect(pistasDoSomDoKirin(false)).toEqual(PISTAS)
    } finally {
      espia.mockRestore()
    }
  })
})

describe('o que a cena entrega à GPU', () => {
  it('cumpre o contrato e tem as malhas com nome, na ordem de desenho; do Kirin não sobra nada', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    expect(cena.scene).toBeInstanceOf(THREE.Scene)
    expect(cena.camera).toBeInstanceOf(THREE.PerspectiveCamera)
    expect(typeof cena.criarSom).toBe('function')
    for (const nome of MALHAS_DA_CENA) expect(cena.scene.getObjectByName(nome), nome).toBeInstanceOf(THREE.Mesh)
    for (const nome of ['kirin', 'corpo', 'traco', 'olho', 'raios', 'raiosDoRugido', 'kirinDoPainel', 'tintaDoPainel', 'tracoDoPainel']) expect(cena.scene.getObjectByName(nome), nome).toBeUndefined()
    // Céu, relâmpagos, serras, os arcos atrás da bola, a bola, os fiapos na frente dela e a chuva por cima de tudo.
    const ordens = MALHAS_DA_CENA.map((nome) => (cena.scene.getObjectByName(nome) as THREE.Mesh).renderOrder)
    for (let i = 1; i < ordens.length; i++) expect(ordens[i], MALHAS_DA_CENA[i]).toBeGreaterThan(ordens[i - 1])
    expect(cena.atualizar(3)).toEqual({ fade: 0 })
    cena.descartar()
  })

  it('kirin.ts não carrega mais o desenho do Kirin: sem import de traco.json nem do campo do traço', async () => {
    const fonte = await lerFonteDaCena()
    expect(fonte).not.toMatch(/traco\.json/)
    expect(fonte).not.toMatch(/from '\.\/_campoDoKirin'/)
    expect(fonte).toMatch(/const FRAG_BOLA = /)
  })

  it('os uniforms da bola seguem o estado e o quadro dela cabe o halo', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const malha = cena.scene.getObjectByName('bola') as THREE.Mesh
    const arcos = cena.scene.getObjectByName('arcosDaBola') as THREE.Mesh
    for (const t of [0, 3.52, 3.7, 4.2, 5.5, 6.5, 8, 9.99, 10.3, 14]) {
      cena.atualizar(t)
      const e = estadoDoKirin(t, false)
      const u = uniformsDe(cena, 'bola')
      expect((u.uCentro.value as THREE.Vector2).toArray()).toEqual([e.bola.centro.x, e.bola.centro.y])
      expect([u.uRaio.value, u.uCarga.value, u.uPulso.value, u.uFaisca.value, u.uBrilho.value]).toEqual([e.bola.raio, e.bola.carga, e.bola.pulso, e.bola.faisca, e.brilho])
      expect(u.uTempo.value).toBe(t)
      expect(malha.visible, `t = ${t}`).toBe(e.bola.raio > 0 || e.bola.faisca > 0)
      expect(malha.scale.x / 2).toBeGreaterThanOrEqual(e.bola.raio + 1 - TOLERANCIA)
      expect([malha.position.x, malha.position.y, arcos.position.x, arcos.position.y]).toEqual([e.bola.centro.x, e.bola.centro.y, e.bola.centro.x, e.bola.centro.y])
      expect(uniformsDe(cena, 'arcosDaBola').uTempo.value).toBe(t)
    }
    cena.descartar()
  })

  it('ajustarTela abre a vista em tela estreita e descartar solta tudo', () => {
    const cena = criar(THREE, { reduzirMovimento: false })
    const largo = cena.camera.position.z
    cena.ajustarTela(9 / 16)
    expect(cena.camera.aspect).toBeCloseTo(9 / 16, 9)
    expect(cena.camera.position.z).toBeGreaterThan(largo)
    cena.atualizar(2)
    expect(cena.camera.position.z).toBeGreaterThan(largo)
    cena.ajustarTela(16 / 9)
    expect(cena.camera.position.z).toBeCloseTo(largo, 9)
    let soltos = 0
    cena.scene.traverse((objeto) => {
      const malha = objeto as THREE.Mesh
      if (!malha.isMesh) return
      malha.geometry.addEventListener('dispose', () => soltos++)
      ;(malha.material as THREE.Material).addEventListener('dispose', () => soltos++)
    })
    cena.descartar()
    // Geometria e material de cada malha (sem textura: o campo do Kirin saiu).
    expect(soltos).toBe(MALHAS_DA_CENA.length * 2)
    expect(() => cena.descartar()).not.toThrow()
  })
})

describe('tempestade e formação da bola (0 a 7 s), etapa A1', () => {
  const R = ROTEIRO_DO_KIRIN

  it('antes de 3,5 s não há bola: só céu, e o bolsão abre antes dela', () => {
    for (const reduzir of [false, true]) {
      for (const t of amostras(0, R.olhosAcendem - PASSO_S)) {
        const e = estadoDoKirin(t, reduzir)
        expect([e.bola.raio, e.bola.faisca, e.bola.carga, e.bola.pulso], `t = ${t}`).toEqual([0, 0, 0, 0])
        expect(e.veu).toBe(1)
      }
      expect(estadoDoKirin(R.olhosAcendem, reduzir).bola.raio).toBe(0)
      for (const t of amostras(0, R.bolsaoInicio)) expect(estadoDoKirin(t, reduzir).bolsao).toBe(0)
      // Quando a faísca acende o bolsão já está quase todo aberto, e depois não fecha nem encolhe.
      expect(estadoDoKirin(R.olhosAcendem, reduzir).bolsao).toBeGreaterThan(0.9)
      let anterior = estadoDoKirin(R.bolsaoInicio, reduzir)
      for (const t of amostras(R.bolsaoInicio + PASSO_S, SAIDA_FIM_S)) {
        const e = estadoDoKirin(t, reduzir)
        expect(e.bolsao, `t = ${t}`).toBeGreaterThanOrEqual(anterior.bolsao)
        expect(e.raioDoBolsao, `t = ${t}`).toBeGreaterThanOrEqual(anterior.raioDoBolsao)
        anterior = e
      }
    }
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [0, 1.4, 3, 3.49]) {
      cena.atualizar(t)
      expect([cena.scene.getObjectByName('bola')?.visible, cena.scene.getObjectByName('arcosDaBola')?.visible], `t = ${t}`).toEqual([false, false])
    }
    cena.descartar()
  })

  it('a faísca acende em 3,5 s onde ficava o olho, sozinha, e a bola nasce 0,1 s depois', () => {
    for (const reduzir of [false, true]) {
      const tempos = amostras(0, SAIDA_FIM_S, PASSO_FINO_S)
      const faisca = tempos.find((t) => estadoDoKirin(t, reduzir).bola.faisca > TOLERANCIA) ?? NaN
      const bola = tempos.find((t) => estadoDoKirin(t, reduzir).bola.raio > 0) ?? NaN
      expect(faisca).toBeGreaterThan(R.olhosAcendem - TOLERANCIA)
      expect(faisca).toBeLessThan(R.olhosAcendem + 0.02)
      expect(bola - faisca).toBeGreaterThanOrEqual(FAISCA_ANTES_DA_BOLA_S - PASSO_FINO_S - TOLERANCIA)
      // Acende em rampa (não num quadro só), estoura e some enquanto a bola cresce.
      expect(estadoDoKirin(R.olhosAcendem + QUADRO_S, reduzir).bola.faisca).toBeLessThan(estadoDoKirin(R.olhosAcendem + 0.06, reduzir).bola.faisca)
      expect(estadoDoKirin(R.desenhoInicio, reduzir).bola.faisca).toBeGreaterThan(1)
      expect(estadoDoKirin(5.5, reduzir).bola.faisca).toBe(0)
    }
    // Onde ficava o olho do Kirin: perto do meio da tela, no eixo da coluna.
    const { centro } = estadoDoKirin(R.olhosAcendem, false).bola
    expect(Math.abs(centro.x)).toBeLessThan(0.3)
    expect(centro.y).toBeCloseTo(0.7, 9)
  })

  it('o raio da bola: 0 antes de 3,5 s, cresce sem recuar e sem parar de 3,6 a 7,0 s e chega massiva', () => {
    for (const reduzir of [false, true]) {
      for (const t of amostras(0, R.olhosAcendem - PASSO_S)) expect(estadoDoKirin(t, reduzir).bola.raio).toBe(0)
      expect(estadoDoKirin(R.desenhoInicio, reduzir).bola.raio).toBe(RAIO_DA_BOLA_NASCENDO)
      expect(estadoDoKirin(R.cresceFim, reduzir).bola.raio).toBe(RAIO_DA_BOLA_CHEIA)
      let anterior = estadoDoKirin(R.desenhoInicio, reduzir)
      for (const t of amostras(R.desenhoInicio + PASSO_S, R.cresceFim)) {
        const e = estadoDoKirin(t, reduzir)
        expect(e.bola.raio, `t = ${t}`).toBeGreaterThan(anterior.bola.raio)
        if (t < R.cresceFim - 0.1) expect(e.bola.raio - anterior.bola.raio, `t = ${t}`).toBeGreaterThanOrEqual(CRESCE_MIN_POR_PASSO)
        // A carga cresce junto e o centro fica parado no eixo: é a bola que cresce, não a câmera que anda.
        expect(e.bola.carga, `t = ${t}`).toBeGreaterThan(anterior.bola.carga)
        expect(e.bola.centro).toEqual(anterior.bola.centro)
        anterior = e
      }
    }
    expect((2 * RAIO_DA_BOLA_CHEIA) / VISTA_ALTURA).toBeGreaterThanOrEqual(DIAMETRO_MIN_DA_BOLA_CHEIA)
    // Cheia, ela cabe de alto a baixo na vista padrão (o halo passa) e na largura que a câmera garante em tela estreita.
    const { centro } = estadoDoKirin(R.cresceFim, false).bola
    expect(centro.y + RAIO_DA_BOLA_CHEIA).toBeLessThan(VISTA_ALTURA / 2)
    expect(2 * RAIO_DA_BOLA_CHEIA).toBeLessThan(VISTA_LARGURA)
    expect(raioDaBolaEm(R.olhosAcendem - 0.2)).toBe(0)
  })

  it('os arcos convergem para a bola enquanto ela cresce: nascem longe, a ponta corre para dentro e cada chegada acende a borda', () => {
    const distancia = (p: readonly number[], i: number) => Math.hypot(p[2 * i], p[2 * i + 1])
    const ultimo = (p: readonly number[]) => p.length / 2 - 1
    const convergem = ARCOS_DA_BOLA.filter((a) => distancia(a.pontos, 0) > distancia(a.pontos, ultimo(a.pontos)))
    const chicotes = ARCOS_DA_BOLA.filter((a) => !convergem.includes(a))
    expect(convergem.length).toBeGreaterThanOrEqual(30)
    expect(CHEGADAS_DOS_ARCOS.length).toBeGreaterThanOrEqual(25)
    // Tronco = o arco cuja chegada está na lista; o resto dos que convergem são galhos, que saem do meio de um tronco.
    const troncos = convergem.filter((a) => CHEGADAS_DOS_ARCOS.includes(a.inicio + a.cresce))
    expect(troncos).toHaveLength(CHEGADAS_DOS_ARCOS.length)
    for (const a of convergem) {
      expect(a.inicio).toBeGreaterThanOrEqual(R.desenhoInicio)
      expect(a.inicio + a.cresce).toBeLessThanOrEqual(R.cresceFim + 0.15)
      // A ponta acaba dentro da borda (o núcleo preto tapa o fim), vindo de fora dela; o tronco nasce longe.
      const raio = raioDaBolaEm(a.inicio + a.cresce)
      expect(distancia(a.pontos, ultimo(a.pontos))).toBeLessThan(raio)
      expect(distancia(a.pontos, 0)).toBeGreaterThan(troncos.includes(a) ? raio + 0.5 : raio)
      for (const v of a.pontos) expect(Number.isFinite(v)).toBe(true)
    }
    for (let k = 1; k < CHEGADAS_DOS_ARCOS.length; k++) expect(CHEGADAS_DOS_ARCOS[k]).toBeGreaterThan(CHEGADAS_DOS_ARCOS[k - 1])
    // Ficam mais juntos e mais grossos conforme a bola cresce.
    const porSegundo = (de: number, ate: number) => CHEGADAS_DOS_ARCOS.filter((c) => c >= de && c < ate).length / (ate - de)
    expect(porSegundo(6, 7)).toBeGreaterThan(1.5 * porSegundo(3.6, 4.4))
    const maisGrosso = (de: number, ate: number) => Math.max(...convergem.filter((a) => a.inicio >= de && a.inicio < ate).map((a) => a.largura))
    expect(maisGrosso(6, 7)).toBeGreaterThan(maisGrosso(3.6, 4.4))
    // Cada chegada acende a borda: o pulso sobe com a chegada e decai depois.
    const chegada = CHEGADAS_DOS_ARCOS[3]
    expect(estadoDoKirin(chegada + 0.004, false).bola.pulso).toBeGreaterThan(estadoDoKirin(chegada - 0.004, false).bola.pulso)
    // Os chicotes: só com a bola grande, para fora da borda, e apagam antes do recuo.
    expect(chicotes.length).toBeGreaterThanOrEqual(30)
    for (const a of chicotes) {
      expect(a.inicio).toBeGreaterThanOrEqual(5.4 - TOLERANCIA)
      expect(a.inicio + a.vida).toBeLessThanOrEqual(R.recuoInicio)
      expect(distancia(a.pontos, ultimo(a.pontos))).toBeGreaterThan(raioDaBolaEm(a.inicio))
    }
    // Na cena, os arcos ficam atrás da bola (o núcleo preto tapa o pedaço que entraria nela) e só vivem de 3,6 a 9,5 s.
    const cena = criar(THREE, { reduzirMovimento: false })
    const malha = (nome: string) => cena.scene.getObjectByName(nome) as THREE.Mesh
    expect(malha('arcosDaBola').renderOrder).toBeLessThan(malha('bola').renderOrder)
    for (const [t, visivel] of [[3.59, false], [3.61, true], [8, true], [9.49, true], [9.5, false]] as const) {
      cena.atualizar(t)
      expect(malha('arcosDaBola').visible, `t = ${t}`).toBe(visivel)
    }
    cena.descartar()
  })

  it('os fiapos abrem a partir da bola e a luz dela nas nuvens cresce com ela; o céu segue a bola', () => {
    for (const reduzir of [false, true]) {
      let anterior = estadoDoKirin(R.desenhoInicio, reduzir)
      for (const t of amostras(R.desenhoInicio + PASSO_S, SAIDA_FIM_S)) {
        const e = estadoDoKirin(t, reduzir)
        expect(e.veu, `t = ${t}`).toBeLessThanOrEqual(anterior.veu)
        expect(e.rasgo, `t = ${t}`).toBeGreaterThanOrEqual(anterior.rasgo)
        expect(e.clarao, `t = ${t}`).toBeGreaterThanOrEqual(anterior.clarao - TOLERANCIA)
        anterior = e
      }
      expect(anterior.veu).toBe(0)
      // Com os fiapos abertos o rasgo passa da bola.
      expect(anterior.rasgo * VISTA_ALTURA).toBeGreaterThan(RAIO_DA_BOLA_CHEIA)
    }
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [3.55, 4, 4.6, 6.5]) {
      cena.atualizar(t)
      const e = estadoDoKirin(t, false)
      const fundo = uniformsDe(cena, 'fundo')
      expect(fundo.uClarao.value).toBe(e.clarao)
      expect(uniformsDe(cena, 'serras').uClarao).toBe(fundo.uClarao)
      expect(uniformsDe(cena, 'veu').uLuzes).toBe(fundo.uLuzes)
      const luz = fundo.uKirin.value as THREE.Vector3
      expect([luz.x, luz.y]).toEqual([e.bola.centro.x, e.bola.centro.y])
      expect(luz.z).toBeGreaterThan(e.bola.raio)
      const bolsao = fundo.uBolsao.value as THREE.Vector4
      expect([bolsao.x, bolsao.y]).toEqual([e.bola.centro.x, e.bola.centro.y])
      expect(bolsao.z).toBeCloseTo(e.raioDoBolsao * VISTA_ALTURA, 9)
      expect(bolsao.w).toBe(e.bolsao)
      const rasgo = uniformsDe(cena, 'veu').uRasgo.value as THREE.Vector4
      expect([rasgo.x, rasgo.y, rasgo.w]).toEqual([e.bola.centro.x, e.bola.centro.y, e.veu])
      const faiscas = cena.scene.getObjectByName('faiscasDoBolsao') as THREE.Mesh
      expect(faiscas.scale.x).toBeCloseTo(bolsao.z, 9)
      expect(uniformsDe(cena, 'faiscasDoBolsao').uEscala.value).toBe(faiscas.scale.x)
    }
    cena.descartar()
  })

  it('a tempestade segue o roteiro: a nuvem acende por dentro antes de qualquer raio, dois raios na nuvem, o ramo na serra', () => {
    const luz = (t: number) => estadoDoKirin(t, false)
    // 0,6 s: só a nuvem acesa por dentro, nenhum raio ainda.
    for (const t of amostras(0, R.nuvemAcende)) expect(luz(t).nuvemAcesa).toBeLessThan(TOLERANCIA)
    expect(luz(R.nuvemAcende + 0.16).nuvemAcesa).toBeGreaterThan(0.5)
    for (const t of amostras(0, R.raioNaNuvem1)) expect(luz(t).relampago1 + luz(t).relampago2 + luz(t).relampagoDaSerra).toBeLessThan(TOLERANCIA)
    expect(Math.min(...RELAMPAGOS_DO_CEU.map((r) => r.inicio))).toBe(R.raioNaNuvem1)
    // Cada raio acende no instante dele.
    expect(luz(R.raioNaNuvem1 + 0.06).relampago1).toBeGreaterThan(0.9)
    expect(luz(R.raioNaNuvem2 + 0.06).relampago2).toBeGreaterThan(0.9)
    expect(luz(R.raioNaNuvem2 - 0.01).relampago2).toBe(0)
    expect(luz(R.ramoNaSerra + 0.06).relampagoDaSerra).toBeGreaterThan(0.9)
    expect(luz(R.ramoNaSerra - 0.01).relampagoDaSerra).toBe(0)
    // Os caminhos: troncos finos e deitados dentro da nuvem; os galhos nascem depois ("depois ramificam").
    for (const quando of [R.raioNaNuvem1, R.raioNaNuvem2]) {
      const tronco = RELAMPAGOS_DO_CEU.find((r) => r.inicio === quando)
      expect(tronco).toBeDefined()
      const p = tronco?.pontos ?? []
      const largura = Math.abs(p[p.length - 2] - p[0])
      const altura = Math.abs(p[p.length - 1] - p[1])
      expect(largura).toBeGreaterThan(4 * altura)
      const ys = p.filter((_, i) => i % 2 === 1)
      expect(Math.min(...ys)).toBeGreaterThan(1)
      expect(RELAMPAGOS_DO_CEU.filter((r) => r.inicio > quando + 0.05 && r.inicio < quando + 0.3).length).toBeGreaterThanOrEqual(3)
    }
    // O ramo da serra desce da nuvem até abaixo da linha das cristas (a serra cobre o pé) e a luz dele mora ali.
    const ramo = RELAMPAGOS_DO_CEU.find((r) => r.inicio === R.ramoNaSerra)
    const pontos = ramo?.pontos ?? []
    expect(pontos[1]).toBeGreaterThan(2)
    expect(pontos[pontos.length - 1]).toBeLessThan(-3.6)
    expect(pontos[pontos.length - 2]).toBe(LUZES_DO_CEU[3].x)
    expect(LUZES_DO_CEU).toHaveLength(4)
    // Todo relâmpago da tempestade já apagou quando o olho acende, e todo caminho é finito.
    for (const r of RELAMPAGOS_DO_CEU) {
      expect(r.inicio + r.vida).toBeLessThan(R.olhosAcendem)
      expect(r.vida).toBeGreaterThan(0)
      expect(r.pontos.length).toBeGreaterThanOrEqual(4)
      for (const v of r.pontos) expect(Number.isFinite(v)).toBe(true)
    }
    // As faíscas da beira do bolsão nascem com ele e vivem pouco.
    expect(FAISCAS_DO_BOLSAO.length).toBeGreaterThan(30)
    for (const f of FAISCAS_DO_BOLSAO) {
      expect(f.inicio).toBeGreaterThanOrEqual(R.bolsaoInicio - 0.05)
      expect(f.inicio).toBeLessThan(R.cresceFim)
      expect(f.vida).toBeLessThanOrEqual(0.26 + TOLERANCIA)
    }
    // Na cena, as luzes vão para o shader na ordem de LUZES_DO_CEU.
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [0.76, 1.46, 2.16, 2.66]) {
      cena.atualizar(t)
      const e = luz(t)
      const luzes = uniformsDe(cena, 'fundo').uLuzes.value as THREE.Vector4[]
      expect(luzes.map((l) => l.w)).toEqual([e.nuvemAcesa, e.relampago1, e.relampago2, e.relampagoDaSerra])
      luzes.forEach((l, i) => expect([l.x, l.y, l.z]).toEqual([LUZES_DO_CEU[i].x, LUZES_DO_CEU[i].y, LUZES_DO_CEU[i].raio]))
      expect(uniformsDe(cena, 'relampagos').uTempo.value).toBe(t)
    }
    cena.descartar()
  })

  it('relâmpago de céu é luz em rampa: nenhuma luz salta de um quadro para o outro a 60 fps', () => {
    for (const reduzir of [false, true]) {
      const limite = reduzir ? SUBIDA_MAX_REDUZIDA : SUBIDA_MAX_POR_QUADRO
      let anterior = estadoDoKirin(0, reduzir)
      let pico = 0
      for (const t of amostras(QUADRO_S, SAIDA_FIM_S, QUADRO_S)) {
        const e = estadoDoKirin(t, reduzir)
        for (const nome of ['nuvemAcesa', 'relampago1', 'relampago2', 'relampagoDaSerra'] as const) {
          expect(e[nome], `${nome} em ${t}`).toBeGreaterThanOrEqual(0)
          expect(e[nome], `${nome} em ${t}`).toBeLessThanOrEqual(1)
          expect(Math.abs(e[nome] - anterior[nome]), `${nome} em ${t}`).toBeLessThanOrEqual(limite)
          pico = Math.max(pico, e[nome])
        }
        // O bolsão, a luz da bola e a bola também entram em rampa, nunca num quadro só.
        expect(Math.abs(e.bolsao - anterior.bolsao), `bolsão em ${t}`).toBeLessThanOrEqual(0.2)
        expect(Math.abs(e.clarao - anterior.clarao), `luz da bola em ${t}`).toBeLessThanOrEqual(0.12)
        expect(Math.abs(e.bola.raio - anterior.bola.raio), `raio em ${t}`).toBeLessThanOrEqual(0.05)
        expect(Math.abs(e.bola.faisca - anterior.bola.faisca), `faísca em ${t}`).toBeLessThanOrEqual(0.85)
        anterior = e
      }
      if (reduzir) expect(pico).toBeLessThanOrEqual(LUZ_MAX_REDUZIDA)
      else expect(pico).toBeGreaterThan(0.9)
    }
  })

  it('janelas de clarão: pelo menos 0,34 s entre elas, no máximo 3 por segundo, nenhuma de 0 a 7 s', () => {
    expect(errosDasJanelas(JANELAS_DE_CLARAO_DO_KIRIN)).toEqual([])
    // Tempestade e saída não têm clarão de tela cheia: o relâmpago de céu é local e suave.
    expect(JANELAS_DE_CLARAO_DO_KIRIN.filter((j) => j.inicio < SAIDA_FIM_S)).toEqual([])
    // O conferidor pega o que a regra proíbe (para a etapa 3 não passar em branco).
    expect(errosDasJanelas([{ inicio: 7.3, fim: 7.4 }, { inicio: 7.75, fim: 7.85 }, { inicio: 8.2, fim: 8.3 }])).toEqual([])
    expect(errosDasJanelas([{ inicio: 7.3, fim: 7.4 }, { inicio: 7.5, fim: 7.6 }])).not.toEqual([])
    expect(errosDasJanelas([{ inicio: 7, fim: 7.05 }, { inicio: 7.34, fim: 7.4 }, { inicio: 7.68, fim: 7.7 }, { inicio: 7.99, fim: 8.05 }])).not.toEqual([])
    expect(errosDasJanelas([{ inicio: 7.3, fim: 7.3 }])).not.toEqual([])
  })

  it('movimento reduzido: sem tremor de câmera, relâmpagos suaves e raios que não estalam', () => {
    let tremeu = 0
    for (const t of amostras(0, FIM_S)) {
      const calmo = estadoDoKirin(t, true)
      const normal = estadoDoKirin(t, false)
      expect([calmo.cameraX, calmo.cameraY], `t = ${t}`).toEqual([0, 0])
      // O teto de 1% é do ronco da formação e do zunido da carga; o tranco do impacto (10,96 s) é mais forte e tem o teste dele.
      if (t <= R.recuoInicio) tremeu = Math.max(tremeu, Math.abs(normal.cameraX), Math.abs(normal.cameraY))
      for (const nome of ['nuvemAcesa', 'relampago1', 'relampago2', 'relampagoDaSerra'] as const) expect(calmo[nome]).toBeLessThanOrEqual(LUZ_MAX_REDUZIDA)
      // O que é da cena fica: a bola nasce e cresce e o bolsão abre do mesmo jeito.
      if (t <= SAIDA_FIM_S) expect([calmo.bola.raio, calmo.bola.faisca, calmo.bola.centro, calmo.bolsao]).toEqual([normal.bola.raio, normal.bola.faisca, normal.bola.centro, normal.bolsao])
    }
    // Sem o movimento reduzido a câmera ronca de leve enquanto ele chega (menos de 1% da altura da vista).
    expect(tremeu).toBeGreaterThan(0.01)
    expect(tremeu).toBeLessThan(VISTA_ALTURA * 0.01)
    const cena = criar(THREE, { reduzirMovimento: true })
    for (const t of [1.46, 2.66, 6.2]) {
      cena.atualizar(t)
      expect([cena.camera.position.x, cena.camera.position.y]).toEqual([0, 0])
    }
    for (const nome of ['relampagos', 'faiscasDoBolsao', 'arcosDaBola']) {
      expect(uniformsDe(cena, nome).uTremula.value).toBe(0)
      expect(uniformsDe(cena, nome).uForca.value).toBeLessThan(1)
    }
    cena.descartar()
    const normal = criar(THREE, { reduzirMovimento: false })
    normal.atualizar(6.2)
    expect(Math.hypot(normal.camera.position.x, normal.camera.position.y)).toBeGreaterThan(0)
    expect(uniformsDe(normal, 'relampagos').uTremula.value).toBe(1)
    normal.descartar()
  })
})

describe('carga máxima, painéis e queda (7,0 a 10,3 s), etapa A2', () => {
  const R = ROTEIRO_DO_KIRIN
  /** O gráfico do movimento: o estado puro a cada 0,1 s, sem renderizar. */
  const PASSO_DO_GRAFICO_S = 0.1
  const grafico = (de: number, ate: number, reduzir = false) => amostras(de, ate, PASSO_DO_GRAFICO_S).map((t) => ({ t, e: estadoDoKirin(t, reduzir) }))
  /** Distância (mundo) de um ponto ao eixo da coluna, a reta inclinada que passa pelo ponto de impacto. */
  const foraDoEixo = (c: { x: number; y: number }) => {
    const a = (INCLINACAO_DA_COLUNA_GRAUS * Math.PI) / 180
    return Math.abs((c.x - PONTO_DO_IMPACTO_DO_KIRIN.x) * Math.cos(a) + (c.y - PONTO_DO_IMPACTO_DO_KIRIN.y) * Math.sin(a))
  }
  const visivelEm = (cena: Cena, nome: string) => cena.scene.getObjectByName(nome)?.visible

  it('carga máxima: a carga oscila de 7,0 a 9,5 s com pelo menos 3 picos, a bola respira em volta do cheio sem sair do lugar e nada para', () => {
    const pontos = grafico(R.rugidoInicio, R.recuoInicio)
    let picos = 0
    for (let i = 1; i + 1 < pontos.length; i++) {
      const [a, b, c] = [pontos[i - 1].e.bola.carga, pontos[i].e.bola.carga, pontos[i + 1].e.bola.carga]
      if (b > a && b > c) picos++
    }
    expect(picos).toBeGreaterThanOrEqual(3)
    const centro = estadoDoKirin(R.rugidoInicio, false).bola.centro
    let menor = Infinity
    let maior = 0
    for (const { t, e } of pontos) {
      expect(e.bola.centro, `t = ${t}`).toEqual(centro)
      expect(e.bola.carga).toBeGreaterThanOrEqual(0.7)
      expect(e.bola.raio).toBeGreaterThanOrEqual(RAIO_DA_BOLA_CHEIA * 0.94)
      expect(e.bola.raio).toBeLessThanOrEqual(RAIO_DA_BOLA_CHEIA * 1.08)
      menor = Math.min(menor, e.bola.carga)
      maior = Math.max(maior, e.bola.carga)
    }
    expect(maior - menor).toBeGreaterThan(0.12)
    // Sem pausa morta: de uma amostra para a outra o raio ou a carga sempre andam.
    for (let i = 1; i < pontos.length; i++) {
      const anda = Math.abs(pontos[i].e.bola.raio - pontos[i - 1].e.bola.raio) + Math.abs(pontos[i].e.bola.carga - pontos[i - 1].e.bola.carga)
      expect(anda, `de ${pontos[i - 1].t} a ${pontos[i].t}`).toBeGreaterThan(0.005)
    }
    // Emenda em 7,0 s sem salto: um quadro antes e um depois quase iguais.
    const antes = estadoDoKirin(R.rugidoInicio - QUADRO_S, false)
    const depois = estadoDoKirin(R.rugidoInicio + QUADRO_S, false)
    expect(Math.abs(depois.bola.raio - antes.bola.raio)).toBeLessThan(0.03)
    expect(Math.abs(depois.bola.carga - antes.bola.carga)).toBeLessThan(0.05)
    // Os filamentos ficam mais vivos na carga (e não antes de 7,0 s); movimento reduzido: a bola não respira.
    expect(estadoDoKirin(6.9, false).fervura).toBe(0)
    expect(estadoDoKirin(8.5, false).fervura).toBeGreaterThan(0.8)
    const calma = grafico(R.rugidoInicio + 0.5, R.recuoInicio, true).map(({ e }) => e.bola.raio)
    for (let i = 1; i < calma.length; i++) expect(calma[i]).toBeGreaterThanOrEqual(calma[i - 1] - TOLERANCIA)
  })

  it('crepita: arcos curtos na superfície e arcos que descem até as serras e acendem a crista onde tocam', () => {
    expect(ARCOS_NA_SUPERFICIE.length).toBeGreaterThanOrEqual(20)
    for (const a of ARCOS_NA_SUPERFICIE) {
      expect(a.inicio).toBeGreaterThanOrEqual(R.rugidoInicio)
      expect(a.inicio + a.vida).toBeLessThanOrEqual(R.recuoInicio + TOLERANCIA)
      for (let i = 0; i < a.pontos.length; i += 2) {
        const r = Math.hypot(a.pontos[i], a.pontos[i + 1]) / RAIO_DA_BOLA_CHEIA
        expect(r).toBeGreaterThan(0.75)
        expect(r).toBeLessThan(1.25)
      }
    }
    expect(ARCOS_ATE_A_SERRA.length).toBeGreaterThanOrEqual(4)
    const centro = estadoDoKirin(8, false).bola.centro
    const lados = new Set<number>()
    for (const a of ARCOS_ATE_A_SERRA) {
      expect(a.inicio).toBeGreaterThanOrEqual(R.rugidoInicio)
      expect(a.inicio).toBeLessThan(R.recuoInicio)
      // Nasce dentro da bola (o núcleo tapa o começo) e acaba atrás da crista (a serra tapa o pé).
      expect(Math.hypot(a.pontos[0] - centro.x, a.pontos[1] - centro.y)).toBeLessThan(RAIO_DA_BOLA_CHEIA * 0.95)
      expect(a.pontos[a.pontos.length - 1]).toBeLessThan(-3.9)
      lados.add(Math.sign(a.pontos[a.pontos.length - 2] - centro.x))
    }
    expect(lados.size).toBe(2)
    // A crista acende onde o arco toca, em rampa (a luma média não salta).
    let anterior = estadoDoKirin(R.rugidoInicio, false)
    let acesoEm = -1
    for (let quadro = Math.round(R.rugidoInicio * 60) + 1; quadro <= Math.round(R.mergulhoInicio * 60); quadro++) {
      const e = estadoDoKirin(quadro / 60, false)
      expect(e.toqueA - anterior.toqueA, `toque A em ${quadro / 60}`).toBeLessThanOrEqual(SUBIDA_MAX_POR_QUADRO)
      expect(e.toqueB - anterior.toqueB, `toque B em ${quadro / 60}`).toBeLessThanOrEqual(SUBIDA_MAX_POR_QUADRO)
      if (acesoEm < 0 && e.toqueA > 0.5 && e.painel < 0) acesoEm = quadro / 60
      anterior = e
    }
    expect(acesoEm).toBeGreaterThan(0)
    for (const t of amostras(0, R.rugidoInicio)) expect([estadoDoKirin(t, false).toqueA, estadoDoKirin(t, false).toqueB]).toEqual([0, 0])
    const cena = criar(THREE, { reduzirMovimento: false })
    cena.atualizar(acesoEm)
    const e = estadoDoKirin(acesoEm, false)
    const toques = uniformsDe(cena, 'serras').uToque.value as THREE.Vector4[]
    expect([toques[0].x, toques[0].w, toques[1].x, toques[1].w]).toEqual([e.toqueAX, e.toqueA, e.toqueBX, e.toqueB])
    expect(uniformsDe(cena, 'serrasDoImpacto').uToque).toBe(uniformsDe(cena, 'serras').uToque)
    expect([visivelEm(cena, 'arcosNaSerra'), visivelEm(cena, 'crepitar')]).toEqual([true, true])
    const crepitar = cena.scene.getObjectByName('crepitar') as THREE.Mesh
    expect([crepitar.position.x, crepitar.position.y]).toEqual([e.bola.centro.x, e.bola.centro.y])
    expect(uniformsDe(cena, 'bola').uFervura.value).toBe(e.fervura)
    cena.atualizar(10)
    expect([visivelEm(cena, 'arcosNaSerra'), visivelEm(cena, 'crepitar')]).toEqual([false, false])
    cena.descartar()
  })

  it('recuo sem patamar (9,5 a 9,8 s): a bola compacta, sobe e treme, e o raio nunca para', () => {
    const h = 1 / 240
    for (const t of amostras(R.recuoInicio, R.mergulhoInicio, PASSO_S)) {
      const velocidade = (estadoDoKirin(t + h, false).bola.raio - estadoDoKirin(t - h, false).bola.raio) / (2 * h)
      expect(Math.abs(velocidade), `d raio/dt em ${t}`).toBeGreaterThan(0.3)
    }
    // Compacta sempre: de quadro em quadro o raio só diminui.
    for (let quadro = Math.round(R.recuoInicio * 60) + 1; quadro <= Math.round(R.impacto * 60) - 1; quadro++) {
      expect(estadoDoKirin(quadro / 60, false).bola.raio, `raio em ${quadro / 60}`).toBeLessThan(estadoDoKirin((quadro - 1) / 60, false).bola.raio)
    }
    // Treme sem parar: o centro sai do eixo por degrau no recuo; nas pontas está nele (a queda parte do eixo).
    const tremidos = amostras(R.recuoInicio + 0.05, R.mergulhoInicio - 0.02, QUADRO_S).filter((t) => foraDoEixo(estadoDoKirin(t, false).bola.centro) > 0.01)
    expect(tremidos.length).toBeGreaterThan(amostras(R.recuoInicio + 0.05, R.mergulhoInicio - 0.02, QUADRO_S).length / 2)
    for (const t of [R.recuoInicio, R.mergulhoInicio]) expect(foraDoEixo(estadoDoKirin(t, false).bola.centro)).toBeLessThan(1e-9)
    for (const t of amostras(R.recuoInicio, R.mergulhoInicio, QUADRO_S)) expect(foraDoEixo(estadoDoKirin(t, true).bola.centro)).toBeLessThan(1e-9)
    // A carga emenda no recuo sem salto.
    expect(Math.abs(estadoDoKirin(R.recuoInicio + QUADRO_S, false).bola.carga - estadoDoKirin(R.recuoInicio - QUADRO_S, false).bola.carga)).toBeLessThan(0.1)
  })

  it('queda real (9,8 a 10,3 s): o centro só desce, cada vez mais rápido, com rastro e speed lines, e o impacto nasce onde ela toca', () => {
    const pontos = grafico(R.mergulhoInicio, R.impacto)
    for (let i = 2; i < pontos.length; i++) {
      const desceu = pontos[i - 1].e.bola.centro.y - pontos[i].e.bola.centro.y
      const antes = pontos[i - 2].e.bola.centro.y - pontos[i - 1].e.bola.centro.y
      expect(desceu, `queda em ${pontos[i].t}`).toBeGreaterThan(antes)
      expect(antes).toBeGreaterThan(0)
    }
    let riscos = 0
    let estica = 0
    for (let quadro = Math.round(R.mergulhoInicio * 60) + 1; quadro < Math.round(R.impacto * 60); quadro++) {
      const e = estadoDoKirin(quadro / 60, false)
      expect(e.riscos, `riscos em ${quadro / 60}`).toBeGreaterThan(0)
      expect(e.riscos).toBeGreaterThanOrEqual(riscos)
      expect(e.estica).toBeGreaterThan(estica)
      expect(e.coluna).toBeGreaterThan(0)
      riscos = e.riscos
      estica = e.estica
    }
    for (const t of [R.mergulhoInicio - 0.1, R.impacto, 11]) expect([estadoDoKirin(t, false).riscos, estadoDoKirin(t, false).estica], `t = ${t}`).toEqual([0, 0])
    // Toque em 10,3 s ± 1 quadro, a poucos passos do ponto de impacto (onde nascem anel, cratera e branco).
    const quadros = Array.from({ length: FIM_S * 60 + 1 }, (_, k) => k / 60)
    const toque = quadros.find((t) => estadoDoKirin(t, false).bola.centro.y <= PONTO_DO_IMPACTO_DO_KIRIN.y + TOLERANCIA) ?? NaN
    expect(Math.abs(toque - R.impacto)).toBeLessThanOrEqual(QUADRO_S + TOLERANCIA)
    const ultimo = estadoDoKirin(R.impacto - QUADRO_S, false).bola.centro
    expect(Math.hypot(ultimo.x - PONTO_DO_IMPACTO_DO_KIRIN.x, ultimo.y - PONTO_DO_IMPACTO_DO_KIRIN.y)).toBeLessThan(0.6)
    // O céu e a luz seguem a bola no recuo e na queda.
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const t of [9.6, 9.75, 9.85, 10.0, 10.2]) {
      cena.atualizar(t)
      const e = estadoDoKirin(t, false)
      const { x, y } = e.bola.centro
      const bolsao = uniformsDe(cena, 'fundo').uBolsao.value as THREE.Vector4
      const rasgo = uniformsDe(cena, 'veu').uRasgo.value as THREE.Vector4
      const luz = uniformsDe(cena, 'fundo').uKirin.value as THREE.Vector3
      expect([bolsao.x, bolsao.y, rasgo.x, rasgo.y, luz.x], `t = ${t}`).toEqual([x, y, x, y, x])
      expect(luz.y).toBeCloseTo(y + 0.5 * e.mergulho, 9)
      expect(uniformsDe(cena, 'fundo').uClarao.value).toBe(e.clarao)
      expect((uniformsDe(cena, 'bola').uEstica.value as THREE.Vector3).z).toBe(e.estica)
      expect(visivelEm(cena, 'riscosDaQueda')).toBe(e.riscos > 0)
      expect((uniformsDe(cena, 'riscosDaQueda').uCentro.value as THREE.Vector2).toArray()).toEqual([x, y])
    }
    expect((uniformsDe(cena, 'anel').uCentro.value as THREE.Vector2).toArray()).toEqual([PONTO_DO_IMPACTO_DO_KIRIN.x, PONTO_DO_IMPACTO_DO_KIRIN.y])
    cena.descartar()
  })

  it('painéis de mangá em 7,3, 7,75 e 8,2 s: um close de cada (núcleo, serra, bola vista de baixo), só dentro das janelas declaradas', () => {
    expect(PAINEIS_DA_BOLA.map((p) => p.quando)).toEqual([R.painel1, R.painel2, R.painel3])
    expect(PAINEIS_DA_BOLA.map((p) => p.parte)).toEqual(['nucleo', 'serra', 'bolaDeBaixo'])
    const fases: number[][] = [[], [], []]
    for (let quadro = 0; quadro <= FIM_S * 60; quadro++) {
      const t = quadro / 60
      const e = estadoDoKirin(t, false)
      expect(painelEm(t, false)).toEqual({ indice: e.painel, fase: e.faseDoPainel })
      if (e.faseDoPainel > 0) {
        fases[e.painel].push(e.faseDoPainel)
        expect(TODAS_AS_JANELAS.some((j) => t >= j.inicio - TOLERANCIA && t <= j.fim + TOLERANCIA), `painel em ${t}`).toBe(true)
      } else expect(e.painel).toBe(-1)
    }
    for (const f of fases) expect(f).toEqual([1, 1, 1, 2, 2, 2, 2])
    const cena = criar(THREE, { reduzirMovimento: false })
    for (const [t, qual, fase] of [[7.31, 0, 1], [7.37, 0, 2], [7.76, 1, 1], [7.82, 1, 2], [8.21, 2, 1], [8.27, 2, 2]] as const) {
      cena.atualizar(t)
      expect(['vivo', 'paineis', 'closeDoPainel', 'impacto'].map((nome) => visivelEm(cena, nome)), `t = ${t}`).toEqual([false, true, true, false])
      expect([uniformsDe(cena, 'closeDoPainel').uQual.value, uniformsDe(cena, 'closeDoPainel').uFase.value, uniformsDe(cena, 'painel').uFase.value], `t = ${t}`).toEqual([qual, fase, fase])
    }
    for (const t of [7.29, 7.42, 7.7, 8.0, 8.32]) {
      cena.atualizar(t)
      expect([visivelEm(cena, 'vivo'), visivelEm(cena, 'paineis')], `t = ${t}`).toEqual([true, false])
    }
    cena.descartar()
  })

  it('janelas de clarão: no máximo 3 por segundo e 0,34 s ou mais entre elas; movimento reduzido não tem nenhuma', () => {
    expect(janelasDeClarao(false)).toEqual(JANELAS_DE_CLARAO_DO_KIRIN)
    expect(errosDasJanelas(janelasDeClarao(false))).toEqual([])
    expect(janelasDeClarao(false)).toHaveLength(5)
    expect(janelasDeClarao(true)).toEqual([])
    let anterior = estadoDoKirin(0, true)
    for (let quadro = 1; quadro <= FIM_S * 60; quadro++) {
      const e = estadoDoKirin(quadro / 60, true)
      expect([e.painel, e.faseDoPainel, e.faseDoImpacto, e.riscos, e.estica], `t = ${quadro / 60}`).toEqual([-1, 0, 0, 0, 0])
      expect(Math.abs(e.toqueA - anterior.toqueA)).toBeLessThanOrEqual(SUBIDA_MAX_REDUZIDA)
      expect(Math.abs(e.toqueB - anterior.toqueB)).toBeLessThanOrEqual(SUBIDA_MAX_REDUZIDA)
      anterior = e
    }
    const cena = criar(THREE, { reduzirMovimento: true })
    for (const t of [7.31, 7.37, 7.76, 8.21, 8.27]) {
      cena.atualizar(t)
      expect([visivelEm(cena, 'vivo'), visivelEm(cena, 'paineis')], `t = ${t}`).toEqual([true, false])
    }
    cena.descartar()
  })
})
