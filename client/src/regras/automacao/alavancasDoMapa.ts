/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: AS ALAVANCAS DO MAPA (fatia d2, 20/12/2026; plano
 * `docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §4, "Ver todas as alavancas do mapa"):
 * - `acionaveisDaCena`: todo acionável da cena (os 7 objetos que mudam o mundo e o pino Alavanca), com o nome que o
 *   mestre lê e o gesto da frase; é a lista do Livro › Cena › Alavancas do mapa;
 * - `quemMove`: o caminho inverso, "Movida por" na ficha do alvo (quem aponta para esta comporta, porta, água...);
 * - `temAlvoApagado`: o evento cujo alvo sumiu do mapa (a lista o marca, sem quebrar).
 * Pura: só o mapa e os nomes de `nomes.ts`; sem React, Pixi, rede nem store.
 */
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, MapData, TipoDeEfeito } from '../../types/map'
import { objetoComLista } from '../mundoQueMuda'
import { ehPlaca, modoDaPlaca, placaLigada } from '../placa/estado'
import { comMaiuscula, type GestoDoAcionavel } from './frases'
import { gestoDoAcionavel, nomeDoAlvo, nomeDoObjeto, type NomesDeFora } from './nomes'
import type { AcionavelNoMapa } from './toque'

/** Uma linha da lista: o acionável, o nome que o mestre lê ("Alavanca da roda"), o gesto e a lista dele. */
export interface AcionavelDaCena {
  acionavel: AcionavelNoMapa
  nome: string
  gesto: GestoDoAcionavel
  /** A placa de pressão que só vale enquanto há peso: a frase dela diz o que volta quando o peso sai. */
  enquanto?: boolean
  automacao: AutomacaoDoAcionavel | undefined
}

/** O que a ficha do alvo é: um objeto (a comporta, a versão), uma porta, uma água, uma luz, uma sala ou um gás. */
export type TipoDoAlvo = 'objeto' | 'porta' | 'agua' | 'luz' | 'sala' | 'gas' | 'vulcao'

/**
 * O tipo do alvo de cada efeito. `null` = o alvo não mora no mapa (o estado, o relógio) ou não é movido (o aviso só
 * fala à sala; ele não a muda).
 */
const ALVO_DO_EFEITO: Readonly<Record<TipoDeEfeito, TipoDoAlvo | null>> = {
  comporta: 'objeto',
  versao: 'objeto',
  ralo: 'objeto',
  vulcao: 'vulcao',
  passagem: 'objeto',
  porta: 'porta',
  nivel: 'agua',
  enchente: 'agua',
  luz: 'luz',
  perigo: 'sala',
  esteira: 'sala',
  gas: 'gas',
  avisar: null,
  estado: null,
  relogio: null,
  mostrar: null,
  som: null,
  darItem: null,
  guardar: null,
  aparecer: null,
  batalha: null,
  avisarMestre: null,
  revelar: 'sala',
  levar: null,
}

/** O nome do pino Alavanca: o que o mestre deu; sem nome, "Alavanca". */
const NOME_DO_PINO = 'Alavanca'

/** Todo acionável da cena, na ordem do mapa: os objetos primeiro, depois os pinos Alavanca. Todos os pisos. */
export function acionaveisDaCena(map: MapData): AcionavelDaCena[] {
  const objetos = map.props
    // A placa que só enfeita não aciona nada: não entra na lista.
    .filter((prop) => objetoComLista(prop.mobilia) && (!ehPlaca(prop) || placaLigada(prop)))
    .map((prop): AcionavelDaCena => ({ acionavel: { tipo: 'objeto', id: prop.id }, nome: comMaiuscula(nomeDoObjeto(prop).nome), gesto: gestoDoAcionavel(prop.mobilia), ...(ehPlaca(prop) ? { enquanto: modoDaPlaca(prop) === 'enquanto' } : {}), automacao: prop.automacao }))
  const pinos = map.pins
    .filter((pin) => pin.kind === 'alavanca')
    .map((pin): AcionavelDaCena => {
      const nome = pin.nome?.trim() ?? ''
      return { acionavel: { tipo: 'pino', id: pin.id }, nome: nome === '' ? NOME_DO_PINO : nome, gesto: 'puxar', automacao: pin.automacao }
    })
  return [...objetos, ...pinos]
}

/** O efeito aponta para este alvo (o id e o tipo; o id sozinho não basta, a porta e a água podem ter o mesmo). */
export function apontaPara(efeito: EfeitoDaAutomacao, alvo: { tipo: TipoDoAlvo; id: string }): boolean {
  return efeito.alvo === alvo.id && ALVO_DO_EFEITO[efeito.tipo] === alvo.tipo
}

/** "MOVIDA POR": os acionáveis com algum evento neste alvo, ligado ou não (a ligação existe), na ordem da lista. */
export function quemMove(map: MapData, alvo: { tipo: TipoDoAlvo; id: string }): AcionavelDaCena[] {
  return acionaveisDaCena(map).filter((a) => (a.automacao?.efeitos ?? []).some((efeito) => apontaPara(efeito, alvo)))
}

/** Algum evento aponta para o que sumiu do mapa (a porta apagada, o estado que saiu da aventura). */
export function temAlvoApagado(map: MapData, automacao: AutomacaoDoAcionavel | undefined, fora: NomesDeFora): boolean {
  return (automacao?.efeitos ?? []).some((efeito) => !(efeito.tipo === 'avisar' && efeito.valor === 'quemTocou') && nomeDoAlvo(map, efeito, fora) === null)
}
