-- 영상 올리기: schema.sql 다음에 한 번 실행
alter table public.posts drop constraint posts_type_check, drop constraint posts_check;
alter table public.posts add constraint posts_type_check check (type in ('text','image','video')),
  add constraint posts_check check ((type='text' and btrim(message)<>'' and image_path is null) or (type in ('image','video') and image_path is not null));

create or replace function public.create_post(p_board uuid,p_type text,p_message text,p_sender text,p_background text,p_image_path text,p_request uuid)
returns int language plpgsql security definer set search_path='' as $$
declare v_slot int;
begin
  perform 1 from public.boards where id=p_board for update;
  if not found then raise exception 'board_not_found'; end if;
  select slot into v_slot from public.posts where client_request_id=p_request and board_id=p_board;
  if found then return v_slot; end if;
  if p_type in ('image','video') and (
     p_image_path is distinct from p_board::text||'/'||p_request::text||case p_type when 'video' then '.mp4' else '.jpg' end
     or not exists(select 1 from storage.objects where bucket_id=case p_type when 'video' then 'videos' else 'photos' end and name=p_image_path)) then
    raise exception 'file_not_found';
  end if;
  select s into v_slot from generate_series(1,114) s
   where not exists(select 1 from public.posts where board_id=p_board and page=1 and slot=s) order by random() limit 1;
  if v_slot is null then raise exception 'board_full'; end if;
  insert into public.posts(board_id,slot,type,message,sender,background,image_path,client_request_id)
  values(p_board,v_slot,p_type,case when p_type='text' then btrim(p_message) else '' end,btrim(coalesce(p_sender,'')),
         coalesce(p_background,'plain'),case when p_type in ('image','video') then p_image_path end,p_request);
  return v_slot;
end $$;

create function public.board_open_for_video(p_name text) returns boolean language sql stable security definer set search_path='' as
$$ select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4$' and exists(select 1 from public.boards where id::text=split_part(p_name,'/',1)) $$;
revoke execute on function public.board_open_for_video(text) from public, anon, authenticated;
grant execute on function public.board_open_for_video(text) to anon, authenticated;

-- 영상: 비공개 버킷, MP4만, 한 편 15MB까지
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('videos','videos',false,15728640,array['video/mp4']);
create policy "누구나 영상 올리기" on storage.objects for insert to anon, authenticated with check (bucket_id='videos' and public.board_open_for_video(name));
create policy "공개된 영상 조회" on storage.objects for select to anon, authenticated using (bucket_id='videos' and public.photo_is_public(name));
create policy "선생님은 모든 영상 조회" on storage.objects for select to authenticated using (bucket_id='videos' and (select public.is_teacher()));
create policy "선생님은 영상 삭제" on storage.objects for delete to authenticated using (bucket_id='videos' and (select public.is_teacher()));
