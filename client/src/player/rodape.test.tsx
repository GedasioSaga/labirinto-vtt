import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { lerCss, lerPlayerCss, px, regraBase, regraNaMidia, variaveis } from './cssDoJogador.testkit'
import { JogoDeMesaNaTela, type AcoesDoJogoDeMesa } from './JogoDeMesaNaTela'
import { FOLGA_DA_PILHA_PX, subidasDaPilha, type CaixaDaPilha } from './pilhaDoPe'
import { PlayerSecretCheckCard } from './PlayerSecretCheckCard'
import { PlayerTradeCard } from './PlayerTradeCard'

/*
 * QUEM MORA NO RODAPÉ (28/12/2026). A REAÇÃO tem prazo, então ela manda: a troca, o "Jogar nesta mesa" e o teste secreto
 * esperam acima dela, cada um numa linha. O jsdom não põe nada na tela: aqui fica a régua do CSS, com a conta da pilha.
 */

const REACAO_ABERTA = ':has(.pp-batalha-reacao, .dbb-jogador-reacao)'
const NA_BATALHA = ':has(.pp-batalha-faixa)'
/** D33 (29/12/2026): em tela baixa quem espera fica lado a lado, em vez de empilhar. */
const TELA_BAIXA = '(min-width: 900px) and (max-height: 820px)'
const ALGUEM_ESPERA = ':has(.pp-troca, .pp-note--secret, .pp-jogo-de-mesa-cartoes > .pp-pe__linha, .pp-jogo-de-mesa-cartoes > .pp-notice)'
/** O d20 da caixa: a linha dele não encolhe abaixo disto. */
const LADO_DO_D20_PX = 72
const LINHA = '.pp-pe__linha'
/** Quem espera: o cartão, o que a folha procura para reservar o lugar dele, e o elemento que vira a linha de uma altura só. */
const ESPERAM = [
  { cartao: '.pp-note.pp-troca', aceso: '.pp-troca', daLinha: '.pp-note.pp-troca' },
  { cartao: '.pp-jogo-de-mesa-cartoes', aceso: '.pp-jogo-de-mesa-cartoes > .pp-pe__linha', daLinha: '.pp-jogo-de-mesa-cartoes > .pp-pe__linha' },
  { cartao: '.pp-note.pp-note--secret', aceso: '.pp-note--secret', daLinha: '.pp-note.pp-note--secret' },
] as const

/** O pé da faixa da ordem na linha própria, embaixo da barra: o lugar mais baixo dela. */
const FUNDO_DA_FAIXA_PX = 176
/** A sombra da caixa REAÇÃO mora no `padding` do pé: fica fora da altura máxima. */
const SOMBRA_DA_REACAO_PX = 10

describe('o rodapé da jogadora', () => {
  it('com a REAÇÃO aberta ninguém cobre ninguém, do botão dela até a faixa da ordem e o cronômetro, com quantos esperarem', async () => {
    const player = await lerPlayerCss()
    const rodape = await lerCss('rodape.css')
    const crono = await lerCss('pagina/cronometro.css')
    const dragonBall = await lerCss('../components/dbt/batalha/batalhaDBT.css')
    // As folhas são grandes: cada regra é lida uma vez, fora dos casos.
    const daTela = variaveis(player)
    const daReacao = regraBase(player, '.pp-batalha-reacao')
    const doBotao = regraBase(player, '.pp-batalha-reacao-botao')
    const doMenu = regraBase(player, '.pp-batalha-menu')
    const naColunaDaVez = [
      { seletor: '.pp-batalha-lembretes', regra: regraBase(player, '.pp-batalha-lembretes') },
      { seletor: '.pp-batalha-menu', regra: doMenu },
      { seletor: '.dbb-jogador-menu', regra: regraBase(dragonBall, '.dbb-jogador-menu') },
    ]
    const casos = [0, 340].flatMap((painel) => [false, true].flatMap((relogio) => [0, 1, 2, 3].map((quantos) => ({ painel, relogio, quantos }))))
    const daMesa = regraBase(player, '.pp-jogo-de-mesa-cartoes')
    for (const [largura, altura] of [[1366, 768], [1920, 1080]] as const) {
      for (const { painel, relogio, quantos } of casos) {
        const caso = `${largura} x ${altura}, painel ${painel}, ${relogio ? 'com' : 'sem'} relógio, ${quantos} esperando`
        const esperam = ESPERAM.slice(0, quantos)
        const v = new Map([...daTela, ...regraBase(crono, ':root'), ...esperam.flatMap(({ aceso }) => [...regraBase(rodape, `body:has(${aceso})`)])])
        const baixa = altura <= 820
        if (baixa) for (const seletor of ['body', ...esperam.map(({ aceso }) => `body:has(${aceso})`), ...(quantos > 0 ? [`body${ALGUEM_ESPERA}`] : [])]) for (const [nome, valor] of regraNaMidia(rodape, TELA_BAIXA, seletor)) v.set(nome, valor)
        for (const [nome, valor] of v) v.set(nome, valor.replaceAll('100vw', `${largura}px`).replaceAll('50vw', `${largura / 2}px`))
        v.set('--pp-painel-ocupa', `${painel}px`)
        v.set('--pp-faixa-fundo', `${FUNDO_DA_FAIXA_PX}px`)
        const naTela = (valor: string | undefined, cem: number) => px(valor?.replaceAll('100%', `${cem}px`).replaceAll('50%', `${cem / 2}px`), v)

        // O relógio desce para baixo da faixa e, na batalha, vira uma linha: o número, o respiro e o filete.
        const topoDoRelogio = px('var(--pp-crono-topo)', v)
        expect(topoDoRelogio, caso).toBeGreaterThanOrEqual(FUNDO_DA_FAIXA_PX + FOLGA_DA_PILHA_PX)
        const placa = px(regraBase(crono, `html${NA_BATALHA} .crono__numero`).get('font-size')) * 1.1 + 6
        const fundoDoRelogio = topoDoRelogio + placa * 1.225 + 8
        if (relogio) v.set('--pp-crono-fundo', `${fundoDoRelogio}px`)

        // Na vez dela, o que mora na coluna do menu também passa por baixo da placa, que fica no meio da janela e o cruza com
        // o painel aberto: começa depois do pé dela, e sobra altura para agir.
        for (const { seletor, regra } of naColunaDaVez) {
          const topo = px(regra.get('top'), new Map([...v, ...regra, ['--pp-faixa-topo', '69px'], ['--pp-faixa-alto', `${FUNDO_DA_FAIXA_PX - 69}px`]]))
          if (relogio) expect(topo, `${caso}, ${seletor}`).toBeGreaterThanOrEqual(fundoDoRelogio)
          expect(altura - topo - px(doMenu.get('bottom'), v), `${caso}, ${seletor}`).toBeGreaterThan(420)
        }

        const meio = largura / 2 + painel / 2
        const linhas = esperam.map(({ cartao, daLinha }): CaixaDaPilha => {
          const casa = new Map([...regraBase(rodape, `body${REACAO_ABERTA} ${cartao}`), ...(baixa ? regraNaMidia(rodape, TELA_BAIXA, `body${REACAO_ABERTA} ${cartao}`) : [])])
          const centro = naTela(casa.get('left'), largura)
          if (!baixa || quantos === 1) expect(centro, caso).toBe(meio)
          const metade = naTela(casa.get('width'), largura) / 2
          // Dentro do mapa à vista: nem no painel, nem na coluna de pedra da direita.
          expect([centro - metade >= painel, centro + metade <= largura], caso).toEqual([true, true])
          return { esquerda: centro - metade, direita: centro + metade, base: naTela(casa.get('bottom'), altura), altura: px(regraBase(rodape, `body${REACAO_ABERTA} ${daLinha}`).get('height'), v) }
        })
        const reacao: CaixaDaPilha = { esquerda: meio - 292, direita: meio + 292, base: naTela(daReacao.get('bottom'), altura), altura: naTela(daReacao.get('max-height'), altura) + SOMBRA_DA_REACAO_PX, fixa: true }
        // Cheia, a caixa ainda tem lugar para o dado, as escolhas e o pé dela.
        expect(reacao.altura, caso).toBeGreaterThan(baixa ? 340 : 280)

        // Quem espera pode vir antes na lista: a REAÇÃO fica na casa dela, e os outros sobem.
        const caixas = [...linhas, reacao]
        const subidas = subidasDaPilha(caixas)
        expect(subidas.at(-1), caso).toBe(0)
        const postas = caixas.map((c, i) => ({ ...c, pe: c.base + subidas[i], topo: c.base + subidas[i] + c.altura })).sort((a, b) => a.pe - b.pe)
        for (const [i, posta] of postas.entries()) {
          for (const outra of postas.slice(0, i)) {
            const aoLado = Math.max(posta.esquerda - outra.direita, outra.esquerda - posta.direita)
            expect(Math.max(aoLado, posta.pe - outra.topo), caso).toBeGreaterThanOrEqual(FOLGA_DA_PILHA_PX - 0.01)
          }
        }
        if (baixa) expect(new Set(postas.slice(1).map(({ pe }) => pe)).size, caso).toBe(Math.min(quantos, 1))
        const topoDoBotao = naTela(doBotao.get('bottom'), altura) + px('var(--lb-control-touch)', v)
        expect(postas[0].pe, caso).toBeGreaterThanOrEqual(topoDoBotao)
        expect(postas.at(-1)?.topo, caso).toBeLessThanOrEqual(altura - (relogio ? topoDoRelogio + placa : FUNDO_DA_FAIXA_PX))
      }

      // Sem a REAÇÃO, a oferta e o "Jogar nesta mesa" ficam inteiros: a mesa, em cima, rola em vez de entrar no relógio.
      const v = new Map([...daTela, ['--pp-faixa-fundo', '207px'], ['--pp-crono-fundo', '300px'], ['--pp-avisos-sobem', '60px'], ['--pp-pe-subida', '187px']])
      const topoDaMesa = altura - px(daMesa.get('bottom'), v) - 187 - px(daMesa.get('max-height')?.replaceAll('100dvh', `${altura}px`), v)
      expect(topoDaMesa, `${largura} x ${altura}, a mesa acima da oferta`).toBeGreaterThanOrEqual(300)
    }
    // O d20 cabe inteiro: sem altura para tudo, rola a caixa, não a linha dele.
    expect(px(regraBase(player, '.pp-batalha-reacao > .bt-reacao > .bt-reacao__linha').get('min-height'))).toBeGreaterThan(LADO_DO_D20_PX)

    // D33: sem a REAÇÃO, em tela baixa, o teste secreto fica ao lado da troca e da mesa, e acaba antes do relógio.
    const [troca, , secreto] = ESPERAM
    for (const painel of [0, 340]) {
      const v = new Map([...daTela, ...regraNaMidia(rodape, TELA_BAIXA, 'body:has(.pp-note--secret):has(.pp-troca, .pp-jogo-de-mesa-cartoes > .pp-pe__linha)'), ['--pp-faixa-fundo', '207px'], ['--pp-crono-fundo', '300px']])
      for (const [nome, valor] of v) v.set(nome, valor.replaceAll('100vw', '1366px').replaceAll('50vw', '683px'))
      v.set('--pp-painel-ocupa', `${painel}px`)
      const [daTroca, doTeste] = [troca, secreto].map(({ cartao }) => {
        const casa = regraNaMidia(rodape, TELA_BAIXA, `html body ${cartao}`)
        // O recado mede o conteúdo (`content-box`): o respiro de 14 px e o filete de cada lado somam por fora.
        return { centro: px(casa.get('left'), v), metade: (px(casa.get('width'), v) + 30) / 2 }
      })
      expect(doTeste.centro - doTeste.metade - (daTroca.centro + daTroca.metade), `painel ${painel}`).toBeCloseTo(8)
      expect([daTroca.metade, daTroca.centro - daTroca.metade > painel, doTeste.centro + doTeste.metade < 1366], `painel ${painel}`).toEqual([210, true, true])
      const casa = regraBase(player, '.pp-note--secret')
      const respiroComFilete = 26
      expect(768 - px(casa.get('bottom'), v) - respiroComFilete - px(casa.get('max-height')?.replaceAll('100%', '768px'), v), `painel ${painel}, o alto do teste`).toBeGreaterThanOrEqual(300)
    }
    // Com o relógio, o recado do mestre abre no meio pela folha do cronômetro, carregada depois: a coluna do par tem de pesar mais.
    const doRecado = 'html:has(.crono-pilha) .pp-note'
    const peso = (seletor: string): number => (seletor.match(/\.[\w-]+/g) ?? []).length * 100 + (seletor.match(/(?:^|\s)[a-z]+/g) ?? []).length
    expect(regraBase(crono, doRecado).get('left')).toBeDefined()
    for (const { cartao } of [troca, secreto]) expect(peso(`html body ${cartao}`), cartao).toBeGreaterThan(peso(doRecado))
    // "O convite foi recusado." mora dentro da caixa da mesa, que já sobe: subindo de novo, saía pelo alto dela, cortado.
    expect(regraBase(player, '.pp-jogo-de-mesa-cartoes > .pp-notice').get('translate')).toBe('none')
  })

  it('cada cartão tem a linha dele, e só o CSS troca um pela outra: a contraproposta começada continua lá', async () => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    const caixa = document.createElement('div')
    document.body.append(caixa)
    const raiz = createRoot(caixa)
    const nada = () => {}
    const sim = () => true
    const acoes: AcoesDoJogoDeMesa = {
      assistirMesaDeJogo: sim,
      desafiarNaMesa: sim,
      cancelarConviteDeMesa: sim,
      responderConviteDeMesa: sim,
      chamarParaConviteDeMesa: sim,
      jogarNaMesa: sim,
      desistirNaMesa: sim,
      fecharPartidaDeMesa: nada,
      fecharEscolhaDeMesa: nada,
    }
    act(() =>
      raiz.render(
        <>
          <PlayerTradeCard
            troca={{ id: 1, offerId: 'o1', tokenId: 'k1', de: 'Lia', dou: { itens: ['Poção'], moedas: 0 }, peco: { itens: [], moedas: 3 }, phase: 'open' }}
            mochila={[{ id: 'i1', nome: 'Corda' }]}
            moedas={5}
            onAnswer={nada}
            onCounter={nada}
            onDismiss={nada}
          />
          <JogoDeMesaNaTela jogo={{ convites: [], aberturas: 0, mesa: { propId: 'm1', jogos: [{ id: 'damas', nome: 'Damas', min: 2, max: 2 }], convidaveis: [], mestre: true } }} eu="Bia" acoes={acoes} />
          <PlayerSecretCheckCard label="Percepção" onAnswer={nada} />
        </>,
      ),
    )
    const linhas = () => [...caixa.querySelectorAll(LINHA)].map((linha) => linha.textContent)
    const esperam = ['A oferta de Lia espera você reagir.', 'Jogar nesta mesa: espera você reagir.', 'O teste secreto espera você reagir.']
    expect(linhas()).toEqual(esperam)

    const marcada = () => caixa.querySelector<HTMLInputElement>('.pp-troca input[type="checkbox"]')
    act(() => [...caixa.querySelectorAll<HTMLButtonElement>('.pp-troca button')].find((botao) => botao.textContent === 'Contrapropor')?.click())
    act(() => marcada()?.click())
    expect(linhas()).toEqual(esperam)
    expect(marcada()?.checked).toBe(true)

    // A linha nasce escondida. Com a REAÇÃO aberta ela aparece, e o que a folha esconde é tudo o mais que há nos cartões.
    const rodape = await lerCss('rodape.css')
    expect(regraBase(rodape, LINHA).get('display')).toBe('none')
    expect(regraBase(rodape, `body${REACAO_ABERTA} ${LINHA}`).get('display')).toBe('block')
    const escondidos = [`.pp-troca > :not(${LINHA})`, `.pp-note--secret > :not(${LINHA})`, '.pp-jogo-de-mesa-cartoes > .jm-cartao']
    for (const seletor of escondidos) expect(regraBase(rodape, `body${REACAO_ABERTA} ${seletor}`).get('display'), seletor).toBe('none')
    const aVista = [...caixa.querySelectorAll('.pp-troca > *, .pp-note--secret > *, .pp-jogo-de-mesa-cartoes > *')].filter((um) => !escondidos.some((seletor) => um.matches(seletor)))
    expect(aVista.map((um) => um.textContent)).toEqual(esperam)

    act(() => raiz.unmount())
    caixa.remove()
  })
})
