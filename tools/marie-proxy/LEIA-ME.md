# Proxy da conversa ao vivo da Marie (SPLA)

As chaves de IA ficam **somente no servidor** (variáveis de ambiente ou Vault do Supabase). O navegador fala apenas com este proxy via `X-SPLA-Token`.

## Proteção de cota global, teto de gasto e duração (D22 / #179 / #278)

Todas as **4 rotas pagas** passam por um portão único (`cota.mjs`) **antes** de qualquer chamada à OpenAI ou provedor pago, com normalização de caminhos alternativos (barras duplicadas, barra final, caixa alta):

- `POST /api/stt`
- `POST /api/turno`
- `POST /api/reply`
- `POST /api/tts`

### Limites configuráveis no servidor (variáveis de ambiente)

| Variável | Padrão | Regra |
| --- | --- | --- |
| `MARIE_LIM_HORA` | `120` | Limite global de chamadas/hora somando as 4 rotas |
| `MARIE_LIM_DIA` | `300` | Limite global de chamadas/dia somando as 4 rotas |
| `MARIE_TETO_USD_DIA` | `5.00` | Teto global de gasto estimado/dia (USD) |
| `MARIE_TETO_USD_MES` | `50.00` | Teto global de gasto estimado/mês (USD) |
| `MARIE_MAX_SESSAO_SEG` | `300` | Duração máxima da sessão no servidor (5 min, #179) |
| `MARIE_MAX_MIN_DIA` | `10` | Teto de minutos/dia por aluno/escopo (5 a 10 min, #278) |
| `MARIE_MAX_MIN_MES` | `150` | Teto de minutos/mês por aluno/escopo (150 min, #278) |
| `MARIE_COTA_MODO` | `compartilhado` (Edge) | `compartilhado` (RPC Postgres, fail-closed `503`) ou `memoria` (apenas teste) |

Quando qualquer teto é atingido, o servidor devolve **HTTP 429** com `Retry-After`, `X-SPLA-Cota-Motivo` e JSON claro (`erro`, `motivo`, `rota`, `uso`, `limites`), sem chamar a OpenAI.

### Contador compartilhado no Supabase (SEM DEPLOY)

A migração SQL atômica está em `supabase/migrations/20261217190000_marie_proxy_cota.sql` (tabela `public.marie_proxy_uso` + RPC `public.marie_consumir_cota` restrita a `service_role`).

> **Importante (D22):** não fazer deploy nem aplicar migração em produção sem autorização explícita do Joël.

## Testes automatizados (sem gasto pago)

```bash
node --test tools/marie-proxy/cota.test.mjs
```
