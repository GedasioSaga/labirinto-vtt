import type { Prop, TipoMobilia } from '../../types/map'

/**
 * OS OBJETOS EM QUE SE COLHE (ideia 5 do dono, 25/12/2026): os que ganham a seção "O que se colhe aqui" na ficha. Nenhum
 * dá nada sozinho, nem a água do poço: quem põe a lista é o mestre.
 */
const MOVEIS_DA_COLHEITA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  // O laboratório.
  'estanteDePocoes', 'frascosDeRemedio', 'almofarizDeChao', 'fornalhaDeAlquimista', 'caldeirao',
  'prateleiraDeFrascos', 'prateleiraDePotes', 'prateleiraDeDeposito', 'prateleiraDeGarrafas', 'prateleiraDePratos',
  // O que cresce.
  'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'horta', 'canteiroDeFlores', 'laranjeiraEmCanteiro', 'plantacaoEmFileiras', 'vaso', 'estufaDeVidro', 'colmeia',
  // A água.
  'poco', 'chafariz', 'fonteDeParede', 'pia', 'piaDeColuna', 'lavatorioComJarro', 'tinaDeMadeira', 'cisterna', 'balde',
])

/** A ficha deste objeto mostra a seção? Também o objeto que já tem lista, se um dia o tipo dele sair daqui. */
export function temSecaoDeColheita(prop: Pick<Prop, 'mobilia' | 'colheita'>): boolean {
  return prop.colheita !== undefined || (prop.mobilia !== undefined && MOVEIS_DA_COLHEITA.has(prop.mobilia))
}
