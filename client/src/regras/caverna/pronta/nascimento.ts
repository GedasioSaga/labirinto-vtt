/**
 * COMO A CAVERNA PRONTA NASCEU: o que ela era antes da mão do mestre fica guardado com ela, para outra entrar no lugar sem perder o que ele mexeu.
 * Refazê-la pela semente não serve: a conta lê o mapa de agora, e uma ficha perto da parede já dá outra caverna. Guarda-se na primeira mudança, e dos
 * blocos só os que mudaram. Pura.
 */
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData } from '../../../types/map'
import type { BlocoDaCaverna, CavernaDoMapa, NascimentoDaPronta } from '../../../types/mapa/caverna'
import { SEM, blocoLiso, gravarBloco, lerBloco, lerBlocos } from '../malha'
import { mexida } from './marca'

/** O nascimento que já está guardado, ou o de agora, se ninguém mexeu nela. `undefined` = não dá mais para saber. */
function nascimentoDe(c: CavernaDoMapa): NascimentoDaPronta | undefined {
  if (c.pronta === undefined) return undefined
  const { aparencia, degrau, ligacoes } = c
  return c.pronta.nasceu ?? (mexida(c) ? undefined : { aparencia, ...(degrau === undefined ? {} : { degrau }), ...(ligacoes === undefined ? {} : { ligacoes }), blocos: [] })
}

/** Os blocos que eram outros antes, e que ainda não estavam guardados. */
function osQueMudaram(velha: CavernaDoMapa, nova: CavernaDoMapa, ja: readonly BlocoDaCaverna[]): BlocoDaCaverna[] {
  if (velha.blocos === nova.blocos) return []
  const guardados = new Set(ja.map((b) => b.id))
  const [antes, depois] = [lerBlocos(velha.blocos).blocos, lerBlocos(nova.blocos).blocos]
  const mudaram: BlocoDaCaverna[] = []
  for (const [lugar, { bloco }] of antes) if (depois.get(lugar)?.bloco.p !== bloco.p && !guardados.has(bloco.id)) mudaram.push(bloco)
  for (const [lugar, { bloco }] of depois) if (!antes.has(lugar) && !guardados.has(bloco.id)) mudaram.push(gravarBloco(bloco.id, blocoLiso(SEM)))
  return mudaram
}

const comNascimento = (c: CavernaDoMapa, nasceu: NascimentoDaPronta): CavernaDoMapa => (c.pronta === undefined ? c : { ...c, pronta: { ...c.pronta, nasceu } })

/** O passo do mestre mudou uma caverna pronta: o que havia antes dele fica guardado nela. */
export function comONascimento(antes: MapData, depois: MapData): MapData {
  if (antes.cavernas === depois.cavernas || antes.cavernas === undefined || depois.cavernas === undefined) return depois
  const cavernas = depois.cavernas.map((nova) => {
    const velha = antes.cavernas?.find((c) => pisoDe(c) === pisoDe(nova))
    // Outra caverna pronta no lugar dela tem outra marca: nasce sem a mão de ninguém.
    if (velha === undefined || velha === nova || nova.pronta === undefined || velha.pronta?.marca !== nova.pronta.marca || velha.pronta.nasceu !== nova.pronta.nasceu) return nova
    const nasceu = nascimentoDe(velha)
    if (nasceu === undefined) return nova
    const mudaram = osQueMudaram(velha, nova, nasceu.blocos)
    return mudaram.length === 0 && nasceu === velha.pronta.nasceu ? nova : comNascimento(nova, { ...nasceu, blocos: [...nasceu.blocos, ...mudaram] })
  })
  return cavernas.some((c, k) => c !== depois.cavernas?.[k]) ? { ...depois, cavernas } : depois
}

/** A rocha trocou no mapa todo, e isso não é a mão do mestre num lugar: a que nasceu troca junto. */
export function comARochaDoNascimento(velha: CavernaDoMapa, nova: CavernaDoMapa): CavernaDoMapa {
  const nasceu = nascimentoDe(velha)
  if (nasceu === undefined) return nova
  const [antes, depois] = [lerBlocos(velha.blocos).blocos, lerBlocos(nova.blocos).blocos]
  const vazio = blocoLiso(SEM)
  const blocos = [...lerBlocos(nasceu.blocos).blocos].map(([lugar, { bloco, celulas }]) => {
    const [de, para] = [antes.get(lugar)?.celulas ?? vazio, depois.get(lugar)?.celulas ?? vazio]
    return gravarBloco(bloco.id, celulas.map((v, q) => (de[q] === para[q] ? v : para[q])))
  })
  return comNascimento(nova, { ...nasceu, blocos })
}

/** Ela como era antes da mão do mestre. `null` = foi cavada à mão, ou mexeram nela antes de isto ser guardado. */
export function comoNasceu(c: CavernaDoMapa): CavernaDoMapa | null {
  const nasceu = nascimentoDe(c)
  if (nasceu === undefined) return null
  const { degrau: _degrau, ligacoes: _ligacoes, ...resto } = c
  const { blocos, ...deAntes } = nasceu
  const trocados = new Set(blocos.map((b) => b.id))
  return { ...resto, ...deAntes, blocos: [...c.blocos.filter((b) => !trocados.has(b.id)), ...blocos.filter((b) => lerBloco(b) !== blocoLiso(SEM))] }
}
