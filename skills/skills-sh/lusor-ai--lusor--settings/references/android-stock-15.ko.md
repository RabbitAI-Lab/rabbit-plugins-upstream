# 순정 Android 15 및 Pixel 설정 탐색과 확인

영문 설정이 설치된 Pixel 7 에뮬레이터(`1080x2400`)의 Android 15(API 35, Settings 버전 15)에서 관찰했습니다. 다른 제조사 기기, Android 버전, 로캘에서는 다를 수 있습니다.

## 설정 홈 화면으로 되돌리기
- `com.android.settings`를 열면 루트 목록으로 초기화되지 않고 마지막으로 열려 있던 하위 페이지(예: App info, Display & touch)가 그대로 이어집니다.
- 최상위 카테고리를 찾아 스크롤하기 전에 스냅샷에서 `Search settings`(또는 제목 대소문자 표기의 AOSP 빌드에서는 `Search Settings`)를 확인합니다. 둘 다 보이지 않으면 검색 바가 나타날 때까지 Back을 누릅니다.
- All apps를 필터링한 뒤 App info에서 나오려면 최대 Back을 다섯 번 눌러야 할 수 있습니다(App info, 필터된 All apps, 소프트 키보드, 접힌 검색창, Apps, 그다음 설정 홈). 고정된 횟수를 가정하지 말고 Back을 누를 때마다 화면을 확인합니다.

## 값 읽기와 대화형 전용 출력의 사각지대 피하기
- 대화형 전용 스냅샷은 `Brightness level`, `Screen timeout`, `Dark theme`, `Navigation mode` 같은 행 제목만 나열하고 현재 값과 부제목은 생략합니다.
- 값을 보고하거나 토글 변경을 확인하거나 하위 페이지를 살펴볼 때는 항상 전체 스냅샷이나 화면 읽기를 사용합니다.
- 작업에서 Google 계정을 명시적으로 묻지 않는 한 오른쪽 위 `Profile picture, double tap to open Google Account` 버튼은 무시합니다.

## 순정 Android 15의 최상위 행 라벨
- 순정 Android 15에서 `Display`의 라벨은 `Display & touch`입니다.
- `Display & touch`와 `System` 사이에 `Wallpaper & style`, `Location`, `Safety & emergency`, `Passwords, passkeys & accounts`, `Digital Wellbeing & parental controls`, `Google` 등 추가 루트 행이 나타납니다.
- 기기 정보 행은 실제 기기에서는 `About phone`, Android 에뮬레이터에서는 `About emulated device`, 태블릿에서는 `About tablet`입니다. `About phone`이라고 가정하지 말고 화면에 보이는 하단 행을 읽습니다.
- 루트 행 제목이 고정된 `Search settings` 바 아래로 일부 스크롤되면 행이 부제목을 접근성 라벨로 노출할 수 있습니다(예: `Security & privacy`에 대해 `App security, device lock, permissions`). 조금 위로 스크롤하거나 참조로 일치시킵니다.

## 설정 검색 (`com.google.android.settings.intelligence`)
- `Search settings`를 탭하면 포그라운드 패키지가 `com.android.settings`에서 `com.google.android.settings.intelligence`로 바뀝니다.
- 입력 중 실시간 결과 업데이트는 빠른 텍스트 주입 중에 입력이 성공을 보고해도 뒤쪽 문자를 떨어뜨릴 수 있으며(예: `screen timeout`이 `scr`로 잘림), Enter로 제출하면 결과를 여는 대신 첫 번째 결과로 포커스가 옮겨갈 수 있습니다.
- 검색 입력에 입력한 뒤에는 항상 스냅샷을 찍어 입력 필드에 예상한 검색어가 들어 있는지 확인한 다음 결과 목록을 신뢰합니다. 문자가 빠졌으면 `Clear text`를 탭하고 더 짧은 고유 접두사를 다시 입력하거나 카테고리 목록으로 직접 이동합니다.
- `Screen timeout` 같은 검색 결과를 열면 선택기가 아니라 상위 페이지(`Display & touch`)에 도착합니다.
- 검색으로 연 페이지에서 Back을 누르면 이전 검색어가 그대로 남은 `com.google.android.settings.intelligence`로 돌아갑니다. 설정 홈 화면으로 돌아가려면 Back을 한 번 더 누릅니다.

## Apps와 App info
- `Apps`에서 전체 목록 버튼에는 동적 앱 개수가 포함됩니다(예: `See all 25 apps`). 정확히 `See all apps`로 일치시키지 말고 스냅샷 참조나 부분 문자열(`See all`)로 일치시킵니다.
- `All apps`의 도구 모음 검색 버튼은 콘텐츠 설명 `Search`로 노출되며(텍스트가 아니고 `Search apps`도 아님), `Navigate up`, `Search`, `More options` 옆에 이름 없는 자식 `button` 노드가 짝을 이룹니다. 콘텐츠 설명이나 스냅샷 참조로 탭하고, 입력 전에 `input` 노드가 `[focused]`인지 확인한 다음, 검색 입력에 앱 이름과 똑같은 텍스트가 들어 있으므로 스냅샷 참조로 일치하는 앱 행을 탭합니다.
- Android 15 App info에는 `Open`, `Archive`, `Disable`, `Force stop`과 `Notifications`, `Permissions`, `Storage & cache`, `Mobile data usage`, `Screen time`, `App battery usage`가 있습니다.
- 읽기 전용 확인에서는 `Archive`, `Disable`, `Force stop`, `Clear storage`, `Clear cache`를 탭하지 말고 `App info`와 `Storage & cache` 안의 요약 줄(`App size`, `User data`, `Cache`, `Total`)을 읽습니다. 이런 파괴적인 작업을 하기 전에는 멈추고 사용자에게 묻습니다.

## 분할 행, 이름 없는 스위치, 라디오 선택기
- `Display & touch`에서 `Dark theme`는 분할 행입니다. `view "Dark theme"`를 탭하면 Dark theme 하위 페이지(`Schedule` 표시)가 열리고, 별개의 `switch "Dark theme"`는 테마를 즉시 토글합니다. 의도한 컨트롤의 스냅샷 참조를 정확히 사용합니다.
- `Dark theme` 하위 페이지에서 기본 스위치는 리소스 ID `android:id/switch_widget`만 노출하고, 형제 텍스트 노드로 `Use Dark theme`가 있습니다. 설명 텍스트가 아니라 그 위젯에서 스위치 상태를 확인합니다.
- `Screen timeout`에서 각 옵션 행은 이름 없는 `radio`(`android:id/checkbox`)와 그 뒤의 시간 라벨(`15 seconds`부터 `30 minutes`까지)로 구성됩니다. 체크 상태는 같은 행 컨테이너에 있는 라벨과 짝지어 일치시킵니다. 제한 시간이 `Not set`(에뮬레이터에서 흔함)이면 선택된 라디오 버튼이 없습니다.

## Network & internet의 비동기 로딩
- `Network & internet`을 열고 `Internet`으로 들어가면 Android가 네트워크를 스캔하는 동안 잠시 도구 모음에 `Fix connectivity`만 보이고 `Loading...`이 표시됩니다. `Loading...`이 사라지고 `Wi-Fi` 스위치(`com.android.settings:id/switchWidget`)가 나타날 때까지 기다렸다가 스냅샷을 새로 고칩니다.
- 사용자가 네트워크 연결 재설정을 명시적으로 요청하지 않는 한 `Fix connectivity`를 탭하지 않습니다.
- 로딩이 끝나면 이동통신사 행과 연결된 Wi-Fi 행 모두 동일한 `Settings` 톱니바퀴 버튼(`image "Settings"`)을 노출합니다. 단독 `Settings` 텍스트로 탭하지 말고 대상 행과 짝지은 스냅샷 참조로 탭합니다.
- 연결된 Wi-Fi 상태(네트워크 이름, 연결 상태, 신호 세기)는 행의 접근성 설명에 노출됩니다.

## About device와 개인정보 가리기
- `Android version`은 `About phone`/`About emulated device`의 첫 화면 아래에 있습니다. 탭하기 전에 한 번 아래로 스크롤합니다. `Android security update`, `Google Play system update`, `Kernel version`, `Build number`는 `Android version` 하위 페이지 안에 있습니다.
- 사용자가 개발자 옵션 활성화를 요청하지 않는 한 `Build number`를 반복해서 탭하지 않습니다.
- `About`을 열면 접근성 트리에 민감한 기기 식별자가 노출됩니다(`Phone number`, `IMEI`, `IP address`, `Wi-Fi MAC address`, `Device Wi-Fi MAC address`, `Bluetooth address`). 또한 `Wi‑Fi` 라벨에는 비분리 하이픈(U+2011)이 들어갈 수 있습니다. 사용자가 명시적으로 요청하지 않는 한 로그, 스크린샷, 답변에서 모든 개인정보와 기기 식별자를 가립니다.

## 안전 및 권한 게이트
- `Airplane mode`, `Wi-Fi`, `Dark theme`, `Data Saver`, `Private DNS`, 앱 권한, 알림 스위치를 토글하기 전에, 또는 `Fix connectivity`, `Archive`, `Disable`, `Force stop`, `Clear storage`, `Clear cache`, `Forget`, 모든 Reset 옵션을 탭하기 전에 멈추고 사용자에게 묻습니다.

## 실제 AOSP Android 15 기기 참고 사항
AOSP 스타일 Android 15 설정 빌드를 실행하는 Samsung SM-S9310에서 읽기 전용으로 검증했습니다(Samsung One UI Android 16 디스플레이 참고 자료인 [samsung-display.ko.md](samsung-display.ko.md)와는 다릅니다). 전체 스냅샷이 행 값과 요약(`Brightness level`, `Screen timeout`, `Dark theme`)을 노출하고, `Dark theme`는 별도의 `com.android.settings:id/switchWidget` 토글이 있는 분할 행이며, `Apps`는 동적 `See all N apps` 버튼(예: `See all 43 apps`)을 사용하고, `All apps`는 도구 모음 `Search`와 `Navigate up`을 콘텐츠 설명으로 노출하며, `Security & privacy`는 `App security, device lock, permissions` 요약을 표시하고, 요약의 `Wi‑Fi` 라벨은 비분리 하이픈(U+2011)을 사용합니다.

해당 SM-S9310 AOSP 스타일 Android 15 빌드에서 관찰한 빌드 라벨 차이:
- 검색창 텍스트는 `Search settings`가 아니라 제목 대소문자 형식인 `Search Settings`(`com.android.settings:id/search_bar_title`)입니다. 설정 루트 화면을 확인할 때 두 라벨을 모두 확인합니다.
- 최상위 행은 `Display & touch`와 `Wallpaper & style`이 아니라 `Display`와 `Wallpaper`로 읽히고, `About phone`이 맨 아래가 아니라 `Security & privacy`, `Location`, `Passwords, passkeys & accounts`, `Accessibility` 위에 나타납니다.
