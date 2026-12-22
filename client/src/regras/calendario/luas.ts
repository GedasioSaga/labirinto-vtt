/** AS LUAS DO CALENDÁRIO (22/12/2026, item 44): em que ponto da volta cada uma está num dia, o nome da fase e o claro da noite. Pura. */
import { FORCA_DA_LUA } from './leitor'
import type { CalendarioDaCampanha, LuaDoCalendario } from './tipos'

/** As oito fases, na ordem da volta. A de número 0 é a lua nova e a 4, a cheia. */
export const FASES_DA_LUA = ['Nova', 'Crescente fina', 'Quarto crescente', 'Quase cheia', 'Cheia', 'Cheia minguando', 'Quarto minguante', 'Minguante fina'] as const

export interface FaseDaLua {
  nome: string
  /** 0 = nova, 1 = cheia. */
  cheia: number
  /** Quanto da volta já andou, 0 a 1: antes de 0,5 cresce, depois mingua. É o que o desenho lê. */
  volta: number
}

const diaDaVolta = (lua: Pick<LuaDoCalendario, 'ciclo' | 'deslocamento'>, dia: number): number => (((lua.deslocamento + dia - 1) % lua.ciclo) + lua.ciclo) % lua.ciclo

export function faseDaLua(lua: Pick<LuaDoCalendario, 'ciclo' | 'deslocamento'>, dia: number): FaseDaLua {
  const volta = diaDaVolta(lua, dia) / lua.ciclo
  return { nome: FASES_DA_LUA[Math.round(volta * FASES_DA_LUA.length) % FASES_DA_LUA.length], cheia: (1 - Math.cos(2 * Math.PI * volta)) / 2, volta }
}

/** O dia exato da lua nova ou da cheia, para marcar no mês; `null` nos outros. */
export function marcoDaLua(lua: Pick<LuaDoCalendario, 'ciclo' | 'deslocamento'>, dia: number): 'nova' | 'cheia' | null {
  const daVolta = diaDaVolta(lua, dia)
  if (daVolta === 0) return 'nova'
  return daVolta === Math.round(lua.ciclo / 2) ? 'cheia' : null
}

/** Quantos dias faltam para a próxima cheia (0 = é hoje). */
export function diasAteACheia(lua: Pick<LuaDoCalendario, 'ciclo' | 'deslocamento'>, dia: number): number {
  return (Math.round(lua.ciclo / 2) - diaDaVolta(lua, dia) + lua.ciclo) % lua.ciclo
}

/** A lua que, no dia `dia` da agenda, está neste ponto da volta. */
function comVoltaEm(lua: LuaDoCalendario, dia: number, noPonto: number): LuaDoCalendario {
  return { ...lua, deslocamento: (((noPonto - (dia - 1)) % lua.ciclo) + lua.ciclo) % lua.ciclo }
}

/** A lua com a próxima cheia daqui a `faltam` dias, contados do dia `dia`: é como o mestre a acerta. */
export function comCheiaEm(lua: LuaDoCalendario, dia: number, faltam: number): LuaDoCalendario {
  return comVoltaEm(lua, dia, Math.round(lua.ciclo / 2) - faltam)
}

/** A lua nova no dia `dia`. */
export function comNovaEm(lua: LuaDoCalendario, dia: number): LuaDoCalendario {
  return comVoltaEm(lua, dia, 0)
}

/** O claro da noite deste dia, 0 a 1: manda a lua mais cheia, vezes o "Claro da lua" do mestre. */
export function claroDaLua(calendario: Pick<CalendarioDaCampanha, 'luas' | 'forcaDaLua'>, dia: number): number {
  const cheia = calendario.luas.reduce((maior, lua) => Math.max(maior, faseDaLua(lua, dia).cheia), 0)
  return cheia * (calendario.forcaDaLua ?? FORCA_DA_LUA.padrao)
}
