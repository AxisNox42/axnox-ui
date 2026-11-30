# AxNox UI

AxNox 앱들의 화면(HTML·CSS·JS) 소스예요. 설치한 앱의 모양과 화면을 직접 바꿀 수 있어요.

| 폴더 | 앱 |
|---|---|
| [`apps/craft`](apps/craft) | AxNox Craft — 앱 모음 설치기 |
| [`apps/emote`](apps/emote) | AxNox Emote — 이모트 피커 (`picker.*`가 피커 창) |
| [`apps/focus`](apps/focus) | AxNox Focus — 게임 차단 시간표 (`popup.*`이 알림 창) |
| [`apps/mail`](apps/mail) | AxNox Mail — 메일 알림 |
| [`apps/switch`](apps/switch) | AxNox Switch — 계정 전환 |
| [`apps/video`](apps/video) | AxNox Video — 학습용 영상 플레이어·YouTube 받기 (`browse.js`가 채널·재생목록) |

앱 본체(Rust)는 이 저장소에 없어요. 화면 코드가 `window.__TAURI__`로 부르는 명령은 각 폴더의 `api.js`와 `mock-tauri.js`에서 볼 수 있어요.

## 바꾸는 법

1. 바꿀 파일만 아래 폴더에 복사해서 고쳐요. 폴더 안의 경로는 `apps/<앱>/` 안의 경로와 같아야 해요.

   | OS | 폴더 |
   |---|---|
   | Windows | `%APPDATA%\AxNox\ui\<앱>\` (예: `%APPDATA%\AxNox\ui\craft\app.css`) |
   | macOS | `~/Library/Application Support/AxNox/ui/<앱>/` |

2. 앱을 완전히 종료했다가 다시 켜요. 폴더에 있는 파일은 내장 화면보다 먼저 쓰이고, 없는 파일은 내장 화면 것을 그대로 써요. 그래서 `app.css` 하나만 넣어도 돼요.

> 색만 바꾸려면 `base.css`의 `:root { --bg: …; --accent: …; }` 토큰만 고치면 대부분 바뀌어요.

### 원래대로 되돌리기

- 폴더를 지우거나, 폴더 안에 `.disabled`라는 빈 파일을 만들면 내장 화면으로 돌아가요.
- 화면이 깨져서 아무것도 못 누를 때는 환경 변수 `AXNOX_UI_SAFE=1`로 앱을 켜면 덮어쓰기를 건너뛰어요.
- AxNox Craft의 **UI 팩** 탭에서도 앱별로 "기본으로"를 누를 수 있어요.

## 브라우저로 미리보기

`mock-tauri.js`가 앱 대신 가짜 데이터를 돌려줘서, 앱 없이도 브라우저에서 화면을 볼 수 있어요.

```powershell
python -m http.server 5181 --bind 127.0.0.1 --directory apps/craft
```

`http://127.0.0.1:5181`을 열어요. 몇몇 앱은 주소 뒤 옵션으로 다른 상태를 보여줘요: Switch·Emote·Video `?empty=1`, Focus `?blocking=1`, `popup.html?kind=blocked|grace|quit|newgames`, Craft `?hub=1`.

## UI 팩 공유 (AxNox Hub)

AxNox 테스터는 바꾼 화면을 **UI 팩**으로 Hub 서버에 올리고 다른 사람 것을 받아 쓸 수 있어요.

- AxNox Craft → **UI 팩** 탭 (받기·올리기는 **테스터** 탭에서 Hub에 연결한 뒤)
  - **올리기**: `%APPDATA%\AxNox\ui\<앱>\` 폴더를 그대로 올려요. 폴더에 `pack.json`이 있으면 이름·설명으로 써요.
  - **카드 그림**: 폴더 맨 위에 `preview.png`(또는 `.webp`·`.jpg`, 16:10 권장, 120KB 이하)를 넣으면 목록 카드와 상세 화면에 보여요.
  - **설치**: 그 앱의 폴더를 비우고 팩 파일로 채워요. 앱을 다시 켜면 적용돼요.
  - **기본으로**: 그 앱의 폴더를 지워요.
- 제한: 파일 64개, 합계 약 1MB. 허용 확장자 `html css js json svg png jpg jpeg webp gif woff2 ttf txt`.

```json
{ "name": "어두운 보라", "description": "카드 면을 보라로, 글자를 조금 크게" }
```

> ⚠️ `.js`·`.html`이 든 팩은 **앱 권한으로 실행되는 코드**예요 (메일 읽기, 앱 설치 등 그 앱이 할 수 있는 일을 다 할 수 있어요). 믿을 수 있는 사람이 만든 팩만 설치하세요. Craft는 설치 전에 이를 알려줘요.

## 클래식 팩 (구버전 디자인)

[`packs/classic/`](packs/classic)에 디자인 v2 이전 모습(반투명 유리 면, 라벤더 강조색, 작은 글자)을 되살린 팩이 있어요. CSS만 바꿔요. Hub에도 「클래식 (구버전 디자인)」으로 올라가 있어서 Craft **UI 팩** 탭에서 바로 설치할 수 있어요.

| 앱 | 방식 |
|---|---|
| Mail · Switch | 예전 `base.css`·`app.css` 그대로 + v2에서 새로 생긴 요소 규칙만 덧붙임 |
| Craft | 화면 구조가 많이 바뀌어서 지금 배치에 예전 색·유리 면·회색 아이콘을 입힘 |

Focus는 예전 소스가 남아 있지 않고, Emote·Video는 처음부터 v2라 클래식 팩이 없어요. `python tools/classic.py`로 다시 만들고, 카드 그림은 `python tools/previews.py`(헤드리스 Edge)로 찍어요.

## 이 저장소 갱신 (관리자)

```powershell
.\tools\sync.ps1   # 시리즈 폴더의 각 앱 UI를 apps/로 다시 복사
```
