/**
 * OS FAVORITOS E OS "MEUS PINOS" DA BANDEJA: a escolha do mestre, guardada neste computador e valendo em todos os mapas. O molde leva a cara, as
 * frases e quem vê; o nome, o texto e a imagem ficam só no pino de onde ele saiu.
 */
import { create } from 'zustand'
import { pinoDeIntencaoDoArquivo } from '../lib/doMapFile/pinosDeIntencaoDoArquivo'
import { ehIntencao } from '../regras/pinos/intencoes'
import { moldeDoPino, type MoldeDoPino } from '../regras/pinos/molde'
import type { Pin } from '../types/map'
import type { IntencaoDoPino } from '../types/mapa/pinosDeIntencao'

const CHAVE = 'lb-meus-pinos'
export const MEUS_PINOS_MAX = 24
const NOME_MAX = 40

export interface MeuPino {
  id: string
  nome: string
  molde: MoldeDoPino
}
interface Guardado {
  favoritos: readonly IntencaoDoPino[]
  meus: readonly MeuPino[]
}
interface MeusPinos extends Guardado {
  favoritar: (intencao: IntencaoDoPino) => void
  guardar: (pin: Pin, nome: string) => void
  tirar: (id: string) => void
}

const VAZIO: Guardado = { favoritos: [], meus: [] }
const objeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null

/** Só o que um molde leva: o resto do que estiver escrito ali é ignorado. */
function moldeLido(valor: unknown): MoldeDoPino | null {
  if (!objeto(valor)) return null
  const { kind, cor, escala, secret } = valor
  const lido = pinoDeIntencaoDoArquivo({
    id: 'molde',
    x: 0,
    y: 0,
    kind: kind === 'viagem' ? 'viagem' : 'exclamacao',
    description: '',
    image: null,
    ...(typeof cor === 'string' ? { cor } : {}),
    ...(typeof escala === 'number' && Number.isFinite(escala) ? { escala } : {}),
    ...(secret === true ? { secret: true } : {}),
    // O conferidor do arquivo aceita qualquer coisa nestes dois e devolve só o que vale.
    ...('estilo' in valor ? { estilo: valor.estilo } : {}),
    ...('regra' in valor ? { regra: valor.regra } : {}),
  } as Pin) // `estilo` e `regra` chegam crus de propósito: `pinoDeIntencaoDoArquivo` os confere campo a campo.
  if (lido.estilo === undefined) return null
  const { id: _id, x: _x, y: _y, ...molde } = lido
  return molde
}

function ler(): Guardado {
  try {
    const cru: unknown = JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? 'null')
    if (!objeto(cru)) return VAZIO
    const meus = (Array.isArray(cru.meus) ? cru.meus : []).slice(0, MEUS_PINOS_MAX).flatMap((m: unknown): MeuPino[] => {
      const molde = objeto(m) ? moldeLido(m.molde) : null
      return objeto(m) && typeof m.id === 'string' && typeof m.nome === 'string' && molde !== null ? [{ id: m.id, nome: m.nome.slice(0, NOME_MAX), molde }] : []
    })
    return { favoritos: (Array.isArray(cru.favoritos) ? cru.favoritos : []).filter(ehIntencao), meus }
  } catch {
    // Texto estragado ou guarda negada pelo navegador: a bandeja abre com os onze de sempre.
    return VAZIO
  }
}

function gravar({ favoritos, meus }: Guardado): void {
  try {
    globalThis.localStorage?.setItem(CHAVE, JSON.stringify({ favoritos, meus }))
  } catch {
    // Sem lugar para guardar: vale até fechar o programa.
  }
}

export const useMeusPinos = create<MeusPinos>()((set, get) => {
  const trocar = (novo: Partial<Guardado>): void => {
    set(novo)
    gravar(get())
  }
  return {
    ...ler(),
    favoritar: (intencao) => {
      const { favoritos } = get()
      trocar({ favoritos: favoritos.includes(intencao) ? favoritos.filter((id) => id !== intencao) : [...favoritos, intencao] })
    },
    guardar: (pin, nome) => {
      const { kind, cor, escala, secret, estilo, regra } = moldeDoPino(pin)
      const molde: MoldeDoPino = { kind: kind === 'viagem' ? 'viagem' : 'exclamacao', description: '', image: null, cor, escala, secret, estilo, regra }
      trocar({ meus: [...get().meus, { id: crypto.randomUUID(), nome: nome.trim().slice(0, NOME_MAX) || 'Meu pino', molde }].slice(-MEUS_PINOS_MAX) })
    },
    tirar: (id) => trocar({ meus: get().meus.filter((m) => m.id !== id) }),
  }
})
