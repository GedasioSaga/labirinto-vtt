/**
 * A CAVERNA NO FIO: a jogadora recebe só as células que conhece, e nada do que recebe conta o resto. As situações da névoa vão
 * todas na mesma prova, porque consertadas uma por vez uma abre a outra:
 *
 *  1. parada num salão, com outro salão no mapa e outro atrás de uma parede de 1 quadrado;
 *  2. cavar com ela olhando;                       3. encher por cima do que ela viu, longe e perto dela;
 *  4. a fresta (por onde o olhar passa, passa a ficha); 5. a caverna de outro andar, e quem chega ou solta um item nele;
 *  6. zona oculta num túnel, com ela fora e dentro dele, num salão aberto e aberta só para uma jogadora;
 *  7. sala secreta encostada no salão;             8. camada Terreno escondida;
 *  9. borda do mapa que diminuiu;                 10. duas jogadoras, cada uma com o que viu;
 * 11. TV e Visão de jogador;                      12. mesa retomada;
 * 13. luz própria do outro lado da rocha;         14. mapa exportado e planta revelada;
 * 15. a caverna vista por fora;                   16. a caverna apagada, longe e perto dela;
 * 17. fichas e mapa passados a quem não achou a sala secreta.
 * Em cada uma a mesa recusa o passo onde o desenho dela o recusa. Os níveis, o abismo e as pontes estão em `hostSession.cavernaNiveis.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForGroup, filterMapForPlayer, planOfWholeMap } from '../lib/fogFilter'
import { gatherSpots } from '../lib/gatherParty'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { validateTokenMove } from '../lib/moveValidation'
import { comoElaConhece } from '../lib/nevoa/escondidoDela'
import { casasParaSoltar } from '../lib/soltarNaCasa'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encher, encherOResto, type CenaDaCaverna, type GestoFeito } from '../regras/caverna/gestos'
import { CELULAS, CHAO, DESCONHECIDA, ROCHA, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { rochaNoPonto } from '../regras/caverna/paredes'
import type { MapData } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, [x, y]: Lugar, piso?: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })

const abrirMesa = (extra: Partial<Parameters<typeof createHostSession>[0]> = {}): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, ...extra })
}

function entrar(s: HostSession, quem: 'ana' | 'bia', onde: MapData) {
  const mensagens = s.handleMessage(quem, { type: 'join', code: 'CD12AB', name: quem }, onde).outbound.map((o) => o.msg)
  const [welcome] = mensagens
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, quem)
  return { id: welcome.playerId, mensagens }
}

/** Tudo o que o cliente da Ana recebe enquanto a mesa passa por estes mapas, um por passo. */
function fioDaAna(mapas: readonly MapData[]): HostMessage[] {
  const s = abrirMesa({ patchMinSnapshotLength: 0 })
  const { mensagens } = entrar(s, 'ana', mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  return [...mensagens, ...mapas.flatMap((m) => s.broadcast(m).outbound.map((o) => o.msg))]
}

function telaDe(mensagens: readonly HostMessage[]): MapData {
  const telas = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  if (telas.length === 0) throw new Error('esperava snapshot')
  return telas[telas.length - 1]
}
const para = (quem: string, { outbound }: ReturnType<HostSession['broadcast']>): HostMessage[] => outbound.filter((o) => o.clientId === quem).map((o) => o.msg)

/** A tela dela no fim destes passos. */
function telaDaAna(mapas: readonly MapData[]): MapData {
  const s = abrirMesa()
  entrar(s, 'ana', mapas[0])
  return telaDe(mapas.flatMap((m) => para('ana', s.broadcast(m))))
}

// ---------------------------------------------------------------- a caverna

const JEITO = { casca: 3, irregular: 0 }
const CARA = { grao: 3, aparencia: APARENCIA_PADRAO }
const com = (map: MapData, gesto: (cena: CenaDaCaverna) => GestoFeito, piso = 0): MapData => comOGesto(map, piso, gesto(cenaDaCaverna(map, piso, JEITO)), CARA)
const cheio = (map: MapData, piso = 0): MapData => com(map, encherOResto, piso)
const abre = (map: MapData, pontos: readonly Lugar[], largura: number, piso = 0): MapData => com(map, (c) => cavar(c, pontos.map(([x, y]) => [x, y]), largura), piso)
const fecha = (map: MapData, pontos: readonly Lugar[], largura: number): MapData => com(map, (c) => encher(c, pontos.map(([x, y]) => [x, y]), largura))

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' }
const AQUI: Lugar = [10, 9]
const LONGE: Lugar = [42, 9]
/** O salão dela vai de x 3,5 a 16,5 e de y 6,5 a 11,5; o outro fica longe, sem ligação. */
const salao = (map: MapData): MapData => abre(map, [[6, 9], [14, 9]], 5)
const so = salao(cheio(vazio))
const mina = abre(so, [[38, 9], [46, 9]], 5)

const celula = (tela: MapData, [x, y]: Lugar): number => (tela.cavernaVista === undefined ? DESCONHECIDA : celulaEm(lerBlocos(tela.cavernaVista, DESCONHECIDA), Math.floor(x * CELULAS), Math.floor(y * CELULAS)))
const doMestre = (map: MapData, [x, y]: Lugar): number => celulaEm(lerBlocos(map.cavernas?.[0]?.blocos ?? []), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
const quadrado = ([x, y]: Lugar, meio: number): { x: number; y: number }[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meio) * G, y: (y + b * meio) * G }))
const zonaEm = (lugar: Lugar, meio: number) => ({ id: 'z', name: 'Depósito', points: quadrado(lugar, meio), revealed: false })
const secretaEm = (lugar: Lugar, meio: number): MapData['regions'][number] => ({ id: 'r', points: quadrado(lugar, meio), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } })

const anda = (map: MapData, [x, y]: Lugar): boolean => validateTokenMove(map, { playerId: 'p1', tokenId: 'ana', x: x * G, y: y * G }, { p1: ['ana'] }).ok

type Ficha = MapData['tokens'][number]

/** O pedido dela pela mesa, com o que mais houver no mapa. `dela`: outras fichas que também são dela. */
function mesaDaAna(map: MapData, de: Lugar, outras: readonly Ficha[] = [], dela: readonly string[] = []) {
  const mesa: MapData = { ...map, tokens: [ficha('ana', de), ...outras] }
  const s = abrirMesa()
  const { id } = entrar(s, 'ana', mesa)
  for (const outra of dela) s.assignToken(id, outra)
  const tela = telaDe(para('ana', s.broadcast(mesa)))
  const aceita = ([x, y]: Lugar): boolean => s.handleMessage('ana', { type: 'token.move', reqId: 'r', tokenId: 'ana', x: x * G, y: y * G }, mesa).outbound.some((o) => o.msg.type === 'token.move.accepted')
  return { tela, aceita }
}

/** Os lugares em volta dela em que a mesa e o desenho dela respondem diferente ao mesmo passo. */
function passosQueDivergem(map: MapData, de: Lugar, outras: readonly Ficha[] = [], dela: readonly string[] = []): string[] {
  const { tela, aceita } = mesaDaAna(map, de, outras, dela)
  const passos = [1.5, 3, 4.5].flatMap((longe) => Array.from({ length: 16 }, (_, k): Lugar => [de[0] + Math.cos((k * Math.PI) / 8) * longe, de[1] + Math.sin((k * Math.PI) / 8) * longe]))
  return passos.filter((p) => aceita(p) !== anda(tela, p)).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
}

const PROIBIDAS = /"(cavernas|total|casca|piso|reservas)":/

describe('a caverna no fio da jogadora', () => {
  it('as situações da névoa: só vai a célula que ela viu, lembrada como viu, e o passo para onde o desenho dela para', () => {
    // 1. O salão dela, a rocha encostada nele e mais nada.
    const aqui = telaDaAna([comAna(mina, AQUI)])
    expect([celula(aqui, [8, 9]), celula(aqui, [10, 6.25]), celula(aqui, [10, 4]), celula(aqui, LONGE)]).toEqual([CHAO, ROCHA, DESCONHECIDA, DESCONHECIDA])
    expect(passosQueDivergem(mina, AQUI)).toEqual([])
    expect(anda(comAna(mina, AQUI), [10, 5])).toBe(false)
    const passeio: Lugar[] = [AQUI, [6, 9], [13, 10.5], [15, 9]]
    const fio = fioDaAna(passeio.map((p) => comAna(so, p)))
    // O outro salão, o de trás de uma parede de 1 quadrado e a rocha tirada longe dela não mudam nada no que ela recebe.
    const segredos = [mina, abre(so, [[6, 14], [14, 14]], 3), abre(so, [[19, 9], [30, 9]], 3)]
    for (const segredo of segredos) expect(fioDaAna(passeio.map((p) => comAna(segredo, p)))).toEqual(fio)
    const comTocha = (map: MapData): MapData => ({ ...map, dark: true, lights: [{ id: 'tocha', x: 12 * G, y: 9 * G, radius: 5 * G, color: '#ffcc66', intensity: 1 }] })
    const noEscuro = fioDaAna(passeio.map((p) => comAna(comTocha(so), p)))
    for (const segredo of segredos) expect(fioDaAna(passeio.map((p) => comAna(comTocha(segredo), p)))).toEqual(noEscuro)
    expect(JSON.stringify(fio)).not.toMatch(PROIBIDAS)

    // 2. Cavar com ela olhando: abre na hora, na tela e no passo.
    const aberta = abre(mina, [[14, 9], [24, 9]], 3)
    expect(celula(aqui, [17.25, 9])).toBe(DESCONHECIDA)
    expect(celula(telaDaAna([comAna(mina, AQUI), comAna(aberta, AQUI)]), [17.25, 9])).toBe(CHAO)
    expect([anda(comAna(mina, [14, 9]), [18, 9]), anda(comAna(aberta, [14, 9]), [18, 9])]).toEqual([false, true])
    expect(passosQueDivergem(aberta, [15, 9])).toEqual([])

    // 3. Encher: longe, ela lembra do que viu; perto, a rocha aparece.
    const entupida = fecha(mina, [[6, 9]], 4)
    expect(doMestre(entupida, [6, 9])).toBe(ROCHA)
    expect(celula(telaDaAna([comAna(mina, AQUI), comAna(mina, LONGE), comAna(entupida, LONGE)]), [6, 9])).toBe(CHAO)
    expect(celula(telaDaAna([comAna(mina, AQUI), comAna(entupida, AQUI)]), [7.75, 9])).toBe(ROCHA)
    expect(passosQueDivergem(entupida, AQUI)).toEqual([])

    // 4. A fresta: por onde o olhar passa, passa a ficha, como entre duas paredes.
    const comFresta = abre(abre(so, [[20, 9], [26, 9]], 5), [[15, 9.25], [20, 9.25]], 0.5)
    const daFresta = telaDaAna([comAna(comFresta, [15, 9.25])])
    expect(celula(daFresta, [19.25, 9.25])).toBe(CHAO)
    expect([anda(comAna(comFresta, [15, 9.25]), [20, 9.25]), anda(comAna(comFresta, [15, 9.25]), [18, 10.5])]).toEqual([true, false])
    expect(passosQueDivergem(comFresta, [15, 9.25])).toEqual([])

    // 5. A caverna do andar de cima não existe no térreo.
    const emCima = abre(cheio(so, 1), [[30, 9], [40, 9]], 5, 1)
    expect(emCima.cavernas?.length).toBe(2)
    expect(fioDaAna([comAna(emCima, AQUI)])).toEqual(fioDaAna([comAna(so, AQUI)]))
    const noAlto = telaDaAna([comAna(emCima, [35, 9], 1)])
    expect([celula(noAlto, [35, 9]), celula(noAlto, [10, 9])]).toEqual([CHAO, DESCONHECIDA])
    // Quem se reúne e o item solto ficam no chão da caverna daquele andar, e a rocha dos outros andares não os segura.
    const soEmCima = abre(cheio(vazio, 1), [[10, 9], [20, 9]], 1.5, 1)
    for (const piso of [0, 1, 2]) {
      const aqui = { x: 15.5 * G, y: 9.5 * G, piso }
      const livres = [...gatherSpots(soEmCima, aqui, [1, 1, 1, 1]), ...casasParaSoltar(soEmCima, { ...aqui, size: 1 }).map(({ col, row }) => ({ x: (col + 0.5) * G, y: (row + 0.5) * G }))]
      expect(livres.filter((p) => p === null || rochaNoPonto(soEmCima, p, piso)), `andar ${piso}`).toEqual([])
      // As 4 que se reúnem, mais as casas de soltar: 3 por 3 em volta dela. O túnel, de 8,25 a 9,75, pega o centro de duas das três fileiras.
      expect(livres.length, `andar ${piso}`).toBe(4 + (piso === 1 ? 2 : 3) * 3)
    }

    // 6. Zona oculta: o túnel vira rocha, o meio do salão segue chão e a coluna de lá não aparece.
    const comTunel = abre(so, [[14, 9], [24, 9]], 2.5)
    const tapada: MapData = { ...comTunel, concealZones: [zonaEm([21, 9], 4.5)] }
    const daZona = telaDaAna([comAna(tapada, [14, 9])])
    expect(celula(telaDaAna([comAna(comTunel, [14, 9])]), [18, 9])).toBe(CHAO)
    expect(celula(daZona, [18, 9])).not.toBe(CHAO)
    expect(anda(comAna(tapada, [14, 9]), [19, 9])).toBe(false)
    expect(passosQueDivergem(tapada, [14, 9])).toEqual([])
    // Com ela dentro, o túnel segue aberto na tela e a pedra em volta segue pedra: a pé, dirigindo, e com outra ficha dela lá.
    const doisTuneis = abre(abre(so, [[14, 9], [32, 9]], 2.5), [[20, 14], [32, 14]], 2.5)
    const comElaDentro: MapData = { ...doisTuneis, concealZones: [zonaEm([27, 9], 9)] }
    const DENTRO: Lugar = [27, 9]
    expect(celula(telaDaAna([comAna(comElaDentro, DENTRO)]), DENTRO)).toBe(CHAO)
    expect(passosQueDivergem(comElaDentro, DENTRO)).toEqual([])
    const carrinho: Ficha = { ...ficha('carrinho', DENTRO), veiculo: { lugares: 2, passageiros: ['ana'] } }
    const dirigindo = mesaDaAna(comElaDentro, DENTRO, [carrinho])
    const aPe = mesaDaAna(comElaDentro, DENTRO)
    for (const { aceita } of [aPe, dirigindo]) expect([aceita([29, 9]), aceita([27, 12]), aceita([27, 14])]).toEqual([true, false, false])
    const capanga = ficha('capanga', DENTRO)
    expect(passosQueDivergem(comElaDentro, [15, 9])).toEqual([])
    expect(passosQueDivergem(comElaDentro, [15, 9], [capanga], ['capanga'])).toEqual([])
    expect([mesaDaAna(comElaDentro, [15, 9], [capanga]), mesaDaAna(comElaDentro, [15, 9], [capanga], ['capanga'])].map(({ aceita }) => aceita([19, 9]))).toEqual([false, true])
    // A bala do canhão, que o mestre conta pelo que ela sabe, acha esse túnel como está na tela dela.
    const seguraABala = (fichasDela?: ReadonlySet<string>): boolean => rochaNoPonto(comoElaConhece(comAna(comElaDentro, DENTRO), 0, { fichasDela }), { x: DENTRO[0] * G, y: DENTRO[1] * G })
    expect([seguraABala(), seguraABala(new Set(['ana']))]).toEqual([true, false])
    // Posta depois, a zona tapa a lembrança; desligada, a lembrança volta.
    expect(celula(telaDaAna([comAna(comTunel, [14, 9]), comAna(tapada, [6, 9])]), [18, 9])).not.toBe(CHAO)
    expect(celula(telaDaAna([comAna(comTunel, [14, 9]), comAna(tapada, [6, 9]), comAna(comTunel, [6, 9])]), [18, 9])).toBe(CHAO)
    const zonaNoMeio = [zonaEm([7, 9], 1.6)]
    const comColuna = fecha(so, [[7, 9]], 1.5)
    expect(doMestre(comColuna, [7, 9])).toBe(ROCHA)
    const semColuna = fioDaAna([comAna({ ...so, concealZones: zonaNoMeio }, AQUI)])
    expect(fioDaAna([comAna({ ...comColuna, concealZones: zonaNoMeio }, AQUI)])).toEqual(semColuna)
    expect(celula(telaDaAna([comAna({ ...comColuna, concealZones: zonaNoMeio }, AQUI)]), [7, 9])).toBe(CHAO)
    expect(anda(comAna({ ...comColuna, concealZones: zonaNoMeio }, AQUI), [5, 9])).toBe(true)
    const lado: MapData = { ...tapada, tokens: [ficha('ana', [14, 9]), ficha('bia', [14, 9])] }
    const deDuas = abrirMesa()
    const ana = entrar(deDuas, 'ana', lado)
    entrar(deDuas, 'bia', lado)
    deDuas.setSecretReveal('z', [ana.id])
    const revelou = deDuas.broadcast(lado)
    expect(celula(telaDe(para('ana', revelou)), [18, 9])).toBe(CHAO)
    expect(celula(telaDe(para('bia', revelou)), [18, 9])).not.toBe(CHAO)

    // 7. Sala secreta encostada no salão: no lugar dela há rocha, como se ela não existisse.
    const comPorao = salao(cheio({ ...vazio, regions: [secretaEm([10, 13], 1.5)] }))
    expect(doMestre(comPorao, [10, 12])).not.toBe(ROCHA)
    expect(celula(telaDaAna([comAna(comPorao, AQUI)]), [10, 11.75])).toBe(ROCHA)
    expect(telaDaAna([comAna(comPorao, AQUI)]).cavernaVista).toEqual(telaDaAna([comAna(so, AQUI)]).cavernaVista)
    expect(anda(comAna(comPorao, AQUI), [10, 13])).toBe(false)
    expect(passosQueDivergem(comPorao, AQUI)).toEqual([])

    // 8. Camada escondida: a caverna não vai nem segura.
    const semTerreno: MapData = { ...mina, versaoDasCamadas: 2, ocultasDoJogador: ['terreno'] }
    expect(fioDaAna([comAna(semTerreno, AQUI)])).toEqual(fioDaAna([comAna({ ...semTerreno, cavernas: undefined }, AQUI)]))
    expect(anda(comAna(semTerreno, AQUI), [10, 4])).toBe(true)

    // 9. O mapa que diminuiu: o que ela lembrava do lado de fora some com ele.
    const menor: MapData = { ...mina, width: 12 }
    const cortada = telaDaAna([comAna(mina, AQUI), comAna(menor, [8, 9])])
    expect([celula(cortada, [11, 9]), celula(cortada, [13, 9])]).toEqual([CHAO, DESCONHECIDA])

    // 10 e 11. Cada uma com o que viu; a TV e a Visão de jogador mostram o mesmo que ela.
    const separadas: MapData = { ...mina, tokens: [ficha('ana', AQUI), ficha('bia', LONGE)] }
    const mesa = abrirMesa()
    entrar(mesa, 'ana', separadas)
    entrar(mesa, 'bia', separadas)
    const saiu = mesa.broadcast(separadas)
    expect([AQUI, LONGE].map((p) => celula(telaDe(para('ana', saiu)), p))).toEqual([CHAO, DESCONHECIDA])
    expect([AQUI, LONGE].map((p) => celula(telaDe(para('bia', saiu)), p))).toEqual([DESCONHECIDA, CHAO])
    const daVisao = filterMapForPlayer(comAna(mina, AQUI), 'p1', { p1: ['ana'] }, RAIO).map
    const daTV = filterMapForGroup(comAna(mina, AQUI), [{ tokenIds: ['ana'], visionRadius: RAIO }]).map
    expect(daVisao.cavernaVista).toEqual(aqui.cavernaVista)
    expect(daTV.cavernaVista).toEqual(aqui.cavernaVista)
    expect(JSON.stringify([daVisao, daTV])).not.toMatch(PROIBIDAS)

    // 12. Mesa retomada: volta o que ela já tinha explorado, e nada além.
    const ontem = abrirMesa()
    entrar(ontem, 'ana', comAna(mina, AQUI))
    ontem.broadcast(comAna(mina, AQUI))
    ontem.broadcast(comAna(mina, LONGE))
    const hoje = abrirMesa({ restoreSeats: ontem.savedSeats(), restoreExploration: ontem.savedExploration() })
    const retomou = telaDe(hoje.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, comAna(mina, LONGE)).outbound.map((o) => o.msg))
    expect([celula(retomou, AQUI), celula(retomou, LONGE), celula(retomou, [25, 9])]).toEqual([CHAO, CHAO, DESCONHECIDA])

    // 13. No escuro, a lanterna do salão vizinho não atravessa a rocha.
    const escuro: MapData = { ...abre(so, [[6, 14], [14, 14]], 3), dark: true }
    const comLuz: MapData = { ...escuro, lights: [{ id: 'lanterna', x: 10 * G, y: 14 * G, radius: 6 * G, color: '#ffcc66', intensity: 1 }] }
    expect(fioDaAna([comAna(comLuz, AQUI)])).toEqual(fioDaAna([comAna(escuro, AQUI)]))

    // 14. A imagem dos jogadores tapa o mesmo que a tela dela; a planta revelada traz os dois salões, e não o que a zona esconde.
    const daImagem = mapForImageExport(comAna(tapada, AQUI), { grid: false, masterOnly: false })
    expect([doMestre(daImagem, [18, 9]), doMestre(daImagem, AQUI)]).toEqual([ROCHA, CHAO])
    const planta = planOfWholeMap(tapada).caverna
    const daPlanta = { ...vazio, cavernaVista: planta?.blocos }
    expect([celula(daPlanta, AQUI), celula(daPlanta, [10, 6.25])]).toEqual([CHAO, ROCHA])
    expect(celula(daPlanta, [18, 9])).not.toBe(CHAO)

    // 15. Por fora, ela vê a pedra e não o que há dentro.
    const morro = abre(vazio, [[18, 9], [22, 9]], 3)
    const deFora = telaDaAna([comAna(morro, AQUI)])
    expect([celula(deFora, [13.75, 9]), celula(deFora, [18, 9]), celula(deFora, [13.25, 9])]).toEqual([ROCHA, DESCONHECIDA, SEM])
    expect(passosQueDivergem(morro, [12, 9])).toEqual([])

    // 16. Apagada longe dela, fica na lembrança; à vista, some.
    const semNada: MapData = { ...mina, cavernas: undefined }
    expect(celula(telaDaAna([comAna(mina, AQUI), comAna(mina, LONGE), comAna(semNada, LONGE)]), AQUI)).toBe(CHAO)
    expect(celula(telaDaAna([comAna(mina, AQUI), comAna(semNada, AQUI)]), AQUI)).not.toBe(CHAO)

    // 17. "Passar fichas e mapa a…": a Bia soma o que a Ana viu, e a tela dela é a mesma, com a Ana tendo entrado na sala ou não.
    const NA_SALA: Lugar = [10, 13]
    const comLonge = (map: MapData): MapData => abre(map, [[38, 9], [46, 9]], 5)
    const gruta = comLonge(abre(salao(cheio({ ...vazio, regions: [{ ...secretaEm(NA_SALA, 1.5), room: undefined }] })), [[10, 11], NA_SALA], 1.5))
    expect(doMestre(gruta, NA_SALA)).toBe(CHAO)
    const passar = (map: MapData, passeio: readonly Lugar[]) => {
      const duas = (lugar: Lugar): MapData => ({ ...map, tokens: [ficha('ana', lugar), ficha('bia', LONGE)] })
      const s = abrirMesa()
      const [daAna, daBia] = [entrar(s, 'ana', duas(AQUI)), entrar(s, 'bia', duas(AQUI))]
      const ana = telaDe([...passeio, LONGE].flatMap((lugar) => para('ana', s.broadcast(duas(lugar)))))
      s.disconnect('ana')
      expect(s.handOverPlayer(daAna.id, daBia.id)).not.toBeNull()
      return { ana, bia: telaDe(para('bia', s.broadcast(duas(LONGE)))) }
    }
    expect(celula(passar(gruta, [NA_SALA, AQUI]).ana, NA_SALA)).toBe(CHAO)
    for (const map of [gruta, comLonge(comPorao)]) {
      const semEntrar = passar(map, [AQUI, AQUI]).bia
      expect([celula(semEntrar, AQUI), celula(semEntrar, [10, 11.75])]).toEqual([CHAO, ROCHA])
      expect(passar(map, [NA_SALA, AQUI]).bia).toEqual(semEntrar)
    }
  }, 60_000)
})
