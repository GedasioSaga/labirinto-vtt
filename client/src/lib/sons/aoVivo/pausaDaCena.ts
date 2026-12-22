/**
 * A PAUSA DA CENA no motor do mestre (som pela porta, volta 2 do conselho; a pílula "Da cena" em cima do mapa,
 * `stores/pausaDosSonsDaMesa.ts`): pausada, todo toque do motor vai a volume 0 e o que começar enquanto ela vale nasce
 * em 0; voltando, cada um volta ao volume que pediu por último. Nada para: o loop segue de onde estava, calado.
 * A mesa (a rede) cala do mesmo jeito em `net/ponte/sonsAoVivoNaPonte.ts`.
 */
import type { MotorAoVivo } from './motor'

export interface MotorComPausa extends MotorAoVivo {
  pausar(pausada: boolean): void
}

export function comPausaDaCena(motor: MotorAoVivo): MotorComPausa {
  /** O volume que cada toque vivo pediu por último: é o que volta quando a pausa sai. */
  const volumes = new Map<string, number>()
  let pausada = false
  const soltar = motor.assinar((evento) => {
    if (evento.tipo === 'terminou' || evento.tipo === 'recusado') volumes.delete(evento.instancia)
  })
  return {
    ...motor,
    tocar(instancia, fonte, opcoes) {
      const resultado = motor.tocar(instancia, fonte, pausada ? { ...opcoes, volumeDoEfeito: 0 } : opcoes)
      // Só depois do motor: recomeçar encerra a voz antiga desta instância, e o "terminou" dela apagaria o volume da nova.
      if (resultado.aceito) volumes.set(instancia, opcoes.volumeDoEfeito)
      return resultado
    },
    parar(instancia, fadeMs) {
      volumes.delete(instancia)
      motor.parar(instancia, fadeMs)
    },
    pararTudo() {
      volumes.clear()
      motor.pararTudo()
    },
    mudarVolume(instancia, volumeDoEfeito) {
      volumes.set(instancia, volumeDoEfeito)
      if (!pausada) motor.mudarVolume(instancia, volumeDoEfeito)
    },
    desmontar() {
      soltar()
      volumes.clear()
      motor.desmontar()
    },
    pausar(agora) {
      if (agora === pausada) return
      pausada = agora
      for (const [instancia, volume] of volumes) motor.mudarVolume(instancia, agora ? 0 : volume)
    },
  }
}
