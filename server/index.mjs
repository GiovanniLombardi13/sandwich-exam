import Database from "./database.mjs";
import express from "express";
import morgan from "morgan";
import cors from "cors";
import { body, param, validationResult } from "express-validator";
import { initAuthentication, isLoggedIn } from "./auth.mjs";
import passport from "passport";
import { TOTP } from "otpauth";

const PORT = 3001;
const app = new express();
const db = new Database("sandwich.db");

app.use(express.json());
app.use(morgan("dev"));
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

initAuthentication(app, db);

function verifyTotpToken(user, token) {
  const totp = new TOTP({ algorithm: "SHA1", digits: 6, period: 30, secret: user.secret });
  const delta = totp.validate({ token, window: 1 });
  if (delta === null) return false;
  const actualStep = totp.counter() + delta;
  if (actualStep <= user.lastTotpStep) return false;
  user.lastTotpStep = actualStep;
  return true;
}

function isTotp(req, res, next) {
  if (req.session.method === "totp") return next();
  return res.status(401).json({ errors: ["Missing TOTP authentication"] });
}

app.get("/api/catalog", async (req, res) => {
  try {
    res.json(await db.getCatalog());
  } catch {
    res.status(500).json({ errors: ["Database error"] });
  }
});

app.get("/api/availability", async (req, res) => {
  try {
    res.json(await db.getAvailability());
  } catch {
    res.status(500).json({ errors: ["Database error"] });
  }
});

app.get("/api/orders", isLoggedIn, async (req, res) => {
  try {
    res.json(await db.getOrders(req.user.id));
  } catch {
    res.status(500).json({ errors: ["Database error"] });
  }
});

app.post(
  "/api/orders",
  isLoggedIn,
  body("sandwiches", "sandwiches must be a non-empty array").isArray({ min: 1 }),
  body("sandwiches.*.size", "Each sandwich must have a valid size (S, M or L)").isIn(["S", "M", "L"]),
  body("sandwiches.*.mainIngredientId", "Invalid mainIngredientId").isInt({ min: 1 }),
  body("sandwiches.*.breadId", "Invalid breadId").isInt({ min: 1 }),
  body("sandwiches.*.ingredientIds", "ingredientIds must be an array").isArray(),
  body("sandwiches.*.ingredientIds.*", "Invalid ingredient id").isInt({ min: 1 }),
  body("sandwiches.*.dressingIds", "dressingIds must be an array").isArray(),
  body("sandwiches.*.dressingIds.*", "Invalid dressing id").isInt({ min: 1 }),
  body("sandwiches.*.quantity", "quantity must be a positive integer").isInt({ min: 1 }),
  async (req, res) => {
    const err = validationResult(req);
    if (!err.isEmpty())
      return res.status(400).json({ errors: err.errors.map(e => e.msg) });

    try {
      const { errors, totalPrice, computedSandwiches } = await db.checkOrder(req.body.sandwiches, req.user.id);
      if (errors.length > 0)
        return res.status(422).json({ errors });

      await db.createOrder(computedSandwiches, totalPrice, req.user.id);
      res.end();
    } catch {
      res.status(500).json({ errors: ["Database error"] });
    }
  }
);

app.delete(
  "/api/orders/:id",
  isLoggedIn,
  isTotp,
  param("id", "id must be a positive integer").isInt({ min: 1 }).toInt(),
  async (req, res) => {
    const err = validationResult(req);
    if (!err.isEmpty())
      return res.status(400).json({ errors: err.errors.map(e => e.msg) });

    try {
      const refund = await db.deleteOrder(req.params.id, req.user.id);
      if (refund === null)
        return res.status(404).json({ errors: ["Order not found"] });
      res.end();
    } catch {
      res.status(500).json({ errors: ["Database error"] });
    }
  }
);

app.post(
  "/api/session",
  body("username", "username is not a valid email").isEmail(),
  body("password", "password must be a non-empty string").isString().notEmpty(),
  (req, res, next) => {
    const err = validationResult(req);
    if (!err.isEmpty())
      return res.status(400).json({ errors: err.errors.map(e => e.msg) });

    passport.authenticate("local", (err, user) => {
      if (err) {
        res.status(err.status).json({ errors: [err.msg] });
      } else {
        req.login(user, err => {
          if (err) return next(err);
          res.json({
            email: user.username,
            name: user.name,
            credit: user.credit,
            canDoTotp: user.secret ? true : false,
            isTotp: req.session.method === "totp"
          });
        });
      }
    })(req, res, next);
  }
);

app.post("/api/login-totp", isLoggedIn, async (req, res) => {
  if (!req.user.secret)
    return res.status(400).json({ errors: ["TOTP not enabled for this user"] });

  const success = verifyTotpToken(req.user, req.body.code);
  if (success) {
    req.session.method = "totp";
    try {
      await db.updateLastTotpStep(req.user.id, req.user.lastTotpStep);
    } catch {
      return res.status(500).json({ errors: ["Database error"] });
    }
    return res.json({ otp: "authorized" });
  }
  return res.status(401).json({ errors: ["Invalid or expired TOTP code"] });
});

app.delete("/api/session", isLoggedIn, (req, res) => {
  req.logout(() => res.end());
});

app.get("/api/session/current", isLoggedIn, (req, res) => {
  res.json({
    email: req.user.username,
    name: req.user.name,
    credit: req.user.credit,
    canDoTotp: req.user.secret ? true : false,
    isTotp: req.session.method === "totp"
  });
});

app.listen(PORT, err => {
  if (err) console.log(err);
  else console.log(`Server listening at http://localhost:${PORT}`);
});
