import { expect, type Page } from '@playwright/test'

/** Abre a janela "Configurações do mapa", onde mora o "Mostrar grade" (24/12/2026; antes, nas Camadas da página Cena). */
async function comAJanelaDoMapa(page: Page, fazer: (mostrar: ReturnType<Page['getByRole']>) => Promise<void>): Promise<void> {
  await page.getByRole('button', { name: 'Configurações do mapa' }).click()
  const janela = page.getByRole('dialog', { name: 'Configurações do mapa' })
  await fazer(janela.getByRole('checkbox', { name: 'Mostrar grade', exact: true }))
  await page.keyboard.press('Escape')
  await expect(janela).toHaveCount(0)
}

/** Vira a grade, conferindo o estado de antes e o de depois, e fecha a janela. */
export async function virarGrade(page: Page, ligada: boolean): Promise<void> {
  await comAJanelaDoMapa(page, async (mostrar) => {
    await expect(mostrar).toBeChecked({ checked: !ligada })
    // O input do interruptor fica visualmente escondido (`Toggle.tsx`).
    await mostrar.click({ force: true })
    await expect(mostrar).toBeChecked({ checked: ligada })
  })
}

export async function conferirGrade(page: Page, ligada: boolean, porque: string): Promise<void> {
  await comAJanelaDoMapa(page, (mostrar) => expect(mostrar, porque).toBeChecked({ checked: ligada }))
}
