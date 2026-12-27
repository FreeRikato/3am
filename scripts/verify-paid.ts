import { heldOutOrders } from "../checks/orders/held-out";
import { orders } from "../checks/orders/orders";

console.log(`Not built yet: ${orders.length} orders and ${heldOutOrders.length} held-out orders are waiting for the brain.`);
console.log("Nothing was sent and no credits were spent.");
process.exitCode = 1;
