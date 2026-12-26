-- Daypage database for Supabase.
-- Paste this whole file into Supabase > SQL Editor and press Run. It is safe to run again.
--
-- Tables live in the private schema "dp", which the website cannot read directly.
-- The website can only call public.daypage(), which checks who is signed in.

create schema if not exists dp;

create table if not exists dp.users (
  id bigint generated always as identity primary key,
  uid uuid unique not null references auth.users(id) on delete cascade,
  email text, name text not null, picture text, code text unique not null,
  goal text not null default '', neet boolean not null default true, tz text not null default 'Asia/Kolkata',
  columns jsonb, timer_start timestamptz, timer_date date, joined date not null);
create table if not exists dp.habits (
  id bigint generated always as identity primary key, user_id bigint not null references dp.users on delete cascade,
  name text not null, created_on date not null, ended_on date);
create table if not exists dp.checks (
  habit_id bigint references dp.habits on delete cascade, date date, primary key (habit_id, date));
create table if not exists dp.study (
  user_id bigint references dp.users on delete cascade, date date, minutes double precision not null, primary key (user_id, date));
create table if not exists dp.pages (
  user_id bigint references dp.users on delete cascade, date date, primary key (user_id, date));
create table if not exists dp.friends (
  a bigint references dp.users on delete cascade, b bigint references dp.users on delete cascade,
  accepted boolean not null default false, primary key (a, b));
create table if not exists dp.reminders (
  id bigint generated always as identity primary key, user_id bigint not null references dp.users on delete cascade,
  time text not null, text text not null);
create table if not exists dp.chapters (
  id bigint generated always as identity primary key, user_id bigint not null references dp.users on delete cascade,
  subject text not null, class int not null, name text not null);
create table if not exists dp.cells (
  chapter_id bigint references dp.chapters on delete cascade, col int, done boolean not null default false,
  q int not null default 0, primary key (chapter_id, col));
create table if not exists dp.neet_defaults (
  pos int primary key, subject text not null, class int not null, name text not null);
create index if not exists habits_user on dp.habits(user_id);
create index if not exists chapters_user on dp.chapters(user_id);
create index if not exists friends_b on dp.friends(b);

alter table dp.users enable row level security;
alter table dp.habits enable row level security;
alter table dp.checks enable row level security;
alter table dp.study enable row level security;
alter table dp.pages enable row level security;
alter table dp.friends enable row level security;
alter table dp.reminders enable row level security;
alter table dp.chapters enable row level security;
alter table dp.cells enable row level security;
alter table dp.neet_defaults enable row level security;

-- Starting NEET chapters. Each student gets a copy they can change in the app.
delete from dp.neet_defaults;
insert into dp.neet_defaults (pos, subject, class, name) values
  (1, 'Physics', 11, 'Units and Measurements'),
  (2, 'Physics', 11, 'Motion in a Straight Line'),
  (3, 'Physics', 11, 'Motion in a Plane'),
  (4, 'Physics', 11, 'Laws of Motion'),
  (5, 'Physics', 11, 'Work, Energy and Power'),
  (6, 'Physics', 11, 'System of Particles and Rotational Motion'),
  (7, 'Physics', 11, 'Gravitation'),
  (8, 'Physics', 11, 'Mechanical Properties of Solids'),
  (9, 'Physics', 11, 'Mechanical Properties of Fluids'),
  (10, 'Physics', 11, 'Thermal Properties of Matter'),
  (11, 'Physics', 11, 'Thermodynamics'),
  (12, 'Physics', 11, 'Kinetic Theory'),
  (13, 'Physics', 11, 'Oscillations'),
  (14, 'Physics', 11, 'Waves'),
  (15, 'Physics', 12, 'Electric Charges and Fields'),
  (16, 'Physics', 12, 'Electrostatic Potential and Capacitance'),
  (17, 'Physics', 12, 'Current Electricity'),
  (18, 'Physics', 12, 'Moving Charges and Magnetism'),
  (19, 'Physics', 12, 'Magnetism and Matter'),
  (20, 'Physics', 12, 'Electromagnetic Induction'),
  (21, 'Physics', 12, 'Alternating Current'),
  (22, 'Physics', 12, 'Electromagnetic Waves'),
  (23, 'Physics', 12, 'Ray Optics and Optical Instruments'),
  (24, 'Physics', 12, 'Wave Optics'),
  (25, 'Physics', 12, 'Dual Nature of Radiation and Matter'),
  (26, 'Physics', 12, 'Atoms'),
  (27, 'Physics', 12, 'Nuclei'),
  (28, 'Physics', 12, 'Semiconductor Electronics'),
  (29, 'Chemistry', 11, 'Some Basic Concepts of Chemistry'),
  (30, 'Chemistry', 11, 'Structure of Atom'),
  (31, 'Chemistry', 11, 'Classification of Elements and Periodicity'),
  (32, 'Chemistry', 11, 'Chemical Bonding and Molecular Structure'),
  (33, 'Chemistry', 11, 'Thermodynamics'),
  (34, 'Chemistry', 11, 'Equilibrium'),
  (35, 'Chemistry', 11, 'Redox Reactions'),
  (36, 'Chemistry', 11, 'p-Block Elements'),
  (37, 'Chemistry', 11, 'Organic Chemistry: Basic Principles'),
  (38, 'Chemistry', 11, 'Hydrocarbons'),
  (39, 'Chemistry', 12, 'Solutions'),
  (40, 'Chemistry', 12, 'Electrochemistry'),
  (41, 'Chemistry', 12, 'Chemical Kinetics'),
  (42, 'Chemistry', 12, 'd and f Block Elements'),
  (43, 'Chemistry', 12, 'Coordination Compounds'),
  (44, 'Chemistry', 12, 'Haloalkanes and Haloarenes'),
  (45, 'Chemistry', 12, 'Alcohols, Phenols and Ethers'),
  (46, 'Chemistry', 12, 'Aldehydes, Ketones and Carboxylic Acids'),
  (47, 'Chemistry', 12, 'Amines'),
  (48, 'Chemistry', 12, 'Biomolecules'),
  (49, 'Chemistry', 12, 'Practical Chemistry'),
  (50, 'Biology', 11, 'The Living World'),
  (51, 'Biology', 11, 'Biological Classification'),
  (52, 'Biology', 11, 'Plant Kingdom'),
  (53, 'Biology', 11, 'Animal Kingdom'),
  (54, 'Biology', 11, 'Morphology of Flowering Plants'),
  (55, 'Biology', 11, 'Anatomy of Flowering Plants'),
  (56, 'Biology', 11, 'Structural Organisation in Animals'),
  (57, 'Biology', 11, 'Cell: The Unit of Life'),
  (58, 'Biology', 11, 'Biomolecules'),
  (59, 'Biology', 11, 'Cell Cycle and Cell Division'),
  (60, 'Biology', 11, 'Photosynthesis in Higher Plants'),
  (61, 'Biology', 11, 'Respiration in Plants'),
  (62, 'Biology', 11, 'Plant Growth and Development'),
  (63, 'Biology', 11, 'Breathing and Exchange of Gases'),
  (64, 'Biology', 11, 'Body Fluids and Circulation'),
  (65, 'Biology', 11, 'Excretory Products and their Elimination'),
  (66, 'Biology', 11, 'Locomotion and Movement'),
  (67, 'Biology', 11, 'Neural Control and Coordination'),
  (68, 'Biology', 11, 'Chemical Coordination and Integration'),
  (69, 'Biology', 12, 'Sexual Reproduction in Flowering Plants'),
  (70, 'Biology', 12, 'Human Reproduction'),
  (71, 'Biology', 12, 'Reproductive Health'),
  (72, 'Biology', 12, 'Principles of Inheritance and Variation'),
  (73, 'Biology', 12, 'Molecular Basis of Inheritance'),
  (74, 'Biology', 12, 'Evolution'),
  (75, 'Biology', 12, 'Human Health and Disease'),
  (76, 'Biology', 12, 'Microbes in Human Welfare'),
  (77, 'Biology', 12, 'Biotechnology: Principles and Processes'),
  (78, 'Biology', 12, 'Biotechnology and its Applications'),
  (79, 'Biology', 12, 'Organisms and Populations'),
  (80, 'Biology', 12, 'Ecosystem'),
  (81, 'Biology', 12, 'Biodiversity and Conservation');

/* ---------- helpers ---------- */
create or replace function dp.today(u dp.users) returns date language sql stable set search_path = '' as
$$ select (now() at time zone u.tz)::date $$;

create or replace function dp.clean(v text, max int, label text) returns text language plpgsql immutable set search_path = '' as $$
begin
  v := btrim(coalesce(v, ''));
  if v = '' then raise exception '% can''t be empty.', label; end if;
  if length(v) > max then raise exception '% can be at most % characters.', label, max; end if;
  return v;
end $$;

-- Results have to stay fair, so only today and yesterday can be changed.
create or replace function dp.open_day(u dp.users, v text) returns date language plpgsql stable set search_path = '' as $$
declare d date := v::date;
begin
  if d is null or d not in (dp.today(u), dp.today(u) - 1) then raise exception 'Only today and yesterday can be changed.'; end if;
  return d;
end $$;

create or replace function dp.are_friends(x bigint, y bigint) returns boolean language sql stable set search_path = '' as
$$ select exists (select 1 from dp.friends f where f.accepted and ((f.a = x and f.b = y) or (f.a = y and f.b = x))) $$;

create or replace function dp.visible(me dp.users, n bigint) returns dp.users language plpgsql stable set search_path = '' as $$
declare u dp.users;
begin
  if n is distinct from me.id and not dp.are_friends(me.id, n) then raise exception 'You can only see this for your friends.'; end if;
  select * into u from dp.users where id = n;
  return u;
end $$;

-- A forgotten timer stops counting after 12 hours.
create or replace function dp.timer_minutes(u dp.users) returns double precision language sql stable set search_path = '' as
$$ select case when u.timer_start is null then 0 else least(720, greatest(0, extract(epoch from now() - u.timer_start) / 60)) end::double precision $$;

create or replace function dp.minutes(u dp.users, d date) returns double precision language sql stable set search_path = '' as
$$ select least(1440, coalesce((select s.minutes from dp.study s where s.user_id = u.id and s.date = d), 0)
     + case when u.timer_date = d then dp.timer_minutes(u) else 0 end) $$;

create or replace function dp.add_study(n bigint, d date, m double precision) returns void language sql set search_path = '' as
$$ insert into dp.study as s values (n, d, least(1440, greatest(0, m)))
   on conflict (user_id, date) do update set minutes = least(1440, greatest(0, s.minutes + m)) $$;

create or replace function dp.card(u dp.users) returns jsonb language sql immutable set search_path = '' as
$$ select jsonb_build_object('id', u.id, 'uid', u.uid, 'name', u.name, 'picture', u.picture, 'goal', u.goal) $$;

-- How a day is scored, out of 100. Change these numbers to change the game.
create or replace function dp.rules() returns jsonb language sql immutable set search_path = '' as
$$ select '{"habits":60,"study":30,"page":10,"fullStudyMinutes":480}'::jsonb $$;

create or replace function dp.day_score(u dp.users, d date) returns jsonb language plpgsql stable set search_path = '' as $$
declare r jsonb := dp.rules(); v_total int; v_done int; m double precision := dp.minutes(u, d); v_page boolean; ph int; ps int; pp int;
begin
  select count(*), count(c.date) into v_total, v_done from dp.habits h left join dp.checks c on c.habit_id = h.id and c.date = d
    where h.user_id = u.id and h.created_on <= d and (h.ended_on is null or h.ended_on > d);
  v_page := exists (select 1 from dp.pages p where p.user_id = u.id and p.date = d);
  ph := case when v_total > 0 then round((r->>'habits')::numeric * v_done / v_total) else 0 end;
  ps := round((r->>'study')::numeric * least(m, (r->>'fullStudyMinutes')::numeric)::numeric / (r->>'fullStudyMinutes')::numeric);
  pp := case when v_page then (r->>'page')::int else 0 end;
  return jsonb_build_object('date', d, 'done', v_done, 'total', v_total, 'minutes', m, 'page', v_page,
    'points', jsonb_build_object('habits', ph, 'study', ps, 'page', pp), 'score', ph + ps + pp);
end $$;

create or replace function dp.stats(u dp.users) returns jsonb language plpgsql stable set search_path = '' as $$
declare t date := dp.today(u); d date; n int := 0; v_total double precision; v_best double precision; v_days jsonb; v_week double precision;
begin
  select coalesce(sum(x.m), 0), coalesce(max(x.m), 0) into v_total, v_best from (
    select dp.minutes(u, s.date) m from dp.study s where s.user_id = u.id
    union all select dp.minutes(u, u.timer_date) where u.timer_date is not null
      and not exists (select 1 from dp.study s where s.user_id = u.id and s.date = u.timer_date)) x;
  d := case when dp.minutes(u, t) >= 1 then t else t - 1 end;
  while dp.minutes(u, d) >= 1 loop n := n + 1; d := d - 1; end loop;
  select jsonb_agg(jsonb_build_object('date', x.d, 'minutes', x.m) order by x.d), sum(x.m) filter (where x.d > t - 7) into v_days, v_week
    from (select t - g d, dp.minutes(u, t - g) m from generate_series(0, 83) g) x;
  return jsonb_build_object('total', v_total, 'best', v_best, 'streak', n, 'week', v_week, 'days', v_days);
end $$;

create or replace function dp.sign_in(p_tz text) returns dp.users language plpgsql set search_path = '' as $$
declare u dp.users; a auth.users; abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; hex text; v_code text := ''; v_pic text; i int;
begin
  if auth.uid() is null then raise exception 'Sign in to continue.'; end if;
  select * into u from dp.users where uid = auth.uid();
  if found then return u; end if;
  select * into a from auth.users where id = auth.uid();
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_tz) then p_tz := 'Asia/Kolkata'; end if;
  hex := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  for i in 0..7 loop v_code := v_code || substr(abc, 1 + ('x' || substr(hex, 33 + i * 3, 3))::bit(12)::int % 31, 1); end loop;
  v_pic := a.raw_user_meta_data->>'avatar_url';
  if v_pic !~ '^https://[a-z0-9-]+\.googleusercontent\.com/' then v_pic := null; end if;
  insert into dp.users (uid, email, name, picture, code, tz, joined)
    values (a.id, a.email, left(coalesce(nullif(btrim(a.raw_user_meta_data->>'full_name'), ''), nullif(split_part(a.email, '@', 1), ''), 'Student'), 40),
      v_pic, v_code, p_tz, (now() at time zone p_tz)::date)
    on conflict (uid) do nothing returning * into u;
  if u.id is null then select * into u from dp.users where uid = auth.uid(); return u; end if;
  insert into dp.habits (user_id, name, created_on)
    select u.id, x.n, u.joined from unnest(array['Wake up at 5:00', 'Exercise', 'Reading and revision', 'Plan the day', 'No social media']) with ordinality x(n, o) order by x.o;
  insert into dp.reminders (user_id, time, text) values (u.id, '21:30', 'Write your day page and upload the photo');
  return u;
end $$;

/* ---------- the one function the website calls ---------- */
create or replace function public.daypage(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me dp.users := dp.sign_in(p->>'tz');
  t date := dp.today(me);
  ok jsonb := '{"ok":true}';
  o dp.users; h dp.habits; f dp.friends; d date; d2 date; s text; n int; m double precision; r jsonb;
begin
  case action
  when 'GET /me' then
    return dp.card(me) || jsonb_build_object('email', me.email, 'code', me.code, 'neet', me.neet, 'tz', me.tz, 'today', t, 'rules', dp.rules(),
      'timer', jsonb_build_object('startedAt', me.timer_start, 'elapsed', dp.timer_minutes(me)), 'day', dp.day_score(me, t),
      'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name)), '[]') from dp.friends x join dp.users u on u.id = x.a where x.b = me.id and not x.accepted));
  when 'PATCH /me' then
    if p ? 'name' then update dp.users set name = dp.clean(p->>'name', 40, 'Name') where id = me.id; end if;
    if p ? 'goal' then update dp.users set goal = left(btrim(p->>'goal'), 80) where id = me.id; end if;
    if p ? 'neet' then update dp.users set neet = (p->>'neet')::boolean where id = me.id; end if;
    if p ? 'tz' and exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p->>'tz') then
      update dp.users set tz = p->>'tz' where id = me.id; end if;
    return ok;

  /* habits */
  when 'GET /month' then
    d := (p->>'m' || '-01')::date; d2 := (d + interval '1 month')::date;
    return jsonb_build_object(
      'habits', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'created_on', x.created_on, 'ended_on', x.ended_on) order by x.id), '[]')
        from dp.habits x where x.user_id = me.id and x.created_on < d2 and (x.ended_on is null or x.ended_on > d)),
      'checks', (select coalesce(jsonb_agg(c.habit_id || ':' || c.date), '[]') from dp.checks c join dp.habits x on x.id = c.habit_id
        where x.user_id = me.id and c.date >= d and c.date < d2),
      'study', (select coalesce(jsonb_object_agg(x.d, x.m), '{}') from (select g::date d, dp.minutes(me, g::date) m from generate_series(d, d2 - 1, interval '1 day') g) x where x.m > 0),
      'pages', (select coalesce(jsonb_agg(x.date), '[]') from dp.pages x where x.user_id = me.id and x.date >= d and x.date < d2));
  when 'POST /habits' then
    s := dp.clean(p->>'name', 60, 'Habit name');
    if (select count(*) from dp.habits x where x.user_id = me.id and x.ended_on is null) >= 20 then raise exception 'You can track up to 20 habits. Remove one first.'; end if;
    insert into dp.habits (user_id, name, created_on) values (me.id, s, t);
    return ok;
  when 'PATCH /habits', 'DELETE /habits', 'PUT /checks' then
    select * into h from dp.habits x where x.id = coalesce(p->>'habit', p->>'id')::bigint and x.user_id = me.id and x.ended_on is null;
    if not found then raise exception 'That habit no longer exists.'; end if;
    if action = 'PATCH /habits' then
      update dp.habits set name = dp.clean(p->>'name', 60, 'Habit name') where id = h.id;
    elsif action = 'DELETE /habits' then
      if h.created_on >= t then delete from dp.habits where id = h.id;
      else update dp.habits set ended_on = t where id = h.id; end if; -- past days keep their result
    else
      d := dp.open_day(me, p->>'date');
      if d < h.created_on then raise exception 'This habit had not started on that day.'; end if;
      if (p->>'on')::boolean then insert into dp.checks values (h.id, d) on conflict do nothing;
      else delete from dp.checks where habit_id = h.id and date = d; end if;
    end if;
    return ok;

  /* study time */
  when 'POST /timer' then
    if p->>'id' = 'start' then
      update dp.users set timer_start = now(), timer_date = t where id = me.id and timer_start is null;
    else
      update dp.users set timer_start = null, timer_date = null where id = me.id and timer_start is not null and timer_start = me.timer_start;
      if found then perform dp.add_study(me.id, me.timer_date, dp.timer_minutes(me)); end if;
    end if;
    return ok;
  when 'POST /study' then
    m := (p->>'minutes')::double precision;
    if m is null or m = 0 or not abs(m) <= 1440 then raise exception 'Enter the minutes you studied, for example 45.'; end if;
    perform dp.add_study(me.id, dp.open_day(me, p->>'date'), m);
    return ok;

  /* day page: the photo itself is in Storage, this records that it is there */
  when 'PUT /page' then
    d := dp.open_day(me, p->>'id');
    if not exists (select 1 from storage.objects x where x.bucket_id = 'pages' and x.name = me.uid || '/' || d || '.jpg') then raise exception 'The photo did not upload. Try again.'; end if;
    insert into dp.pages values (me.id, d) on conflict do nothing;
    return ok;
  when 'DELETE /page' then
    delete from dp.pages where user_id = me.id and date = dp.open_day(me, p->>'id');
    return ok;

  /* friends */
  when 'GET /friends' then
    d := coalesce((p->>'date')::date, t);
    return jsonb_build_object('date', d,
      'board', (select jsonb_agg(x.r order by (x.r#>>'{day,score}')::int desc, (x.r#>>'{day,minutes}')::float8 desc) from (
        select dp.card(u) || jsonb_build_object('me', u.id = me.id, 'studying', u.timer_start is not null, 'day', dp.day_score(u, d)) r
        from dp.users u where u.id = me.id or dp.are_friends(me.id, u.id)) x),
      'sent', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name)), '[]') from dp.friends x join dp.users u on u.id = x.b where x.a = me.id and not x.accepted));
  when 'POST /friends' then
    if p->>'sub' = 'accept' then
      update dp.friends set accepted = true where a = (p->>'id')::bigint and b = me.id;
      if not found then raise exception 'That request is gone.'; end if;
      return ok;
    end if;
    select * into o from dp.users u where u.code = regexp_replace(upper(p->>'code'), '[^A-Z0-9]', '', 'g');
    if not found then raise exception 'No one has that code. Check it with your friend.'; end if;
    if o.id = me.id then raise exception 'That is your own code. Send it to a friend instead.'; end if;
    select * into f from dp.friends x where (x.a = me.id and x.b = o.id) or (x.a = o.id and x.b = me.id);
    if f.accepted then raise exception '% is already your friend.', o.name; end if;
    if f.b = me.id then update dp.friends set accepted = true where a = o.id and b = me.id;
    else insert into dp.friends (a, b) values (me.id, o.id) on conflict do nothing; end if;
    return jsonb_build_object('name', o.name, 'accepted', coalesce(f.b = me.id, false));
  when 'DELETE /friends' then
    delete from dp.friends x where (x.a = me.id and x.b = (p->>'id')::bigint) or (x.a = (p->>'id')::bigint and x.b = me.id);
    return ok;
  when 'GET /duel' then
    o := dp.visible(me, (p->>'id')::bigint); d := coalesce((p->>'date')::date, t);
    return jsonb_build_object('date', d, 'today', t,
      'final', d < t - 1 and d < dp.today(o) - 1, -- final once neither person can change that day
      'me', dp.card(me) || jsonb_build_object('day', dp.day_score(me, d)),
      'friend', dp.card(o) || jsonb_build_object('day', dp.day_score(o, d)),
      'week', (select coalesce(jsonb_agg(jsonb_build_object('date', t - g, 'me', dp.day_score(me, t - g)->'score', 'friend', dp.day_score(o, t - g)->'score') order by g desc), '[]')
        from generate_series(0, 6) g where t - g >= greatest(me.joined, o.joined)));
  when 'GET /profile' then
    o := dp.visible(me, (p->>'id')::bigint);
    return dp.card(o) || jsonb_build_object('joined', o.joined, 'stats', dp.stats(o));

  /* NEET chapter sheet */
  when 'GET /neet' then
    if me.columns is null then
      update dp.users set columns = jsonb_build_array('Lectures Q', 'Revision Q', 'NCERT, PYQ, book Q', 'Test, DPP, PYQ, NCERT, book Q', 'Strong book Q', 'O.C, HR Q', 'Analysis of Q practice book')
        where id = me.id and columns is null returning columns into me.columns;
      if found then insert into dp.chapters (user_id, subject, class, name) select me.id, x.subject, x.class, x.name from dp.neet_defaults x order by x.pos;
      else select u.columns into me.columns from dp.users u where u.id = me.id; end if;
    end if;
    return jsonb_build_object('subjects', '["Physics","Chemistry","Biology"]'::jsonb, 'columns', me.columns,
      'chapters', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'subject', x.subject, 'class', x.class, 'name', x.name) order by x.class, x.id), '[]') from dp.chapters x where x.user_id = me.id),
      'cells', (select coalesce(jsonb_object_agg(c.chapter_id || ':' || c.col, jsonb_build_object('done', c.done, 'q', c.q)), '{}') from dp.cells c join dp.chapters x on x.id = c.chapter_id where x.user_id = me.id));
  when 'PUT /neet' then
    n := (p->>'col')::int;
    if n is null or n not between 0 and 6 then raise exception 'Not found.'; end if;
    if p->>'id' = 'column' then
      update dp.users set columns = jsonb_set(columns, array[n::text], to_jsonb(dp.clean(p->>'name', 50, 'Column name'))) where id = me.id;
      return ok;
    end if;
    if not exists (select 1 from dp.chapters x where x.id = (p->>'chapter')::bigint and x.user_id = me.id) then raise exception 'That chapter no longer exists.'; end if;
    if (p->>'q')::int is null or (p->>'q')::int not between 0 and 9999 then raise exception 'Questions must be a whole number from 0 to 9999.'; end if;
    insert into dp.cells values ((p->>'chapter')::bigint, n, (p->>'done')::boolean, (p->>'q')::int)
      on conflict (chapter_id, col) do update set done = excluded.done, q = excluded.q;
    return ok;
  when 'POST /neet' then
    if p->>'subject' not in ('Physics', 'Chemistry', 'Biology') or (p->>'class')::int not in (11, 12) then raise exception 'Choose a subject and class.'; end if;
    if (select count(*) from dp.chapters x where x.user_id = me.id) >= 300 then raise exception 'That is the most chapters you can have.'; end if;
    insert into dp.chapters (user_id, subject, class, name) values (me.id, p->>'subject', (p->>'class')::int, dp.clean(p->>'name', 80, 'Chapter name'));
    return ok;
  when 'DELETE /neet' then
    delete from dp.chapters where id = (p->>'sub')::bigint and user_id = me.id;
    return ok;

  /* reminders */
  when 'GET /reminders' then
    return jsonb_build_object('list', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'time', x.time, 'text', x.text) order by x.time, x.id), '[]') from dp.reminders x where x.user_id = me.id));
  when 'POST /reminders' then
    if coalesce(p->>'time', '') !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'Choose a time for the reminder.'; end if;
    if (select count(*) from dp.reminders x where x.user_id = me.id) >= 15 then raise exception 'You can have up to 15 reminders. Remove one first.'; end if;
    insert into dp.reminders (user_id, time, text) values (me.id, p->>'time', dp.clean(p->>'text', 80, 'Reminder'));
    return ok;
  when 'DELETE /reminders' then
    delete from dp.reminders where id = (p->>'id')::bigint and user_id = me.id;
    return ok;
  else raise exception 'Not found.';
  end case;
end $$;

/* ---------- photos: private bucket, visible to the owner and accepted friends ---------- */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('pages', 'pages', false, 3145728, array['image/jpeg'])
  on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

create or replace function dp.can_see_photo(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dp.users me join dp.users o on o.uid::text = split_part(path, '/', 1)
    where me.uid = auth.uid() and (o.id = me.id or dp.are_friends(me.id, o.id))) $$;
create or replace function dp.can_change_photo(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from dp.users me where me.uid = auth.uid()
    and path in (me.uid || '/' || dp.today(me) || '.jpg', me.uid || '/' || (dp.today(me) - 1) || '.jpg')) $$;

drop policy if exists "daypage see" on storage.objects;
drop policy if exists "daypage add" on storage.objects;
drop policy if exists "daypage replace" on storage.objects;
drop policy if exists "daypage remove" on storage.objects;
create policy "daypage see" on storage.objects for select to authenticated using (bucket_id = 'pages' and dp.can_see_photo(name));
create policy "daypage add" on storage.objects for insert to authenticated with check (bucket_id = 'pages' and dp.can_change_photo(name));
create policy "daypage replace" on storage.objects for update to authenticated using (bucket_id = 'pages' and dp.can_change_photo(name)) with check (bucket_id = 'pages' and dp.can_change_photo(name));
create policy "daypage remove" on storage.objects for delete to authenticated using (bucket_id = 'pages' and dp.can_change_photo(name));

/* ---------- who may call what ---------- */
revoke all on all tables in schema dp from public, anon, authenticated;
revoke execute on all functions in schema dp from public, anon, authenticated;
grant usage on schema dp to authenticated;
grant execute on function dp.can_see_photo(text), dp.can_change_photo(text) to authenticated;
revoke execute on function public.daypage(text, jsonb) from public, anon;
grant execute on function public.daypage(text, jsonb) to authenticated;
