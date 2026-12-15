import { describe, expect, it } from 'vitest'
import { comecarCronometro, marcarZerado, novoCronometro, type AcaoAoZerar, type Cronometro } from '../regras/cronometro'
import { criarCronometroNoHost, cronometroParaJogador } from './cronometroNoHost'
import { parseCronometroHostMessage, REENVIO_DO_CRONOMETRO_MS } from './protocoloDoCronometro'

const ANA = { clientId: 'c-ana', sceneId: 'cena_porao' }
const BIA = { clientId: 'c-bia', sceneId: 'cena_jardim' }

function paraQuem(saida: ReturnType<ReturnType<typeof criarCronometroNoHost>['mensagens']>): string[] {
  return saida.map((out) => out.clientId)
}

describe('cronômetro no host: quem recebe e o que vai no fio', () => {
  it('jogador de outra cena não recebe; "todas" vai a todos; parar manda a lista vazia a quem via', () => {
    const noHost = criarCronometroNoHost()
    const bomba = comecarCronometro(novoCronometro({ id: 'c1', rotulo: 'Bomba', totalMs: 10_000, cena: 'cena_porao' }), 0)
    expect(paraQuem(noHost.mensagens([bomba], [ANA, BIA], 0))).toEqual(['c-ana'])
    // Nada mudou: ninguém recebe de novo antes do reenvio.
    expect(noHost.mensagens([bomba], [ANA, BIA], 1_000)).toEqual([])
    expect(paraQuem(noHost.mensagens([bomba], [ANA, BIA], REENVIO_DO_CRONOMETRO_MS))).toEqual(['c-ana'])
    const paraTodos: Cronometro = { ...bomba, quemVe: 'todas' }
    // A Ana já via o mesmo: só a Bia, que passou a ver, recebe.
    expect(paraQuem(noHost.mensagens([paraTodos], [ANA, BIA], 11_000))).toEqual(['c-bia'])
    const saida = noHost.mensagens([], [ANA, BIA], 12_000)
    expect(saida.map((out) => [out.clientId, out.msg])).toEqual([
      ['c-ana', { type: 'cronometro', lista: [] }],
      ['c-bia', { type: 'cronometro', lista: [] }],
    ])
  })

  it('nenhuma ação vai no fio: nem o estado, nem a cena, nem a frase antes do zero ou segurada', () => {
    const noHost = criarCronometroNoHost()
    const ponte = comecarCronometro(
      novoCronometro({
        id: 'c2',
        rotulo: 'Ponte',
        totalMs: 30_000,
        cena: 'cena_secreta',
        aoZerar: [
          { tipo: 'frase', ligada: true, texto: 'A ponte caiu!' },
          { tipo: 'estado', ligada: true, estadoId: 'est_segredo', valor: 'inundada' },
          { tipo: 'pausar', ligada: true },
        ],
      }),
      0,
    )
    const jogadora = { clientId: 'c-ana', sceneId: 'cena_secreta' }
    const antes = JSON.stringify(noHost.mensagens([ponte], [jogadora], 0))
    for (const segredo of ['A ponte caiu', 'est_segredo', 'inundada', 'cena_secreta', 'aoZerar', 'pausar', 'segurar']) expect(antes).not.toContain(segredo)
    const zerou = JSON.stringify(noHost.mensagens([marcarZerado(ponte)], [jogadora], 30_000))
    expect(zerou).toContain('A ponte caiu!')
    for (const segredo of ['est_segredo', 'inundada', 'cena_secreta', 'aoZerar']) expect(zerou).not.toContain(segredo)
    const segurada = JSON.stringify(noHost.mensagens([{ ...marcarZerado(ponte), segurar: true }], [jogadora], 31_000))
    expect(segurada).not.toContain('A ponte caiu')
  })

  it('o tremor com a frase vai no fio só depois do zero; sem frase ou segurado, não (conselho, volta 4)', () => {
    const frase: AcaoAoZerar = { tipo: 'frase', ligada: true, texto: 'A ponte desaba!' }
    const tremer: AcaoAoZerar = { tipo: 'tremer', ligada: true }
    const bomba = comecarCronometro(novoCronometro({ id: 'c6', rotulo: 'Bomba', totalMs: 10_000, cena: 'cena_porao', aoZerar: [frase, tremer] }), 0)
    expect(cronometroParaJogador(bomba, 5_000), 'antes do zero, nada do que vai acontecer').not.toHaveProperty('treme')
    const zerada = marcarZerado(bomba)
    expect(cronometroParaJogador(zerada, 10_000)).toMatchObject({ frase: 'A ponte desaba!', treme: true })
    expect(cronometroParaJogador({ ...zerada, segurar: true }, 10_000), 'segurado').not.toHaveProperty('treme')
    // Sem frase, o tremor chega pelo recado do abalo ("Tudo treme!"), não pela placa.
    const soTremor = marcarZerado(novoCronometro({ id: 'c7', rotulo: 'Muralha', totalMs: 5_000, cena: 'cena_porao', aoZerar: [tremer] }))
    expect(cronometroParaJogador(soTremor, 5_000)).not.toHaveProperty('treme')

    // A página lê o campo; torto sai sozinho e o resto vale.
    const noFio = cronometroParaJogador(zerada, 10_000)
    expect(parseCronometroHostMessage({ type: 'cronometro', lista: [noFio] })?.lista[0]?.treme).toBe(true)
    const torto = parseCronometroHostMessage({ type: 'cronometro', lista: [{ ...noFio, treme: 'sim' }] })?.lista[0]
    expect(torto).toMatchObject({ id: 'c6', frase: 'A ponte desaba!' })
    expect(torto).not.toHaveProperty('treme')
  })
})
