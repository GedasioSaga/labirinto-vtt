/**
 * TODA PONTE DEIXA PASSAR (decisão do mestre de 08/12/2026). A água com "Barra
 * a passagem" segura a ficha do JOGADOR, mas o trecho que vai por cima de uma
 * ponte no mesmo piso não conta: a pegada do objeto, girada com ele. Fora da
 * ponte, a água barra; quem está NA ponte não está na água (sair pelo lado
 * molha e barra); quem já está na água sai. A ponte que o recorte nunca
 * entrega a ele (secreta, escondida, camada dos jogadores escondida) não abre
 * passagem: abrir contaria que ela existe.
 *
 * Geometria (px de mundo, mapa 1000 x 1000, grade 40, cena livre, sem Chão e sem parede):
 * o lago de 440 a 560 em x e de 400 a 520 em y; a ponte deitada no meio dele,
 * de 360 a 640 em x e de 440 a 480 em y (centro em 500, 460).
 */
import { describe, expect, it } from 'vitest'
import type { Agua, MapData, Prop, RegionPoint, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove, type TokenMoveOptions } from '../moveValidation'

const GRADE = 40
const POSSE = { p1: ['heroi'] }
const PAREDE_DE_AGUA = { ok: false, reason: 'agua' }

const rect = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]
const LAGO: Agua = { id: 'lago', tipo: 'lago', pontos: rect(440, 400, 560, 520), cor: '#2f7f8f', barra: true }
const ponte = (extra: Partial<Prop> = {}): Prop => ({ id: 'ponte', src: '', x: 500, y: 460, width: 280, height: 40, linkedMapPath: null, mobilia: 'ponte', ...extra })
const heroiEm = (x: number, y: number): Token => ({ id: 'heroi', characterId: null, name: 'heroi', x, y, size: 1, image: null })

function cena(heroi: Token, props: Prop[], extra: Partial<MapData> = {}): MapData {
  // Cena livre: a água conta como Chão, e com o fora do chão bloqueado a ficha seria levada até a margem.
  return { ...createEmptyMap('m', 'M', 25, 25, GRADE), offFloor: 'free', tokens: [heroi], aguas: [LAGO], props, ...extra }
}

function andar(map: MapData, para: RegionPoint, opcoes: TokenMoveOptions = {}): ReturnType<typeof validateTokenMove> {
  return validateTokenMove(map, { playerId: 'p1', tokenId: 'heroi', x: para.x, y: para.y }, POSSE, opcoes)
}
const passa = (para: RegionPoint): { ok: true; x: number; y: number } => ({ ok: true, x: para.x, y: para.y })

describe('a ponte por cima da água que barra', () => {
  it('pela ponte passa, girada também; fora dela, ou noutro piso, a água barra', () => {
    const outroLado = { x: 700, y: 460 }
    expect(andar(cena(heroiEm(300, 460), []), outroLado), 'controle: sem ponte, barra').toEqual(PAREDE_DE_AGUA)
    expect(andar(cena(heroiEm(300, 460), [ponte()]), outroLado), 'por cima da ponte').toEqual(passa(outroLado))
    expect(andar(cena(heroiEm(300, 500), [ponte()]), { x: 700, y: 500 }), 'ao lado da ponte').toEqual(PAREDE_DE_AGUA)
    expect(andar(cena(heroiEm(300, 460), [ponte({ piso: 1 })]), outroLado), 'ponte de outro piso').toEqual(PAREDE_DE_AGUA)
    // Girada 90°: a pegada fica em pé (480 a 520 em x, 320 a 600 em y). Atravessar deitado molha.
    const emPe = ponte({ rotation: 90 })
    expect(andar(cena(heroiEm(500, 300), [emPe]), { x: 500, y: 640 }), 'ao longo da ponte girada').toEqual(passa({ x: 500, y: 640 }))
    expect(andar(cena(heroiEm(300, 460), [emPe]), outroLado), 'de través na ponte girada').toEqual(PAREDE_DE_AGUA)
    // As outras peças que são caminho por cima da água; a quebrada tem o buraco no meio e não abre.
    for (const mobilia of ['ponteSobrePilares', 'ponteDeCorrente', 'calcadaSobreAgua', 'pier', 'deckDeMadeira'] as const) {
      expect(andar(cena(heroiEm(300, 460), [ponte({ mobilia })]), outroLado), mobilia).toEqual(passa(outroLado))
    }
    expect(andar(cena(heroiEm(300, 460), [ponte({ mobilia: 'ponteDePedraQuebrada' })]), outroLado), 'quebrada').toEqual(PAREDE_DE_AGUA)
    expect(andar(cena(heroiEm(300, 460), [ponte({ mobilia: 'barril' })]), outroLado), 'barril não é ponte').toEqual(PAREDE_DE_AGUA)
  })

  it('quem está na ponte não está na água; quem está na água sai; o mestre anda livre', () => {
    // Da ponte para o lado: o trecho de 480 a 520 em y é água fora da ponte.
    expect(andar(cena(heroiEm(500, 460), [ponte()]), { x: 500, y: 600 }), 'sai da ponte pela água').toEqual(PAREDE_DE_AGUA)
    expect(andar(cena(heroiEm(500, 460), [ponte()]), { x: 700, y: 460 }), 'segue pela ponte').toEqual(passa({ x: 700, y: 460 }))
    // Na água fora da ponte (o mestre a pôs lá): sai, como sempre.
    expect(andar(cena(heroiEm(460, 410), [ponte()]), { x: 460, y: 300 }), 'sai da água').toEqual(passa({ x: 460, y: 300 }))
    expect(andar(cena(heroiEm(300, 500), []), { x: 700, y: 500 }, { isHost: true }), 'mestre').toEqual(passa({ x: 700, y: 500 }))
  })

  it('a ponte que o jogador não recebe não abre passagem, e a recusa é a da água', () => {
    const outroLado = { x: 700, y: 460 }
    expect(andar(cena(heroiEm(300, 460), [ponte({ secret: true })]), outroLado), 'secreta').toEqual(PAREDE_DE_AGUA)
    expect(andar(cena(heroiEm(300, 460), [ponte({ hidden: true })]), outroLado), 'escondida').toEqual(PAREDE_DE_AGUA)
    const camadaEscondida = { versaoDasCamadas: 2, ocultasDoJogador: ['objetos'] } satisfies Partial<MapData>
    expect(andar(cena(heroiEm(300, 460), [ponte()], camadaEscondida), outroLado), 'camada Objetos escondida').toEqual(PAREDE_DE_AGUA)
    // Fora da vista agora (névoa, escuro) a ponte continua lá: abre igual.
    expect(andar(cena(heroiEm(300, 460), [ponte()]), outroLado, { objetoAVista: () => false }), 'na névoa').toEqual(passa(outroLado))
    // De pé numa ponte escondida, a ficha está na água: sai, sem contar que havia ponte.
    expect(andar(cena(heroiEm(500, 460), [ponte({ secret: true })]), { x: 500, y: 600 }), 'na ponte secreta').toEqual(passa({ x: 500, y: 600 }))
  })
})
