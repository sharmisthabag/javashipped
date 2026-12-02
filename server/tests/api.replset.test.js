// Runs the same API tests against a replica set, so orders and cancellations go through
// real MongoDB transactions (this is what MongoDB Atlas provides).
process.env.TEST_REPLSET = "1";
await import("./api.test.js");
