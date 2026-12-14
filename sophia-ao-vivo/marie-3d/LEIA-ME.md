# Conversa ao vivo com a Marie 3D (beta)

Turno em etapas (não é tempo real): microfone -> voz em texto -> resposta curta da Marie -> voz marin -> boca sincronizada.

- Tela: videochamada no estilo Teams em tela cheia (barra com microfone, câmera, chat, mais opções e encerrar; cronômetro da chamada).
  Legendas sobem de baixo e param no queixo da Marie (altura calculada a partir do recorte do vídeo, `QUEIXO` em `avatar-video.js`).
- `avatar-video.js`: Marie em vídeo (Pixar, camisa mostarda), sentada à mesa num escritório ao entardecer em São Paulo
  (Edifício Altino Arantes/Banespa na janela e quadro com o padrão geométrico do Piso Paulista na parede).
  Clipes MP4 H.264 em `video/`, todos gerados a partir da MESMA foto e da mesma câmera (Runway, modelo MiniMax H3 Lite),
  então o enquadramento não muda entre estados: idle_a e idle_b (repouso/ouvindo, idle_b acena com a cabeça), pensar,
  fala1 e fala2 (falando, alternados), feliz (respostas felizes ou de incentivo) e corrigindo (quando há dica de correção).
  `meta.json` traz duração, quadros de boca fechada e abertura da boca por quadro. Troca: corte seco no ponto de laço ou dissolução curta.
  Boca: o clipe de fala acelera/desacelera com a energia do áudio (e com a velocidade escolhida) e, nas pausas, para numa boca fechada.
  Não é sincronia fonema a fonema. Sem vídeo: imagem parada (`poster.webp`).
- Velocidade da fala (regra decidida pelo Joël, handoff #054): A1 começa em 75%, A2 e B1 em 88%, B2 em 100%.
  Botões "Mais devagar", "Normal" e "Mais rápido" (degraus 0,75 / 0,80 / 0,88 / 0,94 / 1,00 / 1,10 / 1,20). A escolha e o nível ficam salvos
  no aparelho (localStorage `spla.marie.vel` e `spla.marie.nivel`); trocar o nível volta para a velocidade padrão dele.
  O áudio toca num elemento de áudio com `preservesPitch` (mais lento sem mudar o tom da voz marin) e o relógio da boca e das legendas
  segue o tempo do próprio áudio, então a boca acompanha a fala mais lenta.
- `motor3d.js`, `vendor/`, `modelo/`: modelo 3D anterior (não usado mais pela conversa; mantido só como referência).
- `conversa3d.js`: o turno, a medição de tempo por etapa (botão ⏱) e a troca de modo.
- `labios.js`: boca das respostas ao vivo (dicionário CMU compacto + energia do áudio).
- `roteiro.js` + `falas/`: modo demonstração (respostas prontas, gravadas com a voz marin, visemas calculados localmente).
- `config.js`: `modo` ('auto' | 'openai' | 'demo') e `api` (endereço do proxy). Pela URL: `?modo=demo`, `?api=...`, `#t=codigo`.
- Proxy (chaves só no servidor): `tools/marie-proxy/`.

Modo IA ao vivo: precisa do proxy no ar. Modo demonstração: funciona sem servidor (reconhecimento de voz do Chrome no Android, ou digitando).

## Etapa 13 (08/12/2026): boca sincronizada e IA de verdade
- **Boca:** `labios-overlay.js` desenha, por cima do vídeo parado (boca fechada), a forma da boca de cada som (14 formas tiradas dos próprios vídeos), seguindo o rosto quadro a quadro (`video/labios-track.json`, `video/labios-atlas.webp`). O tempo vem do áudio que está tocando, então respeita a velocidade escolhida. `?labios=0` volta ao modo antigo.
- **Falas da demonstração:** tempos por palavra medidos no próprio áudio (`falas/*.visemas.json`).
- **Respostas ao vivo:** `labios.js` alinha as frases da resposta às pausas do áudio no próprio aparelho (sem custo por aluno).
- **Conversa:** usa `/api/turno` (um só pedido) e mostra o cartão de correção com a dica em português. Sem servidor ativo, entra o **modo demonstração**, avisado na tela.
- `config.js` aponta para a função `marie-proxy` do Supabase.

## Etapa 14 (14/12/2026): Marie LeapTalk piscando (3 falas pré-geradas), refeita
- **Sem montagem e sem colagem.** `video/lt1.mp4`, `lt2.mp4`, `lt3.mp4` são fatias exatas, por número de quadro, do clipe aprovado `leaptalk-4passos-piscando-11s-3frases.mp4` (512x512, 25 fps): lt1 = quadros 0 a 89, lt2 = 90 a 179, lt3 = 180 a 274 (90 + 90 + 95 = 275 quadros, nenhum perdido nem repetido). H.264 CRF 15, AAC, faststart (~600 KB cada). A página só escala o vídeo (quadrado inteiro, sem corte). Sempre a 1,0x: a escolha de velocidade não vale para estes clipes (os botões somem neste modo).
- `leaptalk-player.js`: o único avatar neste modo. Entre as falas o vídeo fica parado no último quadro do clipe anterior, que é o quadro imediatamente antes do primeiro do próximo clipe, então a continuidade é exata (mesmo rosto, mesma câmera, mesmas cores). Depois da 3ª fala fica o último quadro, com o aviso "Demo: só 3 falas geradas por enquanto" e o botão "Ver a demo de novo". A Marie antiga (repouso + formas de boca) nem é carregada.
- O fundo ao redor do quadrado é só um borrão do próprio vídeo (miniatura ampliada por CSS).
- `falas/leaptalk.json`: texto e tempo das palavras (legenda com destaque). As 3 falas (voz Emma):
  1. "Hi! I'm Marie. How was your day at work?" (saudação)
  2. "Great job! Let's practice ordering a coffee." (depois da 1ª resposta do aluno)
  3. "Would you like some food before the meeting?" (depois da 2ª resposta)
- O modo LeapTalk vale só no modo demonstração (sem servidor de IA). Com a IA ao vivo ligada, a conversa usa a Marie antiga como antes. `?leaptalk=0` desliga.
- Ao vivo de verdade (qualquer frase) com LeapTalk precisa de GPU dedicada: não está ligado e não tem custo definido. Não ligar sem proposta de custo e OK do Joël.
