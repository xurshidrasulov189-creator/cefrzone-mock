-- sale_btn_1230.sql (2026-12-30, Islamov): the New Year sale starts only when he presses the button in his admin bot chat, not at midnight.
-- Run after sale_1230.sql. Idempotent: a sale that was started stays on, the button is sent once. Part of tools/pending_all.sql. No bot redeploy.
--
--   1. switches the automatic start off (app_pay.sale: on = false until the press)
--   2. Telegram sends the presses of the admin bot straight to sale_hook (webhook with a secret made here; private_cfg has the bot and the chat)
--   3. sends the message with the button. A press works only from Islamov's own Telegram account: sale.on = true, from = that moment, go = that moment.
--   The end stays: 1 January 2027 00:00 Tashkent. Later presses change nothing.
--   By hand: select public.sale_go();     button again: update public.app_pay set sale = sale - 'asked' where id = 1; select public.sale_ask();
do $$ begin
  if to_regprocedure('public.sale_price(int, timestamptz)') is null then raise exception 'Avval sale_1230.sql ni ishga tushiring'; end if;
end $$;

update public.app_pay set sale = sale || '{"on": false}' where id = 1 and sale ->> 'id' = 'ny27' and sale ->> 'go' is null and now() < (sale ->> 'to')::timestamptz;

-- starts the sale: 'on' = started now, 'already', 'over'
create or replace function public.sale_go() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s jsonb;
begin
  select sale into s from app_pay where id = 1 for update;
  if s is null or now() >= (s ->> 'to')::timestamptz then return 'over'; end if;
  if s ->> 'go' is not null then                              -- a sale switched off by hand goes on, with its first start
    if (s ->> 'on')::boolean then return 'already'; end if;
    update app_pay set sale = s || '{"on": true}' where id = 1; return 'on';
  end if;
  update app_pay set sale = s || jsonb_build_object('on', true, 'from', now(), 'go', now()) where id = 1;
  return 'on';
end $$;

create or replace function public.sale_tg(p_method text, p_body jsonb) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare tok text := (select v from private_cfg where k = 'kpi_bot_token');
begin
  if coalesce(tok, '') !~ '^[0-9]{6,12}:[A-Za-z0-9_-]{30,}$' then return false; end if;
  perform net.http_post(url := 'https://api.telegram.org/bot' || tok || '/' || p_method, body := p_body,
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
  return true;
end $$;

-- what Telegram calls. One unnamed json argument = the whole body
create or replace function public.sale_hook(json) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare q jsonb := $1::jsonb -> 'callback_query'; r text; t timestamptz; v_msg text;
  h text := nullif(current_setting('request.headers', true), '')::json ->> 'x-telegram-bot-api-secret-token';
begin
  if h is null or h is distinct from (select v from private_cfg where k = 'sale_hook_secret') then raise exception 'forbidden' using errcode = '42501'; end if;
  if q is null or q ->> 'data' is distinct from 'ny27:go' or q #>> '{from,id}' is distinct from (select v from private_cfg where k = 'kpi_chat_id') then return '{}'; end if;
  r := sale_go();
  t := (select (sale ->> 'go')::timestamptz from app_pay where id = 1);
  v_msg := case when r = 'over' then 'Aksiya muddati tugagan, narxlar odatdagidek.' else
    '✅ <b>Aksiya yoqildi</b> (' || to_char(t at time zone 'Asia/Tashkent', 'DD.MM.YYYY HH24:MI') || ')' || chr(10) || chr(10)
    || 'Saytda hozir: Pro 37 000 soʻm, Max 99 000 soʻm.' || chr(10) || '31-dekabr soat 24:00 da oʻzi tugaydi.' end || chr(10) || chr(10) || '#aksiya';
  perform sale_tg('answerCallbackQuery', jsonb_build_object('callback_query_id', q ->> 'id', 'text',
    case r when 'on' then 'Aksiya yoqildi ✅' when 'already' then 'Aksiya avval yoqilgan ✅' else 'Aksiya muddati tugagan' end));
  -- the answer to the webhook: the message shows the new state, the button goes
  return json_build_object('method', 'editMessageText', 'chat_id', q #> '{message,chat,id}', 'message_id', q #> '{message,message_id}', 'text', v_msg, 'parse_mode', 'HTML');
end $$;

-- connects the bot and sends the button, once
create or replace function public.sale_ask() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare s jsonb; v_chat text := (select v from private_cfg where k = 'kpi_chat_id'); v_sec text; v_host text;
begin
  select sale into s from app_pay where id = 1 for update;
  if s is null or now() >= (s ->> 'to')::timestamptz then return 'muddat tugagan'; end if;
  if s ->> 'go' is not null then return 'aksiya allaqachon yoqilgan'; end if;
  if s ->> 'asked' is not null then return 'tugma avval yuborilgan'; end if;
  v_host := (select substring(fn_url from '^https://[a-z0-9]+\.supabase\.co') from app_fb where id = 1);
  if v_host is null or coalesce(v_chat, '') !~ '^[0-9]{3,20}$' then return 'XATO: bot sozlamasi topilmadi'; end if;
  insert into private_cfg (k, v) values ('sale_hook_secret', encode(gen_random_bytes(24), 'hex')) on conflict (k) do nothing;
  select v into v_sec from private_cfg where k = 'sale_hook_secret';
  if not sale_tg('setWebhook', jsonb_build_object('url', v_host || '/rest/v1/rpc/sale_hook?apikey=sb_publishable_xln7VN0HZNuTGXXGTGK_1A_fsNyhF-q',
       'secret_token', v_sec, 'allowed_updates', '["callback_query"]'::jsonb, 'max_connections', 2)) then return 'XATO: bot tokeni topilmadi'; end if;
  perform sale_tg('sendMessage', jsonb_build_object('chat_id', v_chat, 'parse_mode', 'HTML', 'text',
    '🎄 <b>Yangi yil aksiyasi</b>' || chr(10) || chr(10) || 'Hozir oʻchiq. Tugmani bossangiz, saytda shu zahoti ochiladi:' || chr(10)
    || 'Pro 49 000 → 37 000 soʻm (−24%)' || chr(10) || 'Max 129 000 → 99 000 soʻm (−23%) + onlayn kursga 15% promokod' || chr(10) || chr(10)
    || '31-dekabr soat 24:00 da oʻzi tugaydi. Bosmasangiz, narxlar oʻzgarmaydi.' || chr(10) || chr(10) || '#aksiya',
    'reply_markup', '{"inline_keyboard": [[{"text": "🚀 Aksiyani boshlash", "callback_data": "ny27:go"}]]}'::jsonb));
  update app_pay set sale = sale || jsonb_build_object('asked', now()) where id = 1;
  return 'tugma yuborildi';
end $$;

revoke all on function public.sale_go(), public.sale_tg(text, jsonb), public.sale_ask(), public.sale_hook(json) from public, anon, authenticated;
grant execute on function public.sale_hook(json) to anon;                 -- Telegram; the secret and the account are checked inside
notify pgrst, 'reload schema';

select public.sale_ask() as aksiya_tugmasi;
