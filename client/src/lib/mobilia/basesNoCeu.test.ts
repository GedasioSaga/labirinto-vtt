/**
 * AS BASES NO CÉU (30/12/2026): cada nome do pedido acha a peça, toda peça tem três versões ou mais, a cena pronta vai e volta do arquivo inteira
 * com o número 50 (e o mapa sem nada disso segue sem ele), e a água e a nuvem andam sem salto e param com "menos movimento".
 */
import { describe, expect, it } from 'vitest'
import { acharPlataformasProntas } from '../../components/ceu/plataformasProntas'
import { comABaseNoCeu } from '../../regras/ceu/cenaPronta'
import { ehPlataformaNoAr } from '../../regras/ceu/plataforma'
import { movelQueMexe } from '../../texturas/meioTermo/moveis/pecasQueMexem'
import { MATERIAIS_DA_PAREDE } from '../../texturas/paredes/catalogo'
import { urlDaAmostra, urlDoMaterial } from '../../texturas/paredes/materiais'
import type { MapData, TipoMobilia } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'
import { ROTULO_MOBILIA } from '../mobilia'
import { ficaNaLembranca } from '../nevoa/moveisLembrados'
import { claroDaTravessia, lugarDaPeca } from './animadores'
import { IDS_DAS_BASES_NO_CEU } from './doMovelDaArteNova/ids'
import { acharObjetos, grupoDoObjeto, tituloDoGrupo } from './gruposDoObjeto'
import { TIPOS_DA_CONSTRUCAO, TIPOS_DO_OBJETO } from './pecasNovas'
import { versoesDoMovel } from './versoes'

/** Os nomes do pedido: os que ganharam desenho novo e os que já existiam. */
const NA_BUSCA: readonly (readonly [string, TipoMobilia])[] = [
  ['cúpula de cobre', 'cupulaDeCobre'], ['domo', 'cupulaDeCobre'], ['prédio redondo', 'predioRedondo'], ['torre alta com sino', 'campanario'], ['campanário', 'campanario'],
  ['balão de sustentação', 'balaoDeSustentacao'], ['hélice', 'turbinaDeSustentacao'], ['turbina de sustentação', 'turbinaDeSustentacao'], ['escada em caracol', 'escadaEmCaracol'],
  ['jardim suspenso', 'jardimSuspenso'], ['cascata de água', 'cascataDoCeu'], ['cachoeira', 'cascataDoCeu'], ['nuvem solta', 'nuvemSolta'], ['pássaros longe', 'passarosLonge'],
  ['guindaste de carga', 'guindasteDeCorrente'], ['guindaste de carga', 'guindasteDeTorre'], ['antena', 'antenaGiratoria'], ['para-raios', 'paraRaios'], ['farol do céu', 'farol'],
  ['âncora de nuvem', 'ancoraDeCeu'], ['tanque de água', 'caixaDAguaElevada'], ['holofote', 'holofoteGiratorio'], ['elevador de corrente', 'elevadorDeGrade'],
  ['relógio de praça', 'posteComRelogio'], ['estátua', 'estatua'], ['bandeira comprida', 'bandeiraComprida'],
]
/** As que se desenham com a ferramenta Chão, na mesma busca, pela forma e pela cara do pedido. */
const PLATAFORMAS_NA_BUSCA: readonly (readonly [string, string])[] = [
  ['plataforma redonda', 'plataforma-redonda'], ['plataforma retangular', 'plataforma-reta'], ['plataforma em L', 'plataforma-em-l'], ['plataforma em anel', 'plataforma-em-anel'],
  ['plataforma livre', 'plataforma-livre'], ['ponte em arco', 'ponte-de-ferro'], ['passarela de grade', 'passarela-de-grade'], ['ilha de rocha', 'ilha-de-rocha'],
]
const PASSO_MS = 100
/** Quanto a peça ainda pode aparecer no recomeço da travessia, com um quadro a cada 0,1 s: o fio de água dá a volta em um segundo. */
const QUASE_SUMIDA = 0.35

const doArquivo = (texto: string): { versaoDoFormato?: number } => JSON.parse(texto)

describe('as bases no céu (30/12/2026)', () => {
  it('todo nome do pedido acha a peça, com três versões ou mais, e as paredes novas têm imagem', () => {
    // O farol, a estátua e o relógio de praça moram na ferramenta Construção, com a mesma busca.
    const itens = [...TIPOS_DO_OBJETO, ...TIPOS_DA_CONSTRUCAO].map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: tituloDoGrupo(grupoDoObjeto(tipo)) }))
    for (const [nome, tipo] of NA_BUSCA) expect.soft(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
    for (const [nome, id] of PLATAFORMAS_NA_BUSCA) expect.soft(acharPlataformasProntas(nome).map((p) => p.id), nome).toEqual([id])
    for (const tipo of IDS_DAS_BASES_NO_CEU) expect.soft(versoesDoMovel(tipo)?.opcoes.length ?? 0, tipo).toBeGreaterThanOrEqual(3)
    // As que vieram depois entram no fim da lista: a da base de transmissão, as duas do vulcão, as cinco do dieselpunk e as três da Marinha.
    const paredes = MATERIAIS_DA_PAREDE.slice(-18, -16).map(({ id }) => id)
    expect(paredes).toEqual(['ferro-com-vitral-ambar', 'parapeito-de-latao'])
    for (const id of paredes) expect([urlDoMaterial(id), urlDaAmostra(id)].every((url) => typeof url === 'string' && url.length > 0), id).toBe(true)
  })

  it('a cena pronta entra por cima, vai e volta do arquivo inteira com o número 50, e o mapa sem ela não o ganha', () => {
    let n = 0
    const vazio = createEmptyMap('m', 'Céu', 30, 20, 64)
    const antes: MapData = { ...vazio, offFloor: 'free', floor: [{ id: 'de-antes', op: 'add', modifiers: {}, shape: { kind: 'rect', cx: 300, cy: 300, w: 200, h: 200 } }] }
    const { map, avisos } = comABaseNoCeu(antes, 0, 'noite', () => `n${(n += 1)}`)
    expect(avisos).toEqual([])
    expect([map.floor[0], map.periodoFixo, map.ladoDeFora?.paisagem]).toEqual([antes.floor[0], 'noite', 'nuvens'])
    expect(map.floor.filter(ehPlataformaNoAr).length).toBeGreaterThanOrEqual(12)
    // Nada em fila nem repetido como enchimento: nenhum par da mesma peça na mesma linha ou coluna.
    const cascatas = map.props.filter((p) => p.mobilia === 'cascataDoCeu')
    expect(new Set(cascatas.map((p) => Math.round(p.y / 64))).size).toBe(cascatas.length)

    const texto = serializeMap(map)
    expect(doArquivo(texto).versaoDoFormato).toBe(50)
    const volta = deserializeMap(texto)
    expect(volta.floor).toEqual(map.floor)
    expect(volta.props.map(({ mobilia, mobiliaVersao, x, y, width }) => ({ mobilia, mobiliaVersao, x, y, width }))).toEqual(map.props.map(({ mobilia, mobiliaVersao, x, y, width }) => ({ mobilia, mobiliaVersao, x, y, width })))
    expect(doArquivo(serializeMap(antes)).versaoDoFormato ?? 0).toBeLessThan(50)
    // Onde só se anda e se vê no Chão, quem joga veria uma plataforma de cada vez: o mestre é avisado.
    expect(comABaseNoCeu({ ...antes, offFloor: 'blocked' }, 0, 'noite', () => `n${(n += 1)}`).avisos).toEqual([expect.stringContaining('"Fora do Chão"')])
    // Com fundo e hora próprios, os da cena ficam, e o mestre é avisado.
    expect(comABaseNoCeu({ ...antes, periodoFixo: 'tarde', ladoDeFora: { paisagem: 'marAberto', altura: 'media' } }, 0, 'noite', () => `n${(n += 1)}`)).toMatchObject({ map: { periodoFixo: 'tarde', ladoDeFora: { paisagem: 'marAberto' } }, avisos: { length: 2 } })
  })

  it('a água, a nuvem e os pássaros andam sem salto à vista, medidos a cada 0,1 s, e param com "menos movimento"', () => {
    for (const tipo of ['cascataDoCeu', 'nuvemSolta', 'passarosLonge'] as const) {
      const pecas = movelQueMexe(tipo, undefined)?.pecas ?? []
      expect(pecas.length, tipo).toBeGreaterThan(0)
      for (const { animacao, sentido } of pecas) {
        const quadro = (ms: number, parada = false): readonly [x: number, y: number, alfa: number] => {
          const { dx, dy } = lugarDaPeca(animacao, sentido, ms, parada)
          return [dx, dy, claroDaTravessia(animacao, ms, parada)]
        }
        /** O passo da peça que atravessa, no ritmo dela: mais que o dobro é o recomeço, e ele não pode ser visto. */
        const ritmo = animacao.animador === 'passa' ? (Math.hypot(animacao.curso?.x ?? 0, animacao.curso?.y ?? 0) * PASSO_MS) / animacao.periodoMs : 0
        let andou = 0
        for (let t = PASSO_MS; t <= 2 * animacao.periodoMs; t += PASSO_MS) {
          const [a, b] = [quadro(t - PASSO_MS), quadro(t)]
          const passo = Math.hypot(b[0] - a[0], b[1] - a[1])
          andou += passo
          if (passo > 2 * ritmo) expect(Math.min(a[2], b[2]), `${tipo} saltou à vista em ${t} ms`).toBeLessThan(QUASE_SUMIDA)
          expect(Math.abs(b[2] - a[2]), `${tipo} piscou em ${t} ms`).toBeLessThan(QUASE_SUMIDA)
        }
        if (animacao.animador === 'passa') expect(andou, tipo).toBeGreaterThan(0.3)
        expect(quadro(7300, true), `${tipo} parado`).toEqual(quadro(0, true))
      }
    }
    // Fora da vista de quem joga, o que passa no céu não fica parado na planta lembrada; a cascata é do lugar, e fica.
    const lembra = (mobilia: TipoMobilia): boolean => ficaNaLembranca({ id: 'p', x: 0, y: 0, width: 64, height: 64, src: '', linkedMapPath: null, mobilia })
    expect((['cascataDoCeu', 'nuvemSolta', 'passarosLonge'] as const).filter(lembra)).toEqual(['cascataDoCeu'])
  })
})
