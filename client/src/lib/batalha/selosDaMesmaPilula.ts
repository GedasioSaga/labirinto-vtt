import type { ModDoSelo, NaturezaDoSelo, SeloDaBatalha } from './combate'

/**
 * D33 (29/12/2026): um efeito com mais números do que cabem num selo (`MODS_POR_SELO_MAX`) nasce em partes: o Cansaço do
 * Overload e a Fadiga da forma, com oito atributos, são dois selos de mesmo nome. Quem olha vê um efeito só, então a tela
 * junta as partes numa pílula. O dado, o fio e o que se salva seguem em partes.
 *
 * Partes da mesma pílula: mesmo nome, turnos, natureza, pilhas e origem, todas com números e nenhum alvo repetido. Dois
 * "Queimando" sem número, ou dois "Fúria" que somam na mesma Força, são dois efeitos e seguem lado a lado.
 */
export interface SeloDeUmaPilula extends Partial<Pick<SeloDaBatalha, 'cartaoId' | 'donoId' | 'origem'>> {
  nome: string
  turnos: number | null
  mods?: readonly ModDoSelo[]
  natureza?: NaturezaDoSelo
  pilhas?: number
}

function saoPartes(partes: readonly SeloDeUmaPilula[], selo: SeloDeUmaPilula): boolean {
  const [primeira] = partes
  const mods = selo.mods ?? []
  if (primeira === undefined || mods.length === 0 || (primeira.mods?.length ?? 0) === 0) return false
  const mesmoEfeito =
    primeira.nome === selo.nome &&
    primeira.turnos === selo.turnos &&
    (primeira.natureza ?? 'condicao') === (selo.natureza ?? 'condicao') &&
    (primeira.pilhas ?? 1) === (selo.pilhas ?? 1) &&
    primeira.cartaoId === selo.cartaoId &&
    primeira.donoId === selo.donoId &&
    primeira.origem === selo.origem
  return mesmoEfeito && !partes.some((parte) => (parte.mods ?? []).some(({ alvo }) => mods.some((mod) => mod.alvo === alvo)))
}

/** Os selos de UMA ficha, as partes de cada pílula juntas, na ordem em que a primeira nasceu. */
function partesPorPilula<S extends SeloDeUmaPilula>(selos: readonly S[]): S[][] {
  const pilulas: S[][] = []
  for (const selo of selos) {
    const dela = pilulas.find((partes) => saoPartes(partes, selo))
    if (dela === undefined) pilulas.push([selo])
    else dela.push(selo)
  }
  return pilulas
}

/** A primeira parte com os números de todas; uma parte só = o MESMO selo. */
export function seloDaPilula<S extends SeloDeUmaPilula>(primeira: S, outras: readonly S[]): S {
  return outras.length === 0 ? primeira : { ...primeira, mods: [primeira, ...outras].flatMap((parte) => parte.mods ?? []) }
}

/** Os selos de UMA ficha como a tela os mostra: uma pílula por efeito. */
export function selosEmPilulas<S extends SeloDeUmaPilula>(selos: readonly S[]): S[] {
  return partesPorPilula(selos).flatMap(([primeira, ...outras]) => (primeira === undefined ? [] : [seloDaPilula(primeira, outras)]))
}

/** Todas as partes da pílula em que está o selo `seloId`; vazio = o selo não existe. */
export function partesDaPilula(selos: readonly SeloDaBatalha[] | undefined, seloId: string): SeloDaBatalha[] {
  const aberto = selos?.find((selo) => selo.id === seloId)
  if (aberto === undefined) return []
  const daFicha = (selos ?? []).filter((selo) => selo.tokenId === aberto.tokenId)
  return partesPorPilula(daFicha).find((partes) => partes.includes(aberto)) ?? [aberto]
}

/** Os números que o mestre digitou na pílula, cada um na parte que já tinha aquele alvo; o alvo novo, na menor delas. */
export function modsPorParte(partes: readonly Pick<SeloDaBatalha, 'mods'>[], mods: readonly ModDoSelo[]): ModDoSelo[][] {
  const daParte = partes.map((parte) => mods.filter(({ alvo }) => (parte.mods ?? []).some((mod) => mod.alvo === alvo)))
  for (const mod of mods) {
    if (daParte.some((lista) => lista.includes(mod))) continue
    daParte.reduce<ModDoSelo[] | undefined>((menor, lista) => (menor === undefined || lista.length < menor.length ? lista : menor), undefined)?.push(mod)
  }
  return daParte
}
