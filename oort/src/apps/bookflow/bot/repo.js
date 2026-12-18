// 🔌 상담 봇(v4 코드)이 데이터를 읽고 쓰는 연결 부분
// v4 웹사이트에서는 서버 DB 를 쓰지만, Oort 에서는 data/db.js 의 임시데이터를 써요.
import { botRepo, logOperatorCall } from "../data/db.js";

export const getRepository = () => botRepo;

// 운영자 웹훅 알림 (v4: Slack/Discord 로 보냄). Oort 에서는 보내지 않고 기록만 남겨서 개발자 화면에서 보여줘요.
export async function notifyOperator(kind, text, meta) {
  logOperatorCall({ kind, text, meta });
}
