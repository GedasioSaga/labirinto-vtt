/**
 * A COR DO OBJETO (25/12/2026, pedido do dono: "Com a opção de colocar a cor de branco e azul fora outras cores"). O objeto
 * que pinta tem duas tintas: o CORPO e a FAIXA. O desenho dele é uma imagem neutra com uma máscara, e as duas tintas entram
 * na hora de pintar (`texturas/moveisDeImagem/tingir.ts`); metal, vidro, fio e luz não mudam.
 *
 * As duas moram nos campos que o objeto já tinha: o corpo em `Prop.mobiliaCor`, a faixa em `Prop.mobiliaCorDaLinha`.
 * Ausentes = as de fábrica. Por isso o arquivo do mapa, a rede e os conjuntos salvos não mudaram nada.
 *
 * OUTRO OBJETO COM COR À ESCOLHA: a imagem neutra e a máscara no estúdio (`pinta: true` no `.json` dele) e pronto, o painel,
 * o menu de vários e a cor lembrada saem daqui. Pura: sem React, Pixi, rede nem store.
 */
import { ehMovelDasSalas, MOVEIS_DAS_SALAS } from './doMovelDeImagem/todos'

/** As duas tintas, em `#rrggbb` minúsculo. */
export interface PinturaDoObjeto {
  readonly corpo: string
  readonly faixa: string
}

export interface CorPronta extends PinturaDoObjeto {
  readonly id: string
  readonly nome: string
}

/** As cores prontas, na ordem do painel; a 1ª é a de fábrica e o mapa não a grava. */
export const CORES_PRONTAS: readonly [CorPronta, ...CorPronta[]] = [
  { id: 'brancoEAzul', nome: 'Branco e azul', corpo: '#e4e3da', faixa: '#35618f' },
  { id: 'cinzaNaval', nome: 'Cinza naval', corpo: '#8f999f', faixa: '#59646c' },
  { id: 'azulMarinhoEDourado', nome: 'Azul-marinho e dourado', corpo: '#34496b', faixa: '#bb9a4d' },
  { id: 'verdeMilitar', nome: 'Verde militar', corpo: '#6d7a55', faixa: '#464f38' },
  { id: 'vermelhoEPreto', nome: 'Vermelho e preto', corpo: '#a0463b', faixa: '#3f3e42' },
  { id: 'madeiraELatao', nome: 'Madeira e latão', corpo: '#8f6a47', faixa: '#b2914f' },
]

const DE_FABRICA: PinturaDoObjeto = CORES_PRONTAS[0]
const FORMA_DA_COR = /^#[0-9a-f]{6}$/

/** O tipo tem as duas tintas? */
export function aceitaPintura(tipo: string | undefined): boolean {
  return ehMovelDasSalas(tipo) && MOVEIS_DAS_SALAS[tipo].pinta === true
}

function lida(cor: string | undefined, deFabrica: string): string {
  const limpa = cor?.toLowerCase() ?? ''
  return FORMA_DA_COR.test(limpa) ? limpa : deFabrica
}

/** A pintura guardada neste computador; forma torta volta `null`. */
export function lerPintura(valor: unknown): PinturaDoObjeto | null {
  if (typeof valor !== 'object' || valor === null || !('corpo' in valor) || !('faixa' in valor)) return null
  const { corpo, faixa } = valor
  if (typeof corpo !== 'string' || typeof faixa !== 'string' || !FORMA_DA_COR.test(corpo) || !FORMA_DA_COR.test(faixa)) return null
  return { corpo, faixa }
}

/** As tintas que valem agora no objeto; `null` = ele não tem cor à escolha. */
export function pinturaEmVigor(prop: { readonly mobilia?: string; readonly mobiliaCor?: string; readonly mobiliaCorDaLinha?: string }): PinturaDoObjeto | null {
  if (!aceitaPintura(prop.mobilia)) return null
  return { corpo: lida(prop.mobiliaCor, DE_FABRICA.corpo), faixa: lida(prop.mobiliaCorDaLinha, DE_FABRICA.faixa) }
}

/** A cor pronta com estas tintas; `undefined` = é uma cor do mestre ("Sua cor"). */
export function corProntaDe(pintura: PinturaDoObjeto): CorPronta | undefined {
  return CORES_PRONTAS.find((pronta) => pronta.corpo === pintura.corpo && pronta.faixa === pintura.faixa)
}

/** O que gravar nos campos do objeto: a tinta de fábrica volta como `null` (o campo sai do mapa). */
export function camposDaPintura({ corpo, faixa }: PinturaDoObjeto): { cor: string | null; corDaLinha: string | null } {
  return { cor: corpo === DE_FABRICA.corpo ? null : corpo, corDaLinha: faixa === DE_FABRICA.faixa ? null : faixa }
}

/** A pintura igual em todos; `'misturada'` = há diferentes; `null` = algum deles não tem cor à escolha, ou não há nenhum. */
export function pinturaEmComum(objetos: readonly Parameters<typeof pinturaEmVigor>[0][]): PinturaDoObjeto | 'misturada' | null {
  const pinturas = objetos.map(pinturaEmVigor)
  const [primeira] = pinturas
  if (primeira === undefined || primeira === null || pinturas.includes(null)) return null
  return pinturas.every((p) => p !== null && p.corpo === primeira.corpo && p.faixa === primeira.faixa) ? primeira : 'misturada'
}
