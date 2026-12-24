import { andarDosJogadores, novoCaminhoDosJogadores } from '../../lib/vida/caminhoDosJogadores'
import { furtividadeLigada } from '../../lib/vida/cenaFurtiva'
import { FURTIVIDADE_DA_FICHA_ZERO, telasDaFurtividade, type FurtividadeDaFicha } from '../../lib/vida/furtividade'
import { furtividadeDe, pedraPode, proximaPedra, type FurtividadeNoFio } from '../../regras/vida/furtividade'
import type { AcoesDaFurtividade } from '../protocoloDaFurtividade'
import type { HostScene, HostWorld } from '../hostSession'

/**
 * A FURTIVIDADE NA VISÃO DE JOGADOR (23/12/2026, pedido do dono: o anel não aparecia no teste). A ficha olhada ganha o
 * anel do passo, a pedra e a lanterna mesmo sem dono na mesa e sem guarda na cena, no Olhar e no Jogar. Tudo é da
 * janela: o andar conta sobre o mundo do teste, e a pedra e a lanterna do teste ficam aqui, nunca nas stores.
 *
 * O medidor, o "Te viram", a borda e a prisão vêm da mesa de verdade, e só com a ficha no lugar de verdade. LIMITE
 * CONHECIDO: os guardas da mesa não veem a ficha de teste nem ouvem a pedra do teste (o jogo de verdade não muda).
 *
 * O anel encolhe sozinho: enquanto há passo na janela de 3 s, pede outra difusão; parada, nada roda.
 */

/** De quanto em quanto tempo o anel é conferido enquanto ela andou há pouco (ms). */
const CONFERIR_O_ANEL_MS = 500

export interface ContextoDaFurtividadeDeTeste {
  /** A ficha olhada agora. */
  ficha: () => string
  /** O mundo do teste (o vivo com a camada por cima), sem esta furtividade. */
  mundo: () => HostWorld
  /** O mundo da mesa, sem nada do teste: diz se a ficha ainda está no lugar de verdade. */
  mesa: () => HostWorld
  /** A tela mudou sem o mapa mudar: a ponte de agora difunde. */
  avisar: () => void
  esperar: (ms: number, rodar: () => void) => () => void
  agora: () => number
}

export interface FurtividadeDeTeste {
  /** O mundo do teste com a tela da ficha olhada na cena onde ela está. */
  noMundo(mundo: HostWorld): HostWorld
  acoes: AcoesDaFurtividade
}

const cenaDaFicha = (mundo: HostWorld, tokenId: string): HostScene | undefined =>
  [mundo.open, ...mundo.background].find((cena) => cena.map.tokens.some((t) => t.id === tokenId))

export function criarFurtividadeDeTeste(ctx: ContextoDaFurtividadeDeTeste): FurtividadeDeTeste {
  const caminho = novoCaminhoDosJogadores()
  /** A pedra e a lanterna mexidas no teste, por ficha; sem entrada, valem as da mesa. */
  const mexidas = new Map<string, FurtividadeDaFicha>()
  let conferindo = false
  let ultima: { tokenId: string; texto: string; telas: ReadonlyMap<string, FurtividadeNoFio> } | null = null

  const conferirDepois = () => {
    if (conferindo) return
    conferindo = true
    ctx.esperar(CONFERIR_O_ANEL_MS, () => {
      conferindo = false
      ctx.avisar()
    })
  }

  /** A ficha está onde a mesa a tem? Andou no teste, o que o guarda da mesa viu dela não vale mais ali. */
  const noLugarDeVerdade = (tokenId: string, cena: HostScene): boolean => {
    const real = cenaDaFicha(ctx.mesa(), tokenId)
    const antes = real?.map.tokens.find((t) => t.id === tokenId)
    const aqui = cena.map.tokens.find((t) => t.id === tokenId)
    return antes !== undefined && aqui !== undefined && real?.sceneId === cena.sceneId && antes.x === aqui.x && antes.y === aqui.y
  }

  /** As telas da cena com a da ficha olhada; a mesma referência enquanto nada muda (a sessão compara por ela). */
  const telasCom = (cena: HostScene, tokenId: string): ReadonlyMap<string, FurtividadeNoFio> => {
    const agora = ctx.agora()
    const andar = andarDosJogadores(caminho, cena.sceneId ?? '', cena.map, new Set([tokenId]), agora)
    if ((andar.get(tokenId)?.casasEm3s ?? 0) > 0) conferirDepois()
    const daMesa = cena.furtiva?.get(tokenId)
    const mexida = mexidas.get(tokenId)
    const estado = mexida ?? { ...FURTIVIDADE_DA_FICHA_ZERO, lanterna: daMesa?.la === 1 }
    const dela = telasDaFurtividade({ map: cena.map, f: furtividadeDe(cena.map.vidaDaCena?.furtividade), fichas: new Map(), suspeitas: new Map(), estados: new Map([[tokenId, estado]]), andar, agora }).get(tokenId)
    const tela: FurtividadeNoFio = { ...(daMesa !== undefined && noLugarDeVerdade(tokenId, cena) ? daMesa : undefined), ...dela }
    const texto = JSON.stringify(tela)
    if (ultima === null || ultima.tokenId !== tokenId || ultima.texto !== texto) ultima = { tokenId, texto, telas: new Map([[tokenId, tela]]) }
    return ultima.telas
  }

  /** Desligada a Furtividade, ou só a opção "Lanterna": religar não devolve a que ficou acesa no teste (como na mesa, `vidaStore`). */
  const esquecer = (cena: HostScene, tokenId: string): void => {
    const dela = mexidas.get(tokenId)
    if (dela === undefined) return
    if (!furtividadeLigada(cena.map)) mexidas.delete(tokenId)
    else if (dela.lanterna && !furtividadeDe(cena.map.vidaDaCena?.furtividade).lanterna.ligada) mexidas.set(tokenId, { ...dela, lanterna: false })
  }

  return {
    noMundo(mundo) {
      const tokenId = ctx.ficha()
      const cena = cenaDaFicha(mundo, tokenId)
      if (cena === undefined) return mundo
      esquecer(cena, tokenId)
      if (!furtividadeLigada(cena.map)) return mundo
      const furtiva = telasCom(cena, tokenId)
      const com = (scene: HostScene): HostScene => (scene === cena ? { ...scene, furtiva } : scene)
      return { ...mundo, open: com(mundo.open), background: mundo.background.map(com) }
    },
    acoes: {
      jogarPedra(tokenId, alvo) {
        const cena = cenaDaFicha(ctx.mundo(), tokenId)
        const ela = cena?.map.tokens.find((t) => t.id === tokenId)
        if (cena === undefined || ela === undefined || cena.map.grid <= 0) return { ok: false, porque: 'semCena' }
        const f = furtividadeDe(cena.map.vidaDaCena?.furtividade)
        const agora = ctx.agora()
        const antes = mexidas.get(tokenId) ?? { ...FURTIVIDADE_DA_FICHA_ZERO, lanterna: cena.furtiva?.get(tokenId)?.la === 1 }
        const pode = pedraPode(f, { distanciaCasas: Math.hypot(alvo.x - ela.x, alvo.y - ela.y) / cena.map.grid, linhaLivre: true, agora, pedraEm: antes.pedraEm })
        if (!pode.ok) return { ...pode, faltaMs: pode.porque === 'espera' ? antes.pedraEm - agora : 0 }
        mexidas.set(tokenId, { ...antes, pedraEm: proximaPedra(f, agora) })
        return { ok: true, esperaS: f.pedra.esperaS }
      },
      acenderLanterna(tokenId, acesa) {
        mexidas.set(tokenId, { ...(mexidas.get(tokenId) ?? FURTIVIDADE_DA_FICHA_ZERO), lanterna: acesa })
        ctx.avisar()
      },
    },
  }
}
