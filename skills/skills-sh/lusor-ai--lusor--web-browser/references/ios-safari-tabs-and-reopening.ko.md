# iPhone의 Safari: URL 열기, 탭 유지, 닫은 탭 다시 열기

iPhone에서 작업이 주소를 열거나, 이전에 열어 둔 페이지로 돌아가야 하거나, Safari의 닫은 탭 또는 다운로드를 언급할 때 이 문서를 사용합니다. iOS 26.5(영국 영어, iPhone 17 Pro 시뮬레이터)의 Safari에서 iCloud 로그아웃 상태로 테스트했습니다. [android-saved-pages-and-downloads.ko.md](android-saved-pages-and-downloads.ko.md)의 Chrome 규칙은 여기에 적용되지 않습니다. 대부분이 여기서는 반대입니다.

## 주소를 열면 항상 탭이 생기는 것은 아닙니다
이미 열려 있지 않은 URL을 열면 Android와 마찬가지로 탭이 추가됩니다. 다른 탭에 이미 열려 있는 URL을 열면 그렇지 않습니다. Safari가 해당 탭으로 전환하며 탭 개수는 바뀌지 않습니다. example.com이 한 탭에, example.org가 다른 탭에 있는 상태에서 example.com 탭에서 example.org를 열면 탭은 두 개로 유지되고 각 탭은 각자의 주소에 그대로 있으며 선택만 이동합니다.

따라서 에이전트는 아무것도 잃지 않고 현재 위치를 잃을 수 있습니다. 주의해서 볼 것은 탭 개수가 아닙니다. URL을 연 뒤 "Address" 필드를 읽고, 작업에 이전 페이지가 필요하면 아직 그 페이지에 있다고 가정하지 말고 탭 개요에서 해당 탭을 엽니다.

## 뒤로가기로 탭이 닫히지 않습니다
탭의 첫 페이지에서는 하단 바의 "Back" 버튼에 `disabled`가 붙어 있습니다. 그래도 탭하면 `ok`를 반환하고 아무 일도 하지 않습니다. 탭은 그대로 남고 Safari를 벗어나지도 않습니다. 이는 해당 페이지에서 뒤로가기를 누르면 탭이 닫히고 앱을 떠나는 Android Chrome과 반대입니다. 버튼을 피하기보다 `disabled` 표시를 읽습니다.

## 탭과 닫은 탭에는 제목만 이름으로 붙습니다
탭 개요에서 각 카드에는 페이지 제목만 이름으로 붙고 그 밖의 것은 없으므로 서로 다른 사이트의 두 탭이 동일한 이름일 수 있습니다. example.com과 example.org는 둘 다 "Example Domain"입니다. 닫은 목록도 마찬가지입니다. 둘을 구분하려면 하나를 열고 "Address" 필드를 읽습니다. 그룹 버튼은 "N Tabs, Tab Group"으로 읽히며 탭이 하나이면 단수입니다.

## 닫은 탭 다시 열기
"Recently Closed Tabs"는 메뉴 항목이 아니라 새 탭의 "Start Page" 아래쪽에 있는 섹션입니다. 새 탭을 열고 맨 아래로 스크롤하면 닫은 탭들이 페이지 제목으로 이름이 붙은 셀로 나타납니다.

주의할 점이 두 가지 있습니다. 화면에 보이는 행만 트리에 있고 이 섹션은 접힌 화면 아래에 있으므로, 스크롤하기 전에 찍은 스냅샷은 제목만 있고 그 아래에 행이 없어 비어 있는 목록처럼 읽힙니다. 먼저 스크롤합니다. 그리고 제목 옆에 있는 컨트롤은 "Clear All" 하나뿐이며 이 목록을 비웁니다. 이곳에 닿으면 가장 먼저 보이는 것이므로 항목을 찾는 동안 이 버튼을 탭하지 않습니다.

새 탭은 "Start Page"가 스크롤되기까지 잠시 시간이 걸리기도 합니다. 아직 자리를 잡는 동안 보낸 스크롤 호출은 `ok`를 반환하면서 아무것도 움직이지 않아 스크롤되지 않는 페이지처럼 보입니다. 스냅샷을 찍어 세로 스크롤 막대의 값을 확인하고, 페이지가 막혔다고 결론 내리지 말고 다시 스크롤합니다.

## 메뉴 안에 다운로드 목록이 없습니다
"More" 메뉴에는 "Share", "Add to Bookmarks", "Add Bookmark to…", "New Tab", "New Private Tab", "Bookmarks", "All Tabs"가 있습니다("Add Bookmark to…"는 U+2026 말줄임표 문자 하나를 사용하므로 필요할 때는 스냅샷 ref로 탭합니다). "Downloads" 항목은 없으므로 "Download" 동작과 "Downloads" 목록을 짝짓는 Chrome 방식은 여기에 존재하지 않으며, 이전 다운로드를 열라는 작업은 이 메뉴에서 처리할 수 없습니다. 저장한 파일은 대신 Files 앱에 있습니다. 이 가이드는 실제 다운로드를 실행해 보지 않았으므로 그 메뉴 항목이 없다는 점 외의 내용은 확인되지 않은 것으로 봅니다.

## iOS 27.3 차이점
iOS 27.3(iPhone 16)의 Safari에서 로그아웃 상태로 검증했습니다. 이미 열려 있는 URL을 열면 탭 개수를 늘리지 않고 기존 탭으로 전환되고, 탭의 첫 페이지에서 "Back"에는 `disabled`가 붙으며 탭해도 아무 일도 하지 않습니다. 탭 카드와 닫은 탭 행에는 페이지 제목만 이름으로 붙고, 그룹 버튼은 "N Tabs, Tab Group" 또는 하나일 때 "1 Tab, Tab Group"으로 읽히며, "Recently Closed Tabs"는 새 탭의 "Start Page"에 "Clear All"과 함께 제목 옆에 있습니다. 그리고 메뉴에는 여전히 "Downloads"가 없습니다.

iOS 27.3 레이아웃 차이점 두 가지:
- 닫은 탭이 하나인 짧은 "Start Page"에서는 "Recently Closed Tabs", "Clear All", 첫 번째 닫은 탭 항목이 스크롤하기 전에도 이미 아래쪽 가까이에 보일 수 있고, "Edit"은 접힌 화면 아래에 있습니다. 즐겨찾기나 닫은 탭이 더 많아 항목이 접힌 화면 아래로 밀리면 스크롤합니다.
- "Page Menu"가 "More" 메뉴를 대신하며 "Show Reader", "Translate to English", "Share", "Add to Bookmarks", "Add Bookmark to…"(U+2026 말줄임표 하나; 스냅샷 ref로 탭), "Find on Page", "Page Zoom", "Hide Distracting Items", "Tab Actions", "Privacy & Security"를 담습니다. "New Tab", "New Private Tab", "Bookmarks", "All Tabs"는 "Page Menu"가 아니라 "Tabs"와 시작 페이지 바 뒤에 있습니다.
