import { beforeEach, expect, it, vi } from 'vitest'
import { mesaDoPreludio, sessaoDaMesa } from './mesaDoPreludio'
import { pedidoDoPreludio } from './protocolo'

/**
 * "Ver a folha" logo depois de fechar a janela do Prelúdio: a janela nova tem de abrir
 * na folha, e não no Início. O recado de que a de antes fechou pode ainda não ter chegado.
 */

const fio = vi.hoisted(() => ({ enviados: [] as unknown[], ouvir: (_dado: unknown): void => undefined, nasceu: true }))

vi.mock('@tauri-apps/api/core', async (importar) => ({
  ...(await importar<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: () => Promise.resolve(fio.nasceu),
}))
vi.mock('@tauri-apps/api/event', () => ({ listen: () => Promise.resolve(() => undefined) }))
vi.mock('../../net/visaoDeTeste/canal', async (importar) => ({
  ...(await importar<typeof import('../../net/visaoDeTeste/canal')>()),
  abrirCanalDoNavegador: () => ({
    enviar: (dado: unknown) => void fio.enviados.push(dado),
    ouvir: (ouvinte: (dado: unknown) => void) => {
      fio.ouvir = ouvinte
      return () => undefined
    },
    fechar: () => undefined,
  }),
}))

const FOLHA = { verbeteId: 's1', aba: 'fluxo' as const }
const mesa = () => mesaDoPreludio({ abrirNaMesa: () => Promise.resolve({ t: 'abriu' as const }), avisar: () => undefined })
const aJanelaDiz = (tipo: 'ola') => fio.ouvir(pedidoDoPreludio(sessaoDaMesa(window.sessionStorage), { tipo }))
const pedidosDaFolha = () => fio.enviados.filter((dado) => JSON.stringify(dado).includes('"abrir-verbete"')).length

beforeEach(() => {
  fio.enviados = []
})

it('a janela que nasce agora recebe a folha quando diz olá, mesmo com a de antes ainda parecendo aberta', async () => {
  fio.nasceu = true
  await mesa().abrir(null)
  aJanelaDiz('ola')
  // Fechou, e a principal ainda não sabe.
  await mesa().abrir(FOLHA)
  expect(pedidosDaFolha()).toBe(0)
  aJanelaDiz('ola')
  expect(pedidosDaFolha()).toBe(1)

  // A que já está aberta vai à folha na hora.
  fio.nasceu = false
  await mesa().abrir(FOLHA)
  expect(pedidosDaFolha()).toBe(2)
})
