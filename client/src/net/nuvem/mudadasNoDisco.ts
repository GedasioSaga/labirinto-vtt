import { ehRegistro, proprio } from '../../lib/nuvem/json'
import type { Op } from '../../lib/nuvem/tipos'
import type { RpgDaPasta } from '../../lib/pastasDeMapas'
import { personagensDoArquivo, type Personagem } from '../../lib/personagem'
import { mudancasDaPasta, opsDoLote, problemaNasOps, vaiAoLobby } from './emissor'

/**
 * AS FICHAS MUDADAS NO DISCO COM O APP FECHADO (bug B1, docs/auditoria-fichas/vincent-g.md).
 * Puro.
 *
 * Numa pasta publicada, o `rpg.json` é acertado com a vista da nuvem ao abrir
 * (`acertarComAVista`): a vista vence, porque é por ela que chega o que o
 * jogador editou no site com o app fechado. Por isso, quem grava o `rpg.json`
 * por FORA do app (o conserto F0, `scripts/conserto-fichas-f0.cjs`) deixa
 * este arquivo na pasta da campanha (`nuvem/<campanhaId>/`) com a ficha de
 * ANTES da gravação. Ao abrir, o sincronizador compara a de antes com a do
 * `rpg.json` e põe a diferença na fila como mudança do mestre, ANTES do
 * acerto: a vista passa a ter a mudança (o acerto não a desfaz) e o ciclo a
 * manda ao Lobby. A base de cada op é a `revNoRpg` (a rev que o `rpg.json`
 * tinha): o que o site mudou no mesmo campo depois disso volta como conflito
 * em "Mudanças para decidir", nunca é passado por cima calado.
 *
 * O arquivo nunca é apagado: depois de lido, `feito` diz quando. O `loteId`
 * de cada ficha é gravado ANTES de a op entrar na fila: a queda no meio não
 * manda a mesma mudança duas vezes (a ficha cujo lote já está na fila é pulada).
 *
 * VOLTAR NO TEMPO (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md §5):
 * a campanha inteira volta a um ponto antigo, e o mesmo arquivo, com a origem
 * `ORIGEM_DA_VOLTA`, diz ao Lobby que o `rpg.json` do ponto é a vontade do
 * mestre. Duas diferenças: a ficha que tinha sido apagada depois do ponto vem
 * com `antes: null` (é recriada no site), e a adoção que falha NÃO deixa o
 * Lobby ligar, porque ligar sem ela desfaria a volta calado.
 */

export const ARQUIVO_DAS_MUDADAS_NO_DISCO = 'mudadas-no-disco.json'
/** A `origem` de quem volta a campanha no tempo: é ela que faz a adoção ser obrigatória. */
export const ORIGEM_DA_VOLTA = 'voltar-no-tempo'

export interface FichaMudadaNoDisco {
  readonly id: string
  /** A ficha como estava no `rpg.json` antes da gravação de fora (crua, como no arquivo). `null` = não existia (ou não deu para ler): vale a cópia da nuvem, e sem ela a ficha é criada. */
  readonly antes: unknown
  readonly loteId?: string
}

export interface MudadasNoDisco {
  readonly versao: 1
  readonly id: string
  /** Quem gravou: "conserto-fichas-f0", `ORIGEM_DA_VOLTA`. */
  readonly origem: string
  readonly quando: number
  readonly fichas: readonly FichaMudadaNoDisco[]
  /** Quando o app pôs as mudanças na fila; ausente = ainda não. */
  readonly feito?: number
  /** As fichas que o Lobby recusou (nome: motivo), para quem conferir depois. */
  readonly recusadas?: readonly string[]
}

function fichaMudadaDoArquivo(valor: unknown): FichaMudadaNoDisco | null {
  if (!ehRegistro(valor)) return null
  const id = proprio(valor, 'id')
  const antes = proprio(valor, 'antes')
  const loteId = proprio(valor, 'loteId')
  if (typeof id !== 'string' || id.length === 0) return null
  if (antes !== null && (!ehRegistro(antes) || proprio(antes, 'id') !== id)) return null
  if (loteId !== undefined && (typeof loteId !== 'string' || loteId.length === 0)) return null
  return loteId === undefined ? { id, antes } : { id, antes, loteId }
}

/** `null` = sem arquivo ou fora do formato (o app segue como sempre; nada é inventado. Na volta no tempo, `textoEhDaVolta` barra o Lobby). */
export function mudadasDoTexto(texto: string | null): MudadasNoDisco | null {
  if (texto === null) return null
  let valor: unknown
  try {
    valor = JSON.parse(texto)
  } catch {
    return null
  }
  if (!ehRegistro(valor) || proprio(valor, 'versao') !== 1) return null
  const id = proprio(valor, 'id')
  const origem = proprio(valor, 'origem')
  const quando = proprio(valor, 'quando')
  const fichas = proprio(valor, 'fichas')
  const feito = proprio(valor, 'feito')
  if (typeof id !== 'string' || typeof origem !== 'string' || typeof quando !== 'number' || !Array.isArray(fichas)) return null
  const lidas = fichas.map(fichaMudadaDoArquivo)
  if (lidas.some((ficha) => ficha === null)) return null
  const base = { versao: 1 as const, id, origem, quando, fichas: lidas.filter((ficha): ficha is FichaMudadaNoDisco => ficha !== null) }
  return typeof feito === 'number' ? { ...base, feito } : base
}

/**
 * O arquivo danificado é de uma volta no tempo? O texto não se lê mais como
 * JSON, então a origem é procurada nele: ignorá-lo, como se faz com o dos
 * outros, deixaria o Lobby desfazer a volta.
 */
export function textoEhDaVolta(texto: string): boolean {
  return texto.includes(`"${ORIGEM_DA_VOLTA}"`)
}

export function textoDasMudadas(mudadas: MudadasNoDisco): string {
  return JSON.stringify(mudadas, null, 2)
}

/** A ficha de antes lida pelo MESMO leitor do `rpg.json`: a diferença só vê o que mudou de fato, nunca a normalização. `null` = não existia ou está ilegível. */
export function fichaDeAntes(mudada: FichaMudadaNoDisco): Personagem | null {
  return personagensDoArquivo([mudada.antes])?.find((ficha) => ficha.id === mudada.id) ?? null
}

export interface EnvelopeDasMudadas {
  clienteId: string
  quandoCliente: number
  baseRev: number
  loteId: string
}

export type OpsDaMudada = { ok: true; ops: Op[] } | { ok: false; problema: string }

/** As ops de antes → agora de uma ficha, como mudança do mestre, no lote dela; sem `antes`, a ficha inteira é criada. Vazio = nada mudou (ou a ficha não vai ao Lobby). */
export function opsDaMudadaNoDisco(antes: Personagem | null, agora: Personagem, envelope: EnvelopeDasMudadas, novoId: () => string): OpsDaMudada {
  const mudancas = mudancasDaPasta(antes === null ? [] : [antes], [agora])
  if (mudancas.length === 0) return { ok: true, ops: [] }
  const ops = opsDoLote(mudancas, { clienteId: envelope.clienteId, quandoCliente: envelope.quandoCliente }, () => envelope.baseRev, novoId).map((op) => ({ ...op, loteId: envelope.loteId }))
  const problema = problemaNasOps(ops)
  return problema === null ? { ok: true, ops } : { ok: false, problema }
}

// ── Voltar no tempo ─────────────────────────────────────────────────────────

/**
 * As fichas do `mudadas-no-disco.json` de uma volta no tempo: uma para cada
 * ficha DO PONTO que vai ao Lobby, com a de agora em `antes` (`null` = foi
 * apagada depois do ponto, e volta). Entram todas, não só as que mudaram: se a
 * adoção falhar, o que o mestre mudar com o Lobby desligado também sobe na nova
 * tentativa. A ficha criada depois do ponto não está nele e fica de fora: o
 * Lobby a tem, e ela continua existindo.
 *
 * `pendente` = o arquivo que já está na pasta. Sem `feito`, o Lobby ainda está
 * no `antes` DELE, e não na ficha de agora (que já é a de outra volta): a
 * entrada dele vence, com o lote que talvez já esteja na fila.
 */
export function mudadasDaVolta(rpgDeAgora: Pick<RpgDaPasta, 'personagens'>, rpgDoPonto: Pick<RpgDaPasta, 'personagens'>, pendente: MudadasNoDisco | null): FichaMudadaNoDisco[] {
  const deAgora = new Map(rpgDeAgora.personagens.map((ficha): [string, Personagem] => [ficha.id, ficha]))
  const esperando = new Map((pendente === null || pendente.feito !== undefined ? [] : pendente.fichas).map((ficha): [string, FichaMudadaNoDisco] => [ficha.id, ficha]))
  return rpgDoPonto.personagens.flatMap((doPonto) => {
    const daPendente = esperando.get(doPonto.id)
    if (daPendente !== undefined) return [daPendente]
    const agora = deAgora.get(doPonto.id) ?? null
    return vaiAoLobby(doPonto) || (agora !== null && vaiAoLobby(agora)) ? [{ id: doPonto.id, antes: agora }] : []
  })
}

/** A ficha como a cópia da nuvem neste computador a tem (`undefined` = não tem), e se o lote da mudança já entrou na fila. */
export interface NoLobby {
  ficha: Personagem | undefined
  loteNaFila: boolean
}

/**
 * As ops que fazem o Lobby ir para a ficha que voltou no tempo. O `antes` do
 * arquivo só serve enquanto é ele que o Lobby tem: a ficha que a cópia da nuvem
 * não tem é criada inteira, e a que já entrou na fila (a queda no meio) ou cujo
 * `antes` não se sabe sai da cópia da nuvem, para não somar duas vezes.
 */
export function opsDaVolta(mudada: FichaMudadaNoDisco, agora: Personagem, noLobby: NoLobby, envelope: EnvelopeDasMudadas, novoId: () => string): OpsDaMudada {
  if (noLobby.ficha === undefined) return opsDaMudadaNoDisco(null, agora, envelope, novoId)
  if (noLobby.loteNaFila || mudada.antes === null) return opsDaMudadaNoDisco(noLobby.ficha, agora, envelope, novoId)
  const antes = fichaDeAntes(mudada)
  return antes === null ? { ok: false, problema: 'a cópia da ficha de antes da volta está ilegível' } : opsDaMudadaNoDisco(antes, agora, envelope, novoId)
}
