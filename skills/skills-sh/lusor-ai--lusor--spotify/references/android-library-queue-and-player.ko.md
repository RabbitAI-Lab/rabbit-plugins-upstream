# Android Spotify 라이브러리, 대기열, 플레이어, 플레이리스트 및 크레딧

실제 Android 16 휴대폰에서 Spotify 9.2.10으로 로그인 상태, 무료 요금제로 보이는 환경(Premium 탭과 광고 표시)에서 확인했습니다. 컨트롤은 위치가 아니라 라벨로 선택합니다. 다른 버전과 요금제에서는 다를 수 있습니다.

## 화면 읽기

- `phone snapshot -i`는 컨트롤을 찾는 데 좋지만 텍스트는 빠집니다. 검색 결과와 대기열의 아티스트 이름, 에피소드 날짜, 선택된 속도, 슬립 타이머의 남은 시간, 곡 크레딧 대부분이 누락되었습니다.
- 그 텍스트가 필요하면 일반 `phone snapshot`을 사용합니다. 검색 결과에서는 같은 제목의 다른 버전을 구분하는 "Song • Artist" 같은 줄이 추가됩니다.
- 라이브러리 행에 제목 대신 ID가 표시되면 `phone screenshot`을 사용합니다. 그 ID는 제목이 비어 있는 플레이리스트의 소유자 줄이었습니다.
- 많은 라벨이 설명(description)으로만 매칭됩니다. 텍스트로 탭했을 때 `not_found`가 반환되고 `desc`를 언급하면 같은 라벨로 설명을 지정해 탭합니다.
- 라벨이 여러 요소와 일치하면(`ambiguous_match`) 새 스냅샷의 ref를 사용합니다.
- `stale_ref` 이후에는 새 스냅샷을 찍어 새 ref를 쓰거나 라벨로 탭합니다. 메뉴가 열린 직후, 재생이 시작된 직후, 페이지가 로드된 직후에 흔했습니다.
- `phone scroll up`은 목록이 멈춰 있어도 ok를 보고할 수 있습니다. 전후의 첫 행을 비교합니다. 페이지를 나갔다가 다시 열면 맨 위로 돌아왔습니다.
- 키보드가 미니 플레이어와 탭을 가립니다. "Cancel"로 검색을 나가면 다시 보입니다.
- 동작을 하나 보내고 확인한 뒤 다음 동작을 보냅니다. 앞 동작이 실패하면 대기열에 쌓인 탭이 잘못 적용됩니다.

## 검색

1. Search 탭을 탭하고 "What do you want to listen to?"를 탭한 뒤 검색어를 입력합니다. Enter를 누르지 않아도 곡 결과가 나타났습니다.
2. 두 번째 검색 전에 "Clear search query"를 탭하고 입력란이 비었는지 확인합니다. 그렇지 않으면 새 텍스트가 이전 텍스트에 붙습니다.
3. 다음 스냅샷에서 입력된 텍스트를 확인합니다. 한 번은 검색어에 글자가 하나 더 붙었습니다.

플레이어의 "Add ... to My Library", "Add to Liked Songs", "Follow", "Add item"은 모두 무언가를 저장합니다. 요청받지 않았다면 그대로 둡니다.

## 라이브러리 필터 및 정렬

1. Your Library를 열고 목록 위의 정렬 라벨을 기록합니다. 예: "Recents". 이 값이 되돌릴 때 사용할 값입니다.
2. "Playlists, show only playlists."를 탭합니다. 스냅샷에 `checked`로 표시되면 켜진 상태입니다.
3. 정렬 라벨을 탭한 뒤 "Alphabetical", "Recently added", "Creator", "Custom order" 중에서 선택합니다.
4. 목록 위 라벨이 바뀐 것을 확인한 뒤 행을 읽습니다. Liked Songs는 Recents와 Alphabetical 모두에서 첫 번째에 남았으므로 순서를 보고할 때 이를 함께 알립니다.
5. 되돌리려면 정렬 라벨을 탭하고 원래 값을 선택합니다. 열린 메뉴에서는 현재 옵션이 이름 없이 `checked`로만 표시됩니다.
6. "Clear filter selection"을 탭해 필터를 해제하고 정렬 라벨을 다시 확인합니다.

## 대기열

1. 먼저 미니 플레이어를 확인합니다. "Advertisement"가 표시되면 광고가 끝날 때까지 추가한 곡이 대기열에 보이지 않을 수 있습니다. 광고 두 개를 지나가는 데 약 1분이 걸렸습니다. 소리가 나므로 작업이 재생을 요청하지 않았다면 먼저 사용자에게 묻습니다.
2. 검색 결과에서 맞는 버전의 "More options for song ..."을 탭한 뒤 "Add to Queue"를 탭합니다. 잠시 "Added to Queue" 안내가 표시됩니다.
3. 곡 메뉴나 전체 플레이어의 "Go to Queue"로 대기열을 엽니다.
4. 일반 `phone snapshot`으로 읽습니다. 추가한 곡은 "Queued"로 표시되어 앞에 옵니다. 그 표시가 없는 곡은 제목이 같더라도 현재 플레이리스트나 라디오에서 온 곡입니다.
5. 위로 스크롤해 맨 위에 닿지 않으면 대기열을 닫았다가 다시 엽니다. 맨 위에서 다시 열립니다.

대기열에서 곡 하나 제거: 이 버전에서는 방법을 찾지 못했습니다. 행에 메뉴가 없고 편집이나 선택 컨트롤도 없습니다. 시도한 모든 제스처가 다른 동작을 했으므로 실험하지 않습니다:
- 왼쪽 스와이프 또는 길게 누르기는 곡을 즉시 재생합니다. 그 위에 있던 대기 곡들은 사라집니다.
- 오른쪽 스와이프는 같은 곡을 다시 추가합니다.
- "Reorder track" 손잡이를 옆으로 드래그해도 아무 일도 일어나지 않습니다.

작업이 제거를 요청하면 제거 컨트롤을 한 번만 찾아봅니다. 없으면 대기열을 건드리지 않고 어떤 곡들이 아직 대기 중인지, 제거를 하지 않았다는 사실을 사용자에게 알립니다.

## 팟캐스트 속도 및 슬립 타이머

1. 쇼를 검색하고 검색 추천이 아니라 그 행을 탭합니다. 목록에 "All episodes • Newest"가 표시되는지 확인합니다.
2. 첫 번째 행이 가장 최신 에피소드입니다. 목록이 로드될 때까지 기다렸다가 스크롤 전에 스냅샷을 한 번 더 찍습니다. 그러면 Play 버튼이 스크롤 없이 보였고, 한 번 스크롤하면 가려집니다. 지나쳤으면 "Back to the top"이 표시될 때 탭하거나, 페이지를 나갔다가 쇼를 다시 엽니다.
3. 그 에피소드의 "Play ..."를 탭한 뒤 "Currently playing track"을 탭해 플레이어를 엽니다.
4. "Playback speed"를 탭한 뒤 원하는 속도의 ref를 탭합니다. 시트는 열린 채로 남고 일반 `phone snapshot`에 선택된 속도가 표시됩니다(예: "1.5×"). 뒤로를 누릅니다. 그러면 플레이어 라벨이 예를 들어 "Playback speed, 1.5x"로 표시됩니다.
5. "Sleep timer"를 탭한 뒤 길이(예: "15 minutes")를 탭합니다. 메뉴가 닫힙니다. "Sleep timer"를 다시 열고 일반 `phone snapshot`을 사용합니다. 제목에 남은 시간이 표시되고(예: "Sleep timer - 15 min left"), "Turn off timer"가 나열됩니다.
6. 되돌리려면 "Turn off timer"를 탭합니다. 그런 다음 "Playback speed, 1.5x"와 "1"을 탭하고 뒤로를 누릅니다. 라벨이 "Playback speed"로 돌아옵니다.
7. "Pause"를 탭합니다. 버튼이 "Play"로 바뀝니다. "Sleep timer"를 한 번 더 열고 "Turn off timer"가 사라졌는지 확인합니다.

## 플레이리스트

작업이 요청한 경우에만 플레이리스트를 만들거나 변경합니다.

1. Create 탭을 탭한 뒤 "Playlist"를 탭합니다. 이름 입력란에 포커스가 가고 입력하면 제안된 이름이 대체됩니다. 이름을 확인한 뒤 "Create"를 탭합니다.
2. 플레이리스트 페이지에서 "Add to this playlist"를 탭한 뒤 "What would you like to add?"를 탭하고 곡과 아티스트를 입력합니다.
3. 오래되었거나 최근 항목이 보이면 다시 확인합니다. 결과가 천천히 로드됩니다. 스크린샷으로 맞는 아티스트를 선택한 뒤 그 행의 "Add ... to playlist"를 탭합니다.
4. 앱이 명확한 확인 없이 추천 페이지로 돌아갑니다. 거기에서 다음 곡을 추가하거나 "Back"을 탭해 플레이리스트 페이지를 확인합니다.
5. 곡을 제거하려면 그 행의 "Open context menu for ..."를 탭한 뒤 "Remove from this playlist"를 탭합니다.
6. 곡을 다시 읽습니다. "Recommended Songs" 아래 행들은 플레이리스트에 없는 곡입니다.
7. 사용자에게 먼저 묻고 명확한 동의를 받지 않고는 플레이리스트를 삭제하지 않습니다. 새 플레이리스트는 기본값이 공개였습니다. 메뉴에 "Public playlist"가 표시되었습니다. 이를 알리고 요청받지 않았다면 바꾸지 않습니다.

## 곡 크레딧

1. 곡을 검색하고 맞는 버전을 고른 뒤 "More options for song ..."을 탭합니다.
2. 메뉴에서 아래로 한 번 스크롤하고 "View song credits"를 탭합니다.
3. 일반 `phone snapshot`으로 페이지를 읽습니다. 작사·작곡가는 "Composition and lyrics" 아래에 있으며 "Production & Engineering", "Performers"와 분리되어 있습니다.
4. "Close"를 탭합니다. "Follow"는 탭하지 않습니다.

## 보고 전 확인

- 요청된 변경마다 화면에서 확인합니다. ok를 보고한 탭은 증거가 아닙니다.
- 정렬, 필터, 속도, 타이머, 재생 상태가 작업 요청대로 돌아왔는지 확인합니다.
- 확인하지 못한 것은 말하고, 대기 중인 곡이나 새 플레이리스트처럼 남겨진 항목을 나열합니다.

## Android 15 (Spotify 9.2.6) 참고

실제 Android 15 휴대폰(Spotify 9.2.6)에서 로그인 상태로 검증했습니다. 하단 다섯 탭 바("Home", "Search", "Your Library", "Premium", "Create"), Your Library의 "Recents" 정렬 컨트롤과 "<Type>, show only <type>." 필터 칩, Search("What do you want to listen to?", Enter 없이 즉시 표시되는 "Song • Artist" 결과, "Cancel", "Clear search query"), 설명으로만 매칭되는 곡 메뉴 행("Add to Liked Songs", "Add to playlist", "Add to Queue", "Go to Queue", "View song credits"), 전체 플레이어를 여는 "Currently playing track", 대기열의 "Reorder track" 손잡이가 모두 일치했습니다.

Spotify 9.2.6에서 관찰된 두 가지 차이:
- Queue 시트 상단 오른쪽에 "Close"와 "Reorder track" 손잡이와 함께 "Edit" 버튼이 표시됩니다. 대기열 구성에 제거 컨트롤이 없다고 결론 내리기 전에 "Edit"가 있는지 확인합니다.
- 곡 크레딧 페이지에서 작사·작곡가 제목이 "Composition and lyrics" 대신 "Composition & Lyrics"로 표시되며, "Production & Engineering", "Artist", "Follow", "Close"가 함께 있습니다.
