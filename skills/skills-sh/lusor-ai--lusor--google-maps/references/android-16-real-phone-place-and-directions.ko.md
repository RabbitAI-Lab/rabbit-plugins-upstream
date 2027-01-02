# Google Maps Android 16 실제 휴대폰 장소 및 길찾기: 복원된 화면, 탭이 없는 장소 시트, 모호한 Directions

실제 Infinix NOTE 50S 5G(Infinix X6870), Android 16, Google Maps 26.50.01.1037654286, phone-cli 0.7.10, USB adb 환경에서 전역 설치된 `phone` 바이너리와 웜 로컬 데몬으로 확인했습니다. 이 Windows 호스트에서는 데몬을 사용해도 CLI 호출마다 약 2.4초에서 4.6초가 걸렸습니다.

## 실행 시 이전 화면이 복원될 수 있음
- `phone open com.google.android.apps.maps`는 항상 Explore에서 시작하지 않습니다. 이전에 Maps를 길찾기 미리보기나 장소 카드에 둔 상태였다면 다시 열 때 그 화면이 복원되었습니다. 복원된 길찾기 미리보기에는 경로 필드, 이동 수단 탭, 경로 카드와 `Start`, `Ask Maps`, `Add stops`, `Share`, `Close`가 표시되었습니다.
- 앱을 연 직후 `phone snapshot -i`를 찍어 어떤 화면이 표시되는지 확인한 다음 `Search here`를 탭합니다.
- Explore로 돌아가려면 `--index 0`으로 설명 `Close`를 탭합니다. 복원된 길찾기 미리보기에서 이렇게 하면 장소 시트로 돌아갔고, `Close`를 `--index 0`으로 한 번 더 탭하면 빈 `Search here` 입력이 있는 Explore로 돌아갔습니다. 미리보기를 벗어나려고 `Start`를 탭하지 않습니다.

## 검색
- Explore에서 텍스트 `Search here`를 탭한 뒤 `--submit`으로 장소 이름을 입력합니다. 명확히 일치하는 곳이 하나뿐인 랜드마크 이름은 결과 목록 없이 장소 카드를 바로 열었습니다.
- 장소 카드에는 이름, 현지 언어 이름, 주소와 버튼 `Directions to <place>`, `Start`, `Ask`, `Share <place>`, `Save <place> to lists`가 표시되며, 상단에는 `Save`, `Share`, `Close`가 있습니다.
- 제목으로 장소를 확인합니다. 대화형 스냅샷에서는 장소 카드의 제목이 빠질 수 있지만 전체 `phone snapshot`에는 텍스트 노드로 나열됩니다.

## Overview, Reviews, Photos 탭이 없는 장소 시트
- `phone swipe up` 한 번으로 장소 시트가 펼쳐졌고, `phone swipe up` 한 번 더로 상세 내용이 설명, 주변 섹션과 `Address: <address>`가 있는 About 섹션까지 스크롤되었습니다.
- 이 Maps 버전에서는 접근성 트리에도 화면에도 Overview, Reviews, Photos 탭이 나타나지 않았습니다. 상세 내용은 섹션이 이어지는 하나의 스크롤 페이지이며, 사진은 `Photo` 라벨이 붙은 노드로 표시됩니다. 탭이 없다면 탭을 찾는 대신 스크롤하며 섹션을 읽습니다.
- 펼친 시트는 하단에 작업 행 `Directions to <place>`, `Start`, `Ask`, `Share <place>`, `Save <place> to lists`를 유지합니다.

## 가려진 배경 노드와 중복 컨트롤
- 장소 시트를 펼치면 시트 뒤의 검색 상자, `Clear` 버튼, 카테고리 칩, `Photo` 노드가 `[occluded by eNNN]`으로 표시된 채 트리에 남아 있었습니다. 원하는 라벨과 일치하더라도 가려진 표시가 붙은 노드는 탭하지 않습니다.
- `Save`와 `Share`는 트리에 각각 두 번 나타납니다. 한 번은 시트 상단 헤더에, 한 번은 하단 작업 행에 있으며 하단의 것은 더 긴 설명 `Save <place> to lists`와 `Share <place>`를 가집니다. 따라서 텍스트 `Save`나 `Share`로 탭하면 여러 노드와 일치할 수 있습니다.
- 트리의 일부 버튼에는 라벨이 없습니다.

## 모호한 Directions 탭
- Directions 컨트롤은 설명이 `Directions to <place>`인 버튼이며, 그 안에 보이는 텍스트 `Directions`와 같은 설명을 가진 자식 뷰가 들어 있습니다. 해당 설명으로 탭하면 두 노드 모두와 일치할 수 있습니다.
- 기준 실행에서 `phone tap --desc "Directions to <place>"`는 `ambiguous_match`(2개 요소 일치)로 실패했습니다. `--index 0`을 추가하자 길찾기 미리보기가 열렸습니다.
- 시트가 펼쳐진 상태에서는 처음부터 `phone tap --desc "Directions to <place>" --index 0`을 사용하고, 그다음 새 `phone snapshot -i`를 찍어 길찾기 미리보기에 경로 필드, 이동 수단 탭, 경로 카드가 표시되는지 확인합니다.
- 길찾기 미리보기에는 `Start`, `Ask Maps`, `Add stops`, `Share`가 표시됩니다. 읽기 전용 길찾기 확인은 여기서 멈춥니다.

## 권한 게이트
- 작업이 턴 바이 턴 내비게이션을 요청하지 않았다면 장소 카드나 길찾기 미리보기에서 `Start`를 탭하지 않습니다.
- 읽기 전용 확인 중에는 `Save`, `Share`, `Edit`, `Add a missing place`, `Add your business to Maps for free`를 탭하지 않습니다.
