import { ehObjetoTracado } from '../mobilia/fio'
import type { MapData, RegionPoint } from '../../types/map'
import { contourSamples, propSamplePoints } from './amostras'
import { ladosDoObjetoNaParede, type ParedeQueSegura, paredesQueSeguram } from '../faixasDaParede'
import { alcancePeloObjeto, contornoDaConstrucao } from '../obstaculosDeObjeto'
import { recallItems } from './memoriaDaPlanta'
import { ficaNaLembranca, moveisParaALembranca } from './moveisLembrados'
import { ehConstrucao } from '../mobilia/construcoes'
import { amostrasAoLongoDoMuro } from '../cercaCurva'
import { boxRings, inAnyRing } from './caixas'
import { largadoAqui } from './largadoNaZona'
import { estatuasQueAndam } from '../../puzzles/estatuas/estatuasQueAndam'
import { propForPlayer } from './pecasParaJogador'
import { tokenRadiusOf } from '../doorReach'
import { desafiosDo, pinosDosDesafios } from '../desafios'
import { chegaAsFichas } from '../../regras/pinos/quemVe'
import { comUsoLembrado } from './pinoNovoParaJogador'
import { ouveOObjeto } from '../sons/sonsDosObjetos/mistura'
import { videoDaFonte } from '../sons/youtube/refDoYoutube'
import { papeisNoChao } from '../../documentos/recorte'
import { pisoDoGrupo } from './olhos'
import { isArrivalOnly } from '../pinTravel'
import { avisoNaTela } from '../../regras/avisoDeUso'
import { trancadosPeloPuzzle } from '../../regras/puzzleNaTampa'
import { emCimaDeEscondido } from '../../regras/interior/oQueEstaEmCima'
import type { faseDasFichasELuzes } from './faseDasFichasELuzes'
import type { faseDasParedesTetosEVisao } from './faseDasParedesTetosEVisao'
import type { faseDasSalasSecretas } from './faseDasSalasSecretas'
import type { faseDosComodos } from './faseDosComodos'
import type { faseDasCamadasEDosOlhos } from './faseDasCamadasEDosOlhos'
import type { GroupViewer, PlayerOnlyView } from './tiposDaVista'
import type { faseDaMemoria } from './faseDaMemoria'

/**
 * OBJETOS E PINOS: os objetos, construções, papéis e pinos que saem, e o que o mestre guarda (perigos, vista dos móveis).
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDosObjetosEPinos(ctx: {
  /** As fichas DELA, para os pinos novos. Vazia = a TV da mesa. */
  fichasDosPinos: readonly string[]
  brushed: ReturnType<typeof faseDasParedesTetosEVisao>['brushed']
  closedRoofs: ReturnType<typeof faseDasParedesTetosEVisao>['closedRoofs']
  comodoSeenPoint: ReturnType<typeof faseDaMemoria>['comodoSeenPoint']
  authorityByToken: ReturnType<typeof faseDasParedesTetosEVisao>['authorityByToken']
  exploredPoint: ReturnType<typeof faseDaMemoria>['exploredPoint']
  inHiddenPlace: ReturnType<typeof faseDosComodos>['inHiddenPlace']
  inRoof: ReturnType<typeof faseDasParedesTetosEVisao>['inRoof']
  inRoomHiddenFromPlayer: ReturnType<typeof faseDasParedesTetosEVisao>['inRoomHiddenFromPlayer']
  /** Idem, só com as casas que ela conhece (`tetosQueElaConhece.ts`): vale para o que ela lembra. */
  escondidoParaALembranca: ReturnType<typeof faseDasParedesTetosEVisao>['inRoomHiddenFromPlayer']
  inSecretRoom: ReturnType<typeof faseDasSalasSecretas>['inSecretRoom']
  interiorRoofOf: ReturnType<typeof faseDasParedesTetosEVisao>['interiorRoofOf']
  isSecretRoomWall: ReturnType<typeof faseDasParedesTetosEVisao>['isSecretRoomWall']
  isVisible: ReturnType<typeof faseDosComodos>['isVisible']
  jogadorVeItem: ReturnType<typeof faseDasCamadasEDosOlhos>['jogadorVeItem']
  knownWalls: ReturnType<typeof faseDasParedesTetosEVisao>['knownWalls']
  loans: PlayerOnlyView['loans']
  map: MapData
  mapaInteiro: MapData
  mapWithoutHazards: ReturnType<typeof faseDasFichasELuzes>['mapWithoutHazards']
  /** Os móveis e as construções que ela já viu. Vêm também sem `remembered` (`PlayerOnlyView.moveisDeAntes`). */
  moveisNaMemoria: PlayerOnlyView['moveisDeAntes']
  naCamadaDoJogador: ReturnType<typeof faseDasCamadasEDosOlhos>['naCamadaDoJogador']
  objetosDoJogador: ReturnType<typeof faseDasParedesTetosEVisao>['objetosDoJogador']
  olhosNoChao: ReturnType<typeof faseDasCamadasEDosOlhos>['olhosNoChao']
  papeis: PlayerOnlyView['papeis']
  pinPoint: ReturnType<typeof faseDaMemoria>['pinPoint']
  playerStairs: ReturnType<typeof faseDasFichasELuzes>['playerStairs']
  remembered: PlayerOnlyView['remembered']
  rings: ReturnType<typeof faseDasParedesTetosEVisao>['rings']
  viewers: readonly GroupViewer[]
}) {
  const { fichasDosPinos, authorityByToken, brushed, closedRoofs, comodoSeenPoint, escondidoParaALembranca, exploredPoint, inHiddenPlace, inRoof, inRoomHiddenFromPlayer, inSecretRoom, interiorRoofOf, isSecretRoomWall, isVisible, jogadorVeItem, knownWalls, loans, map, mapaInteiro, mapWithoutHazards, moveisNaMemoria, naCamadaDoJogador, objetosDoJogador, olhosNoChao, papeis, pinPoint, playerStairs, remembered, rings, viewers } = ctx


  // PERIGO QUE SE ALASTRA: a lista do mestre também fica (id, salas fora da
  // visão); o jogador recebe a dele, montada abaixo (`perigosParaJogador`).
  // CAMADAS: o modelo (nomes das camadas livres são segredo do mestre), o olho
  // "Jogadores veem", as opacidades e a versão ficam no mestre; o jogador
  // recebe só `hiddenLayers` já resolvido para ele (`ocultasNoRecorte`) e, quando
  // algo difere do padrão, `camadasDoJogador`: id e opacidade das camadas que
  // ele vê, na ordem da lista (`lib/camadas/doJogador.ts`). Mapa antigo: nada.
  const {
    perigos: perigosDoMestre,
    modeloCamadas: _modeloDoMestre,
    ocultasDoJogador: _ocultasDoJogador,
    opacidadeDasCamadas: _opacidadesDoMestre,
    versaoDasCamadas: _versaoDasCamadas,
    camadasDoJogador: _camadasDeOutroRecorte,
    // VISTA DOS MÓVEIS (Meio-Termo): volta mais abaixo, só com móvel no recorte.
    vistaDosMoveis: vistaDoMestre,
    ...mapSemConfronto
  } = mapWithoutHazards
  /**
   * FOGO NO TELHADO (objeto Fogo, decisão do mestre de 27/10/2026): as chamas
   * ficam por cima do telhado, então a casa queimando aparece vista de fora. O
   * fogo sob teto fechado vai quando o jogador vê AGORA o contorno daquele
   * prédio (lembrar não basta: o fogo é de agora), pelas mesmas amostras de
   * fora que decidem o telhado (`contourSamples`). Sala secreta continua
   * escondendo o fogo como esconde qualquer objeto.
   */
  const fogoNoTelhadoAVista = (p: MapData['props'][number]): boolean => {
    // O muro de fogo (15/11/2026) é fogo também: sob teto fechado, aparece como o Fogo.
    if (p.mobilia !== 'fogo' && p.mobilia !== 'muroDeFogo') return false
    const centro = { x: p.x, y: p.y }
    const telhado = closedRoofs.find((roof) => inRoof(roof, centro))
    if (telhado === undefined) return false
    if (propSamplePoints(p).some(inSecretRoom)) return false
    return contourSamples(telhado.points).some(isVisible)
  }
  /**
   * OBJETO PRESO NA PAREDE (caça de 12/11/2026, N4; decisão 20 do mestre): a
   * tocha e a armadura do nicho têm o centro EM CIMA da linha da parede, e o
   * lado em que o centro caía era sorte. O objeto preso (a régua da tela do
   * jogador, `ladosDoObjetoNaParede`) conta como visto quando um dos dois
   * pontos a meia espessura + 3 px do eixo, um de cada lado, está à vista:
   * quem vê a parede vê o que está preso nela, dos dois lados. Só segura a
   * parede que o jogador pode receber: nem a invisível, nem a de sala secreta
   * fechada, nem a de dentro de teto fechado, nem a de camada escondida dele.
   * A guarda de lugar escondido NÃO muda: objeto com alguma amostra em sala
   * secreta, sob teto fechado ou em cômodo não visto continua fora.
   */
  let seguramPertoDaVisao: ParedeQueSegura[] | null = null
  const paredesQueSeguramPertoDaVisao = (): ParedeQueSegura[] => {
    if (seguramPertoDaVisao !== null) return seguramPertoDaVisao
    // O lado fica dentro da caixa da parede alargada pelo alcance: parede longe de todo anel nunca tem lado à vista (o pincel pinta fora dos anéis).
    const pertoDaVisao = (w: ParedeQueSegura): boolean =>
      brushed || rings.some((b) => w.maxX >= b.minX && w.minX <= b.maxX && w.maxY >= b.minY && w.minY <= b.maxY)
    seguramPertoDaVisao = naCamadaDoJogador('parede', knownWalls).flatMap((w) => {
      if (w.hidden || isSecretRoomWall(w)) return []
      const segura = paredesQueSeguram([w], map.grid).filter(pertoDaVisao)
      return segura.length > 0 && interiorRoofOf(w) === undefined ? segura : []
    })
    return seguramPertoDaVisao
  }
  const presoNaParedeAVista = (p: MapData['props'][number]): boolean => {
    const lados = ladosDoObjetoNaParede(p, paredesQueSeguramPertoDaVisao())
    if (lados.length === 0) return false
    if (propSamplePoints(p).some(inHiddenPlace)) return false
    return lados.some(isVisible)
  }
  /**
   * CONSTRUÇÃO COMO O TELHADO DA CASA (12/11/2026, decisão do mestre): viu uma ponta do contorno, ela sai INTEIRA e
   * fica LEMBRADA. O contorno é a forma da colisão (`contornoDaConstrucao`), e as amostras andam para fora dele
   * (`contourSamples`, a régua do teto fechado): a torre que tapa fica dentro da própria sombra, e pelo centro ela
   * sumiria justamente quando passa a tapar. Mesma guarda de lugar escondido dos outros objetos (alguma amostra em
   * sala secreta, sob teto fechado ou em cômodo não visto: não sai, e a lembrança fica guardada sem sair). Camada escondida dele: não sai, a lembrança fica (`recallItems`). Vale para as 19 construções.
   */
  const idsDosObjetosDoJogador = new Set(objetosDoJogador.map((p) => p.id))
  const amostrasDaConstrucao = (p: MapData['props'][number]): RegionPoint[] => {
    const contorno = contornoDaConstrucao(p, map.grid)
    return contorno === null ? [] : contourSamples(contorno)
  }
  /**
   * MURO DE FOGO VISTO PELO TRAÇO (auditoria de 15/11/2026): a caixa dele é a do traço inteiro, e o centro dela pode
   * ficar a dezenas de casas da linha (muro comprido, em L, em U). Pelo centro, o muro sumia para quem parava junto da
   * ponta e seguia barrando: parede que não se vê. Conta como visto quando ALGUM ponto ao longo do traço está à vista
   * (`amostrasAoLongoDoMuro`, a meia casa um do outro). O muro de medida que não se desenha (sem amostra) segue pelo
   * centro, como antes.
   *
   * OBJETO COMPRIDO PELA PAREDE (bug do dono de 08/12/2026, "era para aparecer o cano mano"): os outros objetos iam
   * só pelo centro, e o cano de 5 casas que sai do escuro de fora e entra na sala pela parede sumia INTEIRO da tela
   * do jogador com o centro do lado de fora, até a ponta dentro da sala. Agora conta como visto quando alguma amostra
   * da silhueta (`propSamplePoints`: o centro primeiro, as pontas da caixa e a cerca curva) está à vista. A guarda de
   * lugar escondido (alguma amostra em sala secreta, teto fechado, cômodo não visto) não muda.
   */
  const objetoAVista = (p: MapData['props'][number]): boolean => {
    if (ehObjetoTracado(p.mobilia)) {
      const aoLongo = amostrasAoLongoDoMuro(p, map.grid / 2)
      return aoLongo.length > 0 ? aoLongo.some(isVisible) : isVisible({ x: p.x, y: p.y })
    }
    // O portão de rocha tapa e fica na própria sombra: conta também a volta dele, por fora, como na construção.
    return propSamplePoints(p).some(isVisible) || amostrasDaConstrucao(p).some(isVisible)
  }
  // O móvel que não sai por camada, sala secreta, teto fechado ou cômodo não visto leva junto o que está em cima dele.
  const emCimaDoQueNaoSai = (p: MapData['props'][number]): boolean =>
    emCimaDeEscondido(p, map.props, (m) => !idsDosObjetosDoJogador.has(m.id) || propSamplePoints(m).some(inHiddenPlace))
  /**
   * A CARGA QUE O GUINDASTE SOLTOU (30/12/2026, `largadoNaZona.ts`): está no chão que a tela dela mostra, e vale a visão de quem olha, como para
   * o que está no casco (`isTokenSeen`). Telhado e cômodo seguem como em todo objeto. A lembrança dela segue a mesma conta (`placeOk`, abaixo).
   */
  const noChaoDaTela = (p: MapData['props'][number]): boolean => propSamplePoints(p).every((ponto) => !inHiddenPlace(ponto) || (largadoAqui(p) && inSecretRoom(ponto)))
  const soltaAVista = (p: MapData['props'][number], pontos: readonly RegionPoint[] = propSamplePoints(p)): boolean => {
    if (!largadoAqui(p) || !propSamplePoints(p).some(inSecretRoom) || !noChaoDaTela(p)) return false
    const aneis = boxRings(authorityByToken.flat())
    return pontos.some((ponto) => inAnyRing(aneis, ponto))
  }
  // A silhueta inteira responde à sala, não só o centro: sala secreta ou teto
  // fechado leva junto o objeto com qualquer amostra dela lá dentro
  // (`propSamplePoints`), como já leva escada, desenho e linha. O objeto
  // preso na parede sai também pelos lados dela (`presoNaParedeAVista`).
  // A construção sai pela regra dela, abaixo.
  const moveisAVista = objetosDoJogador.filter(
    (p) =>
      !ehConstrucao(p.mobilia) &&
      !p.hidden &&
      !p.secret &&
      !emCimaDoQueNaoSai(p) &&
      ((!propSamplePoints(p).some(inHiddenPlace) && objetoAVista(p)) || fogoNoTelhadoAVista(p) || presoNaParedeAVista(p) || soltaAVista(p)),
  )
  /**
   * OS MÓVEIS TAMBÉM (30/12/2026, `moveisLembrados.ts`): na mesma memória entram os que ela vê agora e os que já viu. A conta de
   * "à vista" de cada um é feita uma vez só.
   */
  const aVistaAgora = new Map<MapData['props'][number], boolean>(moveisAVista.map((p) => [p, true]))
  const movelAVista = (p: MapData['props'][number]): boolean => {
    const pronto = aVistaAgora.get(p)
    if (pronto !== undefined) return pronto
    const vista = objetoAVista(p) || presoNaParedeAVista(p) || soltaAVista(p)
    aVistaAgora.set(p, vista)
    return vista
  }
  const idsNoMapa = new Set(map.props.map((p) => p.id))
  const construcoes = recallItems(
    map.props.filter((p) => ehConstrucao(p.mobilia) || (ficaNaLembranca(p) && (aVistaAgora.has(p) || moveisNaMemoria?.has(p.id) === true))),
    moveisNaMemoria,
    {
      allowed: (p) => !p.hidden && !p.secret,
      // O que já saiu do mapa responde pela camada dele: fica lembrado até ela ver o lugar.
      shown: (p) => (idsNoMapa.has(p.id) ? idsDosObjetosDoJogador.has(p.id) : jogadorVeItem('objeto', p)),
      placeOk: (p) => noChaoDaTela(p) && (ehConstrucao(p.mobilia) || !emCimaDoQueNaoSai(p)),
      seenNow: (p) => (ehConstrucao(p.mobilia) ? amostrasDaConstrucao(p).some(isVisible) : movelAVista(p)),
      // Objeto nunca sai pelo explorado: só visto agora ou lembrado.
      unseenOk: () => false,
    },
  )
  // A construção lembrada fica calada: o som dela contaria, de longe, que o sino ou o gerador ainda funciona.
  const construcoesDoRecorte = construcoes.items.flatMap(({ item, source }) => (!ehConstrucao(item.mobilia) ? [] : [source === 'agora' || item.som === undefined ? item : { ...item, som: undefined }]))
  const moveisLembrados = moveisParaALembranca(construcoes.items.flatMap(({ item, source }) => (source === 'lembrado' && !ehConstrucao(item.mobilia) ? [item] : [])))
  const estatuasQueAndamNoMapa = estatuasQueAndam(map)
  const comPuzzlePorResolver = trancadosPeloPuzzle(map)
  /**
   * SOM DO YOUTUBE (23/12/2026): o id do vídeo só vai a quem o ouve agora, pela conta que a tela dele faz
   * (`ouveOObjeto`, com as fichas dele). Fora do alcance, o objeto sai como se não fizesse som.
   */
  const dasFichasDele = new Set(viewers.flatMap((v) => v.tokenIds))
  const ouvidos = map.tokens.filter((t) => dasFichasDele.has(t.id))
  const semVideoForaDoAlcance = (p: MapData['props'][number]): MapData['props'][number] =>
    p.som === undefined || videoDaFonte(p.som.fonte) === null || ouveOObjeto(p, p.som, ouvidos, map.grid) ? p : { ...p, som: undefined }
  const fichasParaOAviso = olhosNoChao.map((t) => ({ x: t.x, y: t.y, raio: tokenRadiusOf(t, map.grid) }))
  const propsDoRecorte = [
    ...moveisAVista,
    ...construcoesDoRecorte,
  ].map((p) => {
    const paraEle = propForPlayer(semVideoForaDoAlcance(p), estatuasQueAndamNoMapa, comPuzzlePorResolver)
    // AVISO DE QUE DÁ PARA USAR (23/12/2026): só aqui, na peça que ele vê AGORA, e a distância contada com as fichas dele.
    // O objeto chega por uma ponta que encosta na luz, e o aviso se desenha por cima do escuro: sem o MEIO à vista, o
    // contorno inteiro brilharia no preto. O preso na parede tem o meio dentro dela, e conta pelos lados.
    const aviso = avisoNaTela({ tipo: 'objeto', peca: p }, map.avisosDeUso, map.grid, fichasParaOAviso)
    return aviso !== undefined && (isVisible({ x: p.x, y: p.y }) || presoNaParedeAVista(p) || soltaAVista(p, [{ x: p.x, y: p.y }])) ? { ...paraEle, avisoNaTela: aviso } : paraEle
  })
  /**
   * PINOS DA MESA: os do mapa e os SELOS dos desafios (o pino derivado, de mesmo
   * id, `lib/desafios.ts`). O selo passa pela memória da planta como passava o
   * pino ▷ de antes: fora dela, com memória, ele nunca era lembrado e
   * `recalledList` o jogava fora (auditoria de 16/11/2026, o jogador não tocava
   * no selo da pesca). O posto num objeto que não chega a este jogador não sai,
   * e a lembrança dele também não (`selosSemOObjeto`, em `allowed`): o selo
   * contaria que o objeto existe, e lembrado sem o objeto ficaria solto na tela.
   */
  const objetoChega = (propId: string): boolean => propsDoRecorte.some((p) => p.id === propId)
  const pinoAVista = (p: MapData['pins'][number]): boolean => isVisible(pinPoint(p)) || comodoSeenPoint(pinPoint(p))
  const pinosDaMesa = [...comUsoLembrado(map.pins ?? [], remembered?.pins, pinoAVista), ...pinosDosDesafios(map, 'mesa', objetoChega)]
  const selosSemOObjeto = new Set(desafiosDo(map).flatMap((d) => (d.lugar.tipo === 'objeto' && !objetoChega(d.lugar.propId) ? [d.id] : [])))
  /**
   * DOCUMENTOS NO CHÃO (plano dos puzzles, §2.3): de cada papel sai só
   * `{ id, x, y, piso, papel, titulo }`, pela lista branca de
   * `documentos/recorte.ts`, e só o do piso do grupo, à vista AGORA e fora de
   * sala secreta, teto fechado e cômodo não visto. Sem memória
   * por jogador, o explorado não basta: o papel que o mestre pôs depois, longe
   * dele, apareceria. O posto num objeto só sai com o objeto (como o selo), e
   * o já pego com "some depois de pego" não sai para ninguém.
   */
  const papeisDoRecorte = papeisNoChao(map.documentos, papeis, {
    props: map.props,
    piso: pisoDoGrupo(mapaInteiro, viewers, loans),
    objetoChega,
    aVista: (ponto) => !inHiddenPlace(ponto) && (isVisible(ponto) || comodoSeenPoint(ponto)),
  })
  // CHEGADA OCULTA (mão única) sai ANTES de qualquer outra regra: não é
  // questão de névoa nem de explorado — o jogador nunca recebe o pino, nem o
  // id dele, estando ou não em cima dele. Ver `isArrivalOnly`.
  const pins = recallItems(pinosDaMesa, remembered?.pins, {
    allowed: (p) => !isArrivalOnly(p) && !p.hidden && !p.secret && !selosSemOObjeto.has(p.id) && chegaAsFichas(p, fichasDosPinos, map.pinosDoMapa),
    shown: (p) => jogadorVeItem('pino', p),
    placeOk: (p) => !(remembered?.pins.has(p.id) === true ? escondidoParaALembranca : inRoomHiddenFromPlayer)(pinPoint(p)),
    seenNow: pinoAVista,
    unseenOk: (p) => exploredPoint(pinPoint(p)),
  })
  /** Pinos que a memória da planta devolveu (vistos agora, lembrados ou nunca vistos que podem sair): é o "conhecido" com memória. */
  const recalledPinIds = new Set(pins.items.map(({ item }) => item.id))
  /**
   * ALCANCE PELO OBJETO (caça de 12/11/2026, J9): o "Usar <chave>" de uma
   * passagem trancada no meio de um objeto que barra aparece para quem encosta
   * no objeto, como o host aceita. Lê os MESMOS objetos que este recorte
   * entrega (`propsDoRecorte`): objeto escondido dele não conta.
   */
  const pelosObjetos = alcancePeloObjeto({ grid: map.grid, props: propsDoRecorte, stairs: playerStairs })
  return { perigosDoMestre, vistaDoMestre, mapSemConfronto, construcoes, propsDoRecorte, moveisLembrados, pinosDaMesa, papeisDoRecorte, pins, recalledPinIds, pelosObjetos }
}
