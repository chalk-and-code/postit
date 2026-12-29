-- 하트 게시판: Supabase SQL Editor에 전체를 붙여 넣고 한 번 실행
create table public.boards(
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 40),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.teachers(user_id uuid primary key references auth.users(id) on delete cascade);
create table public.posts(
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  page int not null default 1,
  slot int not null check (slot between 1 and 114),
  type text not null check (type in ('text','image')),
  message text not null default '' check (char_length(message) <= 200),
  sender text not null default '' check (char_length(sender) <= 20),
  background text not null default 'plain' check (background in ('grad','flower','sky','note','star','plain')),
  image_path text,
  is_hidden boolean not null default false,
  client_request_id uuid not null unique,
  created_at timestamptz not null default now(),
  unique (board_id, page, slot),
  check ((type='text' and btrim(message)<>'' and image_path is null) or (type='image' and image_path is not null))
);

alter table public.boards enable row level security;
alter table public.teachers enable row level security;
alter table public.posts enable row level security;

-- 권한은 필요한 것만 명시해서 줌
revoke all on public.boards, public.teachers, public.posts from anon, authenticated;
grant select on public.boards to authenticated;
grant insert (title), update (title, is_published) on public.boards to authenticated;
grant select (id,board_id,slot,type,message,sender,background,image_path,is_hidden,created_at) on public.posts to anon, authenticated;
grant update (message, sender, is_hidden), delete on public.posts to authenticated;

create function public.is_teacher() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.teachers where user_id=(select auth.uid())) $$;

create function public.board_is_published(p_board uuid) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.boards where id=p_board and is_published) $$;

-- 게시판 하나의 제목과 공개 여부. 번호가 없으면 가장 최근 게시판
create function public.get_board(p_board uuid default null) returns table(id uuid,title text,is_published boolean) language sql stable security definer set search_path='' as
$$ select b.id,b.title,b.is_published from public.boards b where p_board is null or b.id=p_board order by b.created_at desc limit 1 $$;

-- 공개 전에도 볼 수 있는 것은 채워진 칸 번호뿐
create function public.get_slots(p_board uuid) returns setof int language sql stable security definer set search_path='' as
$$ select slot from public.posts where board_id=p_board and not is_hidden order by slot $$;

-- 편지 등록. 게시판 줄을 잠가 한 장씩 처리하므로 동시에 올려도 칸이 겹치지 않음
create function public.create_post(p_board uuid,p_type text,p_message text,p_sender text,p_background text,p_image_path text,p_request uuid)
returns int language plpgsql security definer set search_path='' as $$
declare v_slot int;
begin
  perform 1 from public.boards where id=p_board for update;
  if not found then raise exception 'board_not_found'; end if;
  select slot into v_slot from public.posts where client_request_id=p_request and board_id=p_board;
  if found then return v_slot; end if;
  if p_type='image' and (p_image_path is distinct from p_board::text||'/'||p_request::text||'.jpg'
     or not exists(select 1 from storage.objects where bucket_id='photos' and name=p_image_path)) then
    raise exception 'photo_not_found';
  end if;
  select s into v_slot from generate_series(1,114) s
   where not exists(select 1 from public.posts where board_id=p_board and page=1 and slot=s) order by random() limit 1;
  if v_slot is null then raise exception 'board_full'; end if;
  insert into public.posts(board_id,slot,type,message,sender,background,image_path,client_request_id)
  values(p_board,v_slot,p_type,case when p_type='text' then btrim(p_message) else '' end,btrim(coalesce(p_sender,'')),
         coalesce(p_background,'plain'),case when p_type='image' then p_image_path end,p_request);
  return v_slot;
end $$;

create function public.board_open_for_photo(p_name text) returns boolean language sql stable security definer set search_path='' as
$$ select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and exists(select 1 from public.boards where id::text=split_part(p_name,'/',1)) $$;
create function public.photo_is_public(p_name text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.posts p join public.boards b on b.id=p.board_id where p.image_path=p_name and not p.is_hidden and b.is_published) $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_teacher(), public.board_is_published(uuid), public.get_board(uuid), public.get_slots(uuid),
  public.create_post(uuid,text,text,text,text,text,uuid), public.board_open_for_photo(text), public.photo_is_public(text) to anon, authenticated;

create policy "선생님은 게시판 조회" on public.boards for select to authenticated using ((select public.is_teacher()));
create policy "선생님은 게시판 만들기" on public.boards for insert to authenticated with check ((select public.is_teacher()));
create policy "선생님은 게시판 수정" on public.boards for update to authenticated using ((select public.is_teacher())) with check ((select public.is_teacher()));
create policy "공개된 편지 조회" on public.posts for select to anon, authenticated using (not is_hidden and public.board_is_published(board_id));
create policy "선생님은 모든 편지 조회" on public.posts for select to authenticated using ((select public.is_teacher()));
create policy "선생님은 편지 수정" on public.posts for update to authenticated using ((select public.is_teacher())) with check ((select public.is_teacher()));
create policy "선생님은 편지 삭제" on public.posts for delete to authenticated using ((select public.is_teacher()));

-- 사진: 비공개 버킷, JPG만, 한 장 2MB까지
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('photos','photos',false,2097152,array['image/jpeg']);
create policy "누구나 사진 올리기" on storage.objects for insert to anon, authenticated with check (bucket_id='photos' and public.board_open_for_photo(name));
create policy "공개된 사진 조회" on storage.objects for select to anon, authenticated using (bucket_id='photos' and public.photo_is_public(name));
create policy "선생님은 모든 사진 조회" on storage.objects for select to authenticated using (bucket_id='photos' and (select public.is_teacher()));
create policy "선생님은 사진 삭제" on storage.objects for delete to authenticated using (bucket_id='photos' and (select public.is_teacher()));

-- 선생님 등록: Authentication에서 계정을 만든 뒤, 아래 이메일을 바꿔 따로 실행
-- insert into public.teachers select id from auth.users where email='선생님이메일';
