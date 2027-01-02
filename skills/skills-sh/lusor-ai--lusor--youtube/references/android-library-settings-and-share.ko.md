# Android 라이브러리, Settings, 알림 및 Share

MuMu Player 12 Android 15 에뮬레이터에서 1280 x 600 가로 화면, YouTube 21.51.370, phone-cli 0.7.10, 로그인 상태, `adb connect 127.0.0.1:16384` 환경으로 관찰했습니다. 같은 탭과 시트가 세로 화면에도 있지만 위치와 보이는 행은 다릅니다. 다른 빌드에서는 라벨을 다시 확인합니다.

## 넓은 가로 화면의 You 탭
You 탭은 압축된 아이콘 그리드가 아니라 History로 열립니다.
- 왼쪽 위에는 Accounts 칩, 그다음 채널 아바타, 이름과 핸들, View channel, Get Premium, Accounts 버튼이 있습니다.
- 오른쪽 위에는 Notifications 벨, Search, Settings, More options가 있습니다.
- 닫지 않았다면 선택적 프로모션 카드("Your 2026 Recap is here!", 자체 Close 버튼 포함)가 표시될 수 있습니다.
- History 제목, Shorts 행("Shorts, 14 watched, play all Shorts"), 그다음 일반적인 결합 설명 형태의 동영상 행이 이어집니다.

Library 선반은 접힌 아래쪽에 있습니다. 목록을 한 번 위로 스와이프하면 Library 제목, 칩 행(Courses, Music, Playlists, Downloaded, Recent), 그리고 "Playlist - Liked videos - Private - 1,369 videos - Updated 2 days ago" 같은 재생목록 카드가 나타납니다. 앱을 강제 종료한 뒤에도 탭이 다시 History로 열렸으므로, 첫 화면에 Library 칩이 있다고 가정하지 않습니다.

칩은 라벨이 설명이고 자식 텍스트 노드가 없는 view 노드입니다. "Recent" 또는 "Playlists"에 대한 텍스트 선택자는 not_found로 실패하므로(힌트는 설명을 가리킴), 설명으로 선택하거나 새 스냅샷의 현재 참조(ref)로 칩을 선택합니다.

"Recent"는 목적지가 아니라 정렬 컨트롤입니다. 탭하면 "Recent, Selected", "A-Z, Not selected", 역순 행("Z"와 "A"를 en dash(U+2013)로 구분, Not selected)이 있는 하단 시트가 열립니다. Back은 시트를 닫고 현재 선택을 유지합니다. 이 시트를 시청 기록으로 보고하지 않습니다.

재생목록 카드는 결합 설명 하나만 노출하고 자식 제목 텍스트가 없으므로, 제목만으로 탭하면 실패합니다. 카드를 보여 준 스냅샷 바로 다음 호출에서 전체 설명으로 탭하거나 참조(ref)로 탭합니다. 두 번 이상 된 스냅샷에서 가져온 참조(ref)는 화면이 진행되면 stale_ref로 실패하므로, 스크롤 후에는 다시 스냅샷을 찍은 뒤 탭합니다.

## You 탭에서 연 재생목록 읽기
- 헤더는 Play all, 재생목록 제목, "by"와 소유자 채널, 그다음 "Playlist", 공개 상태 라벨("Private"), 항목 수("1,369 videos"), "No views"가 가운데 점으로 구분되어 이어집니다. 그 아래에는 Download, Search 버튼, More options, Navigate up이 있습니다.
- 콘텐츠 필터 칩은 헤더 아래에 있습니다. 관찰된 조합은 Shorts, Videos, 선택된 "All" 칩이었고, 라벨은 현재 존재하는 콘텐츠 유형을 따릅니다.
- 행은 Home 카드와 같은 결합 설명 형태(제목, 길이, 채널, 조회수, 업로드 경과 시간, play video)를 사용하고 "Action menu for" 이미지로 끝납니다.
- 연 직후 첫 화면에서는 헤더만 내용일 수 있습니다(트리에 행 0개). 목록을 위로 스와이프할 때마다 세 개, 그다음 네 개의 행이 드러났습니다. 제목은 썸네일이 아니라 행 설명에서 읽습니다.

## Settings (You 탭의 톱니바퀴)
- You 탭 오른쪽 위의 톱니바퀴는 라벨이 "Settings"인 이미지이며, 보이는 텍스트 라벨이 없습니다. Settings 화면의 뒤로 가기 컨트롤은 "Navigate up"으로 라벨이 붙은 버튼이고, 시스템 Back도 You 탭으로 돌아갑니다.
- Settings는 2단으로 열립니다. 왼쪽 창은 Account 열입니다: General, Switch or manage account, Child and teenager accounts, Languages, Time management, Notifications, Try YouTube Premium, Purchases and memberships, Billing and payments, Manage all history. 목록은 방문마다 달랐습니다(Languages와 Premium 행은 나중 실행에서 나타남).
- 오른쪽 창은 선택된 설정 페이지입니다. 방문마다 관찰된 행은 Appearance, Location, Restricted Mode, Enable stats for nerds, Earn badges이고, 다른 방문에서는 Double-tap to seek(값은 접힌 위쪽에 있음, 예: "10 seconds"), Zoom to fill screen, Picture-in-picture, Uploads였습니다. 고정된 목록을 가정하지 말고 스냅샷을 읽습니다.
- 스위치 행은 라벨 없는 스위치 노드(설명 `android:id/switch_widget`)를 노출합니다. 행 라벨과 checked 상태가 서로 다른 노드에 있으므로, 스냅샷에서 각 스위치를 바로 위 텍스트 줄과 짝지어 보고 `checked`는 스위치 노드에서만 읽습니다. 행 라벨을 탭하면 페이지가 열리고, 스위치를 탭하면 전환됩니다.
- Restricted Mode를 켜면 스위치가 즉시 `checked`로 바뀌었습니다. 처음 켤 때 YouTube는 이어서 "Restricted mode is on" 제목의 시트와 "For an even safer YouTube experience, create a child account, managed by you." 문구, "Add a child account"와 "Not now" 두 버튼을 표시했습니다. "Not now"를 탭하고, 사용자가 요청하지 않았다면 "Add a child account"를 절대 탭하지 않습니다. 나중에 켤 때는 시트가 표시되지 않았으므로 시트는 가능성이 있는 것으로 보고 보장으로 여기지 않습니다.
- Restricted Mode를 다시 끄면 시트가 나타나지 않았고 이후 스위치는 unchecked로 읽혔습니다.
- 설정을 전환하는 것은 동작입니다. 먼저 사용자에게 확인하고, 작업이 읽기만 원했다면 원래 상태로 복원합니다.
- Autoplay와 Captions는 이 창에 없습니다. 기억에 의존한 값을 인용하지 말고 화면에 없었다고 보고합니다.

## Notifications (벨)
- You 탭 오른쪽 위의 벨은 라벨이 "Notifications"인 이미지이며, 안 읽은 항목이 있으면 개수를 함께 표시합니다(예: "Notifications, 5"). 목록을 읽은 뒤에는 라벨이 그냥 "Notifications"였으므로 고정 문자열이 아니라 접두사로 맞춥니다.
- 항목은 Important, Today, This week 아래에 묶입니다. 각 행은 설명이 "New notification"으로 시작하고 채널, 동작, 상대 시간을 결합한 view입니다: "New notification <Channel> Uploaded: <title> 1 day ago", "New notification <Channel> Uploaded 4 videos 1 day ago". 모든 행에는 Action menu 이미지가 있습니다.
- 위로 한 번 스와이프하면 Important 제목이 트리에서 사라지고 뒤쪽 행이 나타났습니다(행 5개가 6개로 늘어남). 스크롤 후에는 다시 스냅샷을 찍습니다.
- 행에는 개인 활동(예: 내 동영상에 대한 좋아요)이 포함될 수 있습니다. 작업에 필요하지 않은 행은 건너뛰고, 계정 메타데이터를 보고서에 옮기지 않습니다.
- 작업에서 요구하지 않으면 알림 행을 열지 않습니다. Back은 You 탭으로 돌아갑니다.

## 가로 화면의 시청 페이지
- 플레이어가 화면 왼쪽을 채우고 오른쪽에는 보조 열이 있습니다. 자체 Start now 버튼이 있는 Sponsored 카드가 추천 동영상 위에 놓입니다. 광고가 재생되는 동안 플레이어는 오른쪽 아래에 자체 Skip을 표시합니다.
- 플레이어 아래에는 제목, "more" 버튼이 있는 조회수 줄, 채널 행이 있습니다. 작업 행(개수가 붙은 Like, Dislike, Share, Ask, Stop ads, Save to playlist, Report, Thanks)은 접힌 아래쪽에서 시작합니다. 왼쪽 창 안(x = 400 근처)을 위로 스와이프하면 드러나고, 오른쪽 창을 스와이프하면 추천이 대신 스크롤됩니다.
- 광고가 재생되는 동안 슬라이더는 매초 갱신되고 스냅샷 시퀀스가 진행하며 턴 사이에 참조(ref)가 stale 상태가 됩니다. 드러난 작업 버튼은 보이고 탭 가능한 상태인데도 "[occluded by ...]" 플래그를 여전히 가질 수 있습니다. Share는 참조(ref)가 아니라 설명으로 탭합니다.
- Share는 More, Copy link, Create post가 있는 하단 시트를 엽니다. Back은 아무것도 보내지 않고 시트를 닫습니다. Copy link는 클립보드를 덮어쓰므로 탭하기 전에 사용자에게 확인합니다.
- 플레이어는 "Double-tap to show controls"로 설명되고 설명이 "Video player"인 view입니다. 탭하면 컨트롤을 표시하거나 숨기고, 컨트롤이 보이는 동안 탭하면 재생과 일시정지를 전환합니다.
- 시청 페이지에서 Back을 누른 뒤 동영상이 "Close minimised player"가 있는 도킹된 미니 플레이어 카드에서 계속 재생되는 경우가 있습니다. 그 카드가 있는 동안 You 탭 트리에 Library 선반과 History 제목이 빠질 수 있으므로, 라이브러리 화면을 읽기 전에 미니 플레이어를 닫습니다.

## 빠른 함정
- Android 15 알림 권한 프롬프트는 "DON’T ALLOW"에 타이포그래픽 아포스트로피를 사용합니다. 직선 아포스트로피 텍스트 선택자는 이를 놓치므로, 참조(ref)로 버튼을 탭하거나 라벨을 정확히 복사합니다.
- 추측한 참조(ref)로 재생목록 카드를 열거나, 중간 스냅샷 한 번 뒤에 참조(ref)를 재사용하는 것이 이 흐름에서 가장 흔한 실패입니다. 항상 설명으로 탭하거나 먼저 다시 스냅샷을 찍습니다.

## Android 15 세로 기기 참고 (Samsung SM-S9310, YouTube 21.51.370)
세로 화면(1080 x 2340), 로그아웃 상태로 읽기 전용 확인 완료(`verification.json` 참고):
- `You` 탭 상단 바는 같은 설명 전용 컨트롤(`Accounts`, `Notifications`, `Search`, `Settings`)을 노출합니다. 로그아웃 상태에서는 History와 Library 선반 대신 `"Enjoy your favorite videos"`와 `"Sign in"`을 표시합니다.
- `Settings`는 세로 화면에서 2단이 아니라 단일 창 목록으로 열립니다(`Account` 행: `General`, `Switch or manage account`, `Languages`, `Time management`, `Notifications`, `History & privacy`, `Try experimental new features`; `Video and audio preferences`: `Video quality preferences`, `Playback`, `Captions`, `Data saving`).
- `Settings > General` 안의 스위치 행(`Rotate Shorts`, `Restricted Mode`, `Enable stats for nerds`)은 같은 구조를 따릅니다: 라벨 없는 `android.widget.Switch`(`android:id/switch_widget`)가 `android:id/title` 텍스트 노드와 분리되어 있고, 상단 바에는 `"Navigate up"`이 있습니다.
- 미국 영어 로케일에서는 도킹된 미니 플레이어 닫기 버튼이 `"Close minimised player"`가 아니라 `"Close minimized player"`(z 사용)로 표기됩니다.
