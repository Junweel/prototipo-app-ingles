-- Migração D22 (V2): Cota global compartilhada, teto de gasto e duração máxima no servidor para o marie-proxy.
-- ATENÇÃO: NÃO APLICAR EM PRODUÇÃO SEM AUTORIZAÇÃO EXPLÍCITA DO JOËL (sem deploy).

create table if not exists public.marie_proxy_uso (
  chave text primary key,
  chamadas integer not null default 0,
  micro_usd bigint not null default 0,
  segundos integer not null default 0,
  inicio_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.marie_proxy_uso enable row level security;

revoke all on table public.marie_proxy_uso from public, anon, authenticated;
grant select, insert, update on table public.marie_proxy_uso to service_role;

create or replace function public.marie_consumir_cota(
  p_rota text,
  p_janela_hora text,
  p_janela_dia text,
  p_janela_mes text,
  p_sessao_id text,
  p_aluno_id text,
  p_micro_usd bigint,
  p_segundos integer,
  p_lim_hora integer,
  p_lim_dia integer,
  p_teto_micro_usd_dia bigint,
  p_teto_micro_usd_mes bigint,
  p_max_sessao_seg integer,
  p_max_seg_dia integer,
  p_max_seg_mes integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agora timestamptz := now();
  v_k_hora text := 'global:hora:' || p_janela_hora;
  v_k_dia text := 'global:dia:' || p_janela_dia;
  v_k_mes text := 'global:mes:' || p_janela_mes;
  v_k_aluno_dia text := 'aluno:' || p_aluno_id || ':dia:' || p_janela_dia;
  v_k_aluno_mes text := 'aluno:' || p_aluno_id || ':mes:' || p_janela_mes;
  v_k_sessao text := 'sessao:' || p_sessao_id;

  v_hora public.marie_proxy_uso%rowtype;
  v_dia public.marie_proxy_uso%rowtype;
  v_mes public.marie_proxy_uso%rowtype;
  v_aluno_dia public.marie_proxy_uso%rowtype;
  v_aluno_mes public.marie_proxy_uso%rowtype;
  v_sessao public.marie_proxy_uso%rowtype;
  v_sessao_seg integer := 0;
  v_motivo text := null;
  v_limites jsonb;
  v_uso jsonb;
begin
  if p_rota not in ('/api/stt', '/api/turno', '/api/reply', '/api/tts') then
    return jsonb_build_object('permitido', false, 'motivo', 'rota_desconhecida');
  end if;

  -- Garante a existência das linhas em ordem determinística para evitar deadlock
  insert into public.marie_proxy_uso (chave, inicio_em, atualizado_em)
  values
    (v_k_aluno_dia, v_agora, v_agora),
    (v_k_aluno_mes, v_agora, v_agora),
    (v_k_dia, v_agora, v_agora),
    (v_k_hora, v_agora, v_agora),
    (v_k_mes, v_agora, v_agora),
    (v_k_sessao, v_agora, v_agora)
  on conflict (chave) do nothing;

  -- Trava as linhas na mesma ordem determinística
  perform 1 from public.marie_proxy_uso
   where chave in (v_k_aluno_dia, v_k_aluno_mes, v_k_dia, v_k_hora, v_k_mes, v_k_sessao)
   order by chave
   for update;

  select * into v_hora from public.marie_proxy_uso where chave = v_k_hora;
  select * into v_dia from public.marie_proxy_uso where chave = v_k_dia;
  select * into v_mes from public.marie_proxy_uso where chave = v_k_mes;
  select * into v_aluno_dia from public.marie_proxy_uso where chave = v_k_aluno_dia;
  select * into v_aluno_mes from public.marie_proxy_uso where chave = v_k_aluno_mes;
  select * into v_sessao from public.marie_proxy_uso where chave = v_k_sessao;

  v_sessao_seg := floor(extract(epoch from (v_agora - v_sessao.inicio_em)))::integer;

  v_limites := jsonb_build_object(
    'lim_hora', p_lim_hora,
    'lim_dia', p_lim_dia,
    'teto_usd_dia', round((p_teto_micro_usd_dia::numeric / 1000000), 4),
    'teto_usd_mes', round((p_teto_micro_usd_mes::numeric / 1000000), 4),
    'max_sessao_seg', p_max_sessao_seg,
    'max_seg_dia', p_max_seg_dia,
    'max_seg_mes', p_max_seg_mes
  );

  v_uso := jsonb_build_object(
    'hora_chamadas', v_hora.chamadas,
    'dia_chamadas', v_dia.chamadas,
    'dia_usd', round((v_dia.micro_usd::numeric / 1000000), 4),
    'mes_usd', round((v_mes.micro_usd::numeric / 1000000), 4),
    'aluno_dia_seg', v_aluno_dia.segundos,
    'aluno_mes_seg', v_aluno_mes.segundos,
    'sessao_seg', v_sessao_seg
  );

  if v_hora.chamadas + 1 > p_lim_hora then
    v_motivo := 'limite_hora';
  elsif v_dia.chamadas + 1 > p_lim_dia then
    v_motivo := 'limite_dia';
  elsif v_dia.micro_usd + p_micro_usd > p_teto_micro_usd_dia then
    v_motivo := 'teto_gasto_dia';
  elsif v_mes.micro_usd + p_micro_usd > p_teto_micro_usd_mes then
    v_motivo := 'teto_gasto_mes';
  elsif v_sessao.chamadas > 0 and v_sessao_seg >= p_max_sessao_seg then
    v_motivo := 'duracao_sessao';
  elsif v_aluno_dia.segundos + p_segundos > p_max_seg_dia then
    v_motivo := 'limite_min_dia';
  elsif v_aluno_mes.segundos + p_segundos > p_max_seg_mes then
    v_motivo := 'limite_min_mes';
  end if;

  if v_motivo is not null then
    return jsonb_build_object(
      'permitido', false,
      'motivo', v_motivo,
      'uso', v_uso,
      'limites', v_limites
    );
  end if;

  update public.marie_proxy_uso
     set chamadas = chamadas + 1,
         micro_usd = micro_usd + p_micro_usd,
         segundos = segundos + p_segundos,
         atualizado_em = v_agora
   where chave in (v_k_hora, v_k_dia, v_k_mes, v_k_aluno_dia, v_k_aluno_mes, v_k_sessao);

  return jsonb_build_object(
    'permitido', true,
    'uso', jsonb_build_object(
      'hora_chamadas', v_hora.chamadas + 1,
      'dia_chamadas', v_dia.chamadas + 1,
      'dia_usd', round(((v_dia.micro_usd + p_micro_usd)::numeric / 1000000), 4),
      'mes_usd', round(((v_mes.micro_usd + p_micro_usd)::numeric / 1000000), 4),
      'aluno_dia_seg', v_aluno_dia.segundos + p_segundos,
      'aluno_mes_seg', v_aluno_mes.segundos + p_segundos,
      'sessao_seg', v_sessao_seg
    ),
    'limites', v_limites
  );
end;
$$;

revoke all on function public.marie_consumir_cota(
  text, text, text, text, text, text, bigint, integer, integer, integer, bigint, bigint, integer, integer, integer
) from public, anon, authenticated;

grant execute on function public.marie_consumir_cota(
  text, text, text, text, text, text, bigint, integer, integer, integer, bigint, bigint, integer, integer, integer
) to service_role;
