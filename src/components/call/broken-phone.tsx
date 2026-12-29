import type { LevelId } from "@/game/shapes";

function PayFails() {
  return (
    <>
      <span className="shop-row"><span>Rice, 5 kg</span><span>₹600</span></span>
      <span className="shop-failed">Something went wrong</span>
      <span className="shop-pay">Pay ₹600</span>
    </>
  );
}

function NeverLoads() {
  return (
    <span className="shop-waiting">
      <span className="shop-spinner" />
      Loading
    </span>
  );
}

function PaidTwice() {
  return (
    <>
      {["2:31", "2:32"].map((time) => (
        <span key={time} className="shop-paid"><span>₹600 paid</span><span className="shop-time">{time}</span></span>
      ))}
      <span className="shop-row"><span>Your order</span><span>1 item</span></span>
    </>
  );
}

const SCREENS: Record<LevelId, () => React.JSX.Element> = { "level-1": PayFails, "level-2": NeverLoads, "level-3": PaidTwice };

export function BrokenPhone({ level }: { readonly level: LevelId }) {
  const Screen = SCREENS[level];
  return (
    <span aria-hidden className="phone">
      <span className="phone-screen">
        <span className="shop-name">Kadai</span>
        <Screen />
      </span>
    </span>
  );
}
