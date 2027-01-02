# YouTube Android 16 실제 기기 스트레스 흐름: 접힌 툴바, 피드 라벨, 플레이어 일시정지, 채널 스크롤

실제 Infinix NOTE 50S 5G (Infinix X6870), Android 16, YouTube 21.51.370, phone-cli 0.7.10, USB adb 환경에서 전역 설치된 `phone` 바이너리와 웜 로컬 데몬으로 테스트했습니다. 이 Windows 호스트에서는 데몬이 실행 중이어도 각 CLI 호출에 약 2.2~3.3초가 걸렸습니다.

## Home 피드와 접힌 Search 버튼
- Home의 Search 버튼은 설명이 정확히 `Search`인 이미지이므로 상단 툴바가 보이는 동안에는 설명 `Search`로 탭하면 동작합니다.
- Home 피드를 아래로 스크롤하면 상단 툴바와 카테고리 칩 바가 접힙니다. amount 0.6으로 두 번 스크롤 다운하면 `Search`가 압축 스냅샷과 전체 스냅샷 모두에서 사라지고, 설명 `Search`로 탭하면 `not_found`로 실패했습니다.
- 복구: amount 0.8(또는 0.9)로 스크롤 업을 실행하고, 새 `phone snapshot -i`를 찍어 `image "Search"`가 다시 표시되는지 확인한 다음 탭합니다. 스크롤 업 없이 같은 선택자를 재시도하지 않습니다.
- Home 피드 카드는 접근성 트리에서 빠질 수 있습니다. 상단의 Home 및 Music 피드에서 `results` 컨테이너에는 라벨 없는 자식 뷰만 있었습니다. 기준 실행에서는 Music 피드를 스크롤한 뒤 전체 스냅샷에 Mix 제목이 나타났지만, 이후 실행에서는 같은 Music 피드가 스크롤 후에도 라벨 없이 남았습니다. Live 칩 피드는 스크린샷에 라이브 카드가 보였는데도 전체 스냅샷에서 라벨이 없었습니다. 라벨이 없는 것은 피드가 비어 있다는 뜻이 아니라 접근성 공백으로 보고, 피드가 로드되지 않았다고 판단하기 전에 `phone screenshot`으로 확인합니다.
- `phone snapshot -i`는 전체 `phone snapshot`보다 적은 피드 노드를 나열합니다. 피드 내용을 확인할 때는 전체 스냅샷을 사용합니다.
- Live 칩은 선택된 상태(`button "Live" selected`)일 수 있지만 그 카드는 트리에서 여전히 라벨이 없을 수 있습니다.

## 검색 필터
- 검색 결과에서 필터 진입점은 결과 툴바 오른쪽 상단의 `More options` 이미지입니다. 이를 탭하면 `Search filters`와 `Help & feedback`이 있는 작은 메뉴가 열립니다.
- Search filters 대화상자에는 Type(`spinner_0`), Duration(`spinner_1`), Upload date(`spinner_2`, 기본값 `Anytime`), Prioritize(`spinner_3`)와 `Cancel`, `Apply`가 표시됩니다.
- 리소스 ID `com.google.android.youtube:id/spinner_2`를 탭하면 Upload date 목록(`Anytime`, `Today`, `This week`, `This month`, `This year`)이 열렸습니다. `This year`를 선택한 뒤 대화상자에서 Upload date 옆에 `This year`가 표시되었습니다. `Apply`를 탭하고 결과 목록이 바뀌었는지 확인합니다.
- 설명 `Search YouTube`로 검색 상자에 검색어를 입력하고 지우기와 제출을 수행하는 동작은 `Search YouTube` 라벨이 붙은 포커스된 검색 상자에서 정상 동작했습니다.

## 플레이어 컨트롤, stale 참조(ref), 일시정지
- 동영상이 재생 중이면 아무것도 탭하지 않아도 스냅샷 시퀀스 번호가 계속 증가합니다. 오래된 시퀀스 번호로 전달한 참조(ref) 탭은 `stale_ref`로 실패했습니다(seq 26의 `e12`는 현재 seq가 27이어서 거부됨). 시청 페이지에서는 저장된 시퀀스 번호가 있는 참조보다 설명 `Video player` 탭 같은 안정적인 선택자를 우선 사용합니다.
- 플레이어 노드는 `Double tap to show controls`로 읽히지만, 설명 `Video player`를 한 번 탭하면 컨트롤(`Pause video`, `More options`, `Captions`, `Enter fullscreen`)이 나타났습니다.
- 나타난 컨트롤은 다음 CLI 호출이 끝나기 전에 다시 숨겨졌습니다. 컨트롤을 표시한 직후 설명 `Pause video`로 이어서 탭하면 `not_found`로 실패했고 슬라이더는 계속 진행되었습니다.
- `phone press media_pause`는 이 기기에서 재생을 일시정지했습니다. 두 번의 이후 스냅샷에서 슬라이더가 같은 위치에 머물렀고, 플레이어 노드는 `Double tap to hide controls`로 바뀌었으며 중앙 버튼은 `Play video`로 읽혔습니다. 명령 종료 상태가 아니라 몇 초 간격으로 찍은 두 스냅샷의 슬라이더 위치를 비교해 일시정지를 검증합니다.
- 일시정지 중에는 플레이어 컨트롤이 계속 표시되어 이후 플레이어 읽기가 안정적입니다.

## 설명 시트
- 시청 페이지에서 제목과 `more` 라벨은 화면에 보였지만 접근성 트리에는 없었습니다. 텍스트 `more`로 탭하면 `not_found`로 실패했습니다.
- 제목 블록은 채널 행(설명이 `subscribers`로 끝나는 행) 바로 위의 라벨 없는 뷰입니다. JSON 스냅샷에서 해당 행 바로 위에 전체 너비를 차지하는 라벨 없는 노드였습니다. 그 라벨 없는 참조(ref)를 탭하면 설명 시트가 열렸습니다.
- 시트에는 `Close`, 좋아요 수, 조회수, 업로드 날짜, `Chapters`, `Summarize the video`가 노출되었습니다. 설명 `Close`를 탭하면 시트가 닫히고 시청 페이지로 돌아왔습니다.

## 채널 페이지와 Videos 탭
- 설명(채널 이름 뒤에 구독자 수)으로 채널 행을 탭하면 채널 페이지가 열렸습니다.
- 텍스트 `Videos`를 탭하면 Videos 탭이 선택되었고 `Latest`, `Popular`, `Oldest` 칩이 표시되었습니다.
- 최소화된 플레이어를 열어 둔 상태에서 채널 Videos 탭의 스크롤을 확인했습니다: 기준 실행에서 amount 0.6으로 한 번 스크롤 다운하면 `ok: scrolled down`이 보고되었지만 보이는 동영상 제목은 바뀌지 않았고, 이어서 스와이프 업을 하면 목록이 움직였습니다. 같은 채널과 탭에서 진행한 이후 통제 재확인에서는 재현되지 않았습니다: amount 0.6으로 연속 세 번 스크롤 다운할 때마다 보이는 제목이 전진했고, 바로 이어서 스와이프 업을 해도 전진했습니다. 따라서 재확인 3회 중 3회에서 스크롤 다운이 목록을 움직였습니다. 목록을 바꾸지 않으면서 성공을 보고하는 스크롤은 간헐적인 것으로 보고, 스와이프로 전환하기 전에 새 스냅샷으로 확인합니다.
- 이 빌드에서는 최소화된 플레이어가 채널 헤더 위, 채널 페이지 상단에 위치하며 아래쪽 행이 이에 의해 `occluded`로 표시될 수 있습니다. 최소화된 플레이어 근처의 행을 탭하기 전에 가림(occlusion) 표시를 확인합니다.

## 권한 게이트
- 좋아요, 싫어요, 구독, 채널 가입, 알림 켜기, 댓글 작성, 공유, 저장, 재생 또는 계정 설정 변경 전에 사용자에게 확인합니다.
- 읽기 전용 확인 중에는 `Subscribe`, `Join`, 좋아요, `Share`, `Save`, 자동재생 스위치를 탭하지 않습니다.
