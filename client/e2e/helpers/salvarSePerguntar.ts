import { expect, type Page } from '@playwright/test'

/**
 * Depois do "Voltar ao início": salva se o app perguntar, e segue se ele já foi. Abrir um mapa antigo deixou de contar
 * como mudança do mestre (4c0e6a7c7, 24/12/2026), então quem só abriu e saiu não lê mais a pergunta. Que ela aparece
 * quando há o que salvar é prova de `stores/salvarDepoisDeAbrir.test.ts`; jornada que mudou algo clica direto no botão.
 */
export async function salvarSePerguntar(page: Page): Promise<void> {
  const salvar = page.getByRole('alertdialog').getByRole('button', { name: 'Salvar e sair' })
  const inicio = page.getByRole('navigation', { name: 'Começar' })
  await expect(salvar.or(inicio).first()).toBeVisible({ timeout: 15_000 })
  if (await salvar.isVisible()) await salvar.click()
}
