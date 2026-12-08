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
