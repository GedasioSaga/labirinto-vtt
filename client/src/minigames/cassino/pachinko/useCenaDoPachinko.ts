import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { PachinkoDoJogador } from '../../../player/estadoDoPachinko'
import type { RecusaNaTela } from '../../../player/estadoDoCassino'
import { PASSOS_POR_SEGUNDO } from '../../../regras/cassino/pachinko/fisica'
import { PARADAS, SUSPENSE, type EventoDaMaquina } from '../../../regras/cassino/pachinko/maquina'
import { LARGURA } from '../../../regras/cassino/pachinko/mesa'
import type { SomDaMaquina } from '../tela/audio'
import type { AcoesDoCassino } from '../tela/CassinoOverlay'
import { criarCena, type VistaDaCena } from './cena'
import { caberNoVidro } from './CorpoDoPachinko'
import { criarPintura } from './pintura'

/** Do segundo número igual até o terceiro parar. */
const SUSPENSE_S = (PARADAS[2] - PARADAS[1] + SUSPENSE) / PASSOS_POR_SEGUNDO
/** A bola que bate em outra, ou no trilho, soa mais baixo que no prego. */
const TIQUE_FORA_DO_PREGO = 0.55

interface EntradaDaCena {
  pachinko: PachinkoDoJogador | undefined
  recusa: (RecusaNaTela & { id: number }) | undefined
  /** `null` = nenhuma bola sai. */
  forca: number | null
  valor: number
  /** O convite ainda na tela, ou o balcão aberto: a festa que está na mesa espera. */
  segura: boolean
  calmo: boolean
  som: () => SomDaMaquina | null
  acoes: Pick<AcoesDoCassino, 'andarNoPachinko' | 'verOPachinko'>
  /** Depois do som e da pintura: o que a tela em volta do vidro faz com isto. */
  aoAcontecer: (evento: EventoDaMaquina) => void
}

function soar(som: SomDaMaquina | null, evento: EventoDaMaquina, tique: number, suspense: number): void {
  if (som === null) return
  switch (evento.tipo) {
    case 'soltou':
      return som.mola(evento.forca)
    case 'bateu':
      return som.tique(evento.forca, evento.x / LARGURA, (tique / 100) * (evento.onde === 'prego' ? 1 : TIQUE_FORA_DO_PREGO))
    case 'parouNumero':
      return som.parou(evento.qual, false)
    case 'quase':
      return som.suspense(SUSPENSE_S, suspense / 100)
    case 'abriu':
    case 'fechou':
      return som.portao(evento.tipo === 'abriu')
    case 'entrou':
    case 'girou':
    case 'festa':
    case 'fim':
  }
}

const mesmaFesta = (a: VistaDaCena['festa'], b: VistaDaCena['festa']): boolean =>
  a === b || (a !== null && b !== null && a.tipo === b.tipo && a.aberturas === b.aberturas && a.de === b.de && a.entraram === b.entraram && a.aberto === b.aberto && a.ganhou === b.ganhou)
const mesmaVista = (a: VistaDaCena, b: VistaDaCena): boolean =>
  a.pronta === b.pronta && a.quintos === b.quintos && a.valor === b.valor && a.reservas === b.reservas && a.vazia === b.vazia && a.soAFesta === b.soAFesta && a.girando === b.girando && a.regras === b.regras && a.esperando === b.esperando && mesmaFesta(a.festa, b.festa)

/** A cena andando quadro a quadro, com o som e a pintura. O React só ouve o que muda fora do vidro. */
export function useCenaDoPachinko({ pachinko, recusa, forca, valor, segura, calmo, som, acoes, aoAcontecer }: EntradaDaCena): { vista: VistaDaCena; viva: RefObject<HTMLCanvasElement | null> } {
  const viva = useRef<HTMLCanvasElement>(null)
  const deAgora = useRef({ calmo, som, acoes, aoAcontecer })
  const [pintura] = useState(criarPintura)
  const [cena] = useState(() =>
    criarCena({
      pedir: (trecho) => deAgora.current.acoes.andarNoPachinko?.(trecho) === true,
      verDeNovo: () => deAgora.current.acoes.verOPachinko?.() === true,
      aoSaltar: () => pintura.apagar(),
      aoAcontecer: (evento) => {
        const { calmo: parado, som: tocar, aoAcontecer: contar } = deAgora.current
        const efeitos = cena.efeitos()
        const estado = cena.estado()
        pintura.aconteceu(evento, performance.now(), parado ? { ...efeitos, faisca: 0 } : efeitos, estado?.valor ?? 1)
        if (evento.tipo === 'entrou' && evento.boca === 'portao') tocar()?.noPortao(estado?.festa?.entraram ?? 1)
        else if (evento.tipo === 'entrou') tocar()?.naBoca(evento.boca === 'meio')
        else soar(tocar(), evento, efeitos.tique, efeitos.suspense)
        contar(evento)
      },
    }),
  )
  const [vista, setVista] = useState(() => cena.vista(0))

  useLayoutEffect(() => {
    deAgora.current = { calmo, som, acoes, aoAcontecer }
  })
  useLayoutEffect(() => cena.lancar(forca, valor), [cena, forca, valor])
  useLayoutEffect(() => cena.segurar(segura), [cena, segura])
  useLayoutEffect(() => {
    if (recusa !== undefined) cena.recusado()
  }, [cena, recusa])
  useLayoutEffect(() => {
    if (pachinko !== undefined) cena.receber(pachinko, performance.now())
  }, [cena, pachinko])

  useEffect(() => {
    let antes = performance.now()
    let mostrada: VistaDaCena | null = null
    let pintada = { k: 0, calmo: false }
    /** Mais um quadro depois que tudo assentou: o último brilho some da tela. */
    let limpar = true
    let quadro = requestAnimationFrame(function passo() {
      quadro = requestAnimationFrame(passo)
      const agora = performance.now()
      cena.andar(agora - antes, agora)
      antes = agora
      const nova = cena.vista(agora)
      if (mostrada === null || !mesmaVista(mostrada, nova)) setVista((mostrada = nova))
      const [canvas, estado] = [viva.current, cena.estado()]
      const c = canvas?.getContext('2d') ?? null
      if (canvas === null || c === null || estado === null) return
      const [k, parado] = [caberNoVidro(canvas), deAgora.current.calmo]
      const mexe = !nova.vazia || pintura.brilha(agora) || k !== pintada.k || parado !== pintada.calmo
      if (k === 0 || (!mexe && !limpar)) return
      limpar = mexe
      pintada = { k, calmo: parado }
      pintura.desenhar({ c, k, agora, estado, numeros: cena.numeros(), efeitos: cena.efeitos(), calmo: parado })
    })
    return () => cancelAnimationFrame(quadro)
  }, [cena, pintura])

  return { vista, viva }
}
