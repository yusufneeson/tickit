import { pool } from "./pool.js";
import { insertCreators, insertCreatorUsers } from "./seeders/creator-seed.js";
import { insertUsers } from "./seeders/user-seed.js";

async function runSeeders() {
  const client = await pool.connect();

  try {
    await client.query(`BEGIN`);
    const users = await insertUsers(client, 30);
    const creators = await insertCreators(client, 10);
    await insertCreatorUsers(client, creators, users, 10);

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
