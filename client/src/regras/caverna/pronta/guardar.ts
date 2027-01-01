/**
 * TROCAR A CAVERNA SEM PERDER A MÃO DO MESTRE. A que sai se compara, célula a célula, com o que ela era quando nasceu: o que difere é o que ele mexeu,
 * e vai por cima da nova, com as partes, as plantas e pedras e as pontes que ele pôs. A cavada à mão é toda dele: fica o que está aberto. O que está
 * trancado fica de qualquer jeito, com tudo o que há dentro. Pura.
 */
import type { MapData } from '../../../types/map'
import type { AparenciaDaCaverna, CavernaDoMapa, EnfeitesDaCaverna, LigacaoDaCaverna, ParteDaCaverna } from '../../../types/mapa/caverna'
import { quantasCelulas, type CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { ENFEITES } from '../enfeites'
import { naoEscreve, type CenaDaCaverna } from '../gestos'
import { CELULAS, DESCONHECIDA, ROCHA, SEM, caixaDasMudancas, comCelulas, ehAberta, malhaInteira, type MedidaDaMalha } from '../malha'
import { CAMPOS_DA_APARENCIA, cavernaDoPiso, cenaDaCaverna, comAsPartes, comOGesto, comTudoNoLugar, larguraDaRocha } from '../noMapa'
import { cadaUma, celulasDe, ehEspaco, manchaDaCaixa, tem } from '../partes/celulas'
import { trocarPartes } from '../partes/compor'
import { dentroDe } from '../partes/dentro'
import { lugaresSeguros, type Seguro } from './cadeado'
import { comONascimento, comoNasceu } from './nascimento'

export interface OQueFica {
  /** A que sai. */
  readonly antes: CavernaDoMapa
  /** A água e as peças dela que o cadeado segurou no mapa. */
  readonly seguro: Seguro
  /** `false` = só o que está trancado. */
  readonly tudo: boolean
}

/** Mexeram nesta pronta antes de o nascimento dela ser guardado: só as partes, as plantas e as pedras se sabe que são do mestre. */
export const soAsPartesSaoDele = (caverna: CavernaDoMapa): boolean => caverna.pronta !== undefined && comoNasceu(caverna) === null

const mesmaLigacao = (a: LigacaoDaCaverna, b: LigacaoDaCaverna): boolean => a.que === b.que && a.largura === b.largura && a.cor === b.cor && a.a.join() === b.a.join() && a.b.join() === b.b.join()

/** O que vai por cima da nova célula a célula, sem contar o que as partes abrem: elas entram depois. */
function comAsCelulas(map: MapData, piso: number, { antes, tudo }: OQueFica, nasceu: CavernaDoMapa | null, lugares: readonly CelulasNaCaixa[]): MapData {
  const nova = cavernaDoPiso(map, piso)
  if (nova === undefined) return map
  const cena = cenaDaCaverna(map, piso, { casca: 0, irregular: 0 })
  const [velhas, deBaixo] = [malhaInteira(antes.blocos, cena), malhaInteira(antes.embaixo, cena, DESCONHECIDA)]
  const semParte = (q: number): number => (deBaixo[q] === DESCONHECIDA ? velhas[q] : deBaixo[q])
  const celulas = cena.celulas.slice()
  if (tudo && (nasceu !== null || antes.pronta === undefined)) {
    const deFabrica = nasceu === null ? null : malhaInteira(nasceu.blocos, cena)
    for (let q = 0; q < celulas.length; q += 1) {
      const aqui = semParte(q)
      if (aqui === SEM || naoEscreve(cena.reservas[q]) || (deFabrica === null ? !ehAberta(aqui) : aqui === deFabrica[q])) continue
      // A rocha que nasceu em volta do que ele cavou só ocupa o vazio: por cima da nova, ela fecharia um salão.
      if (aqui !== ROCHA || deFabrica?.[q] !== SEM || celulas[q] === SEM) celulas[q] = aqui
    }
  }
  const todaDeRocha = larguraDaRocha(map, piso) === null
  for (const lugar of lugares) {
    cadaUma(lugar, (i, j) => {
      const q = j * cena.L + i
      if (i >= cena.L || j >= cena.A || naoEscreve(cena.reservas[q])) return
      const aqui = semParte(q)
      // Embaixo da parte, o que não está aberto segue a rocha da nova: é o que aparece se um dia ela sair dali.
      celulas[q] = ehAberta(aqui) || deBaixo[q] === DESCONHECIDA ? aqui : todaDeRocha ? ROCHA : antes.casca === undefined ? SEM : aqui
    })
  }
  // A água que o cadeado segurou passa da beira da parte, e a nova não põe rocha sozinha embaixo de água: sem isto ela ficava em cima do vazio.
  if (todaDeRocha && lugares.length > 0) for (let q = 0; q < celulas.length; q += 1) if (celulas[q] === SEM && velhas[q] !== SEM && !naoEscreve(cena.reservas[q])) celulas[q] = ROCHA
  return comOGesto(map, piso, { cena: { ...cena, celulas }, caixa: caixaDasMudancas(cena, cena.celulas, celulas, [0, 0, cena.L / CELULAS, cena.A / CELULAS]) }, nova)
}

/** As partes que passam para a nova. Do nível solto em cima de uma trancada, só o pedaço que está nela. */
function partesQueFicam({ partes = [] }: CavernaDoMapa, tudo: boolean): ParteDaCaverna[] {
  if (tudo) return [...partes]
  const trancadas = partes.filter((p) => p.trancada === true).map(celulasDe)
  return partes.flatMap((p): ParteDaCaverna[] => {
    if (p.trancada === true) return [p]
    if (ehEspaco(p)) return []
    const c = celulasDe(p)
    const dentro = c.dentro.map((v, q) => (v === 1 && trancadas.some((t) => tem(t, c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L))) ? 1 : 0))
    if (quantasCelulas({ dentro }) === quantasCelulas(c)) return [p]
    const celulas = manchaDaCaixa({ ...c, dentro })
    return celulas === null ? [] : [{ ...p, celulas }]
  })
}

function comEstasPartes(map: MapData, piso: number, partes: readonly ParteDaCaverna[]): MapData {
  const nova = cavernaDoPiso(map, piso)
  if (nova === undefined || partes.length === 0) return map
  const largura = larguraDaRocha(map, piso)
  const cena: CenaDaCaverna = cenaDaCaverna(map, piso, { casca: typeof largura === 'number' ? largura : 0, irregular: 0 })
  const { feito, ...doAndar } = trocarPartes({ cena, partes: [], embaixo: [], fina: largura !== null }, [], partes)
  return comAsPartes(comOGesto(map, piso, feito, nova), piso, doAndar)
}

/** O que ele tirou e pôs de planta e pedra, só nestes lugares. */
function enfeitesDaqui(enfeites: EnfeitesDaCaverna | undefined, lugares: readonly CelulasNaCaixa[], medida: MedidaDaMalha): EnfeitesDaCaverna | undefined {
  const ficam = ENFEITES.flatMap((que) => {
    const blocos = enfeites?.[que]
    if (blocos === undefined) return []
    const [marcas, daqui] = [malhaInteira(blocos, medida, 0), new Uint8Array(medida.L * medida.A)]
    for (const lugar of lugares) cadaUma(lugar, (i, j) => { if (i < medida.L && j < medida.A) daqui[j * medida.L + i] = marcas[j * medida.L + i] })
    const novos = comCelulas([], daqui, medida, undefined, 0)
    return novos.length === 0 ? [] : [[que, novos] as const] // as const: o par, e não uma lista
  })
  return ficam.length === 0 ? undefined : Object.fromEntries(ficam)
}

/** A da nova, com as escolhas de aparência que ele mudou depois de a outra nascer. */
function comAAparenciaDele(nova: AparenciaDaCaverna, antes: AparenciaDaCaverna, nasceu: AparenciaDaCaverna): AparenciaDaCaverna {
  const feita = { ...nova }
  const levar = <K extends keyof AparenciaDaCaverna>(campo: K): void => {
    if (antes[campo] !== nasceu[campo]) feita[campo] = antes[campo]
  }
  CAMPOS_DA_APARENCIA.forEach((campo) => levar(campo))
  return feita
}

export function comOQueEraMeu(map: MapData, piso: number, fica: OQueFica): { readonly map: MapData; readonly avisos: readonly string[] } {
  const { antes, tudo, seguro } = fica
  const [nasceu, lugares] = [comoNasceu(antes), lugaresSeguros(antes)]
  const com = comEstasPartes(comAsCelulas(map, piso, fica, nasceu, lugares), piso, partesQueFicam(antes, tudo))
  const nova = cavernaDoPiso(com, piso)
  if (nova === undefined) return comTudoNoLugar(com, piso)
  const noLugar = dentroDe(lugares)
  const ehDele = (l: LigacaoDaCaverna): boolean => (noLugar(l.a) && noLugar(l.b)) || (tudo && (antes.pronta === undefined || (nasceu !== null && nasceu.ligacoes?.some((outra) => mesmaLigacao(l, outra)) !== true)))
  let ultimo = Math.max(0, ...(nova.ligacoes ?? []).map((l) => Number(l.id.slice(1))))
  const dele = (antes.ligacoes ?? []).filter(ehDele).map((l) => {
    ultimo += 1
    return { ...l, id: `c${ultimo}` }
  })
  const enfeites = tudo ? antes.enfeites : enfeitesDaqui(antes.enfeites, lugares, cenaDaCaverna(com, piso, { casca: 0, irregular: 0 }))
  const inteira: CavernaDoMapa = {
    ...nova,
    ...(enfeites === undefined ? {} : { enfeites }),
    ...(tudo && nasceu !== null ? { aparencia: comAAparenciaDele(nova.aparencia, antes.aparencia, nasceu.aparencia) } : {}),
    ...(tudo && nasceu !== null && antes.degrau !== nasceu.degrau ? { degrau: antes.degrau } : {}),
    ...(dele.length === 0 ? {} : { ligacoes: [...(nova.ligacoes ?? []), ...dele] }),
    // O que o cadeado segurou continua sendo da caverna do botão: solto, a próxima troca o leva.
    ...(nova.pronta === undefined || antes.pronta === undefined ? {} : { pronta: { ...nova.pronta, pecas: [...nova.pronta.pecas, ...antes.pronta.pecas.filter((id) => seguro.pecas.has(id))], aguas: [...nova.pronta.aguas, ...antes.pronta.aguas.filter((id) => seguro.aguas.has(id))] } }),
  }
  const pronto = comTudoNoLugar({ ...com, cavernas: (com.cavernas ?? []).map((c) => (c === nova ? inteira : c)) }, piso)
  // O que é dele continua sendo dele na próxima troca: esta nasceu sem nada disso.
  return { ...pronto, map: comONascimento(map, pronto.map) }
}
