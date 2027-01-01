/** O QUE A CIDADE PÕE SOZINHA, em grupos: o que é árvore, o que é moita, o que é pedra, o que é roça e o que é coisa de gente. Pura. */
import type { GrupoDoLugar } from '../../../types/mapa/tiradoDaCidade'
import type { NomeDaPecaDoQuintal, PecaDoQuintal } from '../blocoDoQuintal'

export const GRUPOS_DO_LUGAR: readonly GrupoDoLugar[] = ['arvores', 'moitas', 'pedras', 'rocas', 'coisas']
/** O que se planta. A barraca, o barco e o poço saem um por um, no clique. */
export const PLANTAS_DO_LUGAR: readonly GrupoDoLugar[] = ['arvores', 'moitas', 'pedras', 'rocas']
/** O que o botão das plantas em volta tira: a pedra é do terreno, e fica. */
export const PLANTAS_EM_VOLTA: ReadonlySet<GrupoDoLugar> = new Set(['arvores', 'moitas', 'rocas'])

const DO_NOME: readonly (readonly [nome: RegExp, grupo: GrupoDoLugar])[] = [
  [/^(copa|laranjeira|palmeira|pinheiro|acacia|metalica)/, 'arvores'],
  [/^(moita|arbusto|cacto|espinheiro)/, 'moitas'],
  [/^(rocha|rochedo|pedraDaPraia|arenito|escoria)/, 'pedras'],
]

/** O moinho é do mestre (`cidade.moinhos`), e nenhum grupo daqui o leva. O virado e o parado têm nome próprio no quintal, com o mesmo começo. */
export const ehMoinho = (nome: NomeDaPecaDoQuintal): boolean => nome.startsWith('moinho')

const grupos = new Map<NomeDaPecaDoQuintal, GrupoDoLugar | null>()
function grupoDoNome(nome: NomeDaPecaDoQuintal): GrupoDoLugar | null {
  let grupo = grupos.get(nome)
  if (grupo === undefined) {
    grupo = ehMoinho(nome) ? null : (DO_NOME.find(([regra]) => regra.test(nome))?.[1] ?? 'coisas')
    grupos.set(nome, grupo)
  }
  return grupo
}

/** `null` = é da casa, da rua, do monumento ou do mestre: nenhum pincel daqui o tira. */
export function grupoDaPeca(p: PecaDoQuintal): GrupoDoLugar | null {
  if (p.tipo === 'objeto') return grupoDoNome(p.peca)
  return p.tipo === 'roca' || (p.tipo === 'daAreia' && p.qual === 'leira') ? 'rocas' : null
}

/** Meia largura do desenho de tamanho 1, em casas. A primeira que serve. */
const MEIA_LARGURA: readonly (readonly [nome: RegExp, raio: number])[] = [
  [/^copa[456]/, 1.9], [/^(copa|palmeira|acacia)/, 1.35], [/^(laranjeira|pinheiro|metalica)/, 1.15],
  [/^moitaFlor|^arbusto/, 0.6], [/^(moita|cacto|espinheiro)/, 0.7],
  [/^rochedo/, 2.2], [/^(rocha|arenito)/, 1.3], [/^(pedraDaPraia|escoria)/, 0.6],
  [/^(navio|cargueiro)/, 5.5], [/^(pesqueiro|veleiro|velaAberta|balsa)/, 2.6], [/^bote/, 1.2], [/^guindaste/, 2],
  [/^campanario/, 2.6], [/^chafariz/, 2.2], [/^(barraca|tenda|carroca|torreEmRuina|camelo)/, 1.5], [/^(estatua|poco|horta|galinheiro|varal|troncos|banca|toldo|ossada|placa|chapa|sucata)/, 1.1],
]
const MEIA_LARGURA_DO_RESTO = 0.7

export const raioDoNome = (nome: NomeDaPecaDoQuintal): number => MEIA_LARGURA.find(([regra]) => regra.test(nome))?.[1] ?? MEIA_LARGURA_DO_RESTO

/** Quanto a peça toma em volta do meio dela, em casas. */
export const raioDaPeca = (p: PecaDoQuintal): number => (p.tipo === 'objeto' ? raioDoNome(p.peca) * p.tam : 'frente' in p ? Math.hypot(p.frente, p.fundo) / 2 : 1)
