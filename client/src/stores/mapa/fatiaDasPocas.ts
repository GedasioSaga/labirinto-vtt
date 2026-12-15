/** Fatia da store do mapa: pôr, mudar e apagar POÇAS DE LÍQUIDO (`types/mapa/pocas.ts`), cada passo com desfazer. */
import type { MapData } from '../../types/map'
import type { EfeitosDaPoca, Poca } from '../../types/mapa/pocas'
import { limitarRaioDaPoca } from '../../regras/pocas'
import { TETO_DE_POCAS } from '../../lib/doMapFile/pocasDoArquivo'
import type { ContextoDaStore } from './contexto'

/** O que o painel e o gesto mudam. `cor: null` volta à cor do líquido; `efeitos: {}` desliga tudo. */
export interface MudancaDaPoca {
  x?: number
  y?: number
  raio?: number
  liquido?: Poca['liquido']
  cor?: string | null
  efeitos?: EfeitosDaPoca
  secret?: boolean
}

export interface AcoesDasPocas {
  /** Põe a poça no piso em edição. Devolve o id, ou `null` no teto de poças. */
  porPoca: (poca: Pick<Poca, 'x' | 'y' | 'raio' | 'liquido'>) => string | null
  /** `juntar`: a mesma chave em sequência é um passo só do desfazer (o deslizante do raio). */
  mudarPoca: (id: string, mudanca: MudancaDaPoca, juntar?: string) => void
  apagarPoca: (id: string) => void
}

function comPocas(map: MapData, pocas: Poca[]): MapData {
  if (pocas.length > 0) return { ...map, pocas }
  const semPocas = { ...map }
  delete semPocas.pocas
  return semPocas
}

function mudada(poca: Poca, mudanca: MudancaDaPoca): Poca {
  const { cor, efeitos, secret, raio, ...resto } = mudanca
  const nova: Poca = { ...poca, ...resto, ...(raio === undefined ? {} : { raio: limitarRaioDaPoca(raio) }) }
  if (cor === null) delete nova.cor
  else if (cor !== undefined) nova.cor = cor
  if (efeitos !== undefined) {
    if (Object.keys(efeitos).length === 0) delete nova.efeitos
    else nova.efeitos = efeitos
  }
  if (secret === false) delete nova.secret
  else if (secret === true) nova.secret = true
  return nova
}

export function criarFatiaDasPocas(ctx: ContextoDaStore): AcoesDasPocas {
  const { get, withHistory } = ctx
  return {
    porPoca: (dados) => {
      const { map, pisoAtivo } = get()
      if ((map.pocas ?? []).length >= TETO_DE_POCAS) return null
      const id = crypto.randomUUID()
      const poca: Poca = { id, x: dados.x, y: dados.y, raio: limitarRaioDaPoca(dados.raio), liquido: dados.liquido, ...(pisoAtivo === 0 ? {} : { piso: pisoAtivo }) }
      withHistory((m) => comPocas(m, [...(m.pocas ?? []), poca]))
      return id
    },
    mudarPoca: (id, mudanca, juntar) => {
      if (!(get().map.pocas ?? []).some((p) => p.id === id)) return
      withHistory((m) => comPocas(m, (m.pocas ?? []).map((p) => (p.id === id ? mudada(p, mudanca) : p))), juntar)
    },
    apagarPoca: (id) => {
      if (!(get().map.pocas ?? []).some((p) => p.id === id)) return
      withHistory((m) => comPocas(m, (m.pocas ?? []).filter((p) => p.id !== id)))
    },
  }
}
