/** As jogadas do puzzle do barco no motor: pôr o material, pegar de volta, trabalhar e examinar. Puro, como o `motor.ts`. */
import { quantidadeDe } from '../../lib/items'
import type { CarriedItem } from '../../types/map'
import { andamento, devolver, errar, fim, recusa, resolver, semUmaDaVaga, vagaPosta, type Andamento } from '../doMotor/andamento'
import { mesmaPessoa } from '../doMotor/leituras'
import type { AcaoNoBarco, BarcoDoPuzzle, BarcoNoProgresso, ContextoDoMotor, FeitoNoBarco, ObraDoBarco, ObraNoProgresso, ProgressoDoPuzzle, Puzzle, ResultadoDoMotor } from '../tipos'
import { barcoNoProgresso, barcoPronto, conhecida, GESTO_DA_OBRA, materiaisCompletos, obraNoProgresso, obrasDoBarco, porOlhar, postoDe, type ObraDaLista } from './barco'

function gravar(a: Andamento, estado: BarcoNoProgresso, obra: ObraNoProgresso, fez: FeitoNoBarco): void {
  a.progresso.barco = { ...estado, obras: [...estado.obras.filter(({ id }) => id !== obra.id), obra], ultima: { fez, obra: obra.id, por: a.contexto.quem } }
}

/** A obra que dá para mexer: está na lista, o grupo a conhece e ela não está pronta. */
function obraAberta(barco: BarcoDoPuzzle, estado: BarcoNoProgresso, id: ObraDoBarco): ObraDaLista | null {
  const lista = obrasDoBarco(barco).find((obra) => obra.id === id)
  return lista !== undefined && conhecida(estado, lista) ? lista : null
}

/**
 * Leva o material da vaga até a obra: vai tudo o que falta e cabe na vaga, de uma vez. O teto é o que a obra pede, conferido
 * sobre o que o host tem agora: duas pessoas pondo juntas somam, e ninguém gasta o que já foi posto.
 */
function porMaterial(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], id: ObraDoBarco, vagaId: string, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  const lista = obraAberta(barco, estado, id)
  if (lista === null) return recusa(progresso, mochila, 'mudou')
  const antes = obraNoProgresso(estado, id)
  if (antes.pronta !== null) return recusa(progresso, mochila, 'obra_pronta')
  const vaga = mochila.find((item) => item.id === vagaId)
  if (vaga === undefined) return recusa(progresso, mochila, 'sem_vaga')
  const material = lista.materiais.find(({ itemId }) => itemId === vaga.itemId)
  if (material === undefined) {
    if (barco.mostraMateriais) return recusa(progresso, mochila, 'nao_serve')
    const a = andamento(puzzle, progresso, mochila, contexto)
    errar(a, { tipo: 'errou', em: 'material' })
    return fim(a)
  }
  const falta = material.quantidade - postoDe(antes, material)
  if (falta <= 0) return recusa(progresso, mochila, 'material_completo')
  const quantos = Math.min(falta, quantidadeDe(vaga))
  const a = andamento(puzzle, progresso, mochila, contexto)
  for (let i = 0; i < quantos; i += 1) a.mochila = semUmaDaVaga(a.mochila, vagaId)
  const jaPos = antes.postos.find((posto) => posto.vaga.itemId === material.itemId && mesmaPessoa(posto.por, contexto.quem))
  const postos = jaPos === undefined ? [...antes.postos, { vaga: vagaPosta(vaga), por: contexto.quem, quantos }] : antes.postos.map((posto) => (posto === jaPos ? { ...posto, quantos: posto.quantos + quantos } : posto))
  gravar(a, estado, { ...antes, postos }, 'material')
  return fim(a)
}

/** O material volta a quem o pôs, enquanto ninguém começou a trabalhar: depois do primeiro prego ele já virou barco. */
function pegarDeVolta(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], id: ObraDoBarco, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  if (obraAberta(barco, estado, id) === null) return recusa(progresso, mochila, 'mudou')
  const antes = obraNoProgresso(estado, id)
  if (antes.passos > 0) return recusa(progresso, mochila, 'obra_comecada')
  if (antes.postos.length === 0) return recusa(progresso, mochila, 'vazio')
  const a = andamento(puzzle, progresso, mochila, contexto)
  for (const { vaga, por, quantos } of antes.postos) for (let i = 0; i < quantos; i += 1) devolver(a, { vaga: { ...vaga }, por })
  gravar(a, estado, { ...antes, postos: [] }, 'tirou')
  return fim(a)
}

/** O gesto: `ate` é quantos passos estão feitos agora. Valor absoluto: repetir não conta de novo, e duas pessoas batendo juntas somam. */
function trabalhar(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], id: ObraDoBarco, ate: number, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  const lista = obraAberta(barco, estado, id)
  if (lista === null) return recusa(progresso, mochila, 'mudou')
  const antes = obraNoProgresso(estado, id)
  if (!materiaisCompletos(lista, antes)) return recusa(progresso, mochila, 'falta_material')
  const total = GESTO_DA_OBRA[id].passos
  const passos = Math.min(total, ate)
  // Outra pessoa já deu este passo: nada a dizer, e nada muda.
  if (antes.pronta !== null || passos <= antes.passos) return { progresso, mochila: [...mochila], efeitos: [] }
  const a = andamento(puzzle, progresso, mochila, contexto)
  const pronta = passos === total ? contexto.quem : null
  gravar(a, estado, { ...antes, passos, pronta }, pronta === null ? 'passo' : 'pronta')
  if (pronta !== null && barcoPronto(barco, barcoNoProgresso(a.progresso))) resolver(a)
  return fim(a)
}

/** Procura avaria num lugar do barco. Lugar são responde igual ao que já se sabe: nada. */
function examinar(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], lugar: ObraDoBarco, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  const olhar = porOlhar(barco, estado).find((parte) => parte === lugar)
  if (olhar === undefined) return { progresso, mochila: [...mochila], efeitos: [] }
  const a = andamento(puzzle, progresso, mochila, contexto)
  a.progresso.barco = { ...estado, olhadas: [...estado.olhadas, olhar], ultima: { fez: barco.avarias.some(({ id }) => id === olhar) ? 'achou' : 'nada', obra: olhar, por: contexto.quem } }
  return fim(a)
}

export function agirNoBarco(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], acao: AcaoNoBarco, contexto: ContextoDoMotor): ResultadoDoMotor {
  switch (acao.tipo) {
    case 'material':
      return porMaterial(puzzle, barco, progresso, mochila, acao.obra, acao.vagaId, contexto)
    case 'pegarDeVolta':
      return pegarDeVolta(puzzle, barco, progresso, mochila, acao.obra, contexto)
    case 'trabalhar':
      return trabalhar(puzzle, barco, progresso, mochila, acao.obra, acao.ate, contexto)
    case 'examinar':
      return examinar(puzzle, barco, progresso, mochila, acao.obra, contexto)
  }
}
