// Uses a MongoDB transaction when the server supports it (replica set / Atlas).
// A standalone server (the local Docker container) does not, so callers fall back
// to single-document atomic updates with a compensating step.
import mongoose from "mongoose";

let supported = false;

export async function detectTransactions() {
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    supported = Boolean(hello.setName || hello.msg === "isdbgrid");
  } catch {
    supported = false;
  }
  return supported;
}

export async function withOptionalTransaction(fn) {
  if (!supported) return fn(null);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
