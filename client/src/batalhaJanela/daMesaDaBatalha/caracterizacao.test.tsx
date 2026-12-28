import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Mesa from '../MesaDaBatalha'
import type { AlvoNoEspelho, CartaNoEspelho, ContraNoEspelho, EspelhoDaBatalha, GolpeNoEspelho, PedidoDaMesa, PendenteNoEspelho, RespostaDaMesa, VezNoEspelho } from '../tipos'

/**
 * CARACTERIZAÇÃO DO CORTE de `MesaDaBatalha.tsx` (Fase 3 do plano de arrumação). Prende, antes de mover código para
 * esta pasta, o que o arquivo exporta, o que a mesa desenha (a digital do HTML) em cada momento da batalha (sem batalha,
 * iniciativa, a vez do NPC com golpes e outras ações, a reação esperando, o contra-ataque, o Dragon Ball sem nenhum campo
 * opcional) e o que ela pede ao clicar (lançar, responder, abrir mão, o Mais, passar). Mudou a digital = mudou a tela.
 */

const AGORA = Date.UTC(2026, 11, 11, 12, 0, 0)

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${h.toString(16)}/${texto.length}`
}

/** Os ids do `useId` mudam com a ordem de montagem: viram id0, id1... na ordem em que aparecem. */
function semIds(texto: string): string {
  const vistos = new Map<string, string>()
  return texto.replace(/_r_[0-9a-z]+_|«[^»]+»|:r[0-9a-z]+:|:R[0-9a-zA-Z]+:/g, (id) => {
    const nome = vistos.get(id) ?? `id${vistos.size}`
    vistos.set(id, nome)
    return nome
  })
}

function carta(id: string, nome: string, extra: Partial<CartaNoEspelho> = {}): CartaNoEspelho {
  return {
    id,
    nome,
    npc: false,
    cor: null,
    lado: null,
    iniciativa: null,
    recursos: [{ rotulo: 'HP', atual: 80, maximo: 120, tom: 'vida' }],
    caiu: false,
    vez: false,
    proxima: false,
    marcas: [],
    posicao: 1,
    agiu: false,
    menu: [],
    ...extra,
  }
}

function golpe(chave: string, nome: string, extra: Partial<GolpeNoEspelho> = {}): GolpeNoEspelho {
  return { chave, nome, detalhe: 'Simples · dano 40', motivo: null, noMapa: null, forcavel: false, alvo: 'um', alvosMax: 1, alvosPermitidos: null, dano: 40, perfurante: false, ajustavel: true, ...extra }
}

const ALVOS: AlvoNoEspelho[] = [
  { id: 'tok-lia', nome: 'Lia', lado: 'outro', caiu: false, motivo: null, detalhe: 'CA 14, PV 40' },
  { id: 'tok-ze', nome: 'Zé', lado: 'outro', caiu: false, motivo: 'Fora do alcance', detalhe: null },
  { id: 'tok-kaido', nome: 'Kaido', lado: 'eu', caiu: false, motivo: null, detalhe: null },
  { id: 'tok-ana', nome: 'Ana', lado: 'aliado', caiu: true, motivo: null, detalhe: null },
]

const GOLPES: GolpeNoEspelho[] = [
  golpe('tecnica:soco', 'Soco Trovão'),
  golpe('tecnica:onda', 'Onda de Choque', { alvo: 'varios', alvosMax: 3, detalhe: 'Completa · área', lado: { aoAbrir: 'leste', vira: true }, area: { pega: { leste: ['tok-lia'], norte: ['tok-ze'] }, casa: '5,5' } }),
  golpe('tecnica:fogo', 'Fogo Sagrado', { motivo: 'Falta o requisito: Haki', forcavel: true }),
  golpe('tecnica:opcao', 'Escolha Dupla', { noMapa: 'Escolha a opção no menu do mapa' }),
  golpe('arma:espada', 'Espada', { motivo: 'Recarga: 2 turnos', ajustavel: false, dano: null }),
  golpe('tecnica:salto', 'Salto Encadeado', { salto: { saltos: 2, vizinhos: { 'tok-lia': [{ id: 'tok-ze', casas: 2 }] } } }),
]

const VEZ_DO_NPC: VezNoEspelho = {
  chave: 'r2:c-kaido:1',
  quem: 'Kaido',
  npc: true,
  descricao: 'NPC · Piratas',
  recursos: [
    { rotulo: 'HP', atual: 300, maximo: 400, tom: 'vida' },
    { rotulo: 'SP', atual: 50, maximo: 100, tom: 'energia' },
  ],
  golpes: GOLPES,
  alvos: ALVOS,
  sugestao: { golpe: 'tecnica:soco', alvo: 'tok-lia' },
  aviso: null,
  posicao: 2,
  desde: AGORA - 8_000,
  pips: [
    { texto: 'Simples 1', gasto: false },
    { texto: 'Mov 0/1', gasto: true },
  ],
  feitos: ['Kaido andou 2 casas.', 'Kaido concentrou.'],
  menuDoMapa: true,
  outras: { concentrar: { motivo: null, carga: 1 }, transformacao: { quantas: 2, ativa: 'Híbrida', motivo: null }, passivas: { quantas: 3, ativas: 1, motivo: null }, itens: { quantos: 1, motivo: 'Sem ação' } },
}

const ORDEM: CartaNoEspelho[] = [
  carta('c-lia', 'Lia', { posicao: 1, agiu: true, cor: '#3366ff', lado: 'Heróis', marcas: ['Sangrando'], menu: [{ id: 'vez', rotulo: 'Dar a vez', detalhe: null, secao: null, perigo: false, desabilitado: false, marcado: null, cor: null, abreNoApp: false }] }),
  carta('c-kaido', 'Kaido', { npc: true, vez: true, posicao: 2, cor: '#aa2222', lado: 'Piratas', recursos: VEZ_DO_NPC.recursos }),
  carta('c-ze', 'Zé', { posicao: 3, proxima: true, caiu: true, recursos: [] }),
]

function espelhoOP(extra: Partial<EspelhoDaBatalha> = {}): EspelhoDaBatalha {
  return {
    sistema: 'op',
    sceneKey: 'cena-1',
    fase: 'combate',
    rodada: 2,
    turno: { n: 2, m: 3 },
    vez: VEZ_DO_NPC,
    ordem: ORDEM,
    pendentes: [],
    registro: [
      { id: 'l2', rodada: 2, autor: 'Mestre', texto: 'Kaido andou 2 casas.', desfeita: false, podeDesfazer: true },
      { id: 'l1', rodada: 1, autor: 'Lia', texto: 'Lia lançou Tiro.', desfeita: true, podeDesfazer: false },
    ],
    desfazer: { linhaId: 'l2', texto: 'Kaido andou 2 casas.' },
    podePassar: true,
    avisoDoEncerrar: 'Encerrar a batalha? A ordem e os selos somem.',
    avisos: ['Lado Marinha sem ninguém de pé'],
    contra: null,
    temCaminhos: true,
    podeOrdenar: true,
    menuDoMapaAberto: false,
    chaves: { camera: true, som: false },
    deixados: [],
    ladoNoMapa: 'norte',
    cliqueNoMapa: null,
    ...extra,
  }
}

const REACAO: PendenteNoEspelho = {
  id: 'p-reacao',
  titulo: 'Reação de Lia',
  quem: 'Lia (jogador)',
  doMestre: false,
  desde: AGORA - 65_000,
  ativa: true,
  respostas: [
    { chave: 'esquivar', rotulo: 'Esquivar', bloqueio: null },
    { chave: 'bloquear', rotulo: 'Bloquear', bloqueio: 'Sem escudo' },
  ],
  nota: 'Rolar a esquiva: na carta REAÇÃO do mapa',
  golpe: { nome: 'Soco Trovão', de: 'Kaido', alvo: 'Lia', chega: 40, rolou: { d20: 12, total: 17 }, danos: { critico: 80, cheio: 40, metade: 20 } },
}

const TESTE: PendenteNoEspelho = { id: 'p-teste', titulo: 'Teste de Força', quem: 'Você', doMestre: true, desde: null, ativa: false, respostas: [{ chave: 'ok', rotulo: 'Passou', bloqueio: null }], nota: null, golpe: null }

const CONTRA: ContraNoEspelho = {
  golpeId: 'g-77',
  quem: 'Kaido',
  de: 'Lia',
  doMestre: true,
  desde: AGORA - 3_000,
  golpes: [golpe('tecnica:soco', 'Soco Trovão'), golpe('arma:espada', 'Espada', { motivo: 'Recarga: 2 turnos' })],
  alvos: ALVOS,
  alvoSugerido: 'tok-lia',
  vezDe: 'Lia',
  motivo: 'reacao',
  origem: null,
}

/** Dragon Ball, vez de jogador, sem nenhum campo opcional (sem lado, sem clique, sem chaves, sem outras ações). */
function espelhoDBT(): EspelhoDaBatalha {
  return {
    sistema: 'dbt',
    sceneKey: 'cena-dbt',
    fase: 'combate',
    rodada: 1,
    turno: null,
    vez: { chave: 'v1', quem: 'Goku', npc: false, descricao: 'Jogador', recursos: [], golpes: [], alvos: [], sugestao: { golpe: null, alvo: null }, aviso: 'Goku escolhe na tela dele.', posicao: 1, desde: null, pips: [], feitos: [], menuDoMapa: false, outras: null },
    ordem: [carta('d-goku', 'Goku', { vez: true, iniciativa: 18 }), carta('d-vegeta', 'Vegeta', { posicao: 2, iniciativa: null })],
    pendentes: [],
    registro: [],
    desfazer: null,
    podePassar: false,
    avisoDoEncerrar: 'Encerrar?',
    avisos: [],
    contra: null,
    temCaminhos: false,
    podeOrdenar: false,
    menuDoMapaAberto: false,
    chaves: null,
    deixados: [],
  }
}

let raiz: HTMLDivElement
let root: Root
let pedidos: PedidoDaMesa[]
let resposta: RespostaDaMesa
const enviar = (pedido: PedidoDaMesa): Promise<RespostaDaMesa> => {
  pedidos.push(pedido)
  return Promise.resolve(resposta)
}

const estatico = (elemento: ReactElement): string => digital(semIds(renderToStaticMarkup(elemento)))
const html = (): string => digital(semIds(raiz.innerHTML))
const botoes = (): string[] => [...raiz.querySelectorAll('button')].map((botao) => `${botao.disabled ? '(x) ' : ''}${(botao.textContent ?? '').trim()}`)
const botao = (texto: string): HTMLButtonElement | null => [...raiz.querySelectorAll('button')].find((candidato) => (candidato.textContent ?? '').trim().startsWith(texto)) ?? null
const status = (): string | null => raiz.querySelector('.mb-status')?.textContent ?? null

async function clicar(alvo: HTMLElement | null): Promise<void> {
  if (alvo === null) throw new Error('o botão não está na tela')
  await act(async () => {
    alvo.click()
    await Promise.resolve()
  })
}

function montar(espelho: EspelhoDaBatalha | null, extra: Partial<Mesa.MesaDaBatalhaProps> = {}): void {
  act(() => root.render(<Mesa.MesaDaBatalha espelho={espelho} enviar={enviar} lugar="janela" {...extra} />))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(AGORA)
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  if (typeof window.matchMedia !== 'function') Reflect.set(window, 'matchMedia', () => ({ matches: true }))
  pedidos = []
  resposta = { ok: true, motivo: null }
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
  vi.useRealTimers()
})

describe('MesaDaBatalha: a caracterização antes do corte', () => {
  it('exporta o mesmo de antes', () => {
    expect(Object.keys(Mesa).sort()).toMatchInlineSnapshot(`
      [
        "MesaDaBatalha",
      ]
    `)
  })

  it('desenha o mesmo em cada momento da batalha', () => {
    expect([
      estatico(<Mesa.MesaDaBatalha espelho={null} enviar={enviar} lugar="doca" />),
      estatico(<Mesa.MesaDaBatalha espelho={null} enviar={enviar} lugar="janela" semFonte="A janela principal fechou." />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP({ fase: 'iniciativa', vez: null, turno: null })} enviar={enviar} lugar="doca" />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP()} enviar={enviar} lugar="janela" itensDoLugar={[{ chave: 'trazer', rotulo: 'Trazer para o app', onEscolher: () => undefined }]} doApp={<p>Aira escolhendo…</p>} />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP({ pendentes: [REACAO, TESTE] })} enviar={enviar} lugar="doca" />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP({ contra: CONTRA, pendentes: [TESTE], deixados: ['p-teste'] })} enviar={enviar} lugar="doca" />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP({ vez: null, ordem: [], registro: [], desfazer: null })} enviar={enviar} lugar="doca" />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoDBT()} enviar={enviar} lugar="janela" />),
      estatico(<Mesa.MesaDaBatalha espelho={espelhoOP({ cliqueNoMapa: { lado: 'oeste', vez: 1 }, menuDoMapaAberto: true })} enviar={enviar} lugar="janela" semFonte="Sem fonte." />),
    ]).toMatchInlineSnapshot(`
      [
        "2443b64e/368",
        "82ae0020/436",
        "385b758/3733",
        "d3c68bd4/6638",
        "1d663f86/6138",
        "d8705751/5652",
        "ead6a9f8/1219",
        "9583ab1d/1994",
        "b129c3/6477",
      ]
    `)
  })

  it('a vez do NPC: os botões, o Lançar do sugerido, as outras ações e o passar', async () => {
    montar(espelhoOP())
    expect(html()).toMatchInlineSnapshot(`"2c623cad/6898"`)
    expect(botoes()).toMatchInlineSnapshot(`
      [
        "Mais",
        "LiaJogador · Heróis · já agiuSangrando: menu da carta",
        "Dar a vez",
        "Mostrar todos (+2)",
        "Lançar Soco Trovão em LiaEnter",
        "Dano 40",
        "ConcentrarCarga 1",
        "TransformaçãoAtiva: Híbrida · abre no mapa",
        "Passivas1 ativa · abre no mapa",
        "(x) Usar itemSem ação",
        "Dar a vez",
        "Desfazer",
        "Registro 2",
        "Passar a vez",
      ]
    `)
    await clicar(botao('Lançar'))
    await clicar(botao('Concentrar'))
    await clicar(botao('Passar a vez'))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "agir",
          "alvos": [
            "tok-lia",
          ],
          "golpe": "tecnica:soco",
          "sceneKey": "cena-1",
          "vez": "r2:c-kaido:1",
        },
        {
          "acao": "mira",
          "mira": null,
          "sceneKey": "cena-1",
        },
      ]
    `)
    expect(status()).toMatchInlineSnapshot(`"Kaido lançou Soco Trovão."`)
    expect(html()).toMatchInlineSnapshot(`"2394fd5c/7003"`)
  })

  it('a vez do NPC: trocar de golpe e de alvo muda a mira e o pedido', async () => {
    montar(espelhoOP())
    const vistos: unknown[] = []
    // 'CA 14, PV 40' é a linha da Lia na lista de alvos. O mouse está ao norte no mapa: a Onda vira para lá e não pega ninguém
    // que possa ser alvo, então a Lia, a leste, sai marcada só quando alguém a marca (28/12/2026).
    for (const nome of ['Onda de Choque', 'Fogo Sagrado', 'Escolha Dupla', 'Salto Encadeado', 'CA 14, PV 40', 'Zé', 'Kaido']) {
      const alvo = [...raiz.querySelectorAll<HTMLElement>('button, [role="radio"], [role="option"], label')].find((candidato) => (candidato.textContent ?? '').includes(nome)) ?? null
      if (alvo === null) {
        vistos.push([nome, 'sem botão'])
        continue
      }
      await clicar(alvo)
      vistos.push([nome, html(), botoes().filter((rotulo) => /Lançar|Usar|mesmo assim|mapa/i.test(rotulo))])
    }
    expect(vistos).toMatchInlineSnapshot(`
      [
        [
          "Onda de Choque",
          "c6fa63ab/8508",
          [
            "(x) Lançar Onda de ChoqueEnter",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "Fogo Sagrado",
          "5c9c5d4a/7058",
          [
            "(x) Usar Fogo Sagrado mesmo assim",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "Escolha Dupla",
          "3b1488ec/6838",
          [
            "Usar pelo menu no mapa",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "Salto Encadeado",
          "bdf81035/6955",
          [
            "(x) Lançar Salto EncadeadoEnter",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "CA 14, PV 40",
          "92516f2f/7281",
          [
            "Lançar Salto Encadeado em LiaEnter",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "Zé",
          "92516f2f/7281",
          [
            "Lançar Salto Encadeado em LiaEnter",
            "TransformaçãoAtiva: Híbrida · abre no mapa",
            "Passivas1 ativa · abre no mapa",
            "(x) Usar itemSem ação",
          ],
        ],
        [
          "Kaido",
          "sem botão",
        ],
      ]
    `)
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "direcao": "leste",
            "golpe": "tecnica:onda",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [],
            "direcao": "norte",
            "golpe": "tecnica:onda",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [],
            "golpe": "tecnica:fogo",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [],
            "golpe": "tecnica:opcao",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [],
            "golpe": "tecnica:salto",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:salto",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
      ]
    `)
  })

  it('a reação esperando: responder, seguir sem esperar e o relógio', async () => {
    montar(espelhoOP({ pendentes: [REACAO, TESTE] }))
    expect(botoes()).toMatchInlineSnapshot(`
      [
        "Mais",
        "LiareagindoJogador · Heróis · já agiuSangrando: menu da carta",
        "(x) Dar a vez",
        "Esquivar",
        "(x) Bloquear",
        "(x) Dar a vez",
        "Desfazer",
        "Registro 2",
        "Seguir sem esperar",
        "(x) Passar a vez",
      ]
    `)
    act(() => vi.advanceTimersByTime(2_000))
    expect(html()).toMatchInlineSnapshot(`"cd085ab5/6472"`)
    await clicar(botao('Esquivar'))
    await clicar(botao('Seguir sem esperar'))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "responder",
          "pendente": "p-reacao",
          "resposta": "esquivar",
          "sceneKey": "cena-1",
        },
        {
          "acao": "seguir",
          "chaves": [
            "p-reacao",
            "p-teste",
          ],
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
      ]
    `)
    expect(html()).toMatchInlineSnapshot(`"d3880d70/7387"`)
  })

  it('o contra-ataque: os botões e os pedidos', async () => {
    montar(espelhoOP({ contra: CONTRA }))
    expect(botoes()).toMatchInlineSnapshot(`
      [
        "Mais",
        "LiaJogador · Heróis · já agiuSangrando: menu da carta",
        "(x) Dar a vez",
        "Mostrar todos (+2)",
        "Contra-atacar com Soco TrovãoEnter",
        "Dano 40",
        "Abrir mão (mover)",
        "(x) Dar a vez",
        "Desfazer",
        "Registro 2",
        "Seguir sem esperar",
        "(x) Passar a vez",
      ]
    `)
    for (const texto of botoes().filter((rotulo) => !rotulo.startsWith('(x)') && /contra|mão|Lançar|Usar/i.test(rotulo))) await clicar(botao(texto))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "g-77",
            "tipo": "contra",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "contra",
          "alvos": [
            "tok-lia",
          ],
          "golpe": "tecnica:soco",
          "golpeId": "g-77",
          "sceneKey": "cena-1",
        },
        {
          "acao": "mira",
          "mira": null,
          "sceneKey": "cena-1",
        },
        {
          "acao": "abrirMao",
          "golpeId": "g-77",
          "sceneKey": "cena-1",
        },
      ]
    `)
    expect(status()).toMatchInlineSnapshot(`"Falta o contra-ataque de Kaido."`)
  })

  it('o Mais: os itens e os pedidos; o Encerrar pede confirmação; a recusa vai ao status', async () => {
    resposta = { ok: false, motivo: 'A vez já mudou' }
    montar(espelhoOP(), { itensDoLugar: [{ chave: 'trazer', rotulo: 'Trazer para o app', onEscolher: () => pedidos.push({ acao: 'abrirLivro', sceneKey: 'do-lugar' }) }] })
    await clicar(botao('Mais'))
    expect(html()).toMatchInlineSnapshot(`"4c746d97/7836"`)
    expect([...raiz.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]')].map((item) => (item.textContent ?? '').trim())).toMatchInlineSnapshot(`
      [
        "Abrir o menu da vez no mapa",
        "Dano, selos, extras e regras…",
        "Ordenar pela Agilidade",
        "Zerar caminhos",
        "Câmera segue a vezsim",
        "Som da batalhamudo",
        "Trazer para o app",
        "Encerrar batalha…",
      ]
    `)
    await clicar(raiz.querySelector<HTMLElement>('[role="menu"] button, [role="menuitem"]'))
    expect(status()).toMatchInlineSnapshot(`"A vez já mudou"`)
    await clicar(botao('Mais'))
    const encerrar = [...raiz.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => (item.textContent ?? '').includes('Encerrar')) ?? null
    await clicar(encerrar)
    expect(html()).toMatchInlineSnapshot(`"4c3b2f24/7039"`)
    await clicar(botao('Encerrar a batalha'))
    // 28/12/2026: o registro nasce aberto (o painel fixo da mesa); o botão recolhe e abre de novo.
    expect(raiz.querySelector('.mb-reg')).not.toBeNull()
    await clicar(botao('Registro'))
    expect(raiz.querySelector('.mb-reg')).toBeNull()
    await clicar(botao('Registro'))
    await clicar(botao('Desfazer'))
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "menuDoMapa",
          "ligar": true,
          "sceneKey": "cena-1",
        },
        {
          "acao": "encerrar",
          "sceneKey": "cena-1",
        },
        {
          "acao": "desfazer",
          "linhaId": "l2",
          "sceneKey": "cena-1",
        },
      ]
    `)
    expect(html()).toMatchInlineSnapshot(`"52c9d709/6928"`)
  })

  it('o menu da carta abre pelo nome e dá a vez', async () => {
    montar(espelhoOP())
    const nome = [...raiz.querySelectorAll<HTMLElement>('button')].find((candidato) => candidato.getAttribute('aria-haspopup') === 'menu' && (candidato.textContent ?? '').includes('Lia')) ?? null
    await clicar(nome)
    expect(html()).toMatchInlineSnapshot(`"645fa010/6897"`)
    await clicar([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => (item.textContent ?? '').includes('Dar a vez')) ?? null)
    expect(pedidos).toMatchInlineSnapshot(`
      [
        {
          "acao": "mira",
          "mira": {
            "alvos": [
              "tok-lia",
            ],
            "golpe": "tecnica:soco",
            "id": "r2:c-kaido:1",
            "tipo": "vez",
          },
          "sceneKey": "cena-1",
        },
        {
          "acao": "itemDaCarta",
          "cartaId": "c-lia",
          "item": "vez",
          "sceneKey": "cena-1",
        },
      ]
    `)
  })
})
