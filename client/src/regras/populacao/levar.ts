/**
 * "LEVAR PARA A POPULAÇÃO" (Cidade viva, parte 6, fatia d, 20/12/2026; plano
 * `docs/planos/cidade-viva/PARTE-6-POPULACAO-COMANDA-TUDO.md` §4): a área de gente de antes, sem zona, vira uma zona
 * nova com OS MESMOS VALORES, e a área passa a apontar para ela. Nada muda sozinho: só o clique do mestre leva.
 *
 * O que a zona leva da área (o que `efetivoDaArea` dá a ela sem zona): a quantidade (vira a lotação), o liga, o que
 * fazem, a % por hora, o senta, o susto e o balanço, sempre escritos na zona (nunca "o de cada sala"), para o efetivo
 * da área com a zona sair igual ao de antes. A roupa vai pelo uso: o lugar da área escolhe o uso (`USO_DO_LUGAR`).
 * Os moradores da zona são o maior entre a parte dela na repartição da cidade e a quantidade da área: o teto dos
 * moradores (`lib/vida/gente/area.ts`) não corta a sala que já tinha mais gente que a vila.
 *
 * Pura: entra a área, o lugar dela (o mapa decide: `desenhoDasAreas`), o nome e a cidade; sai a zona sem id. Quem
 * chama: a aba População e o cartão da sala (`components/populacao/levarParaAPopulacao.ts`), pela store.
 */
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { AreaDeGente, LugarDaGente } from '../../types/mapa/vida'
import type { Cidade, UsoDaZona, Zona } from '../../types/populacao'
import { moradoresDasZonasNovas } from './censo'
import { efetivoDaArea } from './efetivo'

/** A zona que o "Levar" cria, ainda sem id (a store dá o id). */
export type ZonaLevada = Omit<Zona, 'id' | 'moradoresPorCasa'>

/**
 * O uso que dá o mesmo lugar da roupa (`TABELA_DOS_USOS[uso].lugar`). PALPITE no `castelo`: nenhum uso tem a roupa do
 * castelo, e a mais perto é a do quartel (`militar`); é o único lugar que muda de roupa ao levar.
 */
export const USO_DO_LUGAR: Readonly<Record<LugarDaGente, UsoDaZona>> = {
  cidade: 'moradia',
  porto: 'porto',
  oficina: 'industria',
  templo: 'templo',
  militar: 'militar',
  castelo: 'militar',
  campo: 'campo',
}

/** O padrão da zona levada: a área de antes não tinha padrão; o médio é o do meio. */
export const PADRAO_DA_ZONA_LEVADA: PadraoDaZona = 'medio'

/** O nome da zona levada: o da sala; sem nome, este. */
export const NOME_DA_ZONA_LEVADA = 'Zona sem nome'

/** A zona com os valores que a área tem hoje (sem zona). */
export function zonaDaAreaLevada(area: AreaDeGente, lugar: LugarDaGente, nome: string | undefined, cidade: Pick<Cidade, 'moradores' | 'zonas'>): ZonaLevada {
  const hoje = efetivoDaArea({ ...area, zona: undefined })
  const uso = USO_DO_LUGAR[lugar]
  const padrao = PADRAO_DA_ZONA_LEVADA
  const [daReparticao = 0] = moradoresDasZonasNovas(cidade, [{ uso, padrao }])
  return {
    nome: nome?.trim() || NOME_DA_ZONA_LEVADA,
    uso,
    padrao,
    moradores: Math.max(daReparticao, hoje.quantidade),
    fazer: hoje.fazer,
    porHora: { ...hoje.porHora },
    lotacao: hoje.quantidade,
    ligada: hoje.ligada,
    senta: { ...hoje.senta },
    susto: { ...hoje.susto },
    balanco: { ...hoje.balanco },
  }
}
