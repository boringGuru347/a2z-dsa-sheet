import { MongoClient, Db } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

let indexesEnsured = false;

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI environment variable is not set.");
  }

  let clientPromise = global._mongoClientPromise;
  if (!clientPromise) {
    const client = new MongoClient(uri);
    clientPromise = client.connect();
    if (process.env.NODE_ENV !== "production") {
      global._mongoClientPromise = clientPromise;
    }
  }

  const client = await clientPromise;
  const db = process.env.MONGODB_DB
    ? client.db(process.env.MONGODB_DB)
    : client.db();

  if (!indexesEnsured) {
    indexesEnsured = true;
    await Promise.all([
      db.collection("users").createIndex({ email: 1 }, { unique: true }),
      db
        .collection("user_progress")
        .createIndex({ userId: 1, problemId: 1 }, { unique: true }),
    ]).catch(() => {
      indexesEnsured = false;
    });
  }

  return db;
}
