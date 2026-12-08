# Conversa ao vivo com a Marie 3D (beta)

Turno em etapas (não é tempo real): microfone -> voz em texto -> resposta curta da Marie -> voz marin -> boca sincronizada.

- `avatar-video.js`: Marie em vídeo (Pixar), sem custo de imagem por aluno. Clipes WebM VP9 com canal alfa em `video/`
  (idle_a, idle_b = ouvindo/neutra; pensar = pensando; fala = explicando, em vai e volta), empilhados sobre a cidade ao entardecer.
  Troca por dissolução (o clipe novo entra por cima), a "câmera" recua só depois da troca. Boca: o clipe de fala acelera/desacelera
  com a energia do áudio e, nas pausas, para numa boca fechada (não é sincronia fonema a fonema). Sem WebM com alfa: imagem parada (`idle-poster.webp`).
  Os humores (feliz, incentivando, corrigindo...) ainda usam os mesmos clipes: expressões novas pedem clipes novos.
- `motor3d.js`, `vendor/`, `modelo/`: modelo 3D anterior (não usado mais pela conversa; mantido só como referência).
- `conversa3d.js`: o turno, a medição de tempo por etapa (botão ⏱) e a troca de modo.
- `labios.js`: boca das respostas ao vivo (dicionário CMU compacto + energia do áudio).
- `roteiro.js` + `falas/`: modo demonstração (respostas prontas, gravadas com a voz marin, visemas calculados localmente).
- `config.js`: `modo` ('auto' | 'openai' | 'demo') e `api` (endereço do proxy). Pela URL: `?modo=demo`, `?api=...`, `#t=codigo`.
- Proxy (chaves só no servidor): `tools/marie-proxy/`.

Modo IA ao vivo: precisa do proxy no ar. Modo demonstração: funciona sem servidor (reconhecimento de voz do Chrome no Android, ou digitando).
