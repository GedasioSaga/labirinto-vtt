import { useState } from 'react'
import { juntarNomes, NOME_DO_JOGO, textoDoConfronto } from '../../minigames/mesa/comum'
import type { ConviteNoMestre, PartidaNoMestre } from '../../net/jogoDeMesaNoHost'
import { ponteDoJogoDeMesa, useJogoDeMesaDoMestreStore } from '../../stores/jogoDeMesaDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'

/**
 * A FICHA "JOGOS DE MESA" de uma mesa do mapa, na tela do mestre (PLANO.md §3, "Na tela do mestre"): sem nada na
 * mesa, "Jogar nesta mesa" pede à ponte a oferta dela (os jogadores conectados na cena da mesa) e abre a escolha do
 * jogo; com partida, "Assistir" (ou "Abrir partida", quando ele joga nela) e "Encerrar partida", que pede confirmação
 * porque acaba o jogo de todos; com convite, quem falta responder e "Encerrar convite". O mestre não precisa de ficha
 * encostada na mesa.
 */

const TEXTO_SEM_SALA = 'Abra a sala para jogar nesta mesa: os adversários são os jogadores conectados nesta cena.'

/** A partida que corre nesta mesa (a que acabou não conta: a mesa está livre para outra). */
const partidaDaMesa = (partidas: readonly PartidaNoMestre[], propId: string): PartidaNoMestre | null =>
  partidas.find((p) => p.propId === propId && !p.acabou) ?? null

const conviteDaMesa = (convites: readonly ConviteNoMestre[], propId: string): ConviteNoMestre | null =>
  convites.find((c) => c.propId === propId) ?? null

/** O resumo da ficha fechada: o que está acontecendo nesta mesa agora. */
export function useResumoDosJogosDeMesa(propId: string): string {
  const partida = useJogoDeMesaDoMestreStore((s) => partidaDaMesa(s.jogos.partidas, propId))
  const convite = useJogoDeMesaDoMestreStore((s) => conviteDaMesa(s.jogos.convites, propId))
  if (partida !== null) return `${NOME_DO_JOGO[partida.jogo]} em andamento`
  if (convite !== null) return `Convite para ${NOME_DO_JOGO[convite.jogo]}`
  return 'Livre'
}

function PartidaNaFicha({ partida }: { partida: PartidaNoMestre }) {
  const [confirmando, setConfirmando] = useState(false)
  const encerrar = () => {
    setConfirmando(false)
    if (ponteDoJogoDeMesa()?.encerrarPartidaDeMesa(partida.partida) !== true) useToastStore.getState().push('info', TEXTO_SEM_SALA)
  }
  return (
    <>
      <Nota>
        {NOME_DO_JOGO[partida.jogo]} em andamento: {textoDoConfronto(partida.jogo, partida.nomes)}.
      </Nota>
      {confirmando ? (
        <div role="alertdialog" aria-label="Encerrar a partida">
          <Nota>Encerrar a partida para todos? Ela acaba agora, sem vencedor.</Nota>
          <Acoes>
            <Botao tamanho="p" variante="perigo" onClick={encerrar}>
              Sim, encerrar
            </Botao>
            <Botao tamanho="p" autoFocus onClick={() => setConfirmando(false)}>
              Voltar
            </Botao>
          </Acoes>
        </div>
      ) : (
        <Acoes>
          <Botao tamanho="p" variante="primario" onClick={() => useJogoDeMesaDoMestreStore.getState().abrir(partida.partida)}>
            {partida.lugarDoMestre === null ? 'Assistir' : 'Abrir partida'}
          </Botao>
          <Botao tamanho="p" variante="perigo" onClick={() => setConfirmando(true)}>
            Encerrar partida
          </Botao>
        </Acoes>
      )}
    </>
  )
}

function ConviteNaFicha({ convite }: { convite: ConviteNoMestre }) {
  const faltam = convite.nomes.filter((_, lugar) => !convite.aceitos[lugar])
  const encerrar = () => {
    if (ponteDoJogoDeMesa()?.encerrarPartidaDeMesa(convite.convite) !== true) useToastStore.getState().push('info', TEXTO_SEM_SALA)
  }
  return (
    <>
      <Nota>
        Convite para {NOME_DO_JOGO[convite.jogo]}: {textoDoConfronto(convite.jogo, convite.nomes)}. {faltam.length > 1 ? 'Faltam' : 'Falta'}{' '}
        {juntarNomes(faltam)} responder.
      </Nota>
      <Acoes>
        <Botao tamanho="p" onClick={encerrar}>
          Encerrar convite
        </Botao>
      </Acoes>
    </>
  )
}

export function JogosDeMesaNaFicha({ propId }: { propId: string }) {
  const partida = useJogoDeMesaDoMestreStore((s) => partidaDaMesa(s.jogos.partidas, propId))
  const convite = useJogoDeMesaDoMestreStore((s) => conviteDaMesa(s.jogos.convites, propId))
  if (partida !== null) return <PartidaNaFicha key={partida.partida} partida={partida} />
  if (convite !== null) return <ConviteNaFicha convite={convite} />

  const jogar = () => {
    const oferta = ponteDoJogoDeMesa()?.ofertaDaMesa(propId) ?? null
    if (oferta === null) {
      useToastStore.getState().push('info', TEXTO_SEM_SALA)
      return
    }
    useJogoDeMesaDoMestreStore.getState().escolher(oferta)
  }
  return (
    <>
      <Nota>Desafie os jogadores conectados nesta cena para um jogo de mesa. Você não precisa de ficha encostada na mesa.</Nota>
      <Acoes>
        <Botao tamanho="p" variante="primario" onClick={jogar}>
          Jogar nesta mesa
        </Botao>
      </Acoes>
    </>
  )
}
