import type { TLUserPreferences } from 'tldraw'

/**
 * O tema do quadro (menu do quadro › Preferências › Tema) é do mestre. O escuro,
 * que combina com o Prelúdio, vale só enquanto ele não escolheu nenhum: posto a
 * cada abertura, desfazia a escolha. O idioma fica em português, qualquer que
 * seja o do Windows (o tldraw seguia o do sistema).
 */
export function preferenciasAoAbrir({ colorScheme }: Pick<TLUserPreferences, 'colorScheme'>): Pick<TLUserPreferences, 'colorScheme' | 'locale'> {
  return { colorScheme: colorScheme ?? 'dark', locale: 'pt-br' }
}
