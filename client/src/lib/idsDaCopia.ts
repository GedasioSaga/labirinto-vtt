/**
 * OS IDS QUE A CÓPIA TROCA (22/12/2026, bugs 11 e 37). A cópia (recortar e colar, "Duplicar cena") dá id novo a cada
 * sala, parede, objeto e luz, e o resto do mapa aponta para eles pelo id: o fogo diz em que salas está, a roda diz que
 * porta abre, o guarda diz em que sala mora. Aqui cada campo desses passa do id velho ao novo, num lugar só: campo novo
 * que guarde um id entra aqui e na cena de prova (`idsDaCopia.fixture.ts`).
 *
 * Ficam com quem copia, que já os troca ao criar a peça: `Region.parentId`, `Wall.regionId`, `Wall.desenhoId`, a marca
 * `planta` e `Light.attachedTokenId`. Id que não está na tabela fica como está.
 */
import { estatuasDoPuzzle } from '../puzzles/estatuas/estatuas'
import type { AutomacaoDoAcionavel, Desafio, EfeitoDaAutomacao, EstadoDoInterior, MapData, Pin, PinceladaDeTextura, Prop, TipoDeEfeito, Token } from '../types/map'
import type { LugarDoDesafio } from '../types/mapa/desafios'
import type { ArrumacaoGuardada, FestaNoLugar } from '../types/mapa/festaNoMapa'
import type { LinhaDoDia } from '../types/mapa/diaDaFicha'
import type { FraseDoPino, QuandoDoPino, RegraDoPino, TrilhaDePinos } from '../types/mapa/pinosDeIntencao'
import type { LugarNoMapa, TipoDePecaDoLugar } from '../types/mapa/lugares'
import type { BaseNoMapa, TipoDePecaDaBase } from '../types/mapa/marinha'
import type { MegaNoMapa, TipoDePecaDaMega } from '../types/mapa/megaestruturas'
import type { FormaDoRelevo } from '../types/mapa/relevo'
import type { SelectionKind } from '../types/tools'
import { comIdsDaMoradia } from '../regras/moradia/mudancas'
import { idDaMuralha } from '../regras/muralha/geometria'
import { casaDoChao } from './chaoDaPlanta'

/** Por tipo de item, o id velho e o novo de cada um que mudou. */
export type IdsTrocados = Partial<Record<SelectionKind, ReadonlyMap<string, string>>>

type Troca = (tipo: SelectionKind, id: string) => string

/** De que tipo do editor é cada peça de um lugar pronto. `null` = o mapa copiado guarda o mesmo id. */
const TIPO_DA_PECA: Readonly<Record<TipoDePecaDoLugar, SelectionKind | null>> = { chao: 'floor', sala: 'region', parede: 'wall', objeto: 'prop', arvore: 'carimbo', agua: 'agua', gente: null, escada: 'stair', plataforma: null, trilho: 'trilho', trem: null, risco: 'barranco' }
/** O mesmo, das bases da Marinha: a altura do relevo guarda o id dela. */
const TIPO_DA_PECA_DA_BASE: Readonly<Record<TipoDePecaDaBase, SelectionKind | null>> = { ...TIPO_DA_PECA, relevo: null }
/** O mesmo, das megaestruturas: o abismo e o elevador guardam o id deles. */
const TIPO_DA_PECA_DA_MEGA: Readonly<Record<TipoDePecaDaMega, SelectionKind | null>> = { ...TIPO_DA_PECA, abismo: null, ficha: 'token' }

/** De que tipo é o alvo de cada efeito da automação. `null` = não mora no mapa, ou o mapa copiado guarda o mesmo id (o gás). */
const ALVO_DO_EFEITO: Readonly<Record<TipoDeEfeito, SelectionKind | null>> = {
  comporta: 'prop',
  versao: 'prop',
  ralo: 'prop',
  passagem: 'prop',
  porta: 'wall',
  nivel: 'agua',
  enchente: 'agua',
  luz: 'light',
  perigo: 'region',
  esteira: 'region',
  avisar: 'region',
  gas: null,
  // O relevo copiado guarda o id das formas dele.
  vulcao: null,
  estado: null,
  relogio: null,
  revelar: 'region',
  mostrar: null,
  som: null,
  darItem: null,
  guardar: null,
  aparecer: null,
  batalha: null,
  avisarMestre: null,
  levar: null,
}

/** A lista com cada item trocado; nenhum mudou: a própria lista. */
function cadaUm<T>(lista: T[], troca: (item: T) => T): T[] {
  let mudou = false
  const nova = lista.map((item) => {
    const novo = troca(item)
    if (novo !== item) mudou = true
    return novo
  })
  return mudou ? nova : lista
}

function naAutomacao(automacao: AutomacaoDoAcionavel, id: Troca): AutomacaoDoAcionavel {
  const efeitos = cadaUm(automacao.efeitos, (efeito): EfeitoDaAutomacao => {
    const tipo = ALVO_DO_EFEITO[efeito.tipo]
    const alvo = tipo === null ? efeito.alvo : id(tipo, efeito.alvo)
    return alvo === efeito.alvo ? efeito : { ...efeito, alvo }
  })
  return efeitos === automacao.efeitos ? automacao : { ...automacao, efeitos }
}

function noObjeto(prop: Prop, id: Troca): Prop {
  const automacao = prop.automacao === undefined ? undefined : naAutomacao(prop.automacao, id)
  return automacao === prop.automacao ? prop : { ...prop, automacao }
}

/** O ESTADO DA SALA (item 19) guarda peças inteiras, com a casa da planta delas, e os ids do que ele pôs. */
function noEstado(estado: EstadoDoInterior, id: Troca): EstadoDoInterior {
  const guardada = (prop: Prop): Prop => ({
    ...noObjeto(prop, id),
    id: id('prop', prop.id),
    ...(prop.planta === undefined ? {} : { planta: { ...prop.planta, casa: id('region', prop.planta.casa) } }),
  })
  return {
    ...estado,
    mexidas: estado.mexidas.map(guardada),
    tiradas: estado.tiradas.map(guardada),
    postas: estado.postas.map((posta) => ({ ...posta, id: id(posta.kind, posta.id) })),
  }
}

function naTextura(passo: PinceladaDeTextura, id: Troca): PinceladaDeTextura {
  if (passo.tipo === 'sala') {
    const regiao = id('region', passo.regiao)
    return regiao === passo.regiao ? passo : { ...passo, regiao }
  }
  const casa = casaDoChao(passo)
  if (passo.tipo === 'balde' && casa !== undefined) return id('region', casa) === casa ? passo : { ...passo, planta: { casa: id('region', casa) } }
  if ((passo.tipo !== 'balde' && passo.tipo !== 'esvaziar') || passo.alvo.tipo === 'area') return passo
  const alvo = id(passo.alvo.tipo === 'regiao' ? 'region' : 'drawing', passo.alvo.id)
  return alvo === passo.alvo.id ? passo : { ...passo, alvo: { tipo: passo.alvo.tipo, id: alvo } }
}

/** A VIDA da ficha: a sala onde ela mora e, em cada hora do dia, a sala ou o móvel dela. */
function naVida(token: Token, id: Troca): Token {
  const vida = token.vida
  if (vida === undefined) return token
  const naLinha = (linha: LinhaDoDia): LinhaDoDia => {
    const { onde } = linha
    if (onde.t !== 'sala' && onde.t !== 'movel') return linha
    const novo = id(onde.t === 'sala' ? 'region' : 'prop', onde.id)
    return novo === onde.id ? linha : { ...linha, onde: { ...onde, id: novo } }
  }
  const sala = vida.sala === undefined ? undefined : id('region', vida.sala)
  const dia = vida.dia === undefined ? undefined : { ...vida.dia, dia: naLinha(vida.dia.dia), tarde: naLinha(vida.dia.tarde), noite: naLinha(vida.dia.noite) }
  const igual = sala === vida.sala && dia?.dia === vida.dia?.dia && dia?.tarde === vida.dia?.tarde && dia?.noite === vida.dia?.noite
  return igual ? token : { ...token, vida: { ...vida, ...(sala === undefined ? {} : { sala }), ...(dia === undefined ? {} : { dia }) } }
}

/** As estátuas e as marcas da galeria NO MAPA são objetos dele. */
function naGaleria(minigame: Desafio['minigame'], id: Troca): Desafio['minigame'] {
  if (minigame.jogo !== 'puzzle') return minigame
  const galeria = estatuasDoPuzzle(minigame.puzzle)
  if (galeria?.noMapa === undefined) return minigame
  const estatuas = galeria.noMapa.estatuas.map((e) => ({ ...e, propId: id('prop', e.propId) }))
  const marcas = galeria.noMapa.marcas.map((m) => ({ ...m, propId: id('prop', m.propId), ...(m.estatua === undefined ? {} : { estatua: id('prop', m.estatua) }) }))
  return { ...minigame, puzzle: { ...minigame.puzzle, futuro: { ...galeria, noMapa: { estatuas, marcas } } } }
}

/** AS FRASES DO PINO NOVO: a sala em que se entra, o pino que se usa antes, para quem é, e o alvo de cada bloco. */
function naRegraDoPino(regra: RegraDoPino, id: Troca): RegraDoPino {
  const frases = regra.frases === undefined ? undefined : cadaUm(regra.frases, (frase): FraseDoPino => {
    const lista = naAutomacao(frase.lista, id)
    const { quando } = frase
    const novo: QuandoDoPino = quando.tipo === 'entrar' ? { tipo: 'entrar', area: id('region', quando.area) } : quando.tipo === 'depois' ? { tipo: 'depois', pino: id('pin', quando.pino) } : quando
    const mesmoQuando = (quando.tipo === 'entrar' && novo.tipo === 'entrar' && novo.area === quando.area) || (quando.tipo === 'depois' && novo.tipo === 'depois' && novo.pino === quando.pino) || novo === quando
    return lista === frase.lista && mesmoQuando ? frase : { ...frase, quando: novo, lista }
  })
  const soPara = regra.soPara === undefined ? undefined : cadaUm(regra.soPara, (ficha) => id('token', ficha))
  if (frases === regra.frases && soPara === regra.soPara) return regra
  return { ...regra, ...(frases === undefined ? {} : { frases }), ...(soPara === undefined ? {} : { soPara }) }
}

const naTrilha = (trilha: TrilhaDePinos, id: Troca): TrilhaDePinos => ({ ...trilha, passos: cadaUm(trilha.passos, (passo) => (id('pin', passo.pinId) === passo.pinId ? passo : { ...passo, pinId: id('pin', passo.pinId) })) })

function noPino(pin: Pin, id: Troca): Pin {
  const novo: Pin = { ...pin }
  if (pin.portaLigada !== undefined) novo.portaLigada = id('wall', pin.portaLigada)
  if (pin.aguaLigada !== undefined) novo.aguaLigada = id('agua', pin.aguaLigada)
  if (pin.presoA !== undefined) novo.presoA = id('token', pin.presoA)
  if (pin.cabineContinua !== undefined) novo.cabineContinua = id('pin', pin.cabineContinua)
  if (pin.segredo?.abrePorta !== undefined) novo.segredo = { ...pin.segredo, abrePorta: id('wall', pin.segredo.abrePorta) }
  if (pin.passe?.fichas !== undefined) novo.passe = { ...pin.passe, fichas: pin.passe.fichas.map((ficha) => id('token', ficha)) }
  if (pin.automacao !== undefined) novo.automacao = naAutomacao(pin.automacao, id)
  if (pin.minigame !== undefined) novo.minigame = naGaleria(pin.minigame, id)
  if (pin.regra !== undefined) novo.regra = naRegraDoPino(pin.regra, id)
  const igual =
    novo.portaLigada === pin.portaLigada && novo.aguaLigada === pin.aguaLigada && novo.presoA === pin.presoA && novo.cabineContinua === pin.cabineContinua &&
    novo.segredo?.abrePorta === pin.segredo?.abrePorta && novo.automacao === pin.automacao && novo.minigame === pin.minigame && novo.regra === pin.regra && (novo.passe?.fichas ?? []).every((ficha, i) => ficha === pin.passe?.fichas?.[i])
  return igual ? pin : novo
}

/** O selo posto em cima de um objeto segue o objeto. */
function noLugar(lugar: LugarDoDesafio, id: Troca): LugarDoDesafio {
  return lugar.tipo === 'objeto' ? { ...lugar, propId: id('prop', lugar.propId) } : lugar
}

function noDesafio(desafio: Desafio, id: Troca): Desafio {
  const { quem } = desafio
  return {
    ...desafio,
    lugar: noLugar(desafio.lugar, id),
    minigame: naGaleria(desafio.minigame, id),
    ...(desafio.portaLigada === undefined ? {} : { portaLigada: id('wall', desafio.portaLigada) }),
    ...(desafio.barcoLigado === undefined ? {} : { barcoLigado: id('token', desafio.barcoLigado) }),
    ...(quem?.tokenId === undefined ? {} : { quem: { ...quem, tokenId: id('token', quem.tokenId) } }),
    ...(desafio.outrosLugares === undefined ? {} : { outrosLugares: desafio.outrosLugares.map((outro) => ({ ...outro, lugar: noLugar(outro.lugar, id) })) }),
  }
}

const naFesta = (festa: FestaNoLugar, id: Troca): FestaNoLugar => ({ ...festa, sala: id('region', festa.sala), pecas: festa.pecas.map((peca) => ({ ...peca, id: id('prop', peca.id) })) })

/** O lugar pronto aponta para cada peça que pôs, e para a placa com o nome. */
function noLugarPronto(lugar: LugarNoMapa, id: Troca): LugarNoMapa {
  const pecas = lugar.pecas.map((peca) => {
    const tipo = TIPO_DA_PECA[peca.tipo]
    return tipo === null ? peca : { ...peca, id: id(tipo, peca.id) }
  })
  return { ...lugar, pecas, ...(lugar.placa === undefined ? {} : { placa: id('prop', lugar.placa) }) }
}

/** A megaestrutura, do mesmo jeito. */
function naMega(mega: MegaNoMapa, id: Troca): MegaNoMapa {
  const pecas = mega.pecas.map((peca) => {
    const tipo = TIPO_DA_PECA_DA_MEGA[peca.tipo]
    return tipo === null ? peca : { ...peca, id: id(tipo, peca.id) }
  })
  return { ...mega, pecas, ...(mega.placa === undefined ? {} : { placa: id('prop', mega.placa) }) }
}

/** A base da Marinha, do mesmo jeito. */
function naBase(base: BaseNoMapa, id: Troca): BaseNoMapa {
  const pecas = base.pecas.map((peca) => {
    const tipo = TIPO_DA_PECA_DA_BASE[peca.tipo]
    return tipo === null ? peca : { ...peca, id: id(tipo, peca.id) }
  })
  return { ...base, pecas, ...(base.placa === undefined ? {} : { placa: id('prop', base.placa) }) }
}

/** A altura da muralha é da peça: com o id novo da peça, o dela muda junto. */
function naForma(forma: FormaDoRelevo, id: Troca): FormaDoRelevo {
  if (forma.tipo !== 'muralha' || forma.objeto === undefined) return forma
  const objeto = id('prop', forma.objeto)
  return objeto === forma.objeto ? forma : { ...forma, id: idDaMuralha(objeto), objeto }
}

/** O mapa com tudo o que aponta para um id velho de `ids` apontando para o novo. Tabelas vazias: o MESMO mapa. */
export function comIdsNovos(map: MapData, ids: IdsTrocados): MapData {
  if (Object.values(ids).every((tabela) => tabela === undefined || tabela.size === 0)) return map
  const id: Troca = (tipo, velho) => ids[tipo]?.get(velho) ?? velho
  const salas = (lista: string[]): string[] => cadaUm(lista, (sala) => id('region', sala))
  return {
    ...map,
    regions: cadaUm(map.regions, (sala) => (sala.estadoDoInterior === undefined ? sala : { ...sala, estadoDoInterior: noEstado(sala.estadoDoInterior, id) })),
    props: cadaUm(map.props, (prop) => noObjeto(prop, id)),
    pins: cadaUm(map.pins, (pin) => noPino(pin, id)),
    ...(map.trilhasDePinos === undefined ? {} : { trilhasDePinos: map.trilhasDePinos.map((trilha) => naTrilha(trilha, id)) }),
    tokens: cadaUm(map.tokens, (token) => naVida(token, id)),
    ...(map.texturas === undefined ? {} : { texturas: cadaUm(map.texturas, (passo) => naTextura(passo, id)) }),
    ...(map.hazards === undefined ? {} : { hazards: map.hazards.map((zona) => ({ ...zona, roomIds: salas(zona.roomIds) })) }),
    ...(map.perigos === undefined ? {} : { perigos: map.perigos.map((p) => ({ ...p, salas: salas(p.salas), ...(p.cinzas === undefined ? {} : { cinzas: salas(p.cinzas) }) })) }),
    ...(map.gatilhos === undefined ? {} : { gatilhos: map.gatilhos.map((g) => ({ ...g, regionId: id('region', g.regionId) })) }),
    ...(map.conveyors === undefined ? {} : { conveyors: map.conveyors.map((c) => ({ ...c, roomId: id('region', c.roomId) })) }),
    ...(map.gente === undefined ? {} : { gente: map.gente.map((area) => ({ ...area, sala: id('region', area.sala) })) }),
    ...(map.lugares === undefined ? {} : { lugares: map.lugares.map((lugar) => noLugarPronto(lugar, id)) }),
    ...(map.basesDaMarinha === undefined ? {} : { basesDaMarinha: map.basesDaMarinha.map((base) => naBase(base, id)) }),
    ...(map.megaestruturas === undefined ? {} : { megaestruturas: map.megaestruturas.map((mega) => naMega(mega, id)) }),
    ...(map.alturas === undefined ? {} : { alturas: cadaUm(map.alturas, (andar) => {
      const formas = cadaUm(andar.formas, (forma) => naForma(forma, id))
      return formas === andar.formas ? andar : { ...andar, formas }
    }) }),
    ...(map.moradia === undefined ? {} : { moradia: comIdsDaMoradia(map.moradia, (sala) => id('region', sala), (objeto) => id('prop', objeto), (pino) => id('pin', pino), (ficha) => id('token', ficha)) }),
    ...(map.bancasDaFeira === undefined ? {} : { bancasDaFeira: map.bancasDaFeira.map((b) => ({ ...b, sala: id('region', b.sala), ids: b.ids.map((banca) => id('prop', banca)) })) }),
    ...(map.festaNoMapa === undefined ? {} : { festaNoMapa: map.festaNoMapa.map((festa) => naFesta(festa, id)) }),
    ...(map.arrumacoesGuardadas === undefined ? {} : { arrumacoesGuardadas: map.arrumacoesGuardadas.map((g): ArrumacaoGuardada => {
      const [sala, props] = [id('region', g.sala), g.props.map((prop) => noObjeto({ ...prop, id: id('prop', prop.id) }, id))]
      return g.evento === 'feira' ? { ...g, sala, props, feira: { ...g.feira, sala, ids: g.feira.ids.map((banca) => id('prop', banca)) } } : { ...g, sala, props, festa: naFesta(g.festa, id) }
    }) }),
    ...(map.plataformas === undefined ? {} : { plataformas: map.plataformas.map((p) => (p.sala === undefined ? p : { ...p, sala: id('region', p.sala) })) }),
    ...(map.vidaDaCena?.proibidas === undefined ? {} : { vidaDaCena: { ...map.vidaDaCena, proibidas: salas(map.vidaDaCena.proibidas) } }),
    ...(map.desafios === undefined ? {} : { desafios: map.desafios.map((desafio) => noDesafio(desafio, id)) }),
    ...(map.documentos === undefined ? {} : { documentos: map.documentos.map((papel) => (papel.lugar.tipo === 'objeto' ? { ...papel, lugar: { ...papel.lugar, propId: id('prop', papel.lugar.propId) } } : papel)) }),
    ...(map.aguas === undefined
      ? {}
      : { aguas: cadaUm(map.aguas, (agua) => {
          const sala = agua.enchente === undefined ? undefined : id('region', agua.enchente.sala)
          return agua.enchente === undefined || sala === undefined || sala === agua.enchente.sala ? agua : { ...agua, enchente: { ...agua.enchente, sala } }
        }) }),
  }
}
