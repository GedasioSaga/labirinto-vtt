/**
 * A MESMA FOTO NO CHAT E FORA DELE (23/12/2026). O arquivo da mídia tem o nome do conteúdo: o retrato e a imagem do chat podem
 * ser um arquivo só. O que outro caminho passou a usar deixa de ser do chat, que nunca mais o apaga, nem depois de reabrir o app.
 */
import { describe, expect, it, vi } from 'vitest'
import { disco } from '../discoDeMentira.testkit'
import { idDosBytes } from '../midia'
import { importarMidiaDaPasta } from '../midiaDaPasta'
import { guardarDataUrl, guardarMidia } from '../midiaNoDisco'
import { comandosDaR1 } from '../../net/nuvem/comandosDaR1'
import { recusaDosBytes, type ImagemDoChat } from '../../regras/imagemDoChat'
import { bytesDoCabecalho } from './cabecalhoDaImagem'
import { discoDasImagensDoChat } from './discoDasImagensDoChat'
import { criarGuardaDasImagens } from './guardaDasImagensDoChat'

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../discoDeMentira.testkit')).pluginFsDeMentira)
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata',
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
}))

/** Só a assinatura do PNG e o nome da foto: é o que a mídia confere. */
const foto = (nome: string): Uint8Array<ArrayBuffer> => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode(nome)])
const idDe = async (nome: string): Promise<string> => (await idDosBytes(foto(nome))) ?? 'não é imagem'
const noDisco = async (nome: string): Promise<boolean> => disco.existe(`C:/appdata/midia/${await idDe(nome)}`)

describe('a imagem do chat que virou outra coisa', () => {
  it('colada no sussurro e usada como retrato, na aventura aberta ou na do Lobby: a sala fecha e ela continua no disco', async () => {
    const guarda = criarGuardaDasImagens(discoDasImagensDoChat, () => 'mesa-1')
    const colar = (nome: string): Promise<ImagemDoChat> => guarda.guardar({ grande: new Blob([foto(nome)]), mini: new Blob([foto(`mini ${nome}`)]), largura: 200, altura: 200 }, true)
    const nomes = ['retrato', 'da aventura', 'do Lobby', 'só do chat']
    for (const nome of nomes) await colar(nome)

    await guardarDataUrl(`data:image/png;base64,${btoa(String.fromCharCode(...foto('retrato')))}`)
    disco.binarios.set(`C:/appdata/maps/vale/midia/${await idDe('da aventura')}`, foto('da aventura'))
    await importarMidiaDaPasta('C:/appdata/maps/vale/midia')
    await comandosDaR1(async () => null).baixarMidia('camp_1', await idDe('do Lobby'))
    // Apagar a mensagem e usar a foto ao mesmo tempo: quem usa ganha.
    const apagada = await colar('apagada')
    await Promise.all([guarda.soltar(apagada, true), guardarMidia(foto('apagada'))])
    expect(await noDisco('apagada')).toBe(true)

    // O app cai com a sala aberta e volta sem lembrar de nada: é a abertura que solta os sussurros, pela lista do disco.
    vi.resetModules()
    const reaberto = await import('./guardaDasImagensDoChat')
    await reaberto.criarGuardaDasImagens(discoDasImagensDoChat, () => 'mesa-1').soltarSussurros()
    for (const nome of ['retrato', 'da aventura', 'do Lobby', 'apagada']) expect(await noDisco(nome), nome).toBe(true)
    // O que é só do chat sai: a foto que ninguém mais usou e as miniaturas.
    expect(await noDisco('só do chat')).toBe(false)
    for (const nome of nomes) expect(await noDisco(`mini ${nome}`), nome).toBe(false)
  })
})

describe('o JPEG que mente a medida', () => {
  /** A medida de verdade vem logo depois da marca; quem lê um tamanho onde não há cai na falsa, lá na frente. */
  const jpeg = (marca: number[]): Uint8Array => {
    const quadro = (sof: number, lado: number): number[] => [0xff, sof, 0, 11, 8, lado >> 8, lado & 255, lado >> 8, lado & 255, 1, 1, 0x11, 0]
    const bytes = new Uint8Array(0x10000 + 64)
    bytes.set([0xff, 0xd8, ...marca, ...quadro(0xc2, 12_000)])
    bytes.set(quadro(0xc0, 100), 2 + 2 + 0xffc2)
    return bytes
  }

  it('marca sem tamanho antes da medida: a imagem é recusada sem abrir', () => {
    for (const marca of [0x00, 0x01, 0xd0, 0xd7, 0xd8, 0xd9]) {
      expect(bytesDoCabecalho(jpeg([0xff, marca])), marca.toString(16)).toEqual({ tipo: 'jpg', medidas: null })
      expect(recusaDosBytes(jpeg([0xff, marca]))).toBe('estragada')
    }
    // O JPEG comum (JFIF, com tamanho) segue lido: a medida grande é a de verdade.
    expect(bytesDoCabecalho(jpeg([0xff, 0xe0, 0, 4, 0x4a, 0x46]))?.medidas).toEqual({ largura: 12_000, altura: 12_000 })
  })
})
