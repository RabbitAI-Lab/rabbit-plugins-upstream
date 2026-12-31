# YouTube Android 검색, 필터 및 채널 정렬

Android 13의 YouTube 21.51.370에서 확인한 안내입니다.

## 검색 열기 및 검색어 입력
- 오른쪽 상단의 "Search" 라벨이 붙은 돋보기 아이콘을 탭합니다.
- 검색어 입력 상자는 `com.google.android.youtube:id/search_edit_text`이며 보통 포커스된 상태로 열립니다.
- 동적 추천 검색어 목록에서는 하단 바 근처의 일시적인 뷰 때문에 턴 사이에 스냅샷 시퀀스 번호가 올라가 오래된 참조(stale ref)가 거부될 수 있습니다. 웜(warm) 로컬 데몬을 사용할 때는 현재 시퀀스 번호로 포커스된 입력 상자에 입력하거나 리소스 ID 선택자를 우선 사용합니다.
- 이전 선택자 호출이 실패한 뒤 콜드 호출에서 포커스된 요소가 없다고 보고되면, 새 스냅샷을 확인해 검색어가 실제로 제출됐는지 점검합니다.
- 이미 검색 결과 페이지에 있을 때는 Back을 여러 번 누르지 말고 검색 상자 안의 "Clear"를 탭해 새 검색어를 입력합니다.

## 일반 검색 결과 선택
- 검색 결과 최상단에는 큰 Sponsored 카드(예: 상품 광고 또는 강의 광고)가 자주 배치되어 첫 일반 동영상과 공식 채널 카드를 아래로 밀어냅니다. 결과를 읽거나 탭하기 전에 Sponsored 카드를 지나치도록 스크롤합니다.
- 결과 카드의 접근성 설명은 제목, 재생 시간, 채널 이름, 조회수, 업로드 경과 시간, "play video"를 하나의 긴 문자열로 합쳐 놓습니다. 동영상 제목만 넘기는 정확 일치 검색은 실패하므로 현재 시퀀스 번호의 스냅샷 참조(ref)로 탭하거나 전체 설명 문자열을 전달합니다.

## Search filters 대화상자
1. 결과 페이지 툴바 오른쪽 상단의 "More options"를 탭합니다(Sponsored 카드에도 "More options" 메뉴 버튼이 있으면 첫 번째 항목을 선택합니다). "Search filters"와 "Help & feedback"이 있는 작은 팝업이 열립니다.
2. 팝업 스냅샷에 처음에 루트 뷰 하나만 보이면 잠시 기다린 뒤 "Search filters"를 탭합니다.
3. Search filters 대화상자에는 네 개의 드롭다운 스피너와 Features 칩 그리드가 있습니다.
   - Type (`com.google.android.youtube:id/spinner_0`): `All`, `Videos`, `Shorts`, `Channels`, `Playlists`, `Movies`. 단수 `Video`가 아니라 복수형 `Videos`입니다.
   - Duration (`com.google.android.youtube:id/spinner_1`): `Any`, `Under 3 minutes`, `3 - 20 minutes`, `Over 20 minutes`.
   - Upload date (`com.google.android.youtube:id/spinner_2`): `Anytime`, `Today`, `This week`, `This month`, `This year`.
   - Prioritize (`com.google.android.youtube:id/spinner_3`): `Relevance`, `Popularity`. YouTube는 정렬 기준을 `Prioritize`로 표시하며 조회수 기준 정렬은 `View count`가 아니라 `Popularity`입니다.
   - Features (`com.google.android.youtube:id/dialog_clouds`): `Live`, `4K`, `HD`, `Subtitles/CC`, `Creative Commons`, `360°`, `VR180`, `3D`, `HDR`, `Location`, `Purchased`. 각 칩은 텍스트 라벨 바로 앞에 이름 없는 버튼 형제 노드를 가집니다.
4. 스피너 드롭다운에서 항목을 선택하면 드롭다운이 자동으로 닫히고 Search filters 대화상자로 돌아갑니다. 항목을 고른 뒤 Back을 누르면 적용되지 않고 Search filters 대화상자 전체가 닫히므로 Back을 누르지 않습니다.
5. 팝업 메뉴와 대화상자는 스냅샷 헤더에 물리 화면 크기 대신 창 범위 크기를 보고합니다. 드롭다운 메뉴 안에서 텍스트 선택자가 유효한 영역이 없다고 보고하면 현재 시퀀스 번호의 스냅샷 참조(ref)로 항목을 탭합니다.
6. 설정을 마쳤으면 "Apply"를 탭하고, 변경 사항을 취소하려면 "Cancel"을 탭합니다.

## 채널 페이지 및 Videos 탭 정렬
- 채널 이름을 검색하고 상단 Sponsored 카드를 지나 스크롤한 뒤 개별 동영상이 아닌 공식 채널 카드를 탭해 채널 페이지를 엽니다.
- 구독자 수와 동영상 수는 접근성 트리에서 읽고, @handle이 이름 없는 뷰 노드로 렌더링될 수 있으므로 @handle이 필요하면 스크린샷을 찍습니다.
- 라벨로 "Videos" 탭을 탭합니다.
- Videos 탭의 정렬 칩은 `Latest`, `Popular`, `Oldest`입니다. 압축 스냅샷은 이 칩들의 선택 상태를 노출하지 않으므로 `Popular`를 탭한 뒤 최상단 동영상의 새 스냅샷으로 순서가 바뀌었는지 확인합니다.
- 최상단 동영상의 결합된 접근성 설명에서 제목, 재생 시간, 조회수, 업로드 경과 시간을 읽습니다.
