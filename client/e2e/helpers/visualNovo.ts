import type { Page } from '@playwright/test'

/**
 * O programa com "Visual novo em todos os mapas" desligado (`stores/visualNovoSempreStore.ts`): o mapa de antes abre como
 * foi salvo. É para a jornada que prova a diferença entre ligar e desligar UM efeito, ou que mede a cor de outra coisa e
 * não pode somar a sombra. Chamar antes de abrir o app.
 *
 * Desde 23/12/2026 o mapa de antes abre com o visual novo (pedido do dono: "deixa o ligar visual novo como padrão sempre
 * ativado"); até ali essas jornadas partiam do visual de antes sem precisar pedir.
 */
export async function abrirOsMapasComoForamSalvos(mestre: Page): Promise<void> {
  await mestre.addInitScript(() => localStorage.setItem('lb-visual-novo-sempre', '0'))
}
