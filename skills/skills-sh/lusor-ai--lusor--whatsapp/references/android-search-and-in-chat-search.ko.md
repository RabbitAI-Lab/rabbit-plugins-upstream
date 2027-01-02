# WhatsApp Android: 채널 검색, 채팅 검색, 채팅 내 검색, Starred와 Privacy 값

실제 기기에서 확인함: RMX5032, Android 16, WhatsApp 2.26.49.97, phone-cli 0.7.10.

## 탭하기 전에 항상
- 새 스냅샷을 찍습니다. 첫 줄이 `app=com.whatsapp`인지 확인합니다. `com.android.systemui`라면 알림 창이 열린 상태입니다: 뒤로 가기를 누르고 그 내용을 읽거나 탭하지 않습니다.
- `phone tap`은 ok를 반환하고도 아무 일도 하지 않을 수 있습니다(More options에서 확인됨). 탭할 때마다 스냅샷을 찍어 화면이 바뀌었는지 확인하고, 바뀌지 않았으면 몇 초 기다렸다가 다시 탭합니다.
- 돌아갈 화면이 보일 때만 뒤로 가기를 누릅니다. Chats 탭에서 뒤로 가기를 누르면 WhatsApp이 종료됩니다.
- 헤드업 알림이 상단 바를 가리고 탭을 가로챌 수 있습니다.
- 하단 탭은 텍스트로 찾고(Chats, Updates), 상단 바 아이콘은 content description으로 찾습니다(`tap`에 desc 셀렉터 사용).

## Updates 채널 검색
1. Updates 탭을 탭한 다음 Search 버튼(트리에서 낮은 위치에 있음)을 탭합니다. 입력 필드에 포커스가 있는지 확인합니다.
2. 채널 이름을 입력합니다. 결과가 도착하는 대로 다시 불러오므로 ref가 오래될 수 있습니다: 탭하기 전에 스냅샷을 다시 찍습니다.
3. 비슷한 이름의 채널들이 "WhatsApp"이라는 이름을 공유합니다: Follow 버튼과 적은 팔로워 수가 표시됩니다. 공식 채널은 팔로워가 수억 명입니다. 이미 팔로우 중인 채널은 숫자와 Follow 버튼 없이 맨 위에 나열됩니다: 채널을 열어 제목 아래의 숫자를 확인합니다.
4. 채널은 첫 번째 안 읽은 업데이트에서 열립니다. 가장 최신 업데이트로 가려면 "Go to most recent message"를 탭합니다.
5. 가장 최신 업데이트가 마지막에 있습니다. 그 날짜는 바로 위에 있는 마지막 날짜 배지이며 Today나 Thursday처럼 상대적인 표기일 수 있습니다.

Follow와 Unmute notifications는 탭하기 전에 멈춥니다.

## 채팅 검색
1. Chats에서 검색 바(content description "Ask Meta AI or Search")를 탭합니다.
2. 채팅 이름을 입력하고 일치하는 결과 행을 탭합니다. 본인과의 채팅에는 "(You)"가 붙습니다.
3. 여기서 enter를 누르지 않습니다: 입력 필드에 Meta AI용 Ask 버튼이 있습니다.
4. 검색에서 연 채팅은 맨 아래에 있지 않을 수 있습니다: "Go to most recent message"(content description)를 탭합니다.
5. 채팅 안에서는 메시지 입력란이 이미 포커스된 상태입니다. 검색 필드가 표시되고 포커스될 때까지 `type`을 호출하지 않습니다.
6. 아래에서부터 마지막 세 메시지를 읽습니다. 날짜 배지가 그 위에 자리한 메시지 뒤에 나열될 수 있으므로 스크린샷에서 날짜를 확인합니다.

채팅방을 열면 읽음 확인이 전송됩니다. 작업에서 채팅을 지정하지 않았다면 어느 채팅을 열지 사용자에게 확인합니다.

## 채팅 내 검색
1. More options(content description)를 탭한 다음 Search(텍스트)를 탭합니다.
2. 단어를 입력한 다음 `press enter`를 실행합니다. 입력만 하는 동안에는 아무것도 검색되지 않습니다. 먼저 포커스된 필드가 검색 필드인지 확인합니다.
3. 첫 번째 결과가 가장 최신 일치 항목입니다. 두 번째로 가려면 "Earlier"(content description)를 한 번 탭하고, "Later"는 뒤로 돌아갑니다.
4. 일치 개수 카운터는 표시되지 않습니다. 현재 일치 항목에는 강조된 행이 있으며 스크린샷에서 확인할 수 있습니다. 카운터를 지어내지 않습니다.
5. Earlier와 Later가 비활성화되어 있으면 일치 항목이 없습니다. 그렇다고 보고합니다.
6. 뒤로 가기를 두 번 눌러 검색을 닫습니다.

## Starred
1. Chats에서 More options(content description)를 탭한 다음 Starred를 탭합니다.
2. 전체 개수는 표시되지 않습니다. 별표 표시된 각 메시지에는 날짜와 함께 "Message from (sender) to (recipient)" 헤더가 있습니다. `read`를 사용해 서로 다른 헤더를 세고, 새 헤더가 나타나지 않을 때까지 `swipe up`을 사용합니다.
3. 작업에서 내용을 요구하지 않았다면 개수나 비어 있는 상태만 보고합니다. 별표 표시된 메시지에는 사적인 내용이 있을 수 있습니다: 복사하지 않습니다.

Starred 안에서는 Forward, Play 또는 More options 메뉴를 탭하지 않습니다.

## Privacy 값
1. Chats에서 More options를 탭한 다음 Settings(content description), 그리고 "Privacy"로 시작하는 행을 탭합니다.
2. "Last seen and online" 행은 라벨에서 쉼표 뒤에 값을 담고 있습니다.
3. "Read receipts" 스위치는 스냅샷이나 JSON에서 체크 상태가 표시되지 않았습니다. 스크린샷을 찍어 스위치를 읽습니다: 회색에 손잡이가 왼쪽에 있으면 꺼진 상태입니다.

읽기 전용입니다. 어떤 행, 스위치, Start checkup도 탭하지 않습니다.
