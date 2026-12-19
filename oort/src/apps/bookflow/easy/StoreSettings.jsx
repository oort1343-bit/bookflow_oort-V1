import { Closures, Holidays, Treatments, Hours, Info, Preset } from "../StoreSettings.jsx";
import { Card, ui } from "./ui.jsx";

// ③ 매장 설정 (쉬운 모드): 들어갈 필요 없이 한 화면에 전부 펼쳐져 있어요.
// 안에 들어가는 설정 조각은 오르트 모드와 같은 것을 써요 (../StoreSettings.jsx).

export default function StoreSettings({ store, say }) {
  const hoursKey = JSON.stringify([store.business_hours, store.lunch_start, store.lunch_end, store.capacity]);
  return (
    <div style={ui.page}>
      <h1 style={ui.h1}>매장 설정</h1>
      <div style={ui.grid2}>
        <Card icon="calendar" title="임시 휴무 · 예약 마감" desc="갑자기 쉬는 날, 스위치를 켜면 그날 손님 예약을 바로 막아요.">
          <Closures store={store} say={say} />
        </Card>
        <Card icon="clock" title="영업시간 · 점심시간 · 베드 수" desc="여는 요일을 누르고 시간을 정해요. 바꾼 뒤 [영업시간 저장]을 눌러야 적용돼요.">
          <Hours key={hoursKey} store={store} say={say} />
        </Card>
      </div>
      <div style={ui.grid2}>
        <Card icon="check" title="시술·가격표" desc="시술을 누르면 고치거나 지울 수 있어요. 손님 예약창과 AI 상담에 바로 반영돼요.">
          <Treatments store={store} say={say} />
        </Card>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card icon="sparkle" title="공휴일 진료" desc="설날·추석 같은 공휴일에 진료하시면 켜 주세요.">
            <Holidays store={store} say={say} />
          </Card>
          <Card icon="store" title="매장 정보" desc="전화번호·주소·주차 안내를 적어 두면 AI 상담이 손님에게 알려 줘요.">
            <Info key={store.id} store={store} say={say} />
          </Card>
        </div>
      </div>
      <Card icon="grid" title="1분 자동 세팅" desc="업종만 고르면 대표 시술 10종과 가격이 한 번에 채워져요. 처음 시작할 때 쓰면 편해요.">
        <Preset store={store} say={say} />
      </Card>
    </div>
  );
}
