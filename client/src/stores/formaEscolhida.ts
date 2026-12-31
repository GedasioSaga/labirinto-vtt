/** O QUE SE FAZ COM A FORMA ESCOLHIDA do relevo: a barrinha, as alças, o cartão e o teclado chamam daqui. Cada ação é um passo só do Ctrl+Z, e o recado vai para o cartão. */
import type { Ponto } from '../regras/cidade/contas'
import { copiar } from '../regras/relevo/aMao/copiar'
import { apagar, giroEmVolta, meioDaForma, mover, transformar, trancar } from '../regras/relevo/aMao/editar'
import type { CenaDoRelevo, FeitoNoRelevo } from '../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../regras/relevo/noMapa'
import { estaTrancada } from '../regras/relevo/partesDoVulcao'
import type { FormaDoRelevo } from '../types/mapa/relevo'
import { idsEscolhidos, useFerramentaDoRelevo } from './ferramentaDoRelevo'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

const SAIU: Readonly<Record<FormaDoRelevo['tipo'], string>> = { montanha: 'A montanha saiu', penhasco: 'O penhasco saiu', pincel: 'A pincelada saiu', tinta: 'A pintura saiu', passagem: 'A passagem saiu', ponte: 'A ponte saiu', rio: 'O rio saiu', lago: 'O lago saiu', muralha: 'A muralha saiu' }

/** As escolhidas do andar em edição, a principal primeiro. */
export function formasEscolhidas(): FormaDoRelevo[] {
  const { map, pisoAtivo } = useMapStore.getState()
  const { formas } = cenaDoRelevo(map, pisoAtivo).piso
  return idsEscolhidos(useFerramentaDoRelevo.getState()).flatMap((id) => formas.filter((f) => f.id === id))
}

/** Muda a forma e deixa a escolha como está. `false` = o cadeado da camada segurou. */
export function mudarEscolhida(conta: (cena: CenaDoRelevo) => FeitoNoRelevo, juntar?: string): boolean {
  const r = useMapStore.getState().noRelevo((map, piso) => comOGestoNoRelevo(map, piso, conta(cenaDoRelevo(map, piso))), juntar)
  if (r === null) return false
  useFerramentaDoRelevo.getState().dizer(r.avisos.join(' '))
  return true
}

const ids = (): readonly string[] => idsEscolhidos(useFerramentaDoRelevo.getState())

export const moverEscolhidas = (dx: number, dy: number): boolean => mudarEscolhida((cena) => mover(cena, ids(), dx, dy))

/** Em radianos, em volta do meio dela. Uma por vez: girar várias juntas espalharia as formas pelo mapa. */
export function girarEscolhida(angulo: number): boolean {
  const [forma] = formasEscolhidas()
  return forma !== undefined && mudarEscolhida((cena) => transformar(cena, forma.id, giroEmVolta(meioDaForma(forma), angulo)))
}

/** `false` = não há forma escolhida: a tecla é de quem quiser. */
export function copiarEscolhidas(): boolean {
  if (ids().length === 0) return false
  let novas: readonly string[] = []
  const r = useMapStore.getState().noRelevo((map, piso) => {
    const feito = copiar(map, piso, ids())
    novas = feito.ids
    return comOGestoNoRelevo(map, piso, feito)
  })
  if (r === null) return true
  const { escolherVarias, dizer } = useFerramentaDoRelevo.getState()
  if (novas.length > 0) escolherVarias(novas)
  dizer(r.avisos.join(' '))
  return true
}

export const trancarEscolhidas = (sim: boolean): boolean => mudarEscolhida((cena) => trancar(cena, ids(), sim))

/** `false` = não há forma escolhida. O aviso diz o que saiu e como volta, ou que o cadeado segurou. */
export function apagarEscolhidas(): boolean {
  const eram = formasEscolhidas()
  if (eram.length === 0) return false
  if (!mudarEscolhida((cena) => apagar(cena, ids()))) return true
  const ficaram = new Set(formasEscolhidas().map((f) => f.id))
  const sairam = eram.filter((f) => !ficaram.has(f.id))
  const { push } = useToastStore.getState()
  if (sairam.length === 0) push('info', useFerramentaDoRelevo.getState().recado)
  else push('info', `${sairam.length === 1 ? SAIU[sairam[0].tipo] : `${sairam.length} formas saíram`}. Ctrl+Z traz de volta.`)
  useFerramentaDoRelevo.getState().escolherVarias([...ficaram])
  return true
}

/** Alguma das escolhidas está trancada? */
export function escolhidaTrancada(): boolean {
  const { map, pisoAtivo } = useMapStore.getState()
  const { piso } = cenaDoRelevo(map, pisoAtivo)
  return ids().some((id) => estaTrancada(piso, id))
}

/** O passo do arrasto, para os riscos acompanharem a mão. */
export const levaAte = (dx: number, dy: number) => ([x, y]: Ponto): Ponto => [x + dx, y + dy]
