# Marie 3D na conversa ao vivo

Biblioteca de estados da Marie 3D para a tela da chamada (`sophia-ao-vivo/`) e para a tela demo da conversa (`demo/demo-mode.js`). Roda tudo no aparelho: sem vídeo, sem rede depois do carregamento e sem custo por aluno.

## Estados
| Estado | Imagem | Quando entra |
|---|---|---|
| ouvindo | neutra (inclina para o aluno, chega um pouco mais perto) | aluno falando ou esperando |
| pensando | pensando | esperando a resposta da IA |
| falando | neutra + boca (`fala-a` / `fala-o`) | voz tocando; a boca segue os visemas do app (`S.mouth`) |
| feliz / elogio | feliz | elogio do aluno, "Perfect!", repetição certa |
| corrigindo com gentileza | corrigindo | a correção da frase do aluno aparece |
| surpresa | surpresa | a IA não entendeu, "Sorry?", "Oh, really?" |
| incentivando | incentivando | "Great job!" (alterna com feliz), frase sem erro (às vezes) |

Sempre viva: pisca a cada 2,2 a 5 s (às vezes duas vezes), respira, balança de leve, acena ao entender.
Trocas de pose com fade cruzado de cerca de 260 ms, seguindo o método `.claude/skills/animacao-personagem-2d`.

## Arquivos
- `neutra, feliz, incentivando, pensando, surpresa`: kit 3D aprovado (864x1152, fundo transparente).
- `piscando, fala-a, fala-o, corrigindo`: quadros novos feitos a partir da neutra. Olhos e boca foram recortados e alinhados quadro a quadro sobre a neutra (`build_estados.py`), por isso só olhos e boca mudam.
- `fundo.webp`: cidade ao entardecer, já desfocada. `poster.webp`: imagem parada (fallback e fundo das telas de revisão e de ouvido).

## Testar
- `sophia-ao-vivo/index.html?debug=anim`: botões para forçar cada estado.
- `sophia-ao-vivo/index.html?debug=1`: painel Tweakpane, pasta "Marie 3D · estados".
- `ANIM.info()` e `ANIM.log()` no console.

Os vídeos antigos (`anim/*.webm|mp4`, `anim/poster.webp`, `img/sophia-call.webp`) são da Marie antiga. Continuam no repositório, mas não são mais usados.
