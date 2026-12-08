# 컬로운 iPad 앱 · 소스

컬로운(Curlown) 졸업 전시 부스의 iPad 앱 소스예요. 부스에서 출력한 라벨의 QR을 iPad 앞 카메라에 대면, 그 사람의 컬 타입 라벨과 레시피, 오늘·내 컬·레시피·읽을거리 탭이 열려요. iPad Pro 12.9″를 거꾸로 세워서 앞 카메라가 화면 아래에 오게 해요.

- 사이트: https://systemrefugee.github.io/curlown/
- 이 브랜치(`code`)는 12/08에 올린 버전의 소스이고, 사이트 파일은 `main` 브랜치에 있어요.
- 부스 테스터(갤럭시 탭) 소스는 [curlown-booth](https://github.com/systemrefugee/curlown-booth/tree/source)의 `source` 브랜치에 있어요.

## 실행

```sh
npm install
npm run ipad:dev       # http://localhost:5310/curlown/ipad.html
npm test
npm run ipad:check     # Chromium · WebKit 화면 점검 (약 10분)
```

카메라는 https나 localhost에서만 켜져요. 같은 와이파이의 iPad로 보려면 `npm run ipad:build` 다음에 `IPAD_HTTPS=1 npm run ipad:preview`로 띄우고(포트 5310), 인증서 경고를 넘긴 뒤 카메라를 허용해요. 대기 화면이나 오늘 탭의 워드마크를 3초 동안 누르면 스태프 패널이 열려요.

## 구성

| 경로 | 내용 |
|---|---|
| `ipad.html`, `src/ipad/` | iPad 앱 |
| `ios/` | 사이트를 상태 표시줄 없이 화면 전체에 띄우는 iPad 앱(Xcode) |
| `src/ipad/camera/` | 라벨 QR 읽기(zxing-wasm), 움직임에 따라 읽는 간격, 거리 안내 문구, 스태프 진단 |
| `src/ipad/art/` | 그림·글자 윤곽선. Styrene A와 SD 초양은 폰트 파일 없이 윤곽선만 들어 있어요 |
| `src/ipad/public/` | 읽을거리 사진, 제품 사진, 아이콘 |
| `booth.html`, `src/booth/` | 부스 테스터(이 브랜치는 12/07 이전 버전이에요. 최신은 curlown-booth 쪽이에요) |
| `index.html`, `src/` 나머지 | 휴대폰 앱 프로토타입 |
| `docs/superpowers/` | 설계 문서와 구현 계획 |
| `scripts/` | 그림·글자·제품 추출, 배포, 화면 점검 스크립트 |
| `tests/` | `node --test` 테스트 |

디자이너 원본 파일(`BI정리/` 폴더의 .ai)과 글꼴 원본은 저장소에 없어요. 추출한 결과가 저장소에 들어 있어서 실행과 빌드에는 필요 없어요.

## 배포

`npm run ipad:deploy`가 `dist-ipad/`를 빌드해서 이 저장소의 `main`에 올려요.

## iPad 앱 설치 (화면 전체)

`ios/`의 앱은 위 사이트를 시계·배터리 표시줄 없이 띄워요. 사이트를 새로 배포해도 앱은 다시 설치하지 않아요. 카메라가 켜져 있다는 초록 점은 iPadOS가 그려서 어떤 앱도 숨길 수 없어요.

이 Mac에서 처음 한 번:

1. Xcode → Settings → Accounts에서 +를 눌러 Apple ID를 추가해요.
2. `xcodegen generate --spec ios/project.yml && open ios/Curlown.xcodeproj`
3. Curlown 타깃의 Signing & Capabilities에서 Automatically manage signing을 켜고 Team은 본인 이름(Personal Team)을 골라요. 2번을 다시 하면 이 선택이 지워져요.

iPad에 설치:

1. iPad를 케이블로 연결하고 잠금을 푼 다음 "이 컴퓨터 신뢰"를 눌러요.
2. iPad의 설정 → 개인정보 보호 및 보안 → 개발자 모드를 켜고 재시동해요. 이 항목은 Xcode에 한 번 연결한 뒤에 나타나요.
3. Xcode에서 기기를 그 iPad로 고르고 ⌘R을 눌러요.
4. 신뢰하지 않는 개발자라고 나오면 설정 → 일반 → VPN 및 기기 관리 → 내 Apple ID → 신뢰를 누르고 다시 열어요.
5. 처음 열 때 카메라를 허용해요.

- 무료 Apple ID로 설치한 앱은 7일 뒤에 열리지 않아요. 그때는 설치 3번을 다시 해요.
- Xcode가 앱 식별자를 쓸 수 없다고 하면, `ios/project.yml`의 `PRODUCT_BUNDLE_IDENTIFIER` 끝에 단어를 하나 붙이고 처음 한 번의 2·3번을 다시 해요.
- 앱의 저장소는 Safari 홈 화면 앱과 따로라서, 스태프 패널 설정을 앱에서 다시 맞춰요.
