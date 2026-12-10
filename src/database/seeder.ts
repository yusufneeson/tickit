import { pool } from "./pool.js";
import { insertCreators } from "./seeders/creator-seed.js";
import { insertCreatorUsers } from "./seeders/creator-user-seed.js";
import { insertEvents } from "./seeders/event-seed.js";
import { insertOrders } from "./seeders/order-seed.js";
import { insertTickets } from "./seeders/ticket-seed.js";
import { insertUsers } from "./seeders/user-seed.js";

async function runSeeders() {
  const client = await pool.connect();

  try {
    await client.query(`BEGIN`);
    const users = await insertUsers(client, 30);
    const creators = await insertCreators(client, 10);
    const creatorUsersCount = await insertCreatorUsers(
      client,
      creators,
      users,
      25,
    );
    const events = await insertEvents(client, creators, 15);
    const tickets = await insertTickets(client, events, 2, 4);
    const ordersCount = await insertOrders(client, tickets, users, 40);

    console.log("Seeding selesai:", {
      users: users.length,
      creators: creators.length,
      creator_users: creatorUsersCount,
      events: events.length,
      tickets: tickets.length,
      orders: ordersCount,
    });
    await client.query(`COMMIT`);
  } catch (err) {
    await client.query(`ROLLBACK`);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

runSeeders().catch((err) => {
  console.error("ERRORR!!: ", err);
  process.exit(1);
});
