import { pool } from "../server/db";
import { releaseExpiredOrders } from "../server/shop";

releaseExpiredOrders().then(console.log).finally(() => pool.end());
