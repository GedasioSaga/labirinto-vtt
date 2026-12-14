// O disco de mentira nasce antes do primeiro `resetModules`: o vitest guarda o dublê, e ele tem de ser o mesmo `disco` daqui.
import '@tauri-apps/plugin-fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { disco } from '../lib/discoDeMentira.testkit'
import { createEmptyMap } from '../lib/mapFactory'
import type { UltimaVolta } from '../lib/pontos/ponteDosPontos'

/**
 * A ABERTURA DEPOIS DE UMA VOLTA NO TEMPO: a cópia de recuperação de antes é de
 * outro momento da campanha. Recuperá-la poria a cena de um dia em cima das
 * fichas de outro, então ela sai do menu, sem ser apagada.
 */

const rust = vi.hoisted((): { volta: UltimaVolta | null; perguntas: number } => ({ volta: null, perguntas: 0 }))

vi.mock('@tauri-apps/api/path', () => ({ appDataDir: async () => 'C:/appdata', join: async (...partes: string[]) => partes.join('/') }))
vi.mock('@tauri-apps/plugin-fs', async () => (await import('../lib/discoDeMentira.testkit')).pluginFsDeMentira)
vi.mock('../lib/pontos/ponteDosPontos', async (original) => ({
  ...(await original<typeof import('../lib/pontos/ponteDosPontos')>()),
  // O Rust conta a volta uma vez só: quem perguntar depois não fica sabendo dela.
  ultimaVolta: async () => {
    rust.perguntas += 1
    return rust.perguntas === 1 ? rust.volta : null
  },
}))

const VOLTA: UltimaVolta = { id: 'p1', quando: new Date(2026, 11, 12, 21, 40).getTime(), guardadoId: 'g1', estado: 'voltou', avisos: [] }
const PASTA = 'C:/appdata/recuperacao'

/** Cada teste é uma abertura do app: módulos novos, porque a resposta do Rust fica guardada neles. */
function abrirOApp(): void {
  vi.resetModules()
  disco.limpar()
  rust.perguntas = 0
}

/** A cópia desta abertura e a guardada de uma mais antiga: o menu ofereceria as duas, uma depois da outra. */
async function comDuasCopias(): Promise<{ daQueda: string; guardada: string }> {
  const { serializeRecoveryCopy } = await import('../lib/recoveryCopy')
  const texto = (id: string) => serializeRecoveryCopy({ savedAtMs: 1, mapPath: null, map: createEmptyMap(id, id, 10, 10, 50), scenes: {} })
  const copias = { daQueda: texto('mapa-da-queda'), guardada: texto('mapa-mais-antigo') }
  disco.textos.set(`${PASTA}/copia-de-recuperacao.json`, copias.daQueda)
  disco.textos.set(`${PASTA}/copia-guardada.json`, copias.guardada)
  return copias
}

beforeEach(abrirOApp)

describe('a cópia de recuperação na abertura depois da volta', () => {
  it('a campanha voltou: nenhuma das duas cópias é oferecida, as duas continuam no disco com outro nome, e a tela ainda conta a volta', async () => {
    rust.volta = VOLTA
    const copias = await comDuasCopias()
    const { copiaParaOferecer, voltaDestaAbertura } = await import('./aberturaDepoisDaVolta')
    const [oferta, outraVez, contada] = await Promise.all([copiaParaOferecer(), copiaParaOferecer(), voltaDestaAbertura()])
    expect([oferta, outraVez, contada]).toEqual([null, null, VOLTA])
    // Na mesma pasta de antes, que fica fora dos pontos (`recuperacao/**` no `escopo.json`): a próxima volta também não mexe nelas.
    const nomes = [...disco.textos.keys()].sort()
    expect(nomes).toEqual([expect.stringMatching(/^C:.appdata.recuperacao.copia-de-recuperacao.antes-da-volta-[0-9]+.json$/), expect.stringMatching(/^C:.appdata.recuperacao.copia-guardada.antes-da-volta-[0-9]+.json$/)])
    expect(nomes.map((nome) => disco.textos.get(nome))).toEqual([copias.daQueda, copias.guardada])
  })

  it('não houve volta, ou ela foi desfeita: a cópia da queda segue oferecida, no lugar dela', async () => {
    for (const volta of [null, { ...VOLTA, estado: 'desfeita' } satisfies UltimaVolta]) {
      abrirOApp()
      rust.volta = volta
      await comDuasCopias()
      const { copiaParaOferecer } = await import('./aberturaDepoisDaVolta')
      expect((await copiaParaOferecer())?.copy.map.id).toBe('mapa-da-queda')
      expect(disco.textos.size).toBe(2)
    }
  })
})
