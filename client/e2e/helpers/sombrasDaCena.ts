import { expect, type Page } from '@playwright/test'
import { abrirPaginaDoLivro } from './livroDoMestre'

/**
 * Desliga a "Sombra macia no chão" na página Cena do livro. O mapa novo nasce com ela ligada desde 22/12/2026 (38459e073,
 * itens 1 e 2 do goal), e quem mede a LINHA da parede (grossura, cor, redondeza) não pode somar a sombra que cai em volta.
 * Confere antes que ela nasceu ligada: se o padrão mudar, a jornada avisa.
 */
export async function desligarAsSombras(page: Page): Promise<void> {
  await abrirPaginaDoLivro(page, 'Cena')
  const chave = page.locator('label.lb-switch').filter({ hasText: 'Sombra macia no chão' })
  await expect(chave.getByRole('checkbox')).toBeChecked()
  await chave.locator('.lb-switch__track').click()
  await expect(chave.getByRole('checkbox')).not.toBeChecked()
}
