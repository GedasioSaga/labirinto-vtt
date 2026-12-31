import { useEffect } from 'react'
import type { HostBridge } from '../net/hostBridge'
import { deveAvisarJogadoresDBT, useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { deveAvisarJogadores, useBatalhaStore } from '../stores/batalhaStore'
import { ligarAvisoDaSalaComum } from '../stores/cidade/avisoDaSalaComum'
import { ligarRuasVivas } from '../stores/cidade/ruasVivas'
import { ligarCorridas } from '../stores/corridasEmCurso'
import { periodoDaSessao, subscribeToServedScenes, useAdventureStore } from '../stores/adventureStore'
import { assinarAlquimiaDoGrupo } from '../stores/alquimiaDoGrupoStore'
import { ligarNuvemDoFrasco } from '../stores/mesaDaAventura'
import { estourarNoMapa } from '../stores/nuvemDoFrasco'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { useCondicoesPropriasStore } from '../stores/condicoesPropriasStore'
import { useCorpoPorPadrao } from '../stores/corpoNaTelaPadraoStore'
import { useNaMaoDoMestreStore } from '../stores/mapa/naMaoDoMestre'
import { mapChangeCause, useMapStore } from '../stores/mapStore'
import { subscribeToPlayerWorldChanges } from '../stores/playerWorldSubscription'
import { useRpgStore } from '../stores/rpgStore'
import { mudouOCeu } from '../regras/calendario/horaDaSessao'
import { vigiarPassagemDaLuz } from '../stores/passagemDaLuz'
import { useVidaStore } from '../stores/vidaStore'
import { useRastrosStore } from '../stores/rastrosStore'
import { useViagemStore } from '../stores/viagemStore'
import { useTrensStore } from '../stores/trensStore'

/**
 * OS AVISOS ÀS PONTES: cada store que muda o que os jogadores veem (o mapa, a
 * batalha, a aventura, a biblioteca de RPG, as condições criadas, o período,
 * as cenas de fundo) avisa as pontes que servem telas de jogador. Saiu do App
 * com os efeitos na mesma ordem; `notificarPontes` é o do primeiro render,
 * como antes (ele só lê a ref da sala e o controlador da Visão de jogador).
 */
export function useAvisosAsPontes(notificarPontes: (avisar: (ponte: HostBridge) => void) => void) {
  // A TROCA DE PERÍODO AOS POUCOS (22/12/2026): a vigia nasce antes dos avisos, para a passagem já existir quando a tela sai.
  useEffect(() => vigiarPassagemDaLuz(), [])
  // CIDADE (P31): o Caminho puxado com as ferramentas de sempre também abre espaço nas casas.
  useEffect(() => ligarRuasVivas(), [])
  useEffect(() => ligarAvisoDaSalaComum(), [])
  // CORRIDA DE ANIMAIS (31/12/2026): com a largada dada, o mapa ganha um passo a cada 2 s, e as telas recebem o trecho seguinte.
  useEffect(() => ligarCorridas(), [])
  // Desfazer/refazer avisa como tal: a caravana do mapa-mundi não o lê como arrasto.
  useEffect(
    () =>
      useMapStore.subscribe((state, previous) => {
        const cause = mapChangeCause(state, previous)
        if (cause !== null) notificarPontes((ponte) => ponte.notifyMapChanged(cause))
      }),
    [],
  )
  // A FICHA NA MÃO DO MESTRE: ele a soltou, e as telas passam a ver o lugar onde ela ficou.
  useEffect(() => useNaMaoDoMestreStore.subscribe(({ lugares }) => {
    if (lugares.size === 0) notificarPontes((ponte) => ponte.notifyMapChanged())
  }), [])
  // OS TRENS: o tique vai só a quem vê vagão, sem difundir o mapa (`net/sessao/trensNaSessao.ts`). O que gravou o mapa (`levou`) já
  // mandou os vagões no tique, um instante antes: dele falta só a tela de quem foi levado.
  useEffect(
    () =>
      useTrensStore.subscribe((state, previous) => {
        const { apito, aviso, levou } = state
        if (levou !== null && levou !== previous.levou) notificarPontes((ponte) => ponte.notifyTremLevou(levou))
        else if (state.trens !== previous.trens) notificarPontes((ponte) => ponte.notifyTremAndou())
        if (apito !== null && apito !== previous.apito) notificarPontes((ponte) => ponte.notifyTremApitou(apito))
        if (aviso !== null && aviso !== previous.aviso) notificarPontes((ponte) => ponte.notifyTremAvisou(aviso))
      }),
    [],
  )
  // MODO BATALHA: a abertura vai uma vez aos jogadores da cena e à TV (antes do snapshot), e
  // cena que entrou ou saiu da batalha manda o snapshot na hora. O caminho andado não reenvia nada.
  useEffect(
    () =>
      useBatalhaStore.subscribe((state, previous) => {
        const anuncio = state.anuncio
        if (anuncio !== null && anuncio !== previous.anuncio) notificarPontes((ponte) => ponte.anunciarBatalha(anuncio))
        // "Zerar caminhos" também (o `zerados` sobe), e a ordem, o registro ou as regras (BATALHA F1, `turnosRev`).
        // O caminho que só soma vai com o snapshot do próprio movimento.
        if (deveAvisarJogadores(state, previous)) notificarPontes((ponte) => ponte.notifyBatalhaChanged())
      }),
    [],
  )
  // BATALHA DBT: o mesmo aviso, assinando a store Dragon Ball (abertura e recorte novo aos jogadores).
  useEffect(
    () =>
      useBatalhaDBTStore.subscribe((state, previous) => {
        const anuncio = state.anuncio
        if (anuncio !== null && anuncio !== previous.anuncio) notificarPontes((ponte) => ponte.anunciarBatalha(anuncio))
        if (deveAvisarJogadoresDBT(state, previous)) notificarPontes((ponte) => ponte.notifyBatalhaChanged())
      }),
    [],
  )
  // ESTADO DO MUNDO: qualquer troca na aventura reenvia o recorte — nome ("onde
  // estou"), CABINE DE TRANSPORTE (mestre ou viagem: quem está numa parada lê
  // "aqui/longe" de novo) e comporta (estados) inclusos, sem esperar outra
  // edição do mapa. A PASTA DE MAPAS também: o −/+ na ficha que o mapa herda da
  // pasta muda `pasta`, não a aventura, e o jogador tem de ver o HP na hora.
  useEffect(
    () =>
      useAdventureStore.subscribe((state, previous) => {
        if (state.adventure !== previous.adventure || state.pasta !== previous.pasta) notificarPontes((ponte) => ponte.notifyMapChanged())
      }),
    [],
  )
  // FICHA DE PERSONAGEM: o sistema da aventura chegou à biblioteca (importado, ou a
  // pasta lida agora): quem tem ficha passa a vê-la, sem esperar outra edição.
  useEffect(
    () =>
      useRpgStore.subscribe((state, previous) => {
        if (state.biblioteca !== previous.biblioteca) notificarPontes((ponte) => ponte.notifyMapChanged())
      }),
    [],
  )
  // LINHA 6 DO LABORATÓRIO: o mestre criou, editou ou apagou uma condição criada: quem tem ficha que a nomeia recebe a
  // lista nova (`condicoes.criadas`) e a pastilha dela, sem esperar outra edição.
  useEffect(
    () =>
      useCondicoesPropriasStore.subscribe((state, previous) => {
        if (state.catalogo !== previous.catalogo) notificarPontes((ponte) => ponte.notifyMapChanged())
      }),
    [],
  )
  // PRELÚDIO: o mestre revelou, ocultou ou editou um verbete: o recorte e os cartões das jogadoras saem na hora.
  useEffect(() => usePreludioNaMesa.subscribe((state, previous) => {
    if (state.mesa !== previous.mesa) notificarPontes((ponte) => ponte.notifyMapChanged())
  }), [])
  // MISTURA LIVRE: o mestre revelou, apagou ou mudou um número: o caderno chega a quem está com a mesa aberta.
  useEffect(() => assinarAlquimiaDoGrupo(() => notificarPontes((ponte) => ponte.notifyMapChanged())), [])
  // O frasco de gás que estoura na batalha pinta a nuvem no mapa, e o mapa novo chega às jogadoras pelo aviso de cima.
  useEffect(() => ligarNuvemDoFrasco(estourarNoMapa), [])
  // O CORPO NA TELA por padrão: guardar ou esquecer muda a tela das jogadoras da aventura que ainda não escolheu.
  useEffect(() => useCorpoPorPadrao.subscribe(() => notificarPontes((ponte) => ponte.notifyMapChanged())), [])
  // O mestre trocou Dia/Tarde/Noite: o período e a visão da noite chegam na hora, numa mensagem só.
  useEffect(
    () =>
      useAdventureStore.subscribe((state, previous) => {
        // O SOL DO CALENDÁRIO: a hora andou o bastante para o céu mudar vale como troca de período.
        const oCeuMudou = state.adventure?.agenda !== previous.adventure?.agenda && mudouOCeu(previous.adventure, state.adventure)
        if (periodoDaSessao(state) !== periodoDaSessao(previous) || oCeuMudou) notificarPontes((ponte) => ponte.notifyPeriodoChanged())
      }),
    [],
  )
  // Cena de fundo que chega do disco depois de abrir a aventura: quem está nela sai da espera.
  useEffect(() => subscribeToServedScenes(() => notificarPontes((ponte) => ponte.notifyMapChanged())), [])
  // O mapa aberto e as cenas de fundo: o snapshot dos jogadores lê os dois.
  useEffect(() => subscribeToPlayerWorldChanges(() => notificarPontes((ponte) => ponte.notifyMapChanged())), [])
  // GENTE DE FUNDO (R0.2a): o passo da gente não muda o mapa; o tique da vida leva a gente nova a quem a vê.
  // Quem não vê ninguém, ou não lê a vida, não recebe nada (`net/vidaNoHost.ts`). O tique difunde logo depois
  // dele (`notifyVidaChanged`): a vida sai colada no tique, e o próximo tique só arma depois (`stores/vidaStore.ts`).
  useEffect(
    () =>
      useVidaStore.subscribe((state, previous) => {
        // R0.3: os cones e os avisos (o tiro) mudam a tela de quem os vê, como a gente.
        const mudou = (a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>): boolean => a !== b && (a.size > 0 || b.size > 0)
        // 23/12/2026: a furtividade também (o anel, a pedra, a lanterna), que muda sozinha numa cena sem guarda.
        const daFurtividade = state.telasDaFurtividade !== previous.telasDaFurtividade
        if (daFurtividade || mudou(state.gente, previous.gente) || mudou(state.cones, previous.cones) || mudou(state.avisos, previous.avisos)) notificarPontes((ponte) => ponte.notifyVidaChanged())
      }),
    [],
  )
  // RASTROS: marca nova (ou a cena limpa) refaz a tela de quem lê os rastros; quem não vê a marca não recebe nada
  // (`net/rastrosNoHost.ts`: o mesmo conjunto à vista é o mesmo objeto, e o patch sai vazio).
  useEffect(
    () =>
      useRastrosStore.subscribe((state, previous) => {
        if (state.porCena !== previous.porCena) notificarPontes((ponte) => ponte.notifyMapChanged())
      }),
    [],
  )
  // A VIAGEM: o veículo partiu, mudou de ritmo ou parou; só quem está dentro dele recebe (`net/viagemNoHost.ts`).
  useEffect(
    () =>
      useViagemStore.subscribe((state, previous) => {
        if (state.porCena !== previous.porCena) notificarPontes((ponte) => ponte.notifyMapChanged())
      }),
    [],
  )
}
