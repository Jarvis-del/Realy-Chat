// Deletes ALL data (users, messages, groups, sessions, ...) from the database in MONGO_URI.
// Indexes are kept, so the same emails can be registered again right away.
//
//   npm run reset-db            -> asks you to type DELETE to confirm
//   npm run reset-db -- --yes   -> skips the question (for scripts)
import mongoose from "mongoose";
import readline from "readline";
import { ENV } from "../lib/env.js";

const askToConfirm = (dbName, host) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(
      `\nThis will PERMANENTLY DELETE all data in database "${dbName}" on ${host}.\nType DELETE to continue: `,
      (answer) => {
        rl.close();
        resolve(answer.trim() === "DELETE");
      }
    );
  });

const run = async () => {
  if (!ENV.MONGO_URI) throw new Error("MONGO_URI is not set");

  await mongoose.connect(ENV.MONGO_URI);
  const { name: dbName, host } = mongoose.connection;

  const confirmed = process.argv.includes("--yes") || (await askToConfirm(dbName, host));
  if (!confirmed) {
    console.log("Cancelled. Nothing was deleted.");
    return;
  }

  const collections = await mongoose.connection.db.listCollections().toArray();
  for (const { name } of collections) {
    const { deletedCount } = await mongoose.connection.db.collection(name).deleteMany({});
    console.log(`  cleared ${name} (${deletedCount} documents)`);
  }
  console.log(`\nDone. Database "${dbName}" is empty - you can sign up again with the same emails.`);
};

run()
  .catch((error) => {
    console.error("Reset failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
