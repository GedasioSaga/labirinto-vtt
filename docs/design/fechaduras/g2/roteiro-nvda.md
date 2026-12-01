# Roteiro: as 6 fechaduras com um leitor de tela de verdade (NVDA)

Para o dono jogar com o NVDA ligado (item 12 da G3, PLANO das fechaduras). Os rótulos já passam no teste automático
(`client/src/fechaduras/leitorDeTela.test.tsx`), mas medir não é ouvir: só um leitor de verdade diz se dá para jogar sem
olhar. Leva uns 20 minutos.

## Antes

1. Abra o NVDA (Ctrl+Alt+N). Se não tiver, baixe em nvaccess.org (é gratuito).
2. No app, abra uma aventura com 6 portas trancadas, uma de cada tipo, com a ficha da jogadora encostada em cada uma.
   Dica: o "Testar a fechadura" do editor da porta serve para os 6, sem LAN.
3. Na tela da jogadora (navegador), clique uma vez na página. Se o NVDA não ler o que você digita, aperte NVDA+Espaço
   (troca entre o modo de navegação e o modo de foco; nos jogos, fique no modo de foco).
4. Deixe o som do computador ligado: no Lock pick, no Cofre e no Arrombar o sinal é um som.

## Em cada porta, anote 3 coisas

- **Ouviu o que fazer?** Ao abrir, o NVDA deveria ler o título ("Porta trancada"), o tipo e a dificuldade, e a dica.
- **Deu para jogar sem olhar?** Tente jogar uma vez de olhos fechados (ou com a tela apagada).
- **Ouviu o fim?** "A porta abriu", "Não abriu" ou a recusa ("Você precisa de um Lock pick na mochila.").

## As 6

| Tipo | O que fazer | O que o NVDA deveria dizer |
|---|---|---|
| Lock pick | Segure Espaço e solte quando o pino estalar (é um som) | "Fechadura de pinos: 0 de 4 travados", a folga, a dica "Sem olhar, ouça o estalo" |
| Mecanismo | Tab pela "Bandeja de engrenagens" e pelos eixos; Enter pega e põe, Esc larga; "Puxar a alavanca" | Cada engrenagem e eixo, "na mão: toque num eixo", "Girou solto: a força não chega à trava." |
| Senha | Digite no "Teclado do painel" ou abra "Digitar num campo de texto"; Enter confirma | A dica, "Senha errada. Restam 2 tentativas.", "TRAVADO" |
| Cofre de disco | Segure a seta do lado da vez (→ direita, ← esquerda) ou Espaço; solte no clique (é um som) | "Gire para a direita", "Número 1 de 3", "Disco do cofre no 5", a dica "Sem olhar, ouça o clique" |
| Selo rúnico | ↑ e ↓ escolhem o anel; ← e → giram | "Runas do selo na marca: 1 de 3", "Andou também: anel 2 (junto)" |
| Arrombar | Espaço ou Enter empurra quando a força está na zona | "Barra de força: a zona vai de…", o fôlego, "A porta aguentou." |

## O que mandar de volta

Para cada tipo: as 3 respostas acima e o momento em que o NVDA ficou calado, leu coisa demais ou leu tarde. Os ajustes
viram só texto e rótulo (`aria-label`, `role="status"`), sem redesenhar a tela. O Arrombar ainda não tem o som que marca
a zona (está na tabela da G2): nele, "não deu para jogar sem olhar" é o esperado por enquanto.
