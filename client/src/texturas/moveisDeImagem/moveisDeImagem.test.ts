import { describe, expect, it, vi } from 'vitest'
import { ROTULO_MOBILIA } from '../../lib/doMobilia/catalogo'
import { acharObjetos, GRUPOS_DE_OBJETO, grupoDoObjeto } from '../../lib/mobilia/gruposDoObjeto'
import { IDS_DOS_MOVEIS_DAS_SALAS } from '../../lib/mobilia/doMovelDeImagem/ids'
import { ehMovelDasSalas, MOVEIS_DAS_SALAS, SALAS_DOS_MOVEIS } from '../../lib/mobilia/doMovelDeImagem/todos'
import { MOVEIS_DE_IMAGEM, TIPOS_DE_IMAGEM, tipoDoGlifo } from '../../lib/mobilia/moveisDeImagem'
import { FICHAS_DAS_PECAS_NOVAS, TIPOS_DO_OBJETO } from '../../lib/mobilia/pecasNovas'
import { TIPOS_MOBILIA } from '../../lib/mobilia/tipos'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { planejarMovelDeImagem } from './planejar'

/*
 * O ACEITE DO LOTE 1 DA TAVERNA (20/12/2026, aprovado pelo dono): os 6 móveis de imagem do estúdio entram no
 * catálogo e na paleta do Objeto com a pegada, o lado que encosta e a imagem certa, e cada um desenha um sprite não
 * vazio do tamanho da imagem, com o pivô no meio da pegada. O mesmo vale para os 133 das 8 salas (lotes 1 e 2,
 * 20/12/2026), gerados do estúdio por `scripts/importar-moveis-de-imagem.cjs`.
 */

const DA_TAVERNA_LOTE_1 = [
  'prateleiraDeGarrafas', 'bancoDeEncosto', 'barrilNoCavalete', 'lareiraDeCoifa', 'lareiraCentral', 'mesaRedondaDeSeis',
] as const
type DaTavernaLote1 = (typeof DA_TAVERNA_LOTE_1)[number]

interface Esperado {
  readonly pegada: readonly [number, number]
  readonly casasDaImagem: readonly [number, number]
  readonly encosta: 'norte' | null
  readonly onde: 'parede' | 'chao' | 'mesa'
}

const ESPERADO: Readonly<Record<DaTavernaLote1, Esperado>> = {
  prateleiraDeGarrafas: { pegada: [3, 0.5], casasDaImagem: [3, 0.5], encosta: 'norte', onde: 'parede' },
  bancoDeEncosto: { pegada: [2, 0.5], casasDaImagem: [2, 0.5], encosta: 'norte', onde: 'parede' },
  barrilNoCavalete: { pegada: [1.2, 0.8], casasDaImagem: [1.2, 0.8], encosta: 'norte', onde: 'parede' },
  lareiraDeCoifa: { pegada: [3, 1.2], casasDaImagem: [3, 1.2], encosta: 'norte', onde: 'parede' },
  lareiraCentral: { pegada: [2, 2], casasDaImagem: [3, 3], encosta: null, onde: 'chao' },
  mesaRedondaDeSeis: { pegada: [2, 2], casasDaImagem: [2, 2], encosta: null, onde: 'mesa' },
}

/** A convenção do estúdio: 128 px por casa e 0,125 casa de margem em volta. */
const PX_DO_ESTUDIO = 128
const MARGEM_EM_CASAS = 0.125
/** Quanto a caixa desenhada pode passar da imagem na escala pedida (o filtro bilinear espalha a borda). */
const FOLGA_DO_FILTRO_PX = 3

interface Png {
  readonly w: number
  readonly h: number
  readonly px: Uint8ClampedArray
}

/** O PNG RGBA de 8 bits sem entrelaçar que o estúdio grava. Outro formato é erro. */
function lerPng(dados: Uint8Array, inflar: (d: Uint8Array) => Uint8Array): Png {
  const vista = new DataView(dados.buffer, dados.byteOffset, dados.byteLength)
  let w = 0
  let h = 0
  const partes: Uint8Array[] = []
  for (let i = 8; i < dados.length; ) {
    const tamanho = vista.getUint32(i)
    const tipo = String.fromCharCode(dados[i + 4], dados[i + 5], dados[i + 6], dados[i + 7])
    const corpo = dados.subarray(i + 8, i + 8 + tamanho)
    if (tipo === 'IHDR') {
      w = vista.getUint32(i + 8)
      h = vista.getUint32(i + 12)
      if (corpo[8] !== 8 || corpo[9] !== 6 || corpo[12] !== 0) throw new Error('o móvel não é PNG RGBA de 8 bits sem entrelaçar')
    } else if (tipo === 'IDAT') partes.push(corpo)
    i += 12 + tamanho
  }
  const junto = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let onde = 0
  for (const p of partes) {
    junto.set(p, onde)
    onde += p.length
  }
  const cru = inflar(junto)
  const linha = w * 4
  const px = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y += 1) {
    const filtro = cru[y * (linha + 1)]
    const de = y * (linha + 1) + 1
    for (let x = 0; x < linha; x += 1) {
      const a = x >= 4 ? px[y * linha + x - 4] : 0
      const b = y > 0 ? px[(y - 1) * linha + x] : 0
      const c = x >= 4 && y > 0 ? px[(y - 1) * linha + x - 4] : 0
      let previsto = 0
      if (filtro === 1) previsto = a
      else if (filtro === 2) previsto = b
      else if (filtro === 3) previsto = (a + b) >> 1
      else if (filtro === 4) {
        const pa = Math.abs(b - c)
        const pb = Math.abs(a - c)
        const pc = Math.abs(a + b - 2 * c)
        previsto = pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      px[y * linha + x] = (cru[de + x] + previsto) & 0xff
    }
  }
  return { w, h, px }
}

/** A caixa dos pixels com alfa (x0, y0, x1, y1, exclusivo), ou `null` se a imagem é toda transparente. */
function caixaDoAlfa(px: Uint8ClampedArray, w: number, h: number): [number, number, number, number] | null {
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (px[(y * w + x) * 4 + 3] < 8) continue
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1]
}

async function lerImagemDoMovel(arquivo: string): Promise<Png> {
  const fs = await vi.importActual<{ readFileSync(caminho: string): Uint8Array }>('node:fs')
  const path = await vi.importActual<{ resolve(...partes: string[]): string }>('node:path')
  const zlib = await vi.importActual<{ inflateSync(dados: Uint8Array): Uint8Array }>('node:zlib')
  return lerPng(fs.readFileSync(path.resolve('src/texturas/moveisDeImagem/imagens', arquivo)), zlib.inflateSync)
}

describe('os 6 móveis de imagem da taverna (lote 1)', () => {
  it('estão no catálogo do Objeto com a pegada, o lado que encosta, a imagem e o uso certos', () => {
    expect([...TIPOS_DE_IMAGEM].sort()).toEqual([...Object.keys(ESPERADO), ...IDS_DOS_MOVEIS_DAS_SALAS].sort())
    for (const tipo of DA_TAVERNA_LOTE_1) {
      const e = ESPERADO[tipo]
      const m = MOVEIS_DE_IMAGEM[tipo]
      expect(TIPOS_DO_OBJETO, tipo).toContain(tipo)
      expect(FICHAS_DAS_PECAS_NOVAS[tipo].tamanho, tipo).toEqual({ largura: e.pegada[0], altura: e.pegada[1] })
      expect(m.casasDaImagem, tipo).toEqual({ largura: e.casasDaImagem[0], altura: e.casasDaImagem[1] })
      expect(m.encosta, tipo).toBe(e.encosta)
      expect(m.onde, tipo).toBe(e.onde)
      expect(m.arquivo, tipo).toBe(`${tipo}.png`)
    }
    // A lareira central: a borda de pedra ocupa 2 x 2 e o anel de lajes passa dela (3 x 3 na imagem).
    expect(MOVEIS_DE_IMAGEM.lareiraCentral.casasDaImagem).toEqual({ largura: 3, altura: 3 })
    expect(usoDoObjeto('bancoDeEncosto')).toEqual({ papel: 'assento', lugares: 2, frente: ['sul'] })
    expect(usoDoObjeto('mesaRedondaDeSeis')).toEqual({ papel: 'mesa', lugares: 6, frente: ['norte', 'leste', 'sul', 'oeste'] })
  })

  it('aparecem na paleta no grupo Taverna e festa e a busca os acha', () => {
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: GRUPOS_DE_OBJETO.find((g) => g.id === grupoDoObjeto(tipo))?.titulo ?? '' }))
    for (const tipo of DA_TAVERNA_LOTE_1) expect(grupoDoObjeto(tipo), tipo).toBe('tavernaEFesta')
    const achados = (consulta: string) => acharObjetos(itens, consulta).map((item) => item.tipo)
    expect(achados('garrafa')).toContain('prateleiraDeGarrafas')
    expect(achados('lareira')).toEqual(expect.arrayContaining(['lareiraDeCoifa', 'lareiraCentral']))
    expect(achados('barril')).toContain('barrilNoCavalete')
    expect(achados('banco')).toContain('bancoDeEncosto')
    expect(achados('mesa redonda')).toContain('mesaRedondaDeSeis')
  })

  it('cada um (os 6 e os 133 das 8 salas) desenha um sprite não vazio do tamanho da imagem, com o pivô no meio da pegada', async () => {
    const PX_POR_CASA = 64
    for (const tipo of TIPOS_DE_IMAGEM) {
      const m = MOVEIS_DE_IMAGEM[tipo]
      const img = await lerImagemDoMovel(m.arquivo)
      // A imagem do estúdio: (casas da imagem + a margem dos dois lados) x 128, arredondado para px inteiro.
      expect(Math.abs(img.w - (m.casasDaImagem.largura + 2 * MARGEM_EM_CASAS) * PX_DO_ESTUDIO), tipo).toBeLessThanOrEqual(1)
      expect(Math.abs(img.h - (m.casasDaImagem.altura + 2 * MARGEM_EM_CASAS) * PX_DO_ESTUDIO), tipo).toBeLessThanOrEqual(1)
      const { largura, altura } = FICHAS_DAS_PECAS_NOVAS[tipo].tamanho
      const plano = planejarMovelDeImagem(img, tipo, { casasW: largura, casasH: altura }, PX_POR_CASA)
      if (plano === null) throw new Error(`${tipo}: sem plano`)
      const pixels = new Uint8ClampedArray(plano.W * plano.H * 4)
      const sombra = new Uint8ClampedArray(plano.W * plano.H * 4)
      for (const passo of plano.pintar(pixels, sombra)) void passo
      const noPlano = caixaDoAlfa(pixels, plano.W, plano.H)
      const naImagem = caixaDoAlfa(img.px, img.w, img.h)
      expect(noPlano, tipo).not.toBeNull()
      expect(naImagem, tipo).not.toBeNull()
      if (noPlano === null || naImagem === null) continue
      const k = PX_POR_CASA / PX_DO_ESTUDIO
      // O tamanho: a caixa desenhada é a da imagem na escala pedida, com a folga do filtro bilinear: 2 px, e 3 desde as
      // 8 salas (20/12/2026: a bancada de canto, de 0,6 casa, sai 2,5 px maior nos dois eixos; as outras 138, até 2).
      expect(Math.abs(noPlano[2] - noPlano[0] - (naImagem[2] - naImagem[0]) * k), tipo).toBeLessThanOrEqual(FOLGA_DO_FILTRO_PX)
      expect(Math.abs(noPlano[3] - noPlano[1] - (naImagem[3] - naImagem[1]) * k), tipo).toBeLessThanOrEqual(FOLGA_DO_FILTRO_PX)
      // O pivô: o meio da imagem cai no meio do móvel (cx, cy), então a caixa fica no mesmo lugar em volta dele.
      expect(Math.abs(noPlano[0] - plano.cx - (naImagem[0] - img.w / 2) * k), tipo).toBeLessThanOrEqual(2)
      expect(Math.abs(noPlano[1] - plano.cy - (naImagem[1] - img.h / 2) * k), tipo).toBeLessThanOrEqual(2)
      // A sombra do app sai à parte e não é vazia.
      expect(caixaDoAlfa(sombra, plano.W, plano.H), tipo).not.toBeNull()
    }
  })
})

/** As 8 salas e quantos de cada uma entraram (lotes 1 e 2; os 5 mais fracos ficaram fora, `CREDITOS.md`), e a Marinha (25/12/2026). */
const QUANTOS_POR_SALA: readonly (readonly [string, number])[] = [
  ['Taverna', 7], ['Sala de estar', 13], ['Quarto', 16], ['Cozinha', 16], ['Banheiro', 20], ['Loja', 26], ['Adega', 14], ['Oficina', 21],
  ['Marinha', 18], ['Cassino', 23],
]

/** Os ids dos 5 mais fracos, que o dono deixou fora ao ver as folhas (e as versões deles). */
const FICARAM_FORA = [
  'estanteDeAnforas', 'caixaRegistradora', 'caixaRegistradoraModerna', 'cavaleteDeToalha', 'piaDePedra', 'armarioAlto',
]

/** A pegada (`casas`) e a imagem (`casasDaImagem`) do `.json` do estúdio, ou `null` se o arquivo não tem as duas. */
function casasDoJson(texto: string): { casas: readonly number[]; casasDaImagem: readonly number[] } | null {
  const dado: unknown = JSON.parse(texto)
  if (typeof dado !== 'object' || dado === null || !('casas' in dado) || !('casasDaImagem' in dado)) return null
  const { casas, casasDaImagem } = dado
  if (!Array.isArray(casas) || !Array.isArray(casasDaImagem)) return null
  return { casas: casas.map(Number), casasDaImagem: casasDaImagem.map(Number) }
}

describe('os 133 móveis de imagem das 8 salas (lotes 1 e 2), os 18 da Marinha e os 23 do Cassino', () => {
  it('estão todos no catálogo do Objeto, sem colidir com outro tipo, e a pegada e a imagem batem com o .json do estúdio', async () => {
    expect(SALAS_DOS_MOVEIS.map((s) => [s.sala, s.ids.length])).toEqual(QUANTOS_POR_SALA)
    expect(IDS_DOS_MOVEIS_DAS_SALAS).toHaveLength(133 + 18 + 23)
    expect(new Set(TIPOS_MOBILIA).size).toBe(TIPOS_MOBILIA.length)
    for (const tipo of FICARAM_FORA) expect(TIPOS_MOBILIA.some((t) => t === tipo), tipo).toBe(false)
    // O nome no painel é único: a busca e o clique pelo nome acham um só.
    const rotulos = TIPOS_DO_OBJETO.map((t) => ROTULO_MOBILIA[t])
    for (const tipo of IDS_DOS_MOVEIS_DAS_SALAS) expect(rotulos.filter((r) => r === ROTULO_MOBILIA[tipo]), tipo).toHaveLength(1)
    const fs = await vi.importActual<{ existsSync(caminho: string): boolean; readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
    const path = await vi.importActual<{ join(...partes: string[]): string }>('node:path')
    const os = await vi.importActual<{ homedir(): string }>('node:os')
    const estudio = path.join(os.homedir(), 'jogos', 'texturas-labirinto', 'exportado')
    const temEstudio = fs.existsSync(estudio)
    for (const tipo of IDS_DOS_MOVEIS_DAS_SALAS) {
      const m = MOVEIS_DAS_SALAS[tipo]
      expect(TIPOS_DO_OBJETO, tipo).toContain(tipo)
      expect(FICHAS_DAS_PECAS_NOVAS[tipo].tamanho, tipo).toEqual(m.tamanho)
      expect(MOVEIS_DE_IMAGEM[tipo].casasDaImagem, tipo).toEqual(m.casasDaImagem)
      expect(MOVEIS_DE_IMAGEM[tipo].arquivo, tipo).toBe(`${tipo}.png`)
      // Fora desta máquina o estúdio não existe: a pegada fica presa pela tabela gerada.
      if (!temEstudio) continue
      const json = casasDoJson(fs.readFileSync(path.join(estudio, m.lote, `${m.estudio}.json`), 'utf8'))
      expect(json, tipo).not.toBeNull()
      expect(json?.casas, tipo).toEqual([m.tamanho.largura, m.tamanho.altura])
      expect(json?.casasDaImagem, tipo).toEqual([m.casasDaImagem.largura, m.casasDaImagem.altura])
    }
  })

  it('cada um empresta o ícone de um parente, cai num grupo do painel, e quem senta ou apoia tem o uso certo', () => {
    const grupos = new Set<string>(GRUPOS_DE_OBJETO.map((g) => g.id))
    for (const tipo of IDS_DOS_MOVEIS_DAS_SALAS) {
      const glifo = tipoDoGlifo(tipo)
      expect(glifo, tipo).not.toBe(tipo)
      expect(ehMovelDasSalas(glifo), tipo).toBe(false)
      expect(grupos.has(grupoDoObjeto(tipo)), tipo).toBe(true)
      expect(grupoDoObjeto(tipo), tipo).not.toBe('outros')
    }
    // As 5 da lanchonete foram para o grupo delas em 28/12/2026, com a cabine e a máquina de café.
    const daLanchonete: readonly string[] = ['balcaoDeSoda', 'banquetaDeSoda', 'banquetaDeSodaMadeira', 'engradados', 'fatiador']
    for (const tipo of SALAS_DOS_MOVEIS.find((s) => s.sala === 'Loja')?.ids ?? []) expect(grupoDoObjeto(tipo), tipo).toBe(daLanchonete.includes(tipo) ? 'lanchonete' : 'lojaEMercado')
    expect(usoDoObjeto('cadeiraDeBalanco')).toEqual({ papel: 'assento', lugares: 1, frente: ['sul'] })
    expect(usoDoObjeto('reservadoMedieval')).toEqual({ papel: 'mesa', lugares: 4, frente: ['leste', 'oeste'] })
    expect(usoDoObjeto('balcaoVitrine')).toEqual({ papel: 'balcao', frente: ['sul'] })
    // Quem não senta nem apoia fica sem uso, como os outros tipos.
    expect(usoDoObjeto('mala')).toBeUndefined()
  })
})
