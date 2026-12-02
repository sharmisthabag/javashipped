// Safe, non-destructive data migration. It only ADDS fields - nothing is dropped or deleted -
// and it can run any number of times (it skips documents that are already up to date).
//
// Old order documents (written by the MongoDB native-driver backend) used the field names
// customerId, drinkId and createdAt. The Mongoose Order model uses customer, drink and
// orderDate, as the assignment asks. This copies the old values into the new fields and
// leaves the old fields in place.
import { generateOrderId } from "../utils/orderId.js";

export async function runMigrations(db, { log = console.log } = {}) {
  const orders = db.collection("orders");
  const summary = { customer: 0, drink: 0, orderDate: 0, reissuedOrderIds: 0 };

  const copy = async (from, to) => {
    const result = await orders.updateMany(
      { [to]: { $exists: false }, [from]: { $exists: true } },
      [{ $set: { [to]: `$${from}` } }]
    );
    return result.modifiedCount;
  };
  summary.customer = await copy("customerId", "customer");
  summary.drink = await copy("drinkId", "drink");
  summary.orderDate = await copy("createdAt", "orderDate");

  // The old ID scheme (last 6 digits of the clock) could repeat. Keep the earliest order
  // on its ID and give later duplicates a new unique ID, remembering the old one.
  const duplicates = await orders
    .aggregate([
      { $match: { orderId: { $type: "string" } } },
      { $sort: { orderDate: 1, _id: 1 } },
      { $group: { _id: "$orderId", ids: { $push: "$_id" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();
  for (const group of duplicates) {
    for (const _id of group.ids.slice(1)) {
      await orders.updateOne({ _id }, { $set: { orderId: generateOrderId(), legacyOrderId: group._id } });
      summary.reissuedOrderIds++;
    }
  }

  const changed = Object.values(summary).some((n) => n > 0);
  log(changed ? `Data migration applied: ${JSON.stringify(summary)}` : "Data migration: nothing to do");
  return summary;
}
