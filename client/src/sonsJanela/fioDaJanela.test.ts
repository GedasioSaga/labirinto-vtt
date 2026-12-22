import { afterEach, expect, it } from 'vitest'
import type { EventoDoMotor } from '../lib/sons/aoVivo/motor'
import { bibliotecaDeSonsVazia, serializarBiblioteca } from '../lib/sons/biblioteca'
import { criarFioDosSons } from './fioDaJanela'

/**
 * A janela dos sons com o app que recarrega (F5): os sons dele morrem sem aviso, porque quem avisaria morreu junto.
 * O estado do app novo é a notícia: nada do que soava no de antes pode seguir aceso aqui.
 */

const SESSAO = 'sessao-de-teste'
const desligar: Array<() => void> = []

afterEach(() => desligar.splice(0).forEach((parar) => parar()))

it('o app recarregou: o que soava no de antes termina aqui; o estado repetido do mesmo app não mexe em nada', () => {
  let chegar: (dado: unknown) => void = () => undefined
  const fio = criarFioDosSons(SESSAO, () => ({
    enviar: () => undefined,
    ouvir: (aoChegar) => {
      chegar = aoChegar
      return () => undefined
    },
    fechar: () => undefined,
  }))
  desligar.push(fio.ligar())
  const doApp = (corpo: object) => chegar({ de: 'app', sessao: SESSAO, ...corpo })
  const estado = (app: string) =>
    doApp({ tipo: 'estado', estado: { app, vez: 0, biblioteca: serializarBiblioteca(bibliotecaDeSonsVazia()), pasta: null, carregando: false, pendente: false, aviso: null, podeGravar: true, volume: 0.7, mudo: false } })

  const eventos: EventoDoMotor[] = []
  estado('app-1')
  desligar.push(fio.sons.motor.assinar((evento) => eventos.push(evento)))
  doApp({ tipo: 'motor', evento: { tipo: 'tocando', instancia: 'chuva', loop: true, duracaoS: 60, deslocamentoS: 0, inicioEmMs: performance.timeOrigin } })
  estado('app-1')
  expect(eventos.map((evento) => evento.tipo)).toEqual(['tocando'])

  doApp({ tipo: 'saiu' })
  estado('app-2')
  expect(eventos.at(-1)).toEqual({ tipo: 'terminou', instancia: 'chuva', motivo: 'parado' })
  // A página que monta depois também não a encontra tocando.
  const depois: EventoDoMotor[] = []
  desligar.push(fio.sons.motor.assinar((evento) => depois.push(evento)))
  expect(depois).toEqual([])
})
