/**
 * Fatia da store da aventura: a POPULAÇÃO da campanha (Cidade viva, parte 2,
 * B2; plano `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`).
 *
 * As cidades, as zonas e o censo moram em `Adventure.populacao`. A regra é de
 * `regras/populacao/censo.ts`; a sessão da campanha entra nela por parâmetro
 * (decisão 5) e cada mudança devolve uma cidade nova. Cada ação que muda algo
 * é UM passo do desfazer próprio da população (`historicoDaPopulacao`); a que
 * devolve o mesmo objeto não gasta passo. Tudo pede Salvar (`structureDirty`).
 * O que vai ao disco passa pelo `salvar` do censo (`persistenciaDaAventura.ts`).
 *
 * Quem chama: a aba População (B3) e o "Abrir sala" sem retomar
 * (`doApp/salaDoEditor.tsx`, `subirSessao`).
 */
import type { Adventure } from '../../lib/adventure'
import { consultar, esquecer, lembrar, limitarMoradores, memoriaDaSessao, moradoresDasZonasNovas } from '../../regras/populacao/censo'
import { consultarNaCena } from '../../regras/populacao/consultaDoMorador'
import { comEventoMudado } from '../../regras/populacao/eventos'
import { balancoPreso, lotacaoPresa, passagemPresa, sentaPreso, sustoPreso } from '../../regras/populacao/genteDaZona'
import { mudarPessoaDaCidade } from '../../regras/populacao/mudadoNoCenso'
import { PORCENTAGEM_MAXIMA_DA_HORA, type GenteNaHora } from '../../types/mapa/genteDeFundo'
import { TETO_DE_CIDADES, TETO_DE_ZONAS_DA_CIDADE, type Cidade, type PopulacaoDaCampanha, type Zona } from '../../types/populacao'
import { HISTORY_CAP } from '../mapa/historico'
import type { ContextoDaAventura } from './contexto'
import type { AdventureState } from './estado'
import type { FotoDaPopulacao, MudancaDaCidade, MudancaDaZona } from './estadoDaPopulacao'
import { historicoQueVale } from './seletores'

/**
 * Os tetos de letras que o leitor corta ao abrir (`regras/populacao/leitor.ts`,
 * `LETRAS_DO_NOME` e `LETRAS_DA_SEMENTE`, que ele não exporta): o que a store
 * grava volta igual do disco.
 */
const LETRAS_DO_NOME = 80
const LETRAS_DA_SEMENTE = 64

function nomeLimpo(nome: string): string {
  return nome.trim().slice(0, LETRAS_DO_NOME)
}

/** A aventura com a população `foto`; `null` tira a chave (a aventura sem cidade grava igual à de antes). */
function comPopulacao(adventure: Adventure, foto: FotoDaPopulacao): Adventure {
  if (foto !== null) return { ...adventure, populacao: foto }
  const { populacao: _fora, ...sem } = adventure
  return sem
}

/** A população com a cidade `cidadeId` trocada por `mudar(antes)` (`null` = tira); a mesma, se nada mudou. */
function comCidade(populacao: PopulacaoDaCampanha, cidadeId: string, mudar: (antes: Cidade) => Cidade | null): PopulacaoDaCampanha {
  const antes = populacao.cidades.find((c) => c.id === cidadeId)
  if (antes === undefined) return populacao
  const depois = mudar(antes)
  if (depois === antes) return populacao
  const cidades = depois === null ? populacao.cidades.filter((c) => c.id !== cidadeId) : populacao.cidades.map((c) => (c.id === cidadeId ? depois : c))
  return { ...populacao, cidades }
}

function cidadeMudada(cidade: Cidade, mudanca: MudancaDaCidade): Cidade {
  let depois = cidade
  if (mudanca.nome !== undefined && nomeLimpo(mudanca.nome) !== cidade.nome) depois = { ...depois, nome: nomeLimpo(mudanca.nome) }
  if (mudanca.epoca !== undefined && mudanca.epoca !== cidade.epoca) depois = { ...depois, epoca: mudanca.epoca }
  if (mudanca.moradores !== undefined && limitarMoradores(mudanca.moradores) !== cidade.moradores) depois = { ...depois, moradores: limitarMoradores(mudanca.moradores) }
  return depois
}

/** A % de cada hora presa entre 0 e 100, como o leitor a lê. */
function horaPresa(porHora: GenteNaHora): GenteNaHora {
  const presa = (valor: number): number => (Number.isFinite(valor) ? Math.min(PORCENTAGEM_MAXIMA_DA_HORA, Math.max(0, valor)) : 0)
  return { ligada: porHora.ligada, dia: presa(porHora.dia), tarde: presa(porHora.tarde), noite: presa(porHora.noite) }
}

function mesmaHora(a: GenteNaHora, b: GenteNaHora | undefined): boolean {
  return b !== undefined && a.ligada === b.ligada && a.dia === b.dia && a.tarde === b.tarde && a.noite === b.noite
}

/** Os opcionais da zona que a aba troca direto (a gente da zona, parte 6, fatia b). */
type OpcionalDaZona = 'fazer' | 'lotacao' | 'ligada' | 'senta' | 'susto' | 'balanco' | 'passagem'

/** O valor pedido já preso nos limites; `null` (volta ao de cada sala) e `undefined` (fica) passam como estão. */
function presoOuNulo<T>(valor: T | null | undefined, prender: (v: T) => T): T | null | undefined {
  return valor === undefined || valor === null ? valor : prender(valor)
}

/** A zona com o opcional `campo` trocado: `null` tira o campo, `undefined` deixa; o mesmo valor devolve a mesma zona. */
function comOpcional<K extends OpcionalDaZona>(zona: Zona, campo: K, valor: Zona[K] | null | undefined): Zona {
  if (valor === undefined) return zona
  if (valor === null) {
    if (zona[campo] === undefined) return zona
    const sem = { ...zona }
    delete sem[campo]
    return sem
  }
  // Os objetos (senta, susto, balanço, vai e vem) saem do `genteDaZona.ts` sempre na mesma ordem de chaves: o texto compara.
  return JSON.stringify(valor) === JSON.stringify(zona[campo]) ? zona : { ...zona, [campo]: valor }
}

/** A gente da zona: o fazer, a lotação, o liga, o senta, o susto, o balanço e o vai e vem, presos como o leitor prende. */
function comGenteDaZona(zona: Zona, mudanca: MudancaDaZona): Zona {
  let depois = comOpcional(zona, 'fazer', mudanca.fazer)
  depois = comOpcional(depois, 'lotacao', presoOuNulo(mudanca.lotacao, lotacaoPresa))
  depois = comOpcional(depois, 'ligada', mudanca.ligada)
  depois = comOpcional(depois, 'senta', presoOuNulo(mudanca.senta, sentaPreso))
  depois = comOpcional(depois, 'susto', presoOuNulo(mudanca.susto, sustoPreso))
  depois = comOpcional(depois, 'balanco', presoOuNulo(mudanca.balanco, balancoPreso))
  return comOpcional(depois, 'passagem', presoOuNulo(mudanca.passagem, passagemPresa))
}

function zonaMudada(zona: Zona, mudanca: MudancaDaZona): Zona {
  let depois = zona
  if (mudanca.nome !== undefined && nomeLimpo(mudanca.nome) !== zona.nome) depois = { ...depois, nome: nomeLimpo(mudanca.nome) }
  if (mudanca.uso !== undefined && mudanca.uso !== zona.uso) depois = { ...depois, uso: mudanca.uso }
  if (mudanca.padrao !== undefined && mudanca.padrao !== zona.padrao) depois = { ...depois, padrao: mudanca.padrao }
  if (mudanca.porHora === null && depois.porHora !== undefined) {
    const { porHora: _fora, ...semHora } = depois
    depois = semHora
  } else if (mudanca.porHora !== undefined && mudanca.porHora !== null) {
    const porHora = horaPresa(mudanca.porHora)
    if (!mesmaHora(porHora, depois.porHora)) depois = { ...depois, porHora }
  }
  return comGenteDaZona(depois, mudanca)
}

/** A cidade com a zona `zonaId` trocada por `mudar(antes)`; a mesma, se a zona não existe ou nada mudou. */
function comZona(cidade: Cidade, zonaId: string, mudar: (antes: Zona) => Zona): Cidade {
  const antes = cidade.zonas.find((z) => z.id === zonaId)
  if (antes === undefined) return cidade
  const depois = mudar(antes)
  return depois === antes ? cidade : { ...cidade, zonas: cidade.zonas.map((z) => (z.id === zonaId ? depois : z)) }
}

export function criarFatiaDaPopulacao(ctx: ContextoDaAventura) {
  const { set, get } = ctx

  /**
   * UM passo do desfazer: a população vira `depois`. A mesma referência não
   * gasta passo. Com a mesma `chave` do passo anterior (o campo digitado letra
   * a letra), junta no passo dele.
   */
  const aplicar = (depois: FotoDaPopulacao, chave?: string): boolean => {
    const state = get()
    const { adventure } = state
    if (adventure === null) return false
    const antes = adventure.populacao ?? null
    if (depois === antes) return false
    const historico = historicoQueVale(state)
    const passadoDeAntes = historico?.passado ?? []
    const juntar = chave !== undefined && historico?.chave === chave && passadoDeAntes.length > 0
    const passado = juntar ? passadoDeAntes : [...passadoDeAntes, antes].slice(-HISTORY_CAP)
    set({ adventure: comPopulacao(adventure, depois), structureDirty: true, historicoDaPopulacao: { atual: depois, passado, futuro: [], ...(chave === undefined ? {} : { chave }) } })
    return true
  }

  /** Um passo que muda só a cidade `cidadeId`; `false` = sem população, cidade que não existe ou nada mudou. */
  const mudarACidade = (cidadeId: string, mudar: (antes: Cidade) => Cidade | null, chave?: string): boolean => {
    const populacao = get().adventure?.populacao
    return populacao !== undefined && aplicar(comCidade(populacao, cidadeId, mudar), chave)
  }

  /** A população e a cidade de agora, para as ações do censo, que pedem a sessão. */
  const cidadeComSessao = (cidadeId: string): { populacao: PopulacaoDaCampanha; cidade: Cidade } | null => {
    const populacao = get().adventure?.populacao
    const cidade = populacao?.cidades.find((c) => c.id === cidadeId)
    return populacao === undefined || cidade === undefined ? null : { populacao, cidade }
  }

  return {
    criarCidade: ({ nome, semente, epoca, moradores }) => {
      // Como os "Meus jeitos": o mapa sem aventura vira uma, para ter onde guardar.
      if (get().adventure === null) get().virarAventura(null)
      const populacao = get().adventure?.populacao
      if ((populacao?.cidades.length ?? 0) >= TETO_DE_CIDADES) return null
      const id = `cid_${crypto.randomUUID()}`
      const sementeLimpa = semente.trim().slice(0, LETRAS_DA_SEMENTE)
      const cidade: Cidade = {
        id,
        nome: nomeLimpo(nome),
        // O leitor tira a cidade sem semente: a vazia vira o id, que já é único.
        semente: sementeLimpa === '' ? id : sementeLimpa,
        epoca,
        moradores: limitarMoradores(moradores),
        zonas: [],
        consultados: [],
        cenas: [],
      }
      return aplicar({ sessao: populacao?.sessao ?? 1, cidades: [...(populacao?.cidades ?? []), cidade] }) ? id : null
    },

    mudarCidade: (cidadeId, mudanca, chave) => mudarACidade(cidadeId, (c) => cidadeMudada(c, mudanca), chave),

    mudarEvento: (cidadeId, evento, mudanca, chave) => mudarACidade(cidadeId, (c) => comEventoMudado(c, evento, mudanca), chave),

    trazerACena: (cidadeId, sceneId) => {
      const populacao = get().adventure?.populacao
      const destino = populacao?.cidades.find((c) => c.id === cidadeId)
      if (populacao === undefined || destino === undefined || destino.cenas.includes(sceneId)) return false
      const cidades = populacao.cidades.map((c) => {
        if (c.id === cidadeId) return { ...c, cenas: [...c.cenas, sceneId] }
        return c.cenas.includes(sceneId) ? { ...c, cenas: c.cenas.filter((cena) => cena !== sceneId) } : c
      })
      return aplicar({ ...populacao, cidades })
    },

    apagarCidade: (cidadeId) => mudarACidade(cidadeId, () => null),

    criarZona: (cidadeId, { nome, uso, padrao }) => {
      const cidade = get().adventure?.populacao?.cidades.find((c) => c.id === cidadeId)
      if (cidade === undefined || cidade.zonas.length >= TETO_DE_ZONAS_DA_CIDADE) return null
      const id = `z_${crypto.randomUUID()}`
      // Decisão 4: a zona nasce com o número dela e as antigas não mudam (a soma pode passar do total, B1).
      const [moradores = 0] = moradoresDasZonasNovas(cidade, [{ uso, padrao }])
      const zona: Zona = { id, nome: nomeLimpo(nome), uso, padrao, moradores }
      return mudarACidade(cidadeId, (c) => ({ ...c, zonas: [...c.zonas, zona] })) ? id : null
    },

    criarZonaLevada: (cidadeId, levada) => {
      const cidade = get().adventure?.populacao?.cidades.find((c) => c.id === cidadeId)
      if (cidade === undefined || cidade.zonas.length >= TETO_DE_ZONAS_DA_CIDADE) return null
      const id = `z_${crypto.randomUUID()}`
      const { nome, uso, padrao, moradores, ...gente } = levada
      // Os moradores vêm da regra (a repartição ou a quantidade da área); a gente passa pelos limites do `editarZona`.
      const zona = zonaMudada({ id, nome: nomeLimpo(nome), uso, padrao, moradores: Math.max(0, Math.round(moradores)) }, gente)
      return mudarACidade(cidadeId, (c) => ({ ...c, zonas: [...c.zonas, zona] })) ? id : null
    },

    editarZona: (cidadeId, zonaId, mudanca, chave) => mudarACidade(cidadeId, (c) => comZona(c, zonaId, (z) => zonaMudada(z, mudanca)), chave),

    apagarZona: (cidadeId, zonaId) =>
      mudarACidade(cidadeId, (c) =>
        c.zonas.some((z) => z.id === zonaId)
          ? { ...c, zonas: c.zonas.filter((z) => z.id !== zonaId), consultados: c.consultados.filter((p) => p.zona !== zonaId), ...(c.mudados === undefined ? {} : { mudados: c.mudados.filter((p) => p.zona !== zonaId) }) }
          : c,
      ),

    mudarPessoaDoCenso: (cidadeId, endereco, mudanca, chave) => mudarACidade(cidadeId, (c) => mudarPessoaDaCidade(c, endereco, mudanca), chave),

    consultarPessoa: (cidadeId, endereco, oficio) => {
      const atual = cidadeComSessao(cidadeId)
      if (atual === null) return null
      const resultado = consultar(atual.cidade, endereco, atual.populacao.sessao, oficio)
      // A consulta repetida na mesma sessão devolve a mesma cidade: `comCidade` devolve a mesma população, sem passo.
      if (resultado.ok) aplicar(comCidade(atual.populacao, cidadeId, () => resultado.cidade))
      return resultado
    },

    consultarNaCena: (pedido) => {
      if (get().adventure === null) get().virarAventura(null)
      const resultado = consultarNaCena(get().adventure?.populacao, pedido)
      if (resultado.ok) aplicar(resultado.populacao)
      return resultado
    },

    lembrarPessoa: (cidadeId, endereco, texto, chave) => {
      const atual = cidadeComSessao(cidadeId)
      if (atual === null) return false
      const { populacao, cidade } = atual
      const depois = lembrar(cidade, endereco, texto, populacao.sessao)
      // `lembrar` sempre copia a cidade: a mesma linha desta sessão não é mudança.
      if (depois === null || memoriaDaSessao(depois, endereco, populacao.sessao) === memoriaDaSessao(cidade, endereco, populacao.sessao)) return false
      return aplicar(comCidade(populacao, cidadeId, () => depois), chave)
    },

    esquecerPessoa: (cidadeId, endereco) => mudarACidade(cidadeId, (c) => esquecer(c, endereco)),

    definirSessao: (sessao) => {
      const populacao = get().adventure?.populacao
      if (populacao === undefined || !Number.isSafeInteger(sessao) || sessao < 1 || sessao === populacao.sessao) return false
      return aplicar({ ...populacao, sessao })
    },

    subirSessao: () => {
      const { adventure } = get()
      const populacao = adventure?.populacao
      if (adventure === null || populacao === undefined) return false
      // Fora do desfazer: o Ctrl+Z da aba não desfaz a sala que abriu; o histórico de antes fica para trás.
      set({ adventure: { ...adventure, populacao: { ...populacao, sessao: populacao.sessao + 1 } }, structureDirty: true, historicoDaPopulacao: null })
      return true
    },

    desfazerPopulacao: () => {
      const state = get()
      const historico = historicoQueVale(state)
      const antes = historico?.passado.at(-1)
      if (state.adventure === null || historico === null || antes === undefined) return false
      set({
        adventure: comPopulacao(state.adventure, antes),
        structureDirty: true,
        historicoDaPopulacao: { atual: antes, passado: historico.passado.slice(0, -1), futuro: [...historico.futuro, historico.atual] },
      })
      return true
    },

    refazerPopulacao: () => {
      const state = get()
      const historico = historicoQueVale(state)
      const depois = historico?.futuro.at(-1)
      if (state.adventure === null || historico === null || depois === undefined) return false
      set({
        adventure: comPopulacao(state.adventure, depois),
        structureDirty: true,
        historicoDaPopulacao: { atual: depois, passado: [...historico.passado, historico.atual], futuro: historico.futuro.slice(0, -1) },
      })
      return true
    },
  } satisfies Partial<AdventureState>
}
