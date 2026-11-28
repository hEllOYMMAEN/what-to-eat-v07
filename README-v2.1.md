# 뭐먹지? v2.1 — 좋아요 동기화 출시 후보

1. ZIP 압축 해제, 기존 .env 복사 (GitHub에 올리지 않기). Node 22 권장.
2. Supabase 프로젝트 > SQL Editor > New query. database/schema.sql 전체를 복사해 Run. 새 프로젝트에 실행하세요.
3. Project Settings / API Keys 또는 Connect에서 Project URL(https://...supabase.co)과 서버용 Secret key(sb_secret_...)를 확인합니다. 구형 service_role JWT도 지원합니다. publishable/anon 키는 사용하지 않습니다. 비밀 키를 채팅에 보내지 마세요.
4. .env에 SUPABASE_URL, SUPABASE_SECRET_KEY, FAVORITES_SYNC_ENABLED=true 추가. 기존 Kakao 키 유지.
5. npm ci, npm test, npm run dev:all. 브라우저에서 Vite 주소로 접속. 좋아요 > 새 기기 연결 시작 > 다른 기기 연결코드 만들기.
6. 실제 HTTPS Render 주소에서 PC와 휴대폰을 연결하세요. Render 환경변수에도 동일한 세 값을 설정. 기존 주소 유지. 로컬 localhost QR은 휴대폰에서 접근할 수 없습니다. 로컬 개발 서버를 외부에 공개하지 마세요.
7. 두 기기 기존 좋아요 합치기, 추가/취소, 30초 갱신, 새로고침, 네트워크 복구, 기기 해제, 서버 데이터 삭제를 확인하세요. 추천 기록과 누적 횟수는 기기별 유지.

동기화는 선택 기능입니다. 미설정 시 기존 로컬 기능 사용. 연결된 기기는 서버 장애 중 로컬 변경을 저장하고 재접속 후 재전송합니다. 충돌은 서버 처리 순서 기준. 인증 쿠키 1년, 최대 10대, 연결코드 5분/1회. 마지막 기기 해제 시 서버 프로필 삭제. 모든 인증 정보 삭제 시 복구 불가. 여러 탭 동시 수정은 별도 검증 필요. 무료 DB 휴면/한도 및 운영 로그 정책은 운영자가 확인해야 합니다. QR은 서버 내부에서 생성하며 외부 QR 서비스에 전달하지 않습니다. QR 라이브러리 출처: qrcode-terminal 0.12.0 내 Kazuhiko Arase QRCode (MIT 원본 헤더 및 배포 패키지 라이선스 포함).

검증: Node 자동화 28개, TS/TSX 구문 검사. 실제 Supabase SQL 실행, 전체 Vite 빌드 및 브라우저/모바일 연결은 미검증(의존성 다운로드 제한 및 DB 미연결). 운영 전 필수 확인. 동기화 작업 중 서버가 성공하고 응답이 유실되면 재시도 시 변경 ID로 중복 방지하지만 최초 연결 응답 유실은 재연결이 필요할 수 있습니다. 작업 ID는 DB에 누적되므로 운영 시 보존 정책 필요.
