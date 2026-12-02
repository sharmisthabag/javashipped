// Analytics, calculated inside MongoDB with an aggregation pipeline (no personal data).
import { Router } from "express";
import Order from "../models/Order.js";
import { asyncHandler } from "../utils/httpError.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const [result] = await Order.aggregate([
      {
        $facet: {
          totals: [{ $group: { _id: null, totalOrders: { $sum: 1 }, totalSales: { $sum: "$totalAmount" } } }],
          perDrink: [
            { $group: { _id: "$drinkName", count: { $sum: 1 }, quantity: { $sum: "$quantity" }, sales: { $sum: "$totalAmount" } } },
            { $sort: { count: -1, _id: 1 } },
          ],
        },
      },
    ]);

    const { totalOrders = 0, totalSales = 0 } = result.totals[0] || {};
    const drinkStats = result.perDrink.map((d) => ({
      name: d._id,
      count: d.count,
      quantity: d.quantity,
      sales: d.sales,
      percentage: totalOrders ? Math.round((d.count / totalOrders) * 1000) / 10 : 0,
    }));

    res.json({ totalOrders, totalSales, drinkStats });
  })
);

export default router;
