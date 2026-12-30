-- 게시판 지우기: 003_shape.sql 다음에 한 번 실행. 편지는 함께 지워지고, 사진과 영상 파일은 화면 코드가 지움
grant delete on public.boards to authenticated;
create policy "선생님은 게시판 삭제" on public.boards for delete to authenticated using ((select public.is_teacher()));
