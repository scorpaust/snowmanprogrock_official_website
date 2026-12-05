import type { Config } from "@netlify/functions";
import { releaseExpiredOrders } from "../../server/shop";

// Devolve o stock de compras que ficaram por pagar.
export default async () => {
  console.log("release-orders", await releaseExpiredOrders());
};

export const config: Config = { schedule: "*/15 * * * *" };
