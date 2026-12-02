import crypto from "node:crypto";

// No 0/O/1/I so the ID is easy to read out. 32^8 (about a trillion) combinations,
// and the orders collection also has a unique index on orderId as a final guard.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateOrderId() {
  let id = "JS-";
  for (let i = 0; i < 8; i++) id += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return id;
}
