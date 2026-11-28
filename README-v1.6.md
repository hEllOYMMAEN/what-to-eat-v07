# v1.6 균형형
Node.js 22 LTS 권장. `.env.example`을 `.env`로 복사하고 카카오 키 입력. `npm ci`, `npm run dev:all`. 배포: `npm ci && npm run build`, 시작 `npm start`. Render 환경변수에 키 설정, JS SDK 허용 도메인 등록. TRUST_PROXY=1은 신뢰 가능한 단일 프록시 뒤에서만 사용.

`npm test`: 기존 추천/검색/데이터 테스트와 보호 기능 테스트. 동일 요청 진행 중에만 공유하며 완료된 카카오 응답은 저장하지 않음. IP당 분당 API 180회, 외부 검색 30회 제한(프로세스별). 기존 저장 키 유지. 공식 로고 미확보: 기존 대체 표시 유지. 지도/API/브라우저 실기기 검증 필요.
