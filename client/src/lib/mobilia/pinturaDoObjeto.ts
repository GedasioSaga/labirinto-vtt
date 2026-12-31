/**
 * A COR DO OBJETO (25/12/2026, pedido do dono: "Com a opção de colocar a cor de branco e azul fora outras cores"). O objeto
 * que pinta tem duas tintas: o CORPO e a FAIXA. O desenho dele é uma imagem neutra com uma máscara, e as duas tintas entram
 * na hora de pintar (`texturas/moveisDeImagem/tingir.ts`); metal, vidro, fio e luz não mudam.
 *
 * As duas moram nos campos que o objeto já tinha: o corpo em `Prop.mobiliaCor`, a faixa em `Prop.mobiliaCorDaLinha`.
 * Ausentes = as de fábrica. Por isso o arquivo do mapa, a rede e os conjuntos salvos não mudaram nada.
 *
 * As cores prontas são por FAMÍLIA (26/12/2026, o Cassino): o que é branco e azul na Marinha é vermelho e dourado no salão.
 *
 * OUTRO OBJETO COM COR À ESCOLHA: a imagem neutra e a máscara no estúdio (`pinta: true` no `.json` dele, e a `paleta` se a
 * família não for a da Marinha) e pronto, o painel, o menu de vários e a cor lembrada saem daqui. Pura: sem React, Pixi, rede nem store.
 */
import { IDS_DA_MARINHA_DE_GUERRA, IDS_DAS_MEGAS, type IdDaBasePorFora, type IdDaMarinhaDeGuerra, type IdDaMega } from './doMovelDaArteNova/ids'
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

type CoresProntas = readonly [CorPronta, ...CorPronta[]]

/** As cores prontas de uma família de objetos e o nome das duas tintas nela. */
export interface PaletaDoObjeto {
  /** Na ordem do painel; a 1ª é a de fábrica e o mapa não a grava. */
  readonly prontas: CoresProntas
  readonly corpo: string
  readonly faixa: string
}

/** As da Marinha, e de quem não diz a família. */
export const CORES_PRONTAS: CoresProntas = [
  { id: 'brancoEAzul', nome: 'Branco e azul', corpo: '#e4e3da', faixa: '#35618f' },
  { id: 'cinzaNaval', nome: 'Cinza naval', corpo: '#8f999f', faixa: '#59646c' },
  { id: 'azulMarinhoEDourado', nome: 'Azul-marinho e dourado', corpo: '#34496b', faixa: '#bb9a4d' },
  { id: 'verdeMilitar', nome: 'Verde militar', corpo: '#6d7a55', faixa: '#464f38' },
  { id: 'vermelhoEPreto', nome: 'Vermelho e preto', corpo: '#a0463b', faixa: '#3f3e42' },
  { id: 'madeiraELatao', nome: 'Madeira e latão', corpo: '#8f6a47', faixa: '#b2914f' },
]

export type IdDaPaleta = 'marinha' | 'salao' | 'feltro'

export const PALETAS: Readonly<Record<IdDaPaleta, PaletaDoObjeto>> = {
  marinha: { prontas: CORES_PRONTAS, corpo: 'Corpo', faixa: 'Faixa' },
  // O Cassino (26/12/2026): as máquinas e os móveis do salão.
  salao: {
    prontas: [
      { id: 'vermelhoEDourado', nome: 'Vermelho e dourado', corpo: '#a32a30', faixa: '#d2a24a' },
      { id: 'pretoEDourado', nome: 'Preto e dourado', corpo: '#34323a', faixa: '#d2a24a' },
      { id: 'roxoERosa', nome: 'Roxo e rosa', corpo: '#5b3a86', faixa: '#d977a8' },
      { id: 'azulEPrata', nome: 'Azul e prata', corpo: '#2f5688', faixa: '#b9c2c8' },
      { id: 'verdeEDourado', nome: 'Verde e dourado', corpo: '#2f6b4a', faixa: '#d2a24a' },
      { id: 'madeiraELatao', nome: 'Madeira e latão', corpo: '#8f6a47', faixa: '#b2914f' },
    ],
    corpo: 'Corpo',
    faixa: 'Detalhe',
  },
  // As mesas de jogar: o pano e a borda.
  feltro: {
    prontas: [
      { id: 'verdeEMogno', nome: 'Verde e mogno', corpo: '#2c7a52', faixa: '#5a3524' },
      { id: 'vermelhoEPreto', nome: 'Vermelho e preto', corpo: '#9c2b33', faixa: '#2f2b2e' },
      { id: 'azulEPreto', nome: 'Azul e preto', corpo: '#2d5a92', faixa: '#2f2b2e' },
      { id: 'vinhoEDourado', nome: 'Vinho e dourado', corpo: '#6d2338', faixa: '#b98f45' },
      { id: 'roxoEPreto', nome: 'Roxo e preto', corpo: '#54386f', faixa: '#2f2b2e' },
      { id: 'grafiteEMogno', nome: 'Grafite e mogno', corpo: '#45474d', faixa: '#5a3524' },
    ],
    corpo: 'Feltro',
    faixa: 'Borda',
  },
}

const FORMA_DA_COR = /^#[0-9a-f]{6}$/

/**
 * As peças DESENHADAS POR CÓDIGO que também têm as duas tintas (30/12/2026): a pedra branca com faixa da base de transmissão, na paleta da
 * Marinha. Nelas a tinta entra no próprio desenho (`corpo` e `faixa`, em `texturas/meioTermo/moveis/index.ts`) e na chave da imagem.
 */
const DESENHADAS_COM_TINTA: ReadonlySet<string> = new Set<IdDaBasePorFora | IdDaMarinhaDeGuerra | IdDaMega>([
  'torreFarol', 'torreaoComFaixa', 'guaritaDePedra', 'antenaMastro', 'geradorDeFora', 'caixaDeForca', 'posteDeAltoFalantes', 'holofoteDeVigia', 'heliceDeVento',
  'portaoDaBase', 'muretaDaBase', 'circuloDePouso',
  ...IDS_DA_MARINHA_DE_GUERRA,
  ...IDS_DAS_MEGAS,
])
/** As peças de antes que só têm as duas tintas na versão que nasceu com a base de pedra e a faixa. */
const COM_TINTA_NA_VERSAO: ReadonlyMap<string, string> = new Map([['antenaGiratoria', 'colossal'], ['torreDeHastes', 'grande']])

export const ehDesenhadaComTinta = (tipo: string | undefined, versao: string | undefined): boolean =>
  tipo !== undefined && (DESENHADAS_COM_TINTA.has(tipo) || (versao !== undefined && COM_TINTA_NA_VERSAO.get(tipo) === versao))

/** O objeto tem as duas tintas? A versão só decide nas peças de `COM_TINTA_NA_VERSAO`; sem ela, vale a 1ª. */
export function aceitaPintura(tipo: string | undefined, versao: string | undefined): boolean {
  return ehDesenhadaComTinta(tipo, versao) || (ehMovelDasSalas(tipo) && MOVEIS_DAS_SALAS[tipo].pinta === true)
}

export function idDaPaleta(tipo: string | undefined): IdDaPaleta {
  return (ehMovelDasSalas(tipo) ? MOVEIS_DAS_SALAS[tipo].paleta : undefined) ?? 'marinha'
}

/** As cores prontas do tipo e o nome das duas tintas dele. */
export function paletaDoObjeto(tipo: string | undefined): PaletaDoObjeto {
  return PALETAS[idDaPaleta(tipo)]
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
export function pinturaEmVigor(prop: { readonly mobilia?: string; readonly mobiliaVersao?: string; readonly mobiliaCor?: string; readonly mobiliaCorDaLinha?: string }): PinturaDoObjeto | null {
  if (!aceitaPintura(prop.mobilia, prop.mobiliaVersao)) return null
  const [deFabrica] = paletaDoObjeto(prop.mobilia).prontas
  return { corpo: lida(prop.mobiliaCor, deFabrica.corpo), faixa: lida(prop.mobiliaCorDaLinha, deFabrica.faixa) }
}

/** A cor pronta com estas tintas na família do tipo; `undefined` = é uma cor do mestre ("Sua cor"). */
export function corProntaDe(pintura: PinturaDoObjeto, paleta: PaletaDoObjeto = PALETAS.marinha): CorPronta | undefined {
  return paleta.prontas.find((pronta) => pronta.corpo === pintura.corpo && pronta.faixa === pintura.faixa)
}

/** O que gravar nos campos do objeto deste tipo: a tinta de fábrica dele volta como `null` (o campo sai do mapa). */
export function camposDaPintura({ corpo, faixa }: PinturaDoObjeto, tipo?: string): { cor: string | null; corDaLinha: string | null } {
  const [deFabrica] = paletaDoObjeto(tipo).prontas
  return { cor: corpo === deFabrica.corpo ? null : corpo, corDaLinha: faixa === deFabrica.faixa ? null : faixa }
}

/** A pintura igual em todos; `'misturada'` = há diferentes; `null` = algum deles não tem cor à escolha, ou não há nenhum. */
export function pinturaEmComum(objetos: readonly Parameters<typeof pinturaEmVigor>[0][]): PinturaDoObjeto | 'misturada' | null {
  const pinturas = objetos.map(pinturaEmVigor)
  const [primeira] = pinturas
  if (primeira === undefined || primeira === null || pinturas.includes(null)) return null
  return pinturas.every((p) => p !== null && p.corpo === primeira.corpo && p.faixa === primeira.faixa) ? primeira : 'misturada'
}
