import sqlite from "sqlite3";
import crypto from "crypto";

const dbAllAsync = (db, sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

const dbRunAsync = (db, sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    if (err) reject(err);
    else resolve(this);
  });
});

const dbGetAsync = (db, sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});

function Database(dbname) {
  this.db = new sqlite.Database(dbname, err => {
    if (err) throw err;
  });

  this.getCatalog = async () => {
    const [sizes, mainIngredients, breadTypes, ingredients, dressings] = await Promise.all([
      dbAllAsync(this.db,
        "SELECT size, price, daily_limit AS dailyLimit, max_ingredients AS maxIngredients, max_dressings AS maxDressings FROM sandwich_sizes"
      ),
      dbAllAsync(this.db, "SELECT id, name FROM main_ingredients"),
      dbAllAsync(this.db, "SELECT id, name FROM bread_types"),
      dbAllAsync(this.db, "SELECT id, name FROM ingredients"),
      dbAllAsync(this.db, "SELECT id, name FROM dressings")
    ]);
    return { sizes, mainIngredients, breadTypes, ingredients, dressings };
  };

  this.getAvailability = async () => {
    const rows = await dbAllAsync(
      this.db,
      `SELECT s.size, s.daily_limit - COALESCE(SUM(os.quantity), 0) AS available
       FROM sandwich_sizes s
       LEFT JOIN order_sandwiches os ON os.size = s.size
       GROUP BY s.size`
    );
    const res = {};
    for (const { size, available } of rows) {
      res[size] = available;
    }
    return res;
  };

  this.getOrders = async userId => {
    const orders = await dbAllAsync(
      this.db,
      "SELECT id, total_price AS totalPrice FROM orders WHERE user_id = ? ORDER BY id DESC",
      [userId]
    );

    for (const order of orders) {
      const sandwiches = await dbAllAsync(
        this.db,
        `SELECT os.id, os.size, os.quantity, os.unit_price AS unitPrice,
                mi.id AS mainIngredientId, mi.name AS mainIngredient,
                bt.id AS breadId, bt.name AS bread
         FROM order_sandwiches os
         JOIN main_ingredients mi ON os.main_ingredient_id = mi.id
         JOIN bread_types bt ON os.bread_id = bt.id
         WHERE os.order_id = ?`,
        [order.id]
      );

      for (const sandwich of sandwiches) {
        const [ingredients, dressings] = await Promise.all([
          dbAllAsync(
            this.db,
            `SELECT i.id, i.name FROM ingredients i
             JOIN sandwich_ingredients si ON i.id = si.ingredient_id
             WHERE si.sandwich_id = ?`,
            [sandwich.id]
          ),
          dbAllAsync(
            this.db,
            `SELECT d.id, d.name FROM dressings d
             JOIN sandwich_dressings sd ON d.id = sd.dressing_id
             WHERE sd.sandwich_id = ?`,
            [sandwich.id]
          )
        ]);
        sandwich.ingredients = ingredients;
        sandwich.dressings = dressings;
      }

      order.sandwiches = sandwiches;
    }

    return orders;
  };

  this.checkOrder = async (sandwiches, userId) => {
    const [catalog, availability, user] = await Promise.all([
      this.getCatalog(),
      this.getAvailability(),
      dbGetAsync(this.db, "SELECT credit FROM users WHERE id = ?", [userId])
    ]);

    const { sizes, mainIngredients, breadTypes, ingredients, dressings } = catalog;

    const sizesMap = Object.fromEntries(sizes.map(s => [s.size, s]));
    const mainIngrMap = Object.fromEntries(mainIngredients.map(i => [i.id, i]));
    const breadMap = Object.fromEntries(breadTypes.map(b => [b.id, b]));
    const ingredientsMap = Object.fromEntries(ingredients.map(i => [i.id, i]));
    const dressingsMap = Object.fromEntries(dressings.map(d => [d.id, d]));

    const errors = [];
    const sizeCounts = {};
    const computedSandwiches = [];

    for (const sandwich of sandwiches) {
      const { size, mainIngredientId, breadId, ingredientIds, dressingIds, quantity } = sandwich;

      const sizeData = sizesMap[size];
      if (!sizeData) {
        errors.push(`Invalid size: ${size}`);
        continue;
      }
      if (!mainIngrMap[mainIngredientId])
        errors.push(`Invalid main ingredient id: ${mainIngredientId}`);
      if (!breadMap[breadId])
        errors.push(`Invalid bread id: ${breadId}`);

      for (const id of ingredientIds) {
        if (!ingredientsMap[id]) errors.push(`Invalid ingredient id: ${id}`);
      }
      for (const id of dressingIds) {
        if (!dressingsMap[id]) errors.push(`Invalid dressing id: ${id}`);
      }
      if (dressingIds.length > sizeData.maxDressings)
        errors.push(`Size ${size} allows at most ${sizeData.maxDressings} dressing(s)`);

      // Duplicate ingredient check
      if (new Set(ingredientIds).size !== ingredientIds.length)
        errors.push("Duplicate ingredients in the same sandwich");
      if (new Set(dressingIds).size !== dressingIds.length)
        errors.push("Duplicate dressings in the same sandwich");

      sizeCounts[size] = (sizeCounts[size] || 0) + quantity;

      // Server price calculation
      const extraIngredients = Math.max(0, ingredientIds.length - sizeData.maxIngredients);
      const unitPrice = Math.round(sizeData.price * (1 + extraIngredients * 0.30) * 100) / 100;

      computedSandwiches.push({ ...sandwich, unitPrice });
    }

    // Availability check
    for (const [size, count] of Object.entries(sizeCounts)) {
      const avail = availability[size] ?? 0;
      if (count > avail)
        errors.push(`Not enough ${size} sandwiches available (requested: ${count}, available: ${avail})`);
    }

    if (errors.length > 0) return { errors, totalPrice: null, computedSandwiches: null };

    // Total price with optional 20% discount
    const totalBeforeDiscount = computedSandwiches.reduce((sum, s) => sum + s.unitPrice * s.quantity, 0);
    const totalSandwiches = computedSandwiches.reduce((sum, s) => sum + s.quantity, 0);
    const discount = totalSandwiches >= 4 ? 0.20 : 0;
    const totalPrice = Math.round(totalBeforeDiscount * (1 - discount) * 100) / 100;

    if (user.credit < totalPrice)
      errors.push(`Insufficient credit (required: €${totalPrice.toFixed(2)}, available: €${user.credit.toFixed(2)})`);

    if (errors.length > 0) return { errors, totalPrice: null, computedSandwiches: null };

    return { errors: [], totalPrice, computedSandwiches };
  };

  this.createOrder = async (computedSandwiches, totalPrice, userId) => {
    const orderResult = await dbRunAsync(
      this.db,
      "INSERT INTO orders (user_id, total_price) VALUES (?, ?)",
      [userId, totalPrice]
    );
    const orderId = orderResult.lastID;

    for (const sandwich of computedSandwiches) {
      const sandwichResult = await dbRunAsync(
        this.db,
        "INSERT INTO order_sandwiches (order_id, size, main_ingredient_id, bread_id, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?)",
        [orderId, sandwich.size, sandwich.mainIngredientId, sandwich.breadId, sandwich.quantity, sandwich.unitPrice]
      );
      const sandwichId = sandwichResult.lastID;

      for (const ingredientId of sandwich.ingredientIds) {
        await dbRunAsync(
          this.db,
          "INSERT INTO sandwich_ingredients (sandwich_id, ingredient_id) VALUES (?, ?)",
          [sandwichId, ingredientId]
        );
      }
      for (const dressingId of sandwich.dressingIds) {
        await dbRunAsync(
          this.db,
          "INSERT INTO sandwich_dressings (sandwich_id, dressing_id) VALUES (?, ?)",
          [sandwichId, dressingId]
        );
      }
    }

    await dbRunAsync(
      this.db,
      "UPDATE users SET credit = credit - ? WHERE id = ?",
      [totalPrice, userId]
    );
  };

  this.deleteOrder = async (orderId, userId) => {
    const order = await dbGetAsync(
      this.db,
      "SELECT total_price FROM orders WHERE id = ? AND user_id = ?",
      [orderId, userId]
    );
    if (!order) return null;

    await dbRunAsync(
      this.db,
      "DELETE FROM sandwich_dressings WHERE sandwich_id IN (SELECT id FROM order_sandwiches WHERE order_id = ?)",
      [orderId]
    );
    await dbRunAsync(
      this.db,
      "DELETE FROM sandwich_ingredients WHERE sandwich_id IN (SELECT id FROM order_sandwiches WHERE order_id = ?)",
      [orderId]
    );
    await dbRunAsync(this.db, "DELETE FROM order_sandwiches WHERE order_id = ?", [orderId]);
    await dbRunAsync(this.db, "DELETE FROM orders WHERE id = ?", [orderId]);

    const refund = Math.round(order.total_price * 0.90 * 100) / 100;
    await dbRunAsync(
      this.db,
      "UPDATE users SET credit = credit + ? WHERE id = ?",
      [refund, userId]
    );

    return refund;
  };

  this.authUser = (email, password) => new Promise((resolve, reject) => {
    dbGetAsync(this.db, "SELECT * FROM users WHERE email = ?", [email.toLowerCase()])
      .then(user => {
        if (!user) resolve(false);
        crypto.scrypt(password, user.salt, 32, (err, hash) => {
          if (err) reject(err);
          if (crypto.timingSafeEqual(hash, Buffer.from(user.hash, "hex")))
            resolve({
              id: user.id,
              username: user.email,
              name: user.name,
              credit: user.credit,
              secret: user.secret,
              lastTotpStep: user.lastTotpStep
            });
          else resolve(false);
        });
      })
      .catch(e => reject(e));
  });

  this.getUser = async id => {
    const user = await dbGetAsync(
      this.db,
      "SELECT id, email AS username, name, credit, secret, lastTotpStep FROM users WHERE id = ?",
      [id]
    );
    return user;
  };

  this.updateLastTotpStep = (userId, lastTotpStep) =>
    dbRunAsync(this.db, "UPDATE users SET lastTotpStep = ? WHERE id = ?", [lastTotpStep, userId]);
}

export default Database;
