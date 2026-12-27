import { Call } from "@/components/call/call";
import { level1 } from "@/levels/level-1";

export default function Home() {
  const { startsAt, ordersStoppedMinutesBefore } = level1;
  return <Call startsAt={startsAt} stoppedMinutesBefore={ordersStoppedMinutesBefore} />;
}
