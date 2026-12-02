# CRUD demo with mongosh

Open the shell:

```
docker exec -it javashipped-mongo mongosh
use coffeeDB
```

## Create
```
db.drinks.insertOne({ name: "Flat White", description: "Velvety microfoam", price: 155, image: "/images/latte.jpg", stock: 8 })
```

## Read
```
db.drinks.find()
db.orders.find({ status: "Received" })
db.customers.find()
```

## Update
```
db.drinks.updateOne({ name: "Flat White" }, { $set: { price: 165 } })
db.orders.updateOne({ orderId: "JS-123456" }, { $set: { status: "Being Prepared" } })
```

## Delete
```
db.drinks.deleteOne({ name: "Flat White" })
```

## Useful aggregation (same logic as the Analytics page)
```
db.orders.aggregate([{ $group: { _id: "$drinkName", count: { $sum: 1 } } }])
```
