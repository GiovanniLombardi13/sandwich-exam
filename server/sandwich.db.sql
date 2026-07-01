BEGIN TRANSACTION;

CREATE TABLE IF NOT EXISTS "sandwich_sizes" (
  "size"            TEXT PRIMARY KEY,
  "price"           REAL NOT NULL CHECK("price" > 0),
  "daily_limit"     INTEGER NOT NULL CHECK("daily_limit" > 0),
  "max_ingredients" INTEGER NOT NULL CHECK("max_ingredients" > 0),
  "max_dressings"   INTEGER NOT NULL CHECK("max_dressings" >= 0)
);

CREATE TABLE IF NOT EXISTS "main_ingredients" (
  "id"   INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "bread_types" (
  "id"   INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "ingredients" (
  "id"   INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "dressings" (
  "id"   INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "users" (
  "id"           INTEGER PRIMARY KEY AUTOINCREMENT,
  "email"        TEXT NOT NULL UNIQUE,
  "name"         TEXT NOT NULL,
  "hash"         TEXT NOT NULL,
  "salt"         TEXT NOT NULL,
  "credit"       REAL NOT NULL DEFAULT 100,
  "secret"       TEXT,
  "lastTotpStep" INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS "orders" (
  "id"          INTEGER PRIMARY KEY AUTOINCREMENT,
  "user_id"     INTEGER NOT NULL,
  "total_price" REAL NOT NULL,
  FOREIGN KEY("user_id") REFERENCES "users"("id")
);

CREATE TABLE IF NOT EXISTS "order_sandwiches" (
  "id"                  INTEGER PRIMARY KEY AUTOINCREMENT,
  "order_id"            INTEGER NOT NULL,
  "size"                TEXT NOT NULL,
  "main_ingredient_id"  INTEGER NOT NULL,
  "bread_id"            INTEGER NOT NULL,
  "quantity"            INTEGER NOT NULL DEFAULT 1 CHECK("quantity" > 0),
  "unit_price"          REAL NOT NULL,
  FOREIGN KEY("order_id")           REFERENCES "orders"("id"),
  FOREIGN KEY("size")               REFERENCES "sandwich_sizes"("size"),
  FOREIGN KEY("main_ingredient_id") REFERENCES "main_ingredients"("id"),
  FOREIGN KEY("bread_id")           REFERENCES "bread_types"("id")
);

CREATE TABLE IF NOT EXISTS "sandwich_ingredients" (
  "sandwich_id"   INTEGER NOT NULL,
  "ingredient_id" INTEGER NOT NULL,
  PRIMARY KEY("sandwich_id", "ingredient_id"),
  FOREIGN KEY("sandwich_id")   REFERENCES "order_sandwiches"("id"),
  FOREIGN KEY("ingredient_id") REFERENCES "ingredients"("id")
);

CREATE TABLE IF NOT EXISTS "sandwich_dressings" (
  "sandwich_id" INTEGER NOT NULL,
  "dressing_id" INTEGER NOT NULL,
  PRIMARY KEY("sandwich_id", "dressing_id"),
  FOREIGN KEY("sandwich_id") REFERENCES "order_sandwiches"("id"),
  FOREIGN KEY("dressing_id") REFERENCES "dressings"("id")
);

INSERT INTO "sandwich_sizes" VALUES ('S', 5.0,  10, 2, 1);
INSERT INTO "sandwich_sizes" VALUES ('M', 7.0,   8, 3, 2);
INSERT INTO "sandwich_sizes" VALUES ('L', 10.0,  6, 4, 2);

INSERT INTO "main_ingredients" VALUES (1, 'roast beef');
INSERT INTO "main_ingredients" VALUES (2, 'ham');
INSERT INTO "main_ingredients" VALUES (3, 'bacon');

INSERT INTO "bread_types" VALUES (1, 'wheat');
INSERT INTO "bread_types" VALUES (2, 'brown');

INSERT INTO "ingredients" VALUES (1, 'lettuce');
INSERT INTO "ingredients" VALUES (2, 'olives');
INSERT INTO "ingredients" VALUES (3, 'onions');
INSERT INTO "ingredients" VALUES (4, 'cucumber');
INSERT INTO "ingredients" VALUES (5, 'yellow cheese');
INSERT INTO "ingredients" VALUES (6, 'tomatoes');
INSERT INTO "ingredients" VALUES (7, 'mozzarella');

INSERT INTO "dressings" VALUES (1, 'olive oil');
INSERT INTO "dressings" VALUES (2, 'mustard');
INSERT INTO "dressings" VALUES (3, 'mayonnaise');

-- password = "password" for all users
INSERT INTO "users" VALUES (1, 'u1@p.it', 'Alice Rossi',
  '67303ecca779712f4e921344e9ae668ad6ef398ebd1cc145ff4a138e81000d69',
  '5817e8b8f1a1fa7268abef903099c7a4',
  41.90, 'LXBSMDTMSP2I5XFXIYRGFVWSFI', 0);

INSERT INTO "users" VALUES (2, 'u2@p.it', 'Bob Verdi',
  '2b9b45f0e9e0fc311e270572fe209a095050ab17422131009ac7ecca99316b81',
  '0fd31d6100e1b7dcdcb37935656fcedd',
  42.00, 'LXBSMDTMSP2I5XFXIYRGFVWSFI', 0);

INSERT INTO "users" VALUES (3, 'u3@p.it', 'Carol Bianchi',
  'e592f4b490bd7600bdef7c2b030ad9d9f513412394e60586f1d30bca29ed10ad',
  'f607e9cdfd23621677f164f75ca28fd2',
  100.00, 'LXBSMDTMSP2I5XFXIYRGFVWSFI', 0);

INSERT INTO "users" VALUES (4, 'u4@p.it', 'Dave Neri',
  '6a39e5034b0e859e30750600fa42f2e55b19913644a5bf7dc38734755869cf67',
  'b875c3ecf6ec6ac3a554daa18704c45f',
  100.00, 'LXBSMDTMSP2I5XFXIYRGFVWSFI', 0);

INSERT INTO "orders" VALUES (1, 1, 22.00);
INSERT INTO "orders" VALUES (2, 1, 17.00);
INSERT INTO "orders" VALUES (3, 1, 19.10);
INSERT INTO "orders" VALUES (4, 2, 22.00);
INSERT INTO "orders" VALUES (5, 2, 15.00);
INSERT INTO "orders" VALUES (6, 2, 21.00);

INSERT INTO "order_sandwiches" VALUES (1,  1, 'S', 2, 1, 1, 5.00);
INSERT INTO "order_sandwiches" VALUES (2,  1, 'M', 1, 2, 1, 7.00);
INSERT INTO "order_sandwiches" VALUES (3,  1, 'L', 3, 1, 1, 10.00);
INSERT INTO "order_sandwiches" VALUES (4,  2, 'S', 2, 1, 2, 5.00);
INSERT INTO "order_sandwiches" VALUES (5,  2, 'M', 3, 2, 1, 7.00);
INSERT INTO "order_sandwiches" VALUES (6,  3, 'M', 1, 1, 1, 9.10);
INSERT INTO "order_sandwiches" VALUES (7,  3, 'L', 2, 2, 1, 10.00);
INSERT INTO "order_sandwiches" VALUES (8,  4, 'S', 3, 2, 1, 5.00);
INSERT INTO "order_sandwiches" VALUES (9,  4, 'M', 1, 1, 1, 7.00);
INSERT INTO "order_sandwiches" VALUES (10, 4, 'L', 2, 1, 1, 10.00);
INSERT INTO "order_sandwiches" VALUES (11, 5, 'S', 1, 2, 3, 5.00);
INSERT INTO "order_sandwiches" VALUES (12, 6, 'M', 3, 1, 3, 7.00);

INSERT INTO "sandwich_ingredients" VALUES (1, 1);
INSERT INTO "sandwich_ingredients" VALUES (1, 2);
INSERT INTO "sandwich_ingredients" VALUES (2, 1);
INSERT INTO "sandwich_ingredients" VALUES (2, 6);
INSERT INTO "sandwich_ingredients" VALUES (2, 3);
INSERT INTO "sandwich_ingredients" VALUES (3, 1);
INSERT INTO "sandwich_ingredients" VALUES (3, 4);
INSERT INTO "sandwich_ingredients" VALUES (3, 5);
INSERT INTO "sandwich_ingredients" VALUES (3, 7);
INSERT INTO "sandwich_ingredients" VALUES (4, 2);
INSERT INTO "sandwich_ingredients" VALUES (4, 4);
INSERT INTO "sandwich_ingredients" VALUES (5, 3);
INSERT INTO "sandwich_ingredients" VALUES (5, 6);
INSERT INTO "sandwich_ingredients" VALUES (5, 7);
INSERT INTO "sandwich_ingredients" VALUES (6, 1);
INSERT INTO "sandwich_ingredients" VALUES (6, 2);
INSERT INTO "sandwich_ingredients" VALUES (6, 3);
INSERT INTO "sandwich_ingredients" VALUES (6, 4);
INSERT INTO "sandwich_ingredients" VALUES (7, 1);
INSERT INTO "sandwich_ingredients" VALUES (7, 6);
INSERT INTO "sandwich_ingredients" VALUES (7, 3);
INSERT INTO "sandwich_ingredients" VALUES (7, 5);
INSERT INTO "sandwich_ingredients" VALUES (8, 6);
INSERT INTO "sandwich_ingredients" VALUES (8, 7);
INSERT INTO "sandwich_ingredients" VALUES (9, 1);
INSERT INTO "sandwich_ingredients" VALUES (9, 2);
INSERT INTO "sandwich_ingredients" VALUES (9, 4);
INSERT INTO "sandwich_ingredients" VALUES (10, 1);
INSERT INTO "sandwich_ingredients" VALUES (10, 3);
INSERT INTO "sandwich_ingredients" VALUES (10, 6);
INSERT INTO "sandwich_ingredients" VALUES (10, 7);
INSERT INTO "sandwich_ingredients" VALUES (11, 5);
INSERT INTO "sandwich_ingredients" VALUES (11, 6);
INSERT INTO "sandwich_ingredients" VALUES (12, 2);
INSERT INTO "sandwich_ingredients" VALUES (12, 3);
INSERT INTO "sandwich_ingredients" VALUES (12, 4);

INSERT INTO "sandwich_dressings" VALUES (2, 1);
INSERT INTO "sandwich_dressings" VALUES (2, 2);
INSERT INTO "sandwich_dressings" VALUES (3, 3);
INSERT INTO "sandwich_dressings" VALUES (10, 1);
INSERT INTO "sandwich_dressings" VALUES (10, 2);

COMMIT;
