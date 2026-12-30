# 하트 게시판

114칸이나 56칸 하트 모양 게시판에 편지와 사진을 남기는 웹 앱입니다. 빌드 과정 없이 HTML, CSS, JavaScript 파일을 그대로 배포합니다.

| 위치 | 내용 |
|---|---|
| `css/tablet.css`, `css/mobile.css` | 태블릿 화면과 휴대폰 화면 |
| `js/board.js`, `js/teacher.js` | 학생 화면과 선생님 화면(주소 끝에 `#teacher`) |
| `js/store.js`, `js/config.js` | 저장과 Supabase 연결 정보. 연결 정보가 비어 있으면 예시 데이터로 작동 |
| `js/video.js` | 올리기 전에 영상을 30초, 720p로 줄이기 |
| `supabase/schema.sql`, `supabase/002_video.sql`, `supabase/003_shape.sql`, `supabase/004_delete_board.sql` | 테이블, 보안 규칙, 사진과 영상 저장소, 게시판 모양. 순서대로 한 번씩 실행 |

- `js/config.js`에는 브라우저에 공개해도 되는 publishable 키만 넣습니다. secret, service_role 키는 넣지 않습니다.
- 게시판마다 주소가 `?b=게시판번호`로 나뉩니다. 번호가 없으면 가장 최근에 만든 게시판이 열립니다.
- Supabase 주소를 바꾸면 `vercel.json`의 `Content-Security-Policy`에 있는 주소도 함께 바꿉니다.
