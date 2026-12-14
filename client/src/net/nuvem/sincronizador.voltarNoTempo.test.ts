import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disco as discoDoApp } from '../../lib/discoDeMentira.testkit'
import { AGORA, campanhaDeTeste, enviar, ficha, MEMBROS, MESTRE_NO_APP, NAMI, NAMI_NO_PC, op, TANGERINA, type CampanhaDeTeste } from '../../lib/nuvem/campanha.fixture'
import { ehRegistro, paraJson, proprio } from '../../lib/nuvem/json'
import { serializarRpg } from '../../lib/pastasDeMapas'
import type { Personagem } from '../../lib/personagem'
import { useAdventureStore } from '../../stores/adventureStore'
import { useNuvemStore } from '../../stores/nuvemStore'
import { useToastStore } from '../../stores/toastStore'
import type { PastaNoDisco } from './discoDaNuvem'
import { ligarEmissor, prepararEmissao } from './emissor'
import { ARQUIVO_DAS_MUDADAS_NO_DISCO, mudadasDaVolta, mudadasDoTexto, ORIGEM_DA_VOLTA, textoDasMudadas } from './mudadasNoDisco'
import { fichasQueOLobbyRecusaria, gravarMudadasDaVolta, iniciarNuvem, pausarLobbyParaVoltar } from './nuvemNoApp'
import { ErroDaPonte, ponteSobre, type TransporteDaNuvem } from './ponte'
import { abrirSincronizador, sincronizarEFechar, type AberturaDoSincronizador, type AplicadorNoApp, type Sincronizador } from './sincronizador'

/**
 * VOLTAR NO TEMPO E O LOBBY (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md
 * §5): a campanha volta para um ponto antigo e o site não devolve a ficha nova
 * por cima. Dois andares, os dois sem rede e sem disco de verdade:
 * - o sincronizador sozinho, no molde de `sincronizador.test.ts`;
 * - o caminho inteiro do app (`nuvemNoApp.ts`: parar, gravar, trocar o
 *   `rpg.json`, religar), com o Tauri de mentira.
 */

const CAMPANHA = 'camp_onepiece'
const PASTA = 'pasta_onepiece'
const LUFFY = ficha('pers_luffy', { dono: NAMI.contaId, mochila: [TANGERINA], moedas: 100 })
/** Sem dono, sem mochila e sem moedas: os campos opcionais ausentes também voltam. */
const ZORO = ficha('pers_zoro')

// ── O servidor e o disco de mentira ─────────────────────────────────────────

/** Como o JSON chega do outro lado do fio (e do disco). */
function peloFio(valor: unknown): unknown {
  return JSON.parse(JSON.stringify(valor))
}

interface ServidorFalso {
  transporte: TransporteDaNuvem
  online: boolean
}

function servidorFalso(campanha: CampanhaDeTeste): ServidorFalso {
  const servidor: ServidorFalso = {
    online: true,
    transporte: {
      async pedir(rota, corpo) {
        if (!servidor.online) throw new ErroDaPonte('rede', 'Sem internet')
        if (rota.rota === 'ops') {
          const lido = peloFio(corpo)
          const lote = ehRegistro(lido) ? proprio(lido, 'lote') : undefined
          const clienteId = ehRegistro(lido) ? proprio(lido, 'clienteId') : undefined
          if (!Array.isArray(lote) || typeof clienteId !== 'string') return { status: 400, corpo: { erro: 'fora-do-formato' } }
          const brutas: readonly unknown[] = lote
          const resultado = enviar(campanha, { ...MESTRE_NO_APP, clienteId }, brutas, AGORA)
          return { status: 200, corpo: peloFio({ respostas: resultado.respostas, revAtual: resultado.revAtual }) }
        }
        if (rota.rota === 'desde') {
          const lista = campanha.todasAsOps().filter((gravada) => gravada.rev > rota.rev).slice(0, rota.limite)
          const ate = lista.at(-1)?.rev ?? rota.rev
          return { status: 200, corpo: peloFio({ t: 'ops', desde: rota.rev, ate, lista, revAtual: campanha.revAtual() }) }
        }
        return { status: 404, corpo: { erro: 'nao-existe' } }
      },
    },
  }
  return servidor
}

function publicar(campanha: CampanhaDeTeste, fichas: readonly Personagem[]): void {
  const lote = fichas.map((doc) => ({ opId: `pub:${doc.id}`, loteId: `pub:${doc.id}`, fichaId: doc.id, caminho: [], acao: 'criar', valor: paraJson(doc), baseRev: 0, clienteId: 'cli_app', quandoCliente: AGORA }))
  enviar(campanha, MESTRE_NO_APP, lote, AGORA)
}

type DiscoEmMemoria = PastaNoDisco & { arquivos: Map<string, string> }

function discoEmMemoria(): DiscoEmMemoria {
  const arquivos = new Map<string, string>()
  return {
    caminho: 'memoria',
    arquivos,
    ler: async (nome) => arquivos.get(nome) ?? null,
    acrescentar: async (nome, texto) => {
      arquivos.set(nome, `${arquivos.get(nome) ?? ''}${texto}`)
    },
    reescrever: async (nome, texto) => {
      arquivos.set(nome, texto)
    },
    listar: async () => [...arquivos.keys()],
  }
}

// ── O sincronizador sozinho ─────────────────────────────────────────────────

interface AppFalso {
  aplicador: AplicadorNoApp
  rpg: Personagem[]
  aberta: Personagem[]
  fechada: boolean
}

function appFalso(rpg: Personagem[]): AppFalso {
  const app: AppFalso = {
    rpg,
    aberta: rpg,
    fechada: false,
    aplicador: {
      ajustarPastaAberta(_pastaId, ajustar) {
        if (!app.fechada) app.aberta = ajustar(app.aberta) ?? app.aberta
      },
      async gravarRpg(_pastaId, ajustar) {
        app.rpg = ajustar(app.rpg) ?? app.rpg
      },
      aoAbrirAPasta: () => () => undefined,
    },
  }
  return app
}

let proximoId = 0

function tentarAbrir(servidor: ServidorFalso, disco: PastaNoDisco, app: AppFalso): Promise<AberturaDoSincronizador> {
  return abrirSincronizador(
    { campanhaId: CAMPANHA, pastaId: PASTA, nome: 'One Piece' },
    {
      ponte: ponteSobre(servidor.transporte),
      pasta: disco,
      app: app.aplicador,
      ligarEmissor: (destino) => ligarEmissor(PASTA, destino),
      ehMembro: () => false,
      agora: () => AGORA,
      novoId: () => `id_${(proximoId += 1)}`,
      agendar: (fazer) => {
        fazer()
        return () => undefined
      },
      aoMudar: () => undefined,
      avisar: () => undefined,
    },
  )
}

async function abrir(servidor: ServidorFalso, disco: PastaNoDisco, app: AppFalso): Promise<Sincronizador> {
  const aberto = await tentarAbrir(servidor, disco, app)
  if (!aberto.ok) throw new Error(aberto.motivo)
  return aberto.sincronizador
}

/** O funil do app (A4): as fichas mudam no editor e o emissor entrega as ops à fila. */
function mudarNoEditor(app: AppFalso, novas: Personagem[]): void {
  const emissao = prepararEmissao(PASTA, app.aberta, novas, {}, AGORA)
  if (!emissao.ok) throw new Error(emissao.motivo)
  app.aberta = novas
  emissao.entregar()
}

/** O relógio de verdade: o prazo do último ciclo não pode vencer antes dele. */
function agendarComRelogio(fazer: () => void, ms: number): () => void {
  const id = setTimeout(fazer, ms)
  return () => clearTimeout(id)
}

/**
 * A volta como o app a faz: o Lobby para, o `mudadas-no-disco.json` é gravado
 * com as fichas de agora e o `rpg.json` do ponto entra no lugar.
 */
async function voltarPara(ponto: readonly Personagem[], ligado: Sincronizador | null, disco: DiscoEmMemoria, app: AppFalso): Promise<void> {
  if (ligado !== null) await sincronizarEFechar(ligado, agendarComRelogio)
  const pendente = mudadasDoTexto(await disco.ler(ARQUIVO_DAS_MUDADAS_NO_DISCO))
  const fichas = mudadasDaVolta({ personagens: app.rpg }, { personagens: [...ponto] }, pendente)
  await disco.reescrever(ARQUIVO_DAS_MUDADAS_NO_DISCO, textoDasMudadas({ versao: 1, id: 'volta', origem: ORIGEM_DA_VOLTA, quando: AGORA, fichas }))
  app.rpg = [...ponto]
  app.fechada = true
}

function comHp(doc: Personagem, hp: number): Personagem {
  return { ...doc, recursos: { ...doc.recursos, hp } }
}

function fichaDe(fichas: readonly Personagem[], id: string): Personagem | undefined {
  return fichas.find((doc) => doc.id === id)
}

function naNuvem(campanha: CampanhaDeTeste, id: string): Personagem | undefined {
  const guardada = campanha.ficha(id)
  return guardada === undefined || guardada.apagada ? undefined : guardada.doc
}

interface Mesa {
  campanha: CampanhaDeTeste
  servidor: ServidorFalso
  disco: DiscoEmMemoria
  app: AppFalso
  ligado: Sincronizador
}

/** A campanha publicada e ligada, com tudo em dia: é a hora do ponto. */
async function mesaLigada(fichas: Personagem[]): Promise<Mesa> {
  const campanha = campanhaDeTeste([], MEMBROS)
  publicar(campanha, fichas)
  const servidor = servidorFalso(campanha)
  const disco = discoEmMemoria()
  const app = appFalso(fichas)
  const ligado = await abrir(servidor, disco, app)
  expect((await ligado.ciclo()).t).toBe('ok')
  return { campanha, servidor, disco, app, ligado }
}

/** Dois ciclos: o primeiro manda, o segundo traz o eco (a confirmação). */
async function sincronizar(ligado: Sincronizador): Promise<void> {
  expect((await ligado.ciclo()).t).toBe('ok')
  expect((await ligado.ciclo()).t).toBe('ok')
  await ligado.esvaziar()
}

describe('voltar no tempo: o Lobby não devolve a ficha nova por cima', () => {
  it('ficha restaurada: o rpg.json do ponto fica, o servidor recebe os valores do ponto, e a ficha criada depois do ponto continua nos dois', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY, ZORO])
    const ponto = app.rpg
    const nova = ficha('pers_usopp')
    mudarNoEditor(app, [{ ...comHp(LUFFY, 120), moedas: 40, mochila: [] }, ZORO, nova])
    await voltarPara(ponto, ligado, disco, app)
    // O último ciclo, antes de parar, levou a sessão ao servidor.
    expect([naNuvem(campanha, LUFFY.id)?.recursos.hp, naNuvem(campanha, LUFFY.id)?.moedas]).toEqual([120, 40])

    const segundo = await abrir(servidor, disco, app)
    // Antes de qualquer rede a ficha do ponto já está segura na fila.
    expect(fichaDe(app.rpg, LUFFY.id)).toEqual(LUFFY)
    await sincronizar(segundo)

    expect(app.rpg.map((doc) => doc.id)).toEqual([LUFFY.id, ZORO.id, nova.id])
    expect([fichaDe(app.rpg, LUFFY.id), fichaDe(app.rpg, ZORO.id)]).toEqual([LUFFY, ZORO])
    const luffy = naNuvem(campanha, LUFFY.id)
    expect([luffy?.recursos.hp, luffy?.moedas, luffy?.mochila?.map((item) => [item.id, item.quantidade])]).toEqual([300, 100, [[TANGERINA.id, 3]]])
    expect(naNuvem(campanha, nova.id)?.nome).toBe('usopp')
    expect([segundo.situacao().esperando, segundo.situacao().paraDecidir]).toEqual([0, []])
    expect(mudadasDoTexto(await disco.ler(ARQUIVO_DAS_MUDADAS_NO_DISCO))?.feito).toBe(AGORA)
    await segundo.fechar()
  })

  it('ficha apagada depois do ponto é recriada no rpg.json, no site e na cópia da nuvem', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY, ZORO])
    const ponto = app.rpg
    mudarNoEditor(app, [LUFFY])
    await voltarPara(ponto, ligado, disco, app)
    expect(naNuvem(campanha, ZORO.id)).toBeUndefined()

    const segundo = await abrir(servidor, disco, app)
    await sincronizar(segundo)

    expect(app.rpg).toEqual([LUFFY, ZORO])
    expect(naNuvem(campanha, ZORO.id)).toEqual(ZORO)
    expect([segundo.situacao().esperando, segundo.situacao().paraDecidir]).toEqual([0, []])
    // A próxima abertura não mexe em mais nada.
    await segundo.fechar()
    const terceiro = await abrir(servidor, disco, app)
    await sincronizar(terceiro)
    expect(app.rpg).toEqual([LUFFY, ZORO])
    await terceiro.fechar()
  })

  it('apagada com a rede presa: parar não espera a resposta, a volta recria a ficha, e a resposta que chega atrasada não mexe no disco', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY, ZORO])
    const ponto = app.rpg
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['descricao'], 'definir', { valor: 'Anotação da Nami', baseRev: campanha.revAtual() })])
    const pedirDeVerdade = servidor.transporte.pedir
    let soltarARede: () => void = () => undefined
    const presa = new Promise<void>((resolver) => {
      soltarARede = resolver
    })
    servidor.transporte.pedir = async (rota, corpo) => {
      await presa
      return pedirDeVerdade(rota, corpo)
    }
    mudarNoEditor(app, [LUFFY])
    await sincronizarEFechar(ligado, (fazer) => agendarComRelogio(fazer, 20))
    expect(app.rpg).toEqual([LUFFY])
    const discoParado = new Map(disco.arquivos)
    soltarARede()
    await new Promise((resolver) => setTimeout(resolver, 20))
    expect(disco.arquivos).toEqual(discoParado)

    await voltarPara(ponto, null, disco, app)
    const segundo = await abrir(servidor, disco, app)
    await sincronizar(segundo)
    expect(app.rpg).toEqual([{ ...LUFFY, descricao: 'Anotação da Nami' }, ZORO])
    expect(naNuvem(campanha, ZORO.id)).toEqual(ZORO)
    expect([segundo.situacao().esperando, segundo.situacao().paraDecidir]).toEqual([0, []])
    await segundo.fechar()
  })

  it('o jogador mudou o MESMO campo no site com o app fora: vira conflito para o mestre decidir, e o site não é passado por cima', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY])
    const ponto = app.rpg
    mudarNoEditor(app, [comHp(LUFFY, 120)])
    await voltarPara(ponto, ligado, disco, app)
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['recursos', 'hp'], 'definir', { valor: 90, baseRev: campanha.revAtual() })])

    const segundo = await abrir(servidor, disco, app)
    await sincronizar(segundo)

    expect(naNuvem(campanha, LUFFY.id)?.recursos.hp).toBe(90)
    const [aDecidir] = segundo.situacao().paraDecidir
    expect([aDecidir?.op.caminho, aDecidir?.op.valor, aDecidir?.situacao]).toMatchObject([['recursos', 'hp'], 300, { t: 'conflito', conflito: { valorAtual: 90, quem: 'Nami' } }])
    await segundo.fechar()
  })

  it('o jogador mudou OUTRO campo no site com o app fora: a mudança dele fica, e o que voltou no tempo também', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY])
    const ponto = app.rpg
    mudarNoEditor(app, [comHp(LUFFY, 120)])
    await voltarPara(ponto, ligado, disco, app)
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['descricao'], 'definir', { valor: 'Anotação da Nami', baseRev: campanha.revAtual() })])

    const segundo = await abrir(servidor, disco, app)
    await sincronizar(segundo)

    const luffy = naNuvem(campanha, LUFFY.id)
    expect([luffy?.recursos.hp, luffy?.descricao]).toEqual([300, 'Anotação da Nami'])
    expect([fichaDe(app.rpg, LUFFY.id)?.recursos.hp, fichaDe(app.rpg, LUFFY.id)?.descricao]).toEqual([300, 'Anotação da Nami'])
    expect(segundo.situacao().paraDecidir).toEqual([])
    await segundo.fechar()
  })

  it('a adoção falha (disco cheio): não liga, não mexe na ficha restaurada e não manda nada; uma segunda volta antes da nova tentativa guarda o "antes" da primeira, e o que o mestre gastou no editor antes de ligar e enquanto liga sobe uma vez só', async () => {
    const { campanha, servidor, disco, app, ligado } = await mesaLigada([LUFFY, ZORO])
    const ponto = app.rpg
    mudarNoEditor(app, [{ ...comHp(LUFFY, 120), moedas: 40 }, ZORO])
    await voltarPara(ponto, ligado, disco, app)
    const revAntes = campanha.revAtual()

    const acrescentarDeVerdade = disco.acrescentar
    disco.acrescentar = async () => {
      throw new Error('There is not enough space on the disk. (os error 112)')
    }
    const falhou = await tentarAbrir(servidor, disco, app)
    expect(falhou).toMatchObject({ ok: false, tentarDeNovo: true })
    expect(falhou.ok ? '' : falhou.motivo).toContain('voltou no tempo')
    expect(app.rpg).toEqual([LUFFY, ZORO])
    expect(campanha.revAtual()).toBe(revAntes)

    // Outra volta, para um ponto em que o Zoro tinha 10 de Vida: o Lobby ainda está em 120/40, não em 300/100.
    await voltarPara([LUFFY, comHp(ZORO, 10)], null, disco, app)
    disco.acrescentar = acrescentarDeVerdade
    // O mestre já tinha aberto o mapa e gastado 5 moedas, sem salvar: o Lobby estava desligado e ninguém viu.
    app.fechada = false
    app.aberta = [{ ...LUFFY, moedas: 95 }, comHp(ZORO, 10)]
    // E gasta mais 5 enquanto a fila abre, com o emissor já ligado.
    const lerDeVerdade = disco.ler
    disco.ler = async (nome) => {
      if (nome === 'fila.jsonl') mudarNoEditor(app, [{ ...LUFFY, moedas: 90 }, comHp(ZORO, 10)])
      return lerDeVerdade(nome)
    }
    const segundo = await abrir(servidor, disco, app)
    await sincronizar(segundo)

    const luffy = naNuvem(campanha, LUFFY.id)
    expect([luffy?.recursos.hp, luffy?.moedas, naNuvem(campanha, ZORO.id)?.recursos.hp]).toEqual([300, 90, 10])
    expect(app.aberta).toEqual([{ ...LUFFY, moedas: 90 }, comHp(ZORO, 10)])
    expect(app.rpg).toEqual(app.aberta)
    expect(segundo.situacao().paraDecidir).toEqual([])
    await segundo.fechar()
  })
})

// ── O caminho inteiro, com o Tauri de mentira ───────────────────────────────

interface TauriDeMentira {
  /** Quem responde o `nuvem_pedir` da R1 no teste de agora. */
  pedir(pedido: unknown): Promise<unknown>
  /** O disco recusa ler o arquivo com este fim de nome. */
  falharAoLer: string | null
  /** O `pontos_volta_marcada`: há uma volta no disco que ainda vai acontecer? */
  voltaMarcada(): Promise<boolean>
}

const tauri = vi.hoisted((): TauriDeMentira => ({ pedir: async () => undefined, falharAoLer: null, voltaMarcada: async () => false }))

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata',
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
  sep: () => '/',
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  invoke: async (comando: string, argumentos?: { pedido?: unknown }) => {
    if (comando === 'pontos_volta_marcada') return tauri.voltaMarcada()
    return comando === 'nuvem_pedir' ? tauri.pedir(argumentos?.pedido) : undefined
  },
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: async () => null, open: async () => null }))
vi.mock('@tauri-apps/plugin-fs', async () => {
  const { disco, pluginFsDeMentira } = await import('../../lib/discoDeMentira.testkit')
  return {
    ...pluginFsDeMentira,
    readTextFile: async (caminho: string) => {
      if (tauri.falharAoLer !== null && caminho.endsWith(tauri.falharAoLer)) throw new Error('Acesso negado. (os error 5)')
      return pluginFsDeMentira.readTextFile(caminho)
    },
    // O disco de mentira só troca; a fila e o diário acrescentam.
    writeTextFile: async (caminho: string, texto: string, opcoes?: { append?: boolean }) => {
      await pluginFsDeMentira.writeTextFile(caminho, opcoes?.append === true ? `${disco.textos.get(caminho) ?? ''}${texto}` : texto)
    },
  }
})

const RPG_DA_PASTA = `pastas/${PASTA}/rpg.json`
const RPG_NO_DISCO = `C:/appdata/${RPG_DA_PASTA}`
const MUDADAS_NO_DISCO = `C:/appdata/nuvem/${CAMPANHA}/${ARQUIVO_DAS_MUDADAS_NO_DISCO}`

/** O teto da página do `desde` na R1. */
const PAGINA_DO_DESDE = 500

/** A R1 de mentira: 2xx devolve o corpo; o resto rejeita como o `Err` dela. */
function ligarAR1(servidor: ServidorFalso): void {
  tauri.pedir = async (pedido) => {
    if (!servidor.online) throw { codigo: 'rede', mensagem: 'Sem internet' }
    const rota = ehRegistro(pedido) ? proprio(pedido, 'rota') : undefined
    const rev = ehRegistro(pedido) ? proprio(pedido, 'rev') : undefined
    const corpo = ehRegistro(pedido) ? proprio(pedido, 'corpo') : undefined
    const resposta =
      rota === 'ops'
        ? await servidor.transporte.pedir({ rota, campanhaId: CAMPANHA }, paraJson(corpo))
        : rota === 'desde' && typeof rev === 'number'
          ? await servidor.transporte.pedir({ rota, campanhaId: CAMPANHA, rev, limite: PAGINA_DO_DESDE })
          : { status: 404, corpo: null }
    if (resposta.status !== 200) throw { codigo: 'nao_encontrado', mensagem: 'Não existe', status: resposta.status }
    return resposta.corpo
  }
}

function rpgNoDisco(): Personagem[] {
  return JSON.parse(discoDoApp.textos.get(RPG_NO_DISCO) ?? '{"personagens":[]}').personagens
}

/** A campanha publicada, com o `rpg.json` em dia e o app ligado pelo `iniciarNuvem`. */
async function appLigado(fichas: Personagem[]): Promise<{ campanha: CampanhaDeTeste; servidor: ServidorFalso; ponto: (caminho: string) => Promise<string | null> }> {
  const campanha = campanhaDeTeste([], MEMBROS)
  publicar(campanha, fichas)
  const servidor = servidorFalso(campanha)
  ligarAR1(servidor)
  const doPonto = serializarRpg({ personagens: fichas })
  discoDoApp.textos.set(RPG_NO_DISCO, doPonto)
  discoDoApp.textos.set('C:/appdata/nuvem/campanhas.json', JSON.stringify({ versao: 1, campanhas: [{ campanhaId: CAMPANHA, pastaId: PASTA, nome: 'One Piece' }] }))
  await iniciarNuvem()
  await vi.waitFor(() => expect(useNuvemStore.getState().campanhas[CAMPANHA]?.rede).toBe('ok'))
  return { campanha, servidor, ponto: async (caminho) => (caminho === RPG_DA_PASTA ? doPonto : null) }
}

describe('voltar no tempo pelo app: parar o Lobby, gravar, trocar o rpg.json e religar', () => {
  beforeEach(() => {
    discoDoApp.limpar()
    tauri.falharAoLer = null
    tauri.voltaMarcada = async () => false
    // Como no app: sem a ponte, as perguntas aos pontos nem saem daqui.
    Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
    useAdventureStore.getState().reset()
    useNuvemStore.setState({ campanhas: {}, falhaAoLigar: null })
    useToastStore.setState({ toasts: [] })
  })
  afterEach(async () => {
    // Um Lobby ligado num teste não pode seguir consultando no outro: para e religa sem nenhuma campanha no disco.
    tauri.voltaMarcada = async () => false
    const pausa = await pausarLobbyParaVoltar()
    discoDoApp.limpar()
    await pausa.religar()
    Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
  })

  it('o último ciclo traz o que a Nami mudou no site antes da volta, e a ficha do ponto vence sem conflito; cancelar a volta religa sem mudar nada', async () => {
    const { campanha, ponto } = await appLigado([LUFFY, ZORO])
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['recursos', 'hp'], 'definir', { valor: 90, baseRev: campanha.revAtual() })])

    expect(await fichasQueOLobbyRecusaria(ponto)).toEqual([])
    const cancelada = await pausarLobbyParaVoltar()
    expect(useNuvemStore.getState().campanhas).toEqual({})
    expect(fichaDe(rpgNoDisco(), LUFFY.id)?.recursos.hp).toBe(90)
    await gravarMudadasDaVolta(ponto)
    // Cancelada depois de gravar o arquivo: o `rpg.json` não mudou, então nada sobe.
    const revAntes = campanha.revAtual()
    await cancelada.religar()
    await vi.waitFor(() => expect(useNuvemStore.getState().campanhas[CAMPANHA]?.rede).toBe('ok'))
    expect([campanha.revAtual(), fichaDe(rpgNoDisco(), LUFFY.id)?.recursos.hp]).toEqual([revAntes, 90])

    // Agora de verdade.
    const pausa = await pausarLobbyParaVoltar()
    await gravarMudadasDaVolta(ponto)
    discoDoApp.textos.set(RPG_NO_DISCO, (await ponto(RPG_DA_PASTA)) ?? '')
    await pausa.religar()
    await vi.waitFor(() => expect(naNuvem(campanha, LUFFY.id)?.recursos.hp).toBe(300))
    expect(fichaDe(rpgNoDisco(), LUFFY.id)?.recursos.hp).toBe(300)
    expect(useNuvemStore.getState().campanhas[CAMPANHA]?.paraDecidir).toEqual([])
  })

  it('a adoção falha (e o rpg.json de antes da volta estava danificado): o Lobby não liga e o mestre é avisado uma vez; quando a rede volta, o app tenta de novo sozinho e a ficha do ponto sobe', async () => {
    const { campanha, ponto } = await appLigado([LUFFY])
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['recursos', 'hp'], 'definir', { valor: 90, baseRev: campanha.revAtual() })])
    const pausa = await pausarLobbyParaVoltar()
    // O motivo de o mestre voltar: o arquivo das fichas se estragou.
    discoDoApp.textos.set(RPG_NO_DISCO, '{"personagens": [')
    await gravarMudadasDaVolta(ponto)
    discoDoApp.textos.set(RPG_NO_DISCO, (await ponto(RPG_DA_PASTA)) ?? '')
    tauri.falharAoLer = ARQUIVO_DAS_MUDADAS_NO_DISCO
    await pausa.religar()

    const avisosDaVolta = (): string[] => useToastStore.getState().toasts.map((toast) => toast.text).filter((texto) => texto.includes('voltou no tempo'))
    expect(useNuvemStore.getState().campanhas).toEqual({})
    expect(useNuvemStore.getState().falhaAoLigar).toContain('voltou no tempo')
    window.dispatchEvent(new Event('online'))
    await new Promise((resolver) => setTimeout(resolver, 20))
    expect(avisosDaVolta()).toHaveLength(1)
    expect([fichaDe(rpgNoDisco(), LUFFY.id)?.recursos.hp, naNuvem(campanha, LUFFY.id)?.recursos.hp]).toEqual([300, 90])

    tauri.falharAoLer = null
    window.dispatchEvent(new Event('online'))
    await vi.waitFor(() => expect(naNuvem(campanha, LUFFY.id)?.recursos.hp).toBe(300))
    expect([useNuvemStore.getState().falhaAoLigar, avisosDaVolta()]).toEqual([null, []])
    expect(fichaDe(rpgNoDisco(), LUFFY.id)?.recursos.hp).toBe(300)
  })

  /** Ninguém adotou as mudadas: na abertura em que o disco voltar, elas ainda mandam as fichas do ponto. */
  const mudadasEsperando = () => {
    const mudadas = mudadasDoTexto(discoDoApp.textos.get(MUDADAS_NO_DISCO) ?? null)
    return mudadas?.origem === ORIGEM_DA_VOLTA && mudadas.feito === undefined
  }

  /** Os avisos de que o Lobby parou por causa da volta (a R1 de mentira não tem a cópia do chat, e isso também avisa). */
  const avisosDeParado = () => useToastStore.getState().toasts.map((toast) => toast.text).filter((texto) => texto.includes('Lobby fica parado'))

  it('a volta falhou mas continua marcada: religar deixa o Lobby parado, com um aviso na tela; na abertura em que o disco volta, a ficha do ponto vence e o aviso sai', async () => {
    const { campanha, ponto } = await appLigado([LUFFY])
    enviar(campanha, NAMI_NO_PC, [op(NAMI_NO_PC, LUFFY.id, ['recursos', 'hp'], 'definir', { valor: 90, baseRev: campanha.revAtual() })])
    const pausa = await pausarLobbyParaVoltar()
    await gravarMudadasDaVolta(ponto)
    tauri.voltaMarcada = async () => true
    await pausa.religar()
    // Nem a rede voltando, nem a janela em foco ligam o Lobby enquanto a volta não acontece.
    window.dispatchEvent(new Event('online'))
    await new Promise((resolver) => setTimeout(resolver, 20))
    expect([useNuvemStore.getState().campanhas, mudadasEsperando()]).toEqual([{}, true])
    expect(avisosDeParado()).toEqual([expect.stringMatching(/volta no tempo ainda vai acontecer.*até lá.*Feche todos os Labirintos e abra de novo/)])
    expect(useNuvemStore.getState().falhaAoLigar).toBe(avisosDeParado()[0])

    // A abertura seguinte: o Rust trocou os arquivos e apagou a marca.
    discoDoApp.textos.set(RPG_NO_DISCO, (await ponto(RPG_DA_PASTA)) ?? '')
    tauri.voltaMarcada = async () => false
    await pausa.religar()
    await vi.waitFor(() => expect(naNuvem(campanha, LUFFY.id)?.recursos.hp).toBe(300))
    expect([avisosDeParado(), useNuvemStore.getState().falhaAoLigar]).toEqual([[], null])
  })

  it('abrir o app sem resposta sobre a volta: com fichas de uma volta esperando, o Lobby não liga; sem nenhuma, liga como sempre', async () => {
    const semResposta = async () => Promise.reject({ codigo: 'disco', mensagem: 'Acesso negado.' })
    tauri.voltaMarcada = semResposta
    // Sem volta nenhuma por perto, a pergunta que falha não tira o Lobby de ninguém.
    const { ponto } = await appLigado([LUFFY])

    tauri.voltaMarcada = async () => false
    await pausarLobbyParaVoltar()
    await gravarMudadasDaVolta(ponto)
    tauri.voltaMarcada = semResposta
    await iniciarNuvem()
    expect([useNuvemStore.getState().campanhas, mudadasEsperando()]).toEqual([{}, true])
    expect(avisosDeParado()).toEqual([expect.stringMatching(/não conseguiu conferir.*Feche todos os Labirintos e abra de novo/)])
  })

  it('a ficha do ponto que o Lobby recusaria aparece pelo nome antes de começar, e nada é gravado', async () => {
    await appLigado([LUFFY, ZORO])
    const enorme = { ...ZORO, nome: 'Z'.repeat(200) }
    const ponto = async (caminho: string): Promise<string | null> => (caminho === RPG_DA_PASTA ? serializarRpg({ personagens: [LUFFY, enorme] }) : null)

    expect(await fichasQueOLobbyRecusaria(ponto)).toEqual([{ nome: enorme.nome, motivo: expect.stringContaining('Nome grande demais') }])
    const pausa = await pausarLobbyParaVoltar()
    await expect(gravarMudadasDaVolta(ponto)).rejects.toThrow('Nome grande demais')
    expect(discoDoApp.textos.has(MUDADAS_NO_DISCO)).toBe(false)
    await pausa.religar()
  })
})
