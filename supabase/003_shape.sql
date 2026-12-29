-- 게시판 모양: heart 114칸, small 56칸. 002_video.sql 다음에 한 번 실행. 이미 있는 게시판은 heart
alter table public.boards add column shape text not null default 'heart' check (shape in ('heart','small'));
grant insert (shape) on public.boards to authenticated;

drop function public.get_board(uuid);
create function public.get_board(p_board uuid default null) returns table(id uuid,title text,is_published boolean,shape text) language sql stable security definer set search_path='' as
$$ select b.id,b.title,b.is_published,b.shape from public.boards b where p_board is null or b.id=p_board order by b.created_at desc limit 1 $$;
revoke execute on function public.get_board(uuid) from public, anon, authenticated;
grant execute on function public.get_board(uuid) to anon, authenticated;

create or replace function public.create_post(p_board uuid,p_type text,p_message text,p_sender text,p_background text,p_image_path text,p_request uuid)
returns int language plpgsql security definer set search_path='' as $$
declare v_slot int; v_cells int;
begin
  select case shape when 'small' then 56 else 114 end into v_cells from public.boards where id=p_board for update;
  if not found then raise exception 'board_not_found'; end if;
  select slot into v_slot from public.posts where client_request_id=p_request and board_id=p_board;
  if found then return v_slot; end if;
  if p_type in ('image','video') and (
     p_image_path is distinct from p_board::text||'/'||p_request::text||case p_type when 'video' then '.mp4' else '.jpg' end
     or not exists(select 1 from storage.objects where bucket_id=case p_type when 'video' then 'videos' else 'photos' end and name=p_image_path)) then
    raise exception 'file_not_found';
  end if;
  select s into v_slot from generate_series(1,v_cells) s
   where not exists(select 1 from public.posts where board_id=p_board and page=1 and slot=s) order by random() limit 1;
  if v_slot is null then raise exception 'board_full'; end if;
  insert into public.posts(board_id,slot,type,message,sender,background,image_path,client_request_id)
  values(p_board,v_slot,p_type,case when p_type='text' then btrim(p_message) else '' end,btrim(coalesce(p_sender,'')),
         coalesce(p_background,'plain'),case when p_type in ('image','video') then p_image_path end,p_request);
  return v_slot;
end $$;
notify pgrst, 'reload schema';
