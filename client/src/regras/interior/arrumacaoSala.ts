import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import { type AjusteNaParede, type Colocada, novoEstado, pecaNoMundo, type PecaPosta, puxaoAteAFace } from './colocacao'
import { ALVO_DA_SALA, DENSIDADE_DA_SALA, type FaixaDaSala, LUGARES_DA_SALA, MEIO_LIVRE, type OpcoesDaSalaDeEstar, PASSAGEM_ATRAS } from './ganchosDaSala'
import { type GradeDaSala, type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { ArrumacaoDaSala, VarianteDoInterior } from './modelos'
import { conferirNoMundo, empurrarAFila } from './naFace'
import { alvoDaQuantidade, apoioDaQuantidade } from './quantidade'
import { chegaNoMundo } from './salaNoMundo'
import { casaLocal, emGrupo, pegadaLocal, type PontoLocal, type Salao } from './salao'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'
import { aoLongoNorteSul, cabeMais, ladoDoMenos, lugaresDe, lugaresNaParede, lugaresPostos, medidaNaParede, naFaceDa, naParede, type NaParede, nomesDa, ocupado, pecasPostas, porExato, type Sala, sobrepoe } from './baseDaSala'
import { grupoDeVerdade, jeitosDo, porFoco, porGrupo, SEM_GRUPO, tapeteSobOGrupo, type JeitoDoGrupo } from './grupoDaSala'
import { comBlocoLeve, comParaFogo, comRadio, ESPELHOS_DA_QUANTIDADE, luzDoGrupo, mesaDoDonoComDossel, PECA_DO_ESPELHO, porBalanco, porEspelhos, porMesaDeCentro, porPianoNaDiagonal, porSofaEmL, porTela } from './lote2DaSala'

/*
 * A ARRUMAÇÃO DA SALA DE ESTAR (20/12/2026; o dono: objetos "em lugares estranhos, alguns parecem até ficar dentro da
 * parede"; "quero que você tenha a referência, veja a referência, e saiba o que está fazendo"). Na sala retangular, a
 * sala de estar sai por uma das 4 arrumações típicas de `docs/design/referencias-casas/sala-de-estar.md` §2, a da
 * época e da riqueza, com as regras com número da §4 (S1 a S13) e a densidade da §6:
 *   - A `fogoPobre` (medieval pobre): a lareira no meio de uma parede com a boca livre, a lenha ao lado, o banco e as
 *     banquetas virados para o fogo, a mesa pequena encostada com uma cadeira, a arca, os potes e o cesto nas paredes;
 *   - B `solar` (medieval médio e rico): a lareira no meio da parede, 2 assentos sobre o tapete virados para ela, o
 *     banco de encosto numa parede lateral, a mesa junto da parede (no rico, a comprida paralela a ela com o dono de
 *     costas para a parede e a frente livre), o aparador e a arca encostados, e o meio do piso livre;
 *   - C `modernaPobre`: o sofá encostado na parede comprida, a poltrona no canto, a mesa encostada com uma cadeira,
 *     armário e estante nas paredes;
 *   - D `conversa` (moderna média e rica): a lareira no meio da parede, o sofá de frente para ela e as poltronas dos
 *     lados em U (no rico, o par espelhado), o tapete embaixo, estante, aparador e piano de costas nas paredes, a planta
 *     no canto e a cadeira que sobra encostada.
 * Tudo no quadro LOCAL de `salao.ts` (o norte é a parede do foco) e em posição de verdade: cada peça confere a sua
 * pegada contra a face das paredes, a boca do fogo, o meio livre, a passagem atrás do sofá e as outras peças; o bloco
 * de casas é o que a pegada toca, então a conta de ligação do `tentar` é a mesma que a pessoa do jogo anda. O que a
 * referência pede e o catálogo não tem fica em `ganchosDaSala.ts`. Sem lugar em nenhuma parede, `null`: o arranjo
 * peça a peça de sempre.
 */

/** A sala em que a arrumação vale: lado menor, área máxima (acima, é a Casa inteira) e quanto da caixa é sala. */
const LADO_MINIMO = 4
const AREA_MAXIMA = 96
const SALA_NA_CAIXA = 0.85
/** Regra 8 da taverna: a cadeira a esta folga da beira da mesa. */
const FOLGA_DA_CADEIRA = 0.12
/** S12: a mesa comprida do rico com as costas a esta distância da parede (as cadeiras do dono entre as duas). */
const MESA_DO_DONO = 0.7
/** Quantas voltas na lista do apoio até o piso de peças. */
const VOLTAS_DO_APOIO = 5
/** Uma peça a mais que o piso: a conferência no mundo e a passagem ainda podem tirar uma. */
const FOLGA_DO_PISO = 1
/** C: quantos lugares do sofá a arrumação tenta em cada fundo, até fechar a régua da §6. */
const VEZES_DO_SOFA = 4
/** A, B e D: quantos grupos (o primeiro que cabe e os seguintes) a arrumação tenta em cada fundo, até fechar a régua. */
const VEZES_DO_GRUPO = 4
/** O fundo com o grupo do foco vale mais que toda a régua da §6 junta (2 + 2). */
const NOTA_DO_GRUPO = 8
/** C: a sala acima disto (casas; 7x5 = 35) põe a mesa de refeição no meio, a até `MESA_ANDA_ATE` casas do centro. */
const SALA_DA_MESA_NO_MEIO = 35
const MESA_ANDA_ATE = 1.5
/** A mesa a pelo menos isto (casas, beira a beira) de um assento do grupo do foco. */
const LONGE_DA_MESA = 0.32
/** B rico: a lareira de coifa (3 casas de boca) só na sala de 9 de parede e 6 de fundo; menor, a lareira de 2 (S4). */
const COIFA_A_PARTIR: readonly [number, number] = [9, 6]

/** A arrumação da época e da riqueza (sala-de-estar.md §2). */
export function arrumacaoDaCena(epoca: Epoca, padrao: PadraoDaZona): ArrumacaoDaSala {
  if (epoca === 'medieval') return padrao === 'pobre' ? 'fogoPobre' : 'solar'
  return padrao === 'pobre' ? 'modernaPobre' : 'conversa'
}

/** A mesa encostada (S11) e as cadeiras dos lados dela ou da frente, viradas para ela (S13: na mesa). */
function mesaNaParede(a: Sala, mesa: TipoMobilia, cadeiras: readonly TipoMobilia[], o: NaParede = {}): boolean {
  for (const { lado, ao } of lugaresNaParede(a, mesa, o).slice(0, 12)) {
    const entrou = emGrupo(a.s, () => {
      const { comprido, fundo } = medidaNaParede(a, mesa, lado)
      const centro = naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo / 2)
      const m = porExato(a, 'mesa', mesa, centro, lado, { encosta: o.fundo === undefined, chegada: [] })
      if (m === null || pertoDoGrupo(a, m)) return false
      let postas = 0
      for (const [k, tipo] of cadeiras.entries()) {
        const menos = ladoDoMenos(lado)
        // As pontas da mesa (ao longo da parede) e, por último, a frente dela.
        const jeitos: { costas: Lado; ponto: (cw: number) => PontoLocal }[] = [
          { costas: menos, ponto: (cw) => naFaceDa(a, lado, ao - comprido / 2 - FOLGA_DA_CADEIRA - cw / 2, (o.fundo ?? 0) + fundo / 2) },
          { costas: OPOSTO[menos], ponto: (cw) => naFaceDa(a, lado, ao + comprido / 2 + FOLGA_DA_CADEIRA + cw / 2, (o.fundo ?? 0) + fundo / 2) },
          { costas: OPOSTO[lado], ponto: (cw) => naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo + FOLGA_DA_CADEIRA + cw / 2) },
        ]
        for (const j of k === 0 ? jeitos : [...jeitos].reverse()) {
          const cw = pegadaLocal(a.s, tipo, j.costas).w
          if (porExato(a, 'cadeiras', tipo, j.ponto(cw), j.costas, { chegada: LADOS.filter((l) => l !== OPOSTO[j.costas]) }) !== null) {
            postas += 1
            break
          }
        }
      }
      return postas > 0
    })
    if (entrou) return true
  }
  return false
}

/**
 * S12, o rico medieval: a mesa comprida paralela à parede, a `MESA_DO_DONO` dela, as cadeiras (a de espaldar alto, a
 * do dono) entre a mesa e a parede, de costas para ela, e 1 casa livre na frente para servir.
 */
function mesaDoDono(a: Sala): boolean {
  for (const { lado, ao } of lugaresNaParede(a, 'mesa', { nota: (l) => (l === 'norte' ? -5 : 0) }).slice(0, 12)) {
    const livres = a.livres.length
    const entrou = emGrupo(a.s, () => {
      const { comprido, fundo } = medidaNaParede(a, 'mesa', lado)
      const m = porExato(a, 'mesa', 'mesa', naFaceDa(a, lado, ao, MESA_DO_DONO + fundo / 2), lado, { chegada: [] })
      if (m === null || pertoDoGrupo(a, m)) return false
      const frente = naFaceDa(a, lado, ao, MESA_DO_DONO + fundo + 0.5)
      const meia = aoLongoNorteSul(lado) ? { x: comprido / 2, y: 0.5 } : { x: 0.5, y: comprido / 2 }
      a.livres.push({ x1: frente.x - meia.x, y1: frente.y - meia.y, x2: frente.x + meia.x, y2: frente.y + meia.y })
      const tipos: TipoMobilia[] = ['cadeiraDeEspaldarAlto', 'cadeira']
      let postas = 0
      for (const [k, dx] of [-0.5, 0.5].entries()) {
        const cw = pegadaLocal(a.s, tipos[k], lado).h
        const ponto = naFaceDa(a, lado, ao + dx, MESA_DO_DONO - FOLGA_DA_CADEIRA - cw / 2)
        if (porExato(a, 'cadeiras', tipos[k], ponto, lado, { chegada: LADOS.filter((l) => l !== lado && l !== OPOSTO[lado]) }) !== null) postas += 1
      }
      return postas > 0
    })
    if (entrou) return true
    a.livres.length = livres
  }
  return false
}

/** A peça pequena (a luz) colada ao lado de fora de um assento do grupo (S6: luz a 0-0,5 do assento). */
function aoLadoDoGrupo(a: Sala, peca: string, tipo: TipoMobilia): Colocada | null {
  for (const c of a.grupo) {
    const r = a.pegadas.get(c)
    if (r === undefined || a.foco === null) continue
    const { w, h } = pegadaLocal(a.s, tipo, 'norte')
    const fora = (r.x1 + r.x2) / 2 < a.foco.x ? r.x1 - w / 2 - 0.05 : r.x2 + w / 2 + 0.05
    for (const y of [(r.y1 + r.y2) / 2, r.y2 - h / 2, r.y1 + h / 2]) {
      const col = porExato(a, peca, tipo, { x: fora, y }, 'norte', { chegada: [...LADOS] })
      if (col !== null) return col
    }
  }
  return null
}

/**
 * Um enfeite de parede ou de canto, da lista, até o alvo. Desde a 3ª volta (`lote2DaSala.ts`): `foraDoFoco` (de costas
 * numa parede que não é a do foco, L-9) e `semCauda` (o piano de armário, só se o de cauda não entrou na diagonal, L-8).
 */
type Extra = readonly [peca: string, tipo: TipoMobilia, onde: 'parede' | 'canto' | 'aoLadoDoFoco' | 'luz' | 'lateral' | 'foraDoFoco' | 'semCauda']

/** A nota da parede longe do foco (a do fundo é a dele; as laterais ficam com o resto). */
const longeDoFoco = (lado: Lado): number => (lado === 'norte' ? -3 : 0)

function porExtra(a: Sala, [peca, tipo, onde]: Extra): Colocada | null {
  if (onde === 'canto') return naParede(a, peca, tipo, { canto: true })
  if (onde === 'luz') return aoLadoDoGrupo(a, peca, tipo)
  if (onde === 'foraDoFoco') return naParede(comBlocoLeve(a), peca, tipo, { lados: ['oeste', 'leste', 'sul'] })
  if (onde === 'semCauda') return a.s.e.colocadas.some((c) => c.tipo === 'pianoDeCauda') ? null : naParede(a, peca, tipo, { nota: longeDoFoco })
  // O banco da parede não olha o fogo de perto (seria do grupo, na distância errada).
  if (onde === 'lateral') return naParede(a, peca, tipo, { lados: ['oeste', 'leste'], naoOlha: true })
  if (usoDoObjeto(tipo)?.papel === 'assento') return naParede(a, peca, tipo, { nota: longeDoFoco, naoOlha: true })
  if (onde === 'aoLadoDoFoco') {
    const f = a.foco
    if (f === null) return null
    return naParede(a, peca, tipo, { lados: ['norte'], nota: (_l, ao) => -2 * Math.abs(ao - f.x) })
  }
  return naParede(a, peca, tipo, { nota: longeDoFoco })
}

/** A cadeira que sobra encostada (S13), ao lado de um móvel de parede, até o piso de lugares. */
function cadeiraQueSobra(a: Sala): Colocada | null {
  const tipo: TipoMobilia = a.epoca === 'medieval' && a.padrao === 'pobre' ? 'cadeiraRemendada' : 'cadeira'
  const perto = (lado: Lado, ao: number): number => {
    let melhor = 0
    for (const c of a.s.e.colocadas) {
      if (c.costas === undefined || usoDoObjeto(c.tipo)?.papel === 'assento') continue
      const r = a.pegadas.get(c)
      if (r === undefined) continue
      const p = naFaceDa(a, lado, ao, 0.25)
      if (Math.hypot(p.x - Math.max(r.x1, Math.min(r.x2, p.x)), p.y - Math.max(r.y1, Math.min(r.y2, p.y))) < 0.4) melhor = 3
    }
    return melhor + longeDoFoco(lado)
  }
  return naParede(a, 'cadeiras', tipo, { nota: perto }) ?? naParede(a, 'cadeiras', tipo, { canto: true })
}

/** O aparador da B: o de baixela (L-9) com os objetos de imagem, fora da parede do foco; senão, o de sempre. */
const aparadorDoSolar = (novos: boolean): Extra => (novos ? ['aparador', 'aparadorDeBaixela', 'foraDoFoco'] : ['aparador', 'aparador', 'parede'])
/** O piano de armário da D rica; com os objetos de imagem, só se o de cauda não entrou na diagonal (L-8). */
const pianoDaConversa = (novos: boolean): Extra => (novos ? ['piano', 'piano', 'semCauda'] : ['piano', 'piano', 'parede'])
/** As luzes da D ao lado do grupo (L-4 e L-5, S6): o abajur de pé na média e na rica, a mesinha com abajur na rica. */
const LUZES_DA_CONVERSA: Readonly<Record<PadraoDaZona, readonly TipoMobilia[]>> = { pobre: [], medio: ['abajurDePe'], rico: ['abajurDePe', 'mesinhaComAbajur'] }

const OS_EXTRAS: Readonly<Record<ArrumacaoDaSala, (p: PadraoDaZona, novos: boolean) => readonly Extra[]>> = {
  fogoPobre: () => [
    ['lenha', 'troncos', 'aoLadoDoFoco'],
    ['bau', 'bau', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['potes', 'panelasEBacias', 'parede'],
    ['barril', 'barril', 'canto'],
    ['banco', 'bancoCorrido', 'parede'],
    ['sacos', 'sacosDeGrao', 'canto'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
  solar: (p, novos) => [
    ['banco', 'bancoDeEncosto', 'lateral'],
    aparadorDoSolar(novos),
    ['luz', 'candelabroDeChao', 'luz'],
    ['lenha', 'troncos', 'aoLadoDoFoco'],
    ['bau', 'bau', 'parede'],
    ...(p === 'rico' ? ([['luz', 'candelabroDeChao', 'luz'], ['armario', 'armario', 'parede']] as const) : []),
    ['vaso', 'vaso', 'canto'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
  modernaPobre: () => [
    ['armario', 'armario', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ['bau', 'bau', 'parede'],
    ['armario', 'armario', 'parede'],
    ['vaso', 'vaso', 'canto'],
  ],
  conversa: (p, novos) => [
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ...(p === 'rico' ? ([pianoDaConversa(novos), ['relogio', 'relogioDePe', 'canto'], ['jogo', 'mesaDeJogo', 'parede']] as const) : ([['aparador', 'aparador', 'parede']] as const)),
    ['estante', 'estanteDeLivros', 'parede'],
    ['vaso', 'vaso', 'canto'],
    ['aparador', 'aparador', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
  ],
}

/** O que completa até o piso de peças: encostado, nunca no meio. */
const APOIO: Readonly<Record<Epoca, readonly Extra[]>> = {
  medieval: [
    ['cesto', 'cestoDeVime', 'canto'],
    ['bau', 'bau', 'parede'],
    ['barril', 'barril', 'canto'],
    ['potes', 'panelasEBacias', 'parede'],
  ],
  moderno: [
    ['vaso', 'vaso', 'canto'],
    ['armario', 'armario', 'parede'],
    ['cesto', 'cestoDeVime', 'canto'],
    ['bau', 'bau', 'parede'],
    ['vaso', 'vaso', 'parede'],
  ],
}

/** A lareira de coifa com um grupo que tem assento (o foco sem grupo não serve a ela); sem lugar, nada fica posto. */
function comCoifa(a: Sala, jeitos: readonly JeitoDoGrupo[]): boolean {
  const livres = a.livres.length
  const firmes = new Set(a.firmes)
  const entrou = emGrupo(a.s, () => porFoco(a, 'lareiraDeCoifa') !== null && porGrupo(a, jeitos.filter((j) => j !== SEM_GRUPO)))
  if (entrou) return true
  a.foco = null
  a.livres.length = livres
  a.grupo.clear()
  for (const c of [...a.firmes]) if (!firmes.has(c)) a.firmes.delete(c)
  return false
}

/**
 * A mesa a menos de `LONGE_DA_MESA` de um assento do grupo: o assento vira "da mesa" (o teste conta até 0,3 da beira),
 * e o fogo fica sem roda (2ª volta: a poltrona da 7x5 e o banco da 9x6 que a mesa encostava).
 */
function pertoDoGrupo(a: Sala, m: Colocada): boolean {
  const r = a.pegadas.get(m)
  if (r === undefined) return false
  for (const c of a.grupo) {
    const g = a.pegadas.get(c)
    if (g === undefined) continue
    const dx = Math.max(0, g.x1 - r.x2, r.x1 - g.x2)
    const dy = Math.max(0, g.y1 - r.y2, r.y1 - g.y2)
    if (Math.hypot(dx, dy) < LONGE_DA_MESA) return true
  }
  return false
}

const casasDa = (a: Sala): number => (a.s.u2 - a.s.u1 + 1) * (a.s.v2 - a.s.v1 + 1)

/**
 * C na sala maior que 7x5 (2ª volta; a regra da sala grande, S11 do §4): a mesa de refeição no meio do que sobra, a
 * mesa e as cadeiras das pontas com 1 casa livre dos 4 lados, perto do centro da sala. Na v1 ela ficava colada à
 * parede de baixo e o meio da 9x6 ficava vazio. Sem lugar, nada fica posto.
 */
function mesaNoMeio(a: Sala, mesa: TipoMobilia, cadeiras: readonly [TipoMobilia, TipoMobilia]): boolean {
  const { w, h } = pegadaLocal(a.s, mesa, 'norte')
  const cw = Math.max(...cadeiras.map((t) => pegadaLocal(a.s, t, 'oeste').w))
  const largo = w / 2 + FOLGA_DA_CADEIRA + cw
  const L = a.limite
  const centro = { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }
  const pontos: PontoLocal[] = []
  for (let dx = -MESA_ANDA_ATE; dx <= MESA_ANDA_ATE + 1e-9; dx += 0.5) for (let dy = -MESA_ANDA_ATE; dy <= MESA_ANDA_ATE + 1e-9; dy += 0.5) pontos.push({ x: centro.x + dx, y: centro.y + dy })
  pontos.sort((p, q) => Math.hypot(p.x - centro.x, p.y - centro.y) - Math.hypot(q.x - centro.x, q.y - centro.y))
  for (const p of pontos) {
    const roda = { x1: p.x - largo - 1, y1: p.y - h / 2 - 1, x2: p.x + largo + 1, y2: p.y + h / 2 + 1 }
    if (roda.x1 < L.x1 - 1e-6 || roda.y1 < L.y1 - 1e-6 || roda.x2 > L.x2 + 1e-6 || roda.y2 > L.y2 + 1e-6) continue
    if (ocupado(a, roda) || a.livres.some((z) => sobrepoe(roda, z))) continue
    const entrou = emGrupo(a.s, () => {
      if (porExato(a, 'mesa', mesa, p, 'norte', { chegada: [] }) === null) return false
      let postas = 0
      for (const [k, costas] of (['oeste', 'leste'] as const).entries()) {
        const c = pegadaLocal(a.s, cadeiras[k], costas).w
        const x = costas === 'oeste' ? p.x - w / 2 - FOLGA_DA_CADEIRA - c / 2 : p.x + w / 2 + FOLGA_DA_CADEIRA + c / 2
        if (porExato(a, 'cadeiras', cadeiras[k], { x, y: p.y }, costas, { chegada: LADOS.filter((l) => l !== OPOSTO[costas]) }) !== null) postas += 1
      }
      return postas === cadeiras.length
    })
    if (entrou) return true
  }
  return false
}

/** Monta a arrumação neste fundo; `false` = não serve aqui. */
function montar(a: Sala, arrumacao: ArrumacaoDaSala, novos: boolean): boolean {
  if (arrumacao === 'modernaPobre') {
    // C: o sofá na parede comprida (a de frente para a porta não; a sorte escolhe), a poltrona no canto, a mesa encostada.
    // Com os objetos de imagem, primeiro o L do sofá de canto (L-12).
    const comprida = (lado: Lado): number => (medidaDaParede(a, lado) >= Math.max(medidaDaParede(a, 'norte'), medidaDaParede(a, 'oeste')) ? 2 : 0)
    const sofa = (novos ? porSofaEmL(a, comprida) : null) ?? naParede(a, a.nomes.assento, 'sofa', { nota: comprida, pular: a.vez })
    if (sofa === null) return false
    a.firmes.add(sofa)
    if (naParede(a, a.nomes.poltrona('oeste'), 'poltrona', { canto: true }) === null) naParede(a, a.nomes.poltrona('oeste'), 'poltrona', { nota: comprida })
    if (!(casasDa(a) > SALA_DA_MESA_NO_MEIO && mesaNoMeio(a, 'mesaQuadrada', ['cadeira', 'cadeira']))) mesaNaParede(a, 'mesaQuadrada', ['cadeira', 'cadeira'])
    return true
  }
  // B rico grande: a lareira de coifa, se o grupo cabe na frente dela; senão, a de 2 (a coifa larga tirava o grupo).
  const coifa = arrumacao === 'solar' && a.padrao === 'rico' && medidaDaParede(a, 'norte') >= COIFA_A_PARTIR[0] && medidaDaParede(a, 'oeste') >= COIFA_A_PARTIR[1]
  const jeitos = jeitosDo(a, arrumacao)
  // L-1: a D média com os objetos de imagem tem a TV como foco (E27, E28), com o balanço (L-3) e a mesa de centro (L-2);
  // sem lugar para a TV, a lareira de sempre.
  const frente = novos && arrumacao === 'conversa' && a.padrao === 'medio' ? porTela(a) : null
  const sob = new Set<Colocada>()
  if (frente !== null) {
    // O grupo pelo bloco leve: a TV de 1,5 desloca o eixo meia casa, e o braço do U dividiria a casa com o sofá.
    if (!porGrupo(comBlocoLeve(a), jeitos)) return false
    porBalanco(a)
    const mesa = porMesaDeCentro(a, frente)
    if (mesa !== null) sob.add(mesa)
  } else if (!(coifa && comCoifa(a, jeitos))) {
    if (porFoco(a, 'lareira') === null) return false
    if (!porGrupo(a, jeitos)) return false
  }
  // L-11: a mesa do dono com o dossel vem antes do tapete (o tapete do grupo tomava as casas dela em toda B rica).
  const comDossel = novos && arrumacao === 'solar' && a.padrao === 'rico' && mesaDoDonoComDossel(a, pertoDoGrupo)
  // L-8: o piano de cauda na diagonal de um canto, antes das luzes, das cadeiras e dos extras (que tomavam os 4 cantos);
  // o tapete do grupo não passa por baixo dele.
  if (novos && arrumacao === 'conversa' && a.padrao === 'rico') porPianoNaDiagonal(a)
  // L-4 e L-5: as luzes da D ao lado do grupo, antes do tapete, que passa por baixo delas; até o alvo.
  if (novos && arrumacao === 'conversa')
    for (const [k, tipo] of LUZES_DA_CONVERSA[a.padrao].entries()) {
      if (!cabeMais(a, a.alvo)) break
      const luz = luzDoGrupo(a, 'luz', tipo, k > 0)
      if (luz !== null) sob.add(luz)
    }
  tapeteSobOGrupo(a, sob)
  // B: a mesa com tapete no lugar da quadrada (L-10), pelo bloco leve (1,25 de comprido: as cadeiras das pontas dividiriam a casa).
  const cadeiras: TipoMobilia[] = ['cadeiraDeEspaldarAlto', 'cadeira']
  const mesaQuadrada = (): boolean => (novos && mesaNaParede(comBlocoLeve(a), 'mesaComTapete', cadeiras, { nota: longeDoFoco })) || mesaNaParede(a, 'mesaQuadrada', cadeiras, { nota: longeDoFoco })
  if (arrumacao === 'solar' && a.padrao === 'rico' && !comDossel && !mesaDoDono(a)) mesaQuadrada()
  else if (arrumacao === 'solar') {
    if (a.s.sorte() < 0.5) mesaNaParede(a, 'mesaRedonda', cadeiras, { nota: longeDoFoco })
    else mesaQuadrada()
  } else if (arrumacao === 'fogoPobre') mesaNaParede(a, 'mesaDeCaixote', ['cadeiraRemendada'], { nota: longeDoFoco })
  return true
}

/** O comprimento da parede local `lado`, em casas. */
function medidaDaParede(a: Sala, lado: Lado): number {
  return aoLongoNorteSul(lado) ? a.s.u2 - a.s.u1 + 1 : a.s.v2 - a.s.v1 + 1
}

/** A cadeira que sobra até o piso de lugares, os extras até o alvo e o apoio até o piso de peças. */
function completar(a: Sala, arrumacao: ArrumacaoDaSala, novos: boolean): void {
  // Os lugares antes dos enfeites: a cadeira encostada precisa de parede livre (S13).
  for (let k = 0; k < 8 && lugaresPostos(a) < a.lugares[0] * dezenasDeCasas(a) && cabeMais(a, a.teto); k += 1) if (cadeiraQueSobra(a) === null) break
  for (const extra of OS_EXTRAS[arrumacao](a.padrao, novos)) {
    if (!cabeMais(a, a.alvo)) break
    if (lugaresDe(extra[1]) > 0 && lugaresPostos(a) + lugaresDe(extra[1]) > a.lugares[1] * dezenasDeCasas(a)) continue
    porExtra(a, extra)
  }
  const apoio = APOIO[a.epoca]
  for (let k = 0; k < VOLTAS_DO_APOIO * apoio.length && pecasPostas(a) < Math.min(a.teto, a.apoioAte ?? a.piso + FOLGA_DO_PISO) && cabeMais(a, a.teto); k += 1) porExtra(a, apoio[k % apoio.length])
}

/** As peças que contam na régua e no teto: o espelho pende da parede (L-7) e fica fora, como a pintura. */
const contaNaRegua = (pecas: readonly PecaPosta[]): number => pecas.filter((p) => p.peca !== PECA_DO_ESPELHO).length

/** O lugar é medido por 10 casas. */
const dezenasDeCasas = (a: Sala): number => ((a.s.u2 - a.s.u1 + 1) * (a.s.v2 - a.s.v1 + 1)) / 10

/**
 * As peças no mundo (a encostada até a face, que aqui já é quase zero), conferidas (`conferirNoMundo`). A solta leva o
 * giro solto (`Salao.giros`: desde a 3ª volta, o piano de cauda na diagonal; antes nada da sala girava, e o mapa é o mesmo).
 */
export function noMundo(s: Salao): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cols = s.e.colocadas
  const ajustes: AjusteNaParede[] = cols.map((c) => (c.costas !== undefined ? { ...puxaoAteAFace(s.g, c), graus: 0 } : { dx: 0, dy: 0, graus: s.giros.get(c) ?? 0 }))
  const pecas = empurrarAFila(cols, ajustes, cols.map(() => false)).map((aj, k) => pecaNoMundo(s.g, cols[k], aj))
  return conferirNoMundo(s.g, pecas, cols.map((c) => c.chao))
}

/** O quadro do salão com o fundo (o foco) no lado `fundo` da grade. */
export function salaoDoFundo(grade: GradeDaSala, fundo: Lado, reservada: Uint8Array, sorte: () => number): Salao {
  const k = LADOS.indexOf(fundo)
  let [u1, u2, v1, v2] = [Number.POSITIVE_INFINITY, -1, Number.POSITIVE_INFINITY, -1]
  for (let i = 0; i < grade.dentro.length; i += 1) {
    if (grade.dentro[i] !== 1) continue
    const { u, v } = casaLocal({ g: grade, k }, i)
    u1 = Math.min(u1, u)
    u2 = Math.max(u2, u)
    v1 = Math.min(v1, v)
    v2 = Math.max(v2, v)
  }
  const face = Math.max(0, ...(grade.paredes ?? []).filter((w) => !w.porta).map((w) => w.meia / grade.lado))
  // O teto do `salao.ts` não conta assento; quem segura a densidade aqui é o alvo de cada sala.
  return { g: grade, e: novoEstado(grade, reservada.slice()), sorte, k, u1, u2, v1, v2, face, teto: Number.MAX_SAFE_INTEGER, giros: new Map() }
}

const naFaixa = (f: FaixaDaSala, v: number | undefined): number => Math.min(f.max, Math.max(f.min, v ?? f.padrao))

export interface OpcoesDaArrumacaoDaSala {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** O teto de peças escolhido (`TETO_DE_PECAS`): a sala nunca passa dele. */
  readonly teto: number
  /** A quantidade da escolha (Pouca, Média, Muita; ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  readonly sala?: OpcoesDaSalaDeEstar
}

/**
 * A sala de estar na sala retangular, pela arrumação da época e da riqueza, se a variante a aceita
 * (`VarianteDoInterior.arrumacaoDaSala`). `null` = não vale aqui (desligada, a zona da Casa inteira, a sala pequena,
 * grande ou em L, nenhum fundo serve): o `arranjar` faz como sempre.
 */
export function arrumarSalaDeEstar(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoDaSala, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const arrumacao = arrumacaoDaCena(o.epoca, o.padrao)
  if (o.sala?.ligado === false || !(variante.arrumacaoDaSala ?? []).includes(arrumacao) || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MINIMO || t.casas > AREA_MAXIMA || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  // O foco nunca na parede da porta; a oposta a ela primeiro, na maioria das vezes.
  const fundos = LADOS.filter((l) => l !== daPorta)
    .map((l) => ({ l, nota: (daPorta !== undefined && l === OPOSTO[daPorta] ? 0.6 : 0) + sorte() }))
    .sort((p, q) => q.nota - p.nota)
    .map((x) => x.l)
  const d = DENSIDADE_DA_SALA[o.padrao]
  const alvoPedido = o.sala?.alvo === undefined || o.sala.alvo <= 0 ? d.alvo : naFaixa(ALVO_DA_SALA, o.sala.alvo)
  const casas = t.largura * t.altura
  // O teto escolhido pelo mestre manda sobre a régua (o piso desce junto, se preciso).
  const teto = Math.min(o.teto, Math.floor((d.teto * casas) / 100 + 1e-9))
  const piso = Math.min(teto, Math.ceil((d.piso * casas) / 100 - 1e-9))
  const alvo = alvoDaQuantidade({ piso, alvo: Math.max(piso, Math.min(teto, Math.round((Math.min(d.teto, Math.max(d.piso, alvoPedido)) * casas) / 100))), teto }, o.quantidade)
  // Os objetos de imagem (3ª volta, `lote2DaSala.ts`); desligados, a sala de antes.
  const novos = o.sala?.objetosDeImagem !== false
  let melhor: { nota: number; arranjo: Arranjo } | null = null
  // A vez: na C, os lugares do sofá (`VEZES_DO_SOFA`); nas outras, o grupo seguinte (`VEZES_DO_GRUPO`). A sala pequena de
  // 2 portas tem poucos jeitos que deixam a régua.
  // Na C com os objetos de imagem, as vezes do sofá correm duas vezes: com o L do sofá de canto (L-12) e, se nenhuma
  // fechou a régua, sem ele (o L toma a parede de 1 peça a mais e a 7x5 pobre ficava 1 peça abaixo do piso).
  const vezes = arrumacao === 'modernaPobre' ? VEZES_DO_SOFA * (novos ? 2 : 1) : VEZES_DO_GRUPO
  for (const fundo of fundos) for (let vez = 0; vez < vezes; vez += 1) {
    const s = salaoDoFundo(grade, fundo, reservada, sorte)
    const a: Sala = {
      s,
      epoca: o.epoca,
      padrao: o.padrao,
      nomes: nomesDa(variante, o.epoca, o.padrao),
      limite: { x1: s.u1 + s.face, y1: s.v1 + s.face, x2: s.u2 + 1 - s.face, y2: s.v2 + 1 - s.face },
      livres: [],
      pegadas: new Map(),
      grupo: new Set(),
      firmes: new Set(),
      foco: null,
      passagem: naFaixa(PASSAGEM_ATRAS, o.sala?.passagemAtras),
      meio: naFaixa(MEIO_LIVRE, o.sala?.meioLivre),
      alvo,
      piso,
      teto,
      apoioAte: apoioDaQuantidade(piso + FOLGA_DO_PISO, alvo, o.quantidade),
      lugares: LUGARES_DA_SALA[o.padrao],
      vez: arrumacao === 'modernaPobre' ? vez % VEZES_DO_SOFA : vez,
    }
    // A segunda volta da C é sem o L; o resto dos objetos de imagem segue como está.
    const emL = novos && vez < VEZES_DO_SOFA
    if (!montar(a, arrumacao, arrumacao === 'modernaPobre' ? emL : novos)) continue
    // L-7: o espelho pende da parede (não conta na régua nem no teto, `pecasPostas`) e escolhe a parede antes dos extras.
    if (novos && arrumacao === 'conversa') porEspelhos(a, ESPELHOS_DA_QUANTIDADE[o.quantidade ?? 'media'])
    completar(a, arrumacao, novos)
    const posto = noMundo(s)
    // O foco e o grupo não saem (nem na conferência no mundo, nem para abrir a passagem): sem eles, o próximo fundo.
    const chaves = new Set([...a.firmes].map((c) => `${c.peca}|${c.tipo}`))
    const firme = (p: PecaPosta): boolean => chaves.has(`${p.peca}|${p.tipo}`)
    if (posto.recusadas.some(firme)) continue
    // L-6: o para-fogo na boca da lareira (D rica), já no mundo, se o teto ainda tem vaga.
    const comTela = novos && arrumacao === 'conversa' && a.padrao === 'rico' ? comParaFogo(grade, posto.pecas, teto - contaNaRegua(posto.pecas)) : posto.pecas
    const pecas = chegaNoMundo(grade, comTela, firme)
    if (pecas === null) continue
    const lugares = pecas.reduce((t, p) => t + lugaresDe(p.tipo), 0)
    // O grupo do foco primeiro (2ª volta: o fundo que só fechava a régua com o foco sem grupo saía antes de um com grupo),
    // depois a régua da §6: o primeiro fundo que fecha tudo; senão, o que chega mais perto.
    const comGrupo = arrumacao === 'modernaPobre' || grupoDeVerdade(a)
    const nota = (comGrupo ? NOTA_DO_GRUPO : 0) + (contaNaRegua(pecas) >= piso ? 2 : 0) + (lugares >= a.lugares[0] * (casas / 10) - 1e-9 ? 2 : 0) + pecas.length / 100
    // L-14 (polimento A): o rádio na mesa encostada da C entra depois da nota (não muda o fundo escolhido nem a régua).
    const comOsDeCima = novos && arrumacao === 'modernaPobre' ? comRadio(grade, pecas, s.e.colocadas) : pecas
    if (nota >= NOTA_DO_GRUPO + 4) return { pecas: comOsDeCima, faltou: [], variante: variante.id, arrumacao }
    if (melhor === null || nota > melhor.nota) melhor = { nota, arranjo: { pecas: comOsDeCima, faltou: [], variante: variante.id, arrumacao } }
  }
  return melhor?.arranjo ?? null
}
