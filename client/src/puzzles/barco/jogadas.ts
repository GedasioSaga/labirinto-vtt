/** As jogadas do puzzle do barco no motor: pôr o material, pegar de volta, trabalhar e examinar. Puro, como o `motor.ts`. */
import { quantidadeDe } from '../../lib/items'
import type { CarriedItem } from '../../types/map'
import { andamento, devolver, errar, fim, recusa, resolver, semUmaDaVaga, vagaPosta, type Andamento } from '../doMotor/andamento'
import { idDaPeca } from '../doMotor/idDaPeca'
import { mesmaPessoa } from '../doMotor/leituras'
import type { AcaoNoBarco, BarcoDoPuzzle, BarcoNoProgresso, ContextoDoMotor, FeitoNoBarco, ObraDoBarco, ObraNoProgresso, ProgressoDoPuzzle, Puzzle, QuemMexe, ResultadoDoMotor } from '../tipos'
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
  const material = lista.materiais.find(({ itemId }) => itemId === idDaPeca(vaga))
  if (material === undefined) {
    if (barco.mostraMateriais) return recusa(progresso, mochila, 'nao_serve')
    const a = andamento(puzzle, progresso, mochila, contexto)
    errar(a, { tipo: 'errou', em: 'material' })
    return fim(a)
  }
  const falta = material.quantidade - postoDe(antes, material)
  if (falta <= 0) return recusa(progresso, mochila, 'material_completo')
  const a = andamento(puzzle, progresso, mochila, contexto)
  gravar(a, estado, comADaVaga(a, antes, vaga, Math.min(falta, quantidadeDe(vaga))), 'material')
  return fim(a)
}

/** A obra com mais `quantos` desta vaga, que saem da mochila de quem age. */
function comADaVaga(a: Andamento, obra: ObraNoProgresso, vaga: CarriedItem, quantos: number): ObraNoProgresso {
  const por = a.contexto.quem
  for (let i = 0; i < quantos; i += 1) a.mochila = semUmaDaVaga(a.mochila, vaga.id)
  const jaPos = obra.postos.find((posto) => idDaPeca(posto.vaga) === idDaPeca(vaga) && mesmaPessoa(posto.por, por))
  return { ...obra, postos: jaPos === undefined ? [...obra.postos, { vaga: vagaPosta(vaga), por, quantos }] : obra.postos.map((posto) => (posto === jaPos ? { ...posto, quantos: posto.quantos + quantos } : posto)) }
}

/**
 * Tudo o que a obra pede e a pessoa tem, de uma vez. Com a lista escondida, só o que o grupo já descobriu: a resposta para o
 * resto é a mesma de quem não tem nada, e tocar no barco não conta o segredo.
 */
function porTudo(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], id: ObraDoBarco, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  const lista = obraAberta(barco, estado, id)
  if (lista === null) return recusa(progresso, mochila, 'mudou')
  const antes = obraNoProgresso(estado, id)
  if (antes.pronta !== null) return recusa(progresso, mochila, 'obra_pronta')
  if (materiaisCompletos(lista, antes)) return recusa(progresso, mochila, 'material_completo')
  const a = andamento(puzzle, progresso, mochila, contexto)
  let obra = antes
  for (const material of lista.materiais) {
    if (!barco.mostraMateriais && postoDe(antes, material) === 0) continue
    // Uma cópia da lista: cada vaga some da mochila conforme se gasta.
    for (const vaga of a.mochila.filter((dela) => idDaPeca(dela) === material.itemId)) {
      const quantos = Math.min(material.quantidade - postoDe(obra, material), quantidadeDe(vaga))
      if (quantos > 0) obra = comADaVaga(a, obra, vaga, quantos)
    }
  }
  if (obra === antes) return recusa(progresso, mochila, 'sem_material')
  gravar(a, estado, obra, 'material')
  return fim(a)
}

/** Cada unidade posta nesta obra volta a quem a pôs. */
function devolverTudo(a: Andamento, { postos }: ObraNoProgresso): void {
  for (const { vaga, por, quantos } of postos) for (let i = 0; i < quantos; i += 1) devolver(a, { vaga: { ...vaga }, por })
}

/** O material volta a quem o pôs, enquanto ninguém começou a trabalhar: depois do primeiro prego ele já virou barco. */
function pegarDeVolta(puzzle: Puzzle, barco: BarcoDoPuzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], id: ObraDoBarco, contexto: ContextoDoMotor): ResultadoDoMotor {
  const estado = barcoNoProgresso(progresso)
  if (obraAberta(barco, estado, id) === null) return recusa(progresso, mochila, 'mudou')
  const antes = obraNoProgresso(estado, id)
  if (antes.passos > 0) return recusa(progresso, mochila, 'obra_comecada')
  if (antes.postos.length === 0) return recusa(progresso, mochila, 'vazio')
  const a = andamento(puzzle, progresso, mochila, contexto)
  devolverTudo(a, antes)
  gravar(a, estado, { ...antes, postos: [] }, 'tirou')
  return fim(a)
}

/**
 * No "Escolham N de M" o puzzle acaba com obra pela metade: o que está nela não virou barco, e volta. A obra fica vazia aqui
 * mesmo, para o "Zerar progresso" do mestre não devolver outra vez.
 */
function largarAsInacabadas(a: Andamento): void {
  const estado = barcoNoProgresso(a.progresso)
  a.progresso.barco = {
    ...estado,
    obras: estado.obras.map((obra) => {
      if (obra.pronta !== null) return obra
      devolverTudo(a, obra)
      return { ...obra, postos: [], passos: 0 }
    }),
  }
}

/** O que voltou à mochila de uma pessoa quando o puzzle acabou. */
export interface SobraDoBarco {
  para: QuemMexe
  itens: { nome: string; quantidade: number }[]
}

/** De quem é o que `largarAsInacabadas` devolveu, somado por pessoa: é o recado de cada uma. */
export function materialQueSobrou(antes: BarcoNoProgresso, depois: BarcoNoProgresso): SobraDoBarco[] {
  const sobras: SobraDoBarco[] = []
  for (const { id, postos } of antes.obras) {
    if (obraNoProgresso(depois, id).pronta !== null) continue
    for (const { vaga, por, quantos } of postos) {
      const dela = sobras.find(({ para }) => mesmaPessoa(para, por)) ?? { para: por, itens: [] }
      if (!sobras.includes(dela)) sobras.push(dela)
      const mesmo = dela.itens.find(({ nome }) => nome === vaga.nome)
      if (mesmo === undefined) dela.itens.push({ nome: vaga.nome, quantidade: quantos })
      else mesmo.quantidade += quantos
    }
  }
  return sobras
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
  if (pronta !== null && barcoPronto(barco, barcoNoProgresso(a.progresso))) {
    largarAsInacabadas(a)
    resolver(a)
  }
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
    case 'materiais':
      return porTudo(puzzle, barco, progresso, mochila, acao.obra, contexto)
    case 'pegarDeVolta':
      return pegarDeVolta(puzzle, barco, progresso, mochila, acao.obra, contexto)
    case 'trabalhar':
      return trabalhar(puzzle, barco, progresso, mochila, acao.obra, acao.ate, contexto)
    case 'examinar':
      return examinar(puzzle, barco, progresso, mochila, acao.obra, contexto)
  }
}
