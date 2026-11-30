import { permanentRedirect } from "next/navigation";

/** The endorsement ranking lives in the directory ("Most endorsed"); this keeps old links working. */
export default function Leaderboard() {
  permanentRedirect("/directory?filter=endorsed");
}
