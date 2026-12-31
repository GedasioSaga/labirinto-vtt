import { describe, expect, it } from 'vitest'
import type { Prop, TipoMobilia } from '../../types/map'
import { ehMovelDaArteNova } from '../mobilia/doMovelDaArteNova/moveis'
import { MOVEIS_DA_MARINHA } from '../mobilia/doMovelDeImagem/marinha'
import { MOVEIS_DO_CASSINO } from '../mobilia/doMovelDeImagem/cassino'
import {
  FORMAS_DO_TAPETE,
  TIPOS_MOBILIA,
  VISTAS_MOBILIA,
  aceitaCurva,
  aceitaVista,
  chamaDaFogueira,
  chamaDoMovel,
  comAparenciaDoMovel,
  contornoDaCerca,
  contornoDeLado,
  contornoDoTapete,
  cordaDaCerca,
  criarMovel,
  desenhoDoTapete,
  ehCama,
  ehMovelDeCimaDaMesa,
  ehMovelDoChao,
  ehMovelQueBarra,
  ehMovelRedondo,
  ehMovelVazado,
  emOrdemDeDesenho,
  formaDaPilhaDoMovel,
  formaDosPratos,
  fogoDoMovel,
  geometriaDaCerca,
  lerVistaDosMoveis,
  mesmaAparenciaDoMovel,
  mobiliaParaJogador,
  movelComOutraForma,
  movelComOutraVista,
  movelComOutroFogo,
  movelComOutroTipo,
  normalizarCorDeTecido,
  normalizarCorDoMovel,
  normalizarCurvaDaCerca,
  pegadaDePartidaEmCasas,
  pontosDaElipse,
  propMobiliaFromFile,
  regioesDaCama,
  temChama,
  temParteAnimada,
  tracosDoGlifo,
  varianteDoFogo,
  varianteDosPratos,
  vistaDoMovel,
  vistaDosMoveisParaJogador,
} from '../mobilia'

/**
 * CARACTERIZAÇÃO de `lib/mobilia.ts` (Fase 3 da arrumação, 11/12/2026): prende
 * o que o catálogo, o glifo, as mudanças do móvel e a leitura do arquivo
 * devolvem HOJE, tipo a tipo, antes de saírem para `lib/doMobilia/`. Cada tipo
 * vira um resumo curto (hash do JSON de tudo o que se calcula para ele), para o
 * snapshot dizer QUAL tipo mudou sem guardar milhares de traços.
 */

/** FNV-1a de 32 bits em duas sementes: digital curta e estável do JSON (o app não tem `node:crypto` nos tipos). */
function resumo(valor: unknown): string {
  const texto = JSON.stringify(valor) ?? 'undefined'
  const digital = (semente: number): string => {
    let h = semente
    for (let i = 0; i < texto.length; i++) {
      h ^= texto.charCodeAt(i)
      h = Math.imul(h, 0x01000193) >>> 0
    }
    return h.toString(16).padStart(8, '0')
  }
  return digital(0x811c9dc5) + digital(0x2c9277b5)
}

const GRADE = 64

function tudoDoTipo(tipo: TipoMobilia): unknown {
  const movel = criarMovel(tipo, { x: 100, y: 200 }, GRADE, 'm1')
  const porVista = VISTAS_MOBILIA.map((vista) => {
    const visto = movelComOutraVista(movel, vista, GRADE)
    return {
      visto,
      tracos: tracosDoGlifo(tipo, visto.width, visto.height, vista, 0, 'retangular', 0),
      tracosRedondo: tracosDoGlifo(tipo, visto.width, visto.height, vista, 90, 'redondo', 1),
      contornoDeLado: contornoDeLado(tipo, visto.width, visto.height),
      chama: chamaDoMovel(visto),
    }
  })
  return {
    movel,
    pegada: pegadaDePartidaEmCasas(tipo),
    predicados: [aceitaVista(tipo), aceitaCurva(tipo), ehMovelRedondo(tipo), ehMovelRedondo(tipo, 'lado'), ehMovelVazado(tipo), ehMovelDoChao(tipo), ehMovelQueBarra(tipo), ehMovelDeCimaDaMesa(tipo), ehCama(tipo), temChama(tipo), temParteAnimada(tipo)],
    porVista,
    tracosTortos: [tracosDoGlifo(tipo, 0, 10), tracosDoGlifo(tipo, Number.NaN, 10)],
    formas: FORMAS_DO_TAPETE.map((forma) => movelComOutraForma(movel, forma, GRADE)),
    fogo: [fogoDoMovel(movel), varianteDoFogo(movel), movelComOutroFogo(movel, 'apagado')],
    pratos: [formaDosPratos(movel), varianteDosPratos(movel)],
    pilha: formaDaPilhaDoMovel(movel),
    vista: vistaDoMovel(movel),
    curva: normalizarCurvaDaCerca(tipo, 500),
    paraOJogador: mobiliaParaJogador(movel),
    doArquivo: propMobiliaFromFile(movel),
  }
}

/** Os da arte nova (22/12/2026), os da Marinha (25/12/2026) e os do Cassino (26/12/2026) ficam de fora: a foto de cada tipo de antes prova que nada neles mudou. */
const TIPOS_DE_ANTES = TIPOS_MOBILIA.filter((tipo) => !ehMovelDaArteNova(tipo) && !(tipo in MOVEIS_DA_MARINHA) && !(tipo in MOVEIS_DO_CASSINO))

describe('caracterização: lib/mobilia.ts', () => {
  it('cada tipo: catálogo, glifo nas duas vistas, mudanças e ida e volta do arquivo', () => {
    expect(Object.fromEntries(TIPOS_DE_ANTES.map((tipo) => [tipo, resumo(tudoDoTipo(tipo))]))).toMatchSnapshot()
  })

  // São `tipos ao quadrado`: com 810 no catálogo e a máquina ocupada, passa dos 5 s do padrão.
  it('a troca de tipo de cada móvel para cada outro', { timeout: 60_000 }, () => {
    const resumos = TIPOS_DE_ANTES.map((de) => {
      const movel = movelComOutraVista(criarMovel(de, { x: 0, y: 0 }, GRADE, 'x'), 'lado', GRADE)
      return [de, resumo(TIPOS_DE_ANTES.map((para) => movelComOutroTipo(movel, para, GRADE)))]
    })
    expect(Object.fromEntries(resumos)).toMatchSnapshot()
  })

  it('cerca, fogueira, cama e tapete pelas funções de geometria', () => {
    expect({
      cerca: [0, 45, -90, 180, 400].map((volta) => [geometriaDaCerca(256, 16, volta), contornoDaCerca(256, 16, volta), geometriaDaCerca(16, 256, volta)]),
      corda: [cordaDaCerca(256, 16), cordaDaCerca(16, 256), cordaDaCerca(0, 0)],
      fogueira: [chamaDaFogueira(64, 64), chamaDaFogueira(128, 64, 'lado'), chamaDaFogueira(0, 64)],
      cama: [regioesDaCama(64, 128, true, true), regioesDaCama(128, 64, false, true), regioesDaCama(64, 128, false, false)],
      tapete: FORMAS_DO_TAPETE.flatMap((forma) => VISTAS_MOBILIA.map((vista) => [desenhoDoTapete(forma, 192, 128, vista), contornoDoTapete(forma, 192, 128, vista)])),
      elipse: pontosDaElipse(10, 20, 6),
    }).toMatchSnapshot()
  })

  it('leitura do arquivo, aparência e vista dos móveis com valores tortos', () => {
    const tortos: Prop[] = [
      { ...criarMovel('catre', { x: 0, y: 0 }, GRADE, 'c1'), mobiliaVista: 'lado', mobiliaCor: '#ABC', mobiliaCorDoTravesseiro: 'azul', mobiliaCorDoCobertor: '#112233', mobiliaCurva: 30 },
      { ...criarMovel('cerca', { x: 0, y: 0 }, GRADE, 'c2'), mobiliaCurva: 999, mobiliaForma: 'redondo', mobiliaDesenho: 'linhas' },
      { ...criarMovel('tapete', { x: 0, y: 0 }, GRADE, 'c3'), mobiliaForma: 'redondo', mobiliaVista: 'lado', mobiliaCorDaLinha: '#000000' },
      { ...criarMovel('barril', { x: 0, y: 0 }, GRADE, 'c4'), mobiliaVista: 'lado', mobiliaForma: 'redondo', mobiliaTresQuartos: true },
      { id: 'sem', src: '', x: 0, y: 0, width: 10, height: 10, linkedMapPath: null, mobiliaCor: '#fff', mobiliaCurva: 10 },
    ]
    const cama = criarMovel('catre', { x: 0, y: 0 }, GRADE, 'c9')
    expect({
      doArquivo: tortos.map(propMobiliaFromFile),
      paraOJogador: tortos.map(mobiliaParaJogador),
      aparencia: [
        comAparenciaDoMovel(cama, { preenchido: false, cor: '#FF0000', corDaLinha: null, corDoTravesseiro: '#00ff00', corDoCobertor: 'x', desenho: 'linhas' }),
        comAparenciaDoMovel(criarMovel('barril', { x: 0, y: 0 }, GRADE, 'b'), { corDoTravesseiro: '#00ff00', desenho: 'linhas' }),
        mesmaAparenciaDoMovel(cama, { ...cama }),
        mesmaAparenciaDoMovel(cama, { ...cama, mobiliaCor: '#123456' }),
      ],
      cores: [normalizarCorDoMovel('#ABC'), normalizarCorDoMovel('vermelho'), normalizarCorDeTecido('catre', '#FFF'), normalizarCorDeTecido('barril', '#fff')],
      vistaDosMoveis: [lerVistaDosMoveis('tresQuartos'), lerVistaDosMoveis('x'), vistaDosMoveisParaJogador('tresQuartos', []), vistaDosMoveisParaJogador('tresQuartos', [{ mobilia: 'barril' }])],
      ordem: emOrdemDeDesenho([{ mobilia: 'barril' }, { mobilia: 'tapete' }, { mobilia: undefined }, { mobilia: 'mesa' }]).map((prop) => prop.mobilia ?? null),
    }).toMatchSnapshot()
  })
})
