import type { AcoesExtras, TurnosDaCena } from '../turnos'
import type { CombateNaVez, LinhaDoRegistro, MudancasDaVez, Reversao, SeloNaVez } from './tipos'
import { type CombateDoPersonagem, combateVazio, type DePeNoSelo, type SeloDaBatalha } from '../combate'
import { campoSemALinha, combateSemALinha, comValor, numeroDe } from './semALinha'
import { passivasLigadas } from '../passivas'

/**
 * A troca de vez no registro (corte de `registro.ts`, Fase 3): o que a vez mudou (`mudancasDaVez`), a
 * vez desfeita nos turnos e o que a foto da vez perde quando outra linha é desfeita (selos, gasto,
 * recarga). Importe de `registro.ts`, como sempre.
 */

/**
 * Conserto das fichas F1 (bug 3): o que a troca de vez mudou de `antes` para
 * `depois` (as extras que saíram, o combate de quem mudou, os selos que
 * descontaram ou acabaram). Nada = `undefined`.
 */
export function mudancasDaVez(antes: TurnosDaCena, depois: TurnosDaCena): MudancasDaVez | undefined {
  const extras: Record<string, AcoesExtras> = {}
  for (const [cartaId, extra] of Object.entries(antes.extras)) if (!Object.hasOwn(depois.extras, cartaId)) extras[cartaId] = extra
  const combates: CombateNaVez[] = []
  for (const [personagemId, combate] of Object.entries(depois.combate ?? {})) {
    const deAntes = antes.combate?.[personagemId]
    if (combate !== deAntes) combates.push({ personagemId, antes: deAntes ?? null, depois: combate })
  }
  const selos: SeloNaVez[] = []
  const selosDepois = new Map((depois.selos ?? []).map((selo) => [selo.id, selo]))
  for (const selo of antes.selos ?? []) {
    const depoisDele = selosDepois.get(selo.id) ?? null
    if (depoisDele !== selo) selos.push({ antes: selo, depois: depoisDele })
  }
  const ficam = new Set((depois.lembretesDaMarca ?? []).map((lembrete) => lembrete.id))
  const vencidos = (antes.lembretesDaMarca ?? []).filter((lembrete) => !ficam.has(lembrete.id))
  const mudou: MudancasDaVez = {
    ...(vencidos.length === 0 ? {} : { lembretesDaMarca: vencidos }),
    ...(Object.keys(extras).length === 0 ? {} : { extras }),
    ...(combates.length === 0 ? {} : { combates }),
    ...(selos.length === 0 ? {} : { selos }),
  }
  return Object.keys(mudou).length === 0 ? undefined : mudou
}

/** O "De pé" cujos turnos a vez tinha esgotado volta a contar. */
function semOFim(dePe: DePeNoSelo): DePeNoSelo {
  const { fim: _fim, ...resto } = dePe
  return resto
}

/** O selo de agora com o desconto da vez desfeito, campo a campo: o que alguém mudou depois (o mestre editou os turnos) fica. */
function seloSemAVez(atual: SeloDaBatalha, antes: SeloDaBatalha, depois: SeloDaBatalha): SeloDaBatalha {
  const turnos = campoSemALinha(atual.turnos, antes.turnos, depois.turnos)
  const contado = campoSemALinha(atual.contadoNaRodada, antes.contadoNaRodada, depois.contadoNaRodada)
  const naCarta = campoSemALinha(atual.contadoNaCarta, antes.contadoNaCarta, depois.contadoNaCarta)
  const dePe = atual.dePe?.fim === true && antes.dePe?.fim !== true ? semOFim(atual.dePe) : atual.dePe
  if (turnos === atual.turnos && contado === atual.contadoNaRodada && naCarta === atual.contadoNaCarta && dePe === atual.dePe) return atual
  const { contadoNaRodada: _contado, contadoNaCarta: _naCarta, dePe: _dePe, ...resto } = atual
  return { ...resto, ...(dePe === undefined ? {} : { dePe }), turnos, ...(contado === undefined ? {} : { contadoNaRodada: contado }), ...(naCarta === undefined ? {} : { contadoNaCarta: naCarta }) }
}

/** Os selos de agora sem o desconto da vez: o descontado volta 1 (se ainda está lá); o que acabou volta no fim (se não voltou por outro caminho). */
function selosSemAVez(atual: readonly SeloDaBatalha[], mudancas: readonly SeloNaVez[]): readonly SeloDaBatalha[] {
  let volta = atual
  for (const { antes, depois } of mudancas) {
    const indice = volta.findIndex((selo) => selo.id === antes.id)
    const agora = volta[indice]
    if (depois === null) {
      if (agora === undefined) volta = [...volta, antes]
      continue
    }
    // Saiu depois da vez (desligado, desfeito, tirado pelo mestre): não volta.
    if (agora === undefined) continue
    const seloDeVolta = seloSemAVez(agora, antes, depois)
    if (seloDeVolta === agora) continue
    const lista = [...volta]
    lista[indice] = seloDeVolta
    volta = lista
  }
  return volta
}

/** Os turnos de agora sem o que a vez mudou (`mudancasDaVez`), e nada mais. */
export function semAVez(turnos: TurnosDaCena, mudou: MudancasDaVez): TurnosDaCena {
  let volta = turnos
  if (mudou.extras !== undefined) {
    // A extra que saiu volta; a carta que ganhou outra extra depois fica com a nova.
    const extras: Record<string, AcoesExtras> = { ...volta.extras }
    for (const [cartaId, extra] of Object.entries(mudou.extras)) if (!Object.hasOwn(extras, cartaId)) extras[cartaId] = extra
    volta = { ...volta, extras }
  }
  if (mudou.combates !== undefined) {
    const combate: Record<string, CombateDoPersonagem> = { ...(volta.combate ?? {}) }
    for (const { personagemId, antes, depois } of mudou.combates) {
      combate[personagemId] = combateSemALinha(combate[personagemId] ?? combateVazio(), antes ?? combateVazio(), depois, passivasLigadas(volta.selos, personagemId), true)
    }
    volta = { ...volta, combate }
  }
  if (mudou.selos !== undefined) volta = { ...volta, selos: selosSemAVez(volta.selos ?? [], mudou.selos) }
  // F2 (fatia E): o lembrete da marca que venceu volta (se não voltou por outro caminho).
  if (mudou.lembretesDaMarca !== undefined) {
    const agora = volta.lembretesDaMarca ?? []
    const voltam = mudou.lembretesDaMarca.filter((lembrete) => !agora.some((outro) => outro.id === lembrete.id))
    if (voltam.length > 0) volta = { ...volta, lembretesDaMarca: [...agora, ...voltam] }
  }
  return volta
}

/** O selo foi posto por uma linha que já foi desfeita (a parte "selo" que o criou). A linha que saiu do teto conta como de pé. */
function seloDeLinhaDesfeita(registro: readonly LinhaDoRegistro[], seloId: string): boolean {
  return registro.some((linha) => linha.desfeita !== undefined && partesDe(linha.reversao).some((parte) => parte.tipo === 'selo' && parte.seloId === seloId && parte.antes === null))
}

/**
 * Bug 3: a reversão da vez como o Desfazer deve aplicá-la AGORA: o selo que
 * acabou na vez e cuja linha (o golpe que o pôs) foi desfeita depois não
 * volta. Nada a tirar = a MESMA reversão.
 */
export function vezSemOsSelosDesfeitos(registro: readonly LinhaDoRegistro[], reversao: Extract<Reversao, { tipo: 'vez' }>): Extract<Reversao, { tipo: 'vez' }> {
  const selos = reversao.mudou?.selos
  if (reversao.mudou === undefined || selos === undefined) return reversao
  const ficam = selos.filter(({ antes, depois }) => depois !== null || !seloDeLinhaDesfeita(registro, antes.id))
  if (ficam.length === selos.length) return reversao
  const { selos: _selos, ...resto } = reversao.mudou
  return { ...reversao, mudou: ficam.length === 0 ? resto : { ...resto, selos: ficam } }
}

/**
 * Bug 3 ("o jogador quer trocar a ação"): a `linha` desfeita é de uma vez que
 * já passou. O gasto dela sai também dos gastos guardados na primeira linha
 * "Vez" de pé depois dela (a que encerrou aquela vez), como o Desfazer faria
 * dentro da vez. Sem isso, o Desfazer da Vez devolveria a ação gasta por uma
 * linha já desfeita. Nada a mudar = o MESMO registro.
 */
export function semOGastoNaFotoDaVez(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): readonly LinhaDoRegistro[] {
  const gastos = partesDe(linha.reversao).filter((parte): parte is Extract<Reversao, { tipo: 'gasto' }> => parte.tipo === 'gasto')
  if (gastos.length === 0) return registro
  const indice = registro.findIndex((candidata) => candidata.seq > linha.seq && candidata.desfeita === undefined && candidata.reversao.tipo === 'vez')
  const daVez = registro[indice]
  if (daVez === undefined || daVez.reversao.tipo !== 'vez') return registro
  const { reversao } = daVez
  let foto = reversao.antes.gastos
  // Da última parte para a primeira, como o Desfazer da composta.
  for (const parte of [...gastos].reverse()) {
    const outraVez = parte.vez !== undefined && (parte.vez.cartaId !== reversao.antes.vez || parte.vez.rodada !== reversao.antes.rodada)
    if (outraVez || !Object.hasOwn(foto, parte.cartaId)) continue
    foto = comValor(foto, parte.cartaId, parte.antes)
  }
  if (foto === reversao.antes.gastos) return registro
  const lista = [...registro]
  lista[indice] = { ...daVez, reversao: { ...reversao, antes: { ...reversao.antes, gastos: foto } } }
  return lista
}

/** As recargas que a parte "combate" PÔS ou subiu (a técnica usada), por personagem. */
function recargasPostas(parte: Reversao): { personagemId: string; cartaoId: string }[] {
  if (parte.tipo !== 'combate') return []
  const antes = parte.antes?.recargas ?? {}
  return Object.keys(parte.depois.recargas)
    .filter((cartaoId) => numeroDe(parte.depois.recargas, cartaoId) > numeroDe(antes, cartaoId))
    .map((cartaoId) => ({ personagemId: parte.personagemId, cartaoId }))
}

/** A reversão da vez sem a recarga `cartaoId` de `personagemId` (antes e depois): o Desfazer dela não mexe mais nessa recarga. */
function vezSemARecarga(reversao: Extract<Reversao, { tipo: 'vez' }>, personagemId: string, cartaoId: string): Extract<Reversao, { tipo: 'vez' }> {
  const combates = reversao.mudou?.combates
  if (reversao.mudou === undefined || combates === undefined) return reversao
  const semAChave = (recargas: Readonly<Record<string, number>>): Readonly<Record<string, number>> => {
    const { [cartaoId]: _fora, ...resto } = recargas
    return resto
  }
  let mudou = false
  const novos = combates.map((combate): CombateNaVez => {
    const tinha = Object.hasOwn(combate.depois.recargas, cartaoId) || (combate.antes !== null && Object.hasOwn(combate.antes.recargas, cartaoId))
    if (combate.personagemId !== personagemId || !tinha) return combate
    mudou = true
    const antes = combate.antes === null ? null : { ...combate.antes, recargas: semAChave(combate.antes.recargas) }
    return { personagemId, antes, depois: { ...combate.depois, recargas: semAChave(combate.depois.recargas) } }
  })
  return mudou ? { ...reversao, mudou: { ...reversao.mudou, combates: novos } } : reversao
}

/**
 * Bug 3, a recarga que a vez levou a 0: a `linha` desfeita pôs recarga numa
 * técnica. As linhas "Vez" de pé depois dela que desceram ESSA recarga deixam
 * de guardá-la, senão o Desfazer delas devolveria recarga a uma técnica que
 * não foi usada (a proteção `daVez` de `numerosSemALinha` só pega a recarga
 * que a vez deixou acima de 0). Para na linha de pé seguinte que pôs a mesma
 * recarga de novo: dali em diante a recarga é a dela. Nada a mudar = o MESMO
 * registro.
 */
export function semARecargaNasVezes(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): readonly LinhaDoRegistro[] {
  const postas = partesDe(linha.reversao).flatMap(recargasPostas)
  if (postas.length === 0) return registro
  let lista: LinhaDoRegistro[] | null = null
  for (const { personagemId, cartaoId } of postas) {
    for (let indice = 0; indice < registro.length; indice += 1) {
      const candidata = (lista ?? registro)[indice]
      if (candidata === undefined || candidata.seq <= linha.seq || candidata.desfeita !== undefined) continue
      const { reversao } = candidata
      if (reversao.tipo !== 'vez') {
        if (partesDe(reversao).flatMap(recargasPostas).some((posta) => posta.personagemId === personagemId && posta.cartaoId === cartaoId)) break
        continue
      }
      const semEla = vezSemARecarga(reversao, personagemId, cartaoId)
      if (semEla === reversao) continue
      lista ??= [...registro]
      lista[indice] = { ...candidata, reversao: semEla }
    }
  }
  return lista ?? registro
}

/** As partes de uma reversão, abrindo as compostas. */
export function partesDe(reversao: Reversao): Reversao[] {
  return reversao.tipo === 'composta' ? reversao.partes.flatMap(partesDe) : [reversao]
}
