# Exam #2: "Sandwich"
## Student: s329015 Lombardi Giovanni

## React Client Application Routes

- Route `/`: Home page — shows current sandwich availability (S/M/L) and the catalog of ingredients. Accessible to all users.
- Route `/login`: Login page — login form, TOTP form, or redirect to `/` if already authenticated.
- Route `/configure`: Order configurator — authenticated users configure sandwiches and add them to the draft; price updates in real time. Can be pre-loaded with sandwiches from an existing order (duplicate flow).
- Route `/orders`: Order history — authenticated users can view confirmed orders, duplicate one, or delete one (requires 2FA).
- Route `*`: Not found page.

## API Server

- **GET `/api/catalog`**: Returns sizes, main ingredients, bread types, optional ingredients and dressings.
  - Response body:
    { "sizes": [{"size":"S", "price":5.0, "dailyLimit":10, "maxIngredients":2, "maxDressings":1}, ...],
    "mainIngredients": [{"id":1, "name":"roast beef"}, ...], "breadTypes": [...], "ingredients": [...], "dressings": [...] }
  - Codes: `200 OK`, `500 Internal Server Error`

- **GET `/api/availability`**: Returns current availability per size (daily limit minus confirmed orders).
  - Response body:
    { "S": 3, "M": 1, "L": 3 }
  - Codes: `200 OK`, `500 Internal Server Error`

- **GET `/api/orders`** (Authenticated): Returns all confirmed orders of the logged-in user with full sandwich details.
  - Response body:
    [ { "id": 1, "totalPrice": 22.00, "sandwiches": [...] }, ... ]
  - Codes: `200 OK`, `401 Unauthorized`, `500 Internal Server Error`

- **POST `/api/orders`** (Authenticated): Submit a new order. Checks availability, ingredients and credit; deducts credit on success.
  - Request body:
    { "sandwiches": [{ "size": "S", "mainIngredientId": 2, "breadId": 1, "ingredientIds": [1,2], "dressingIds": [], "quantity": 1 }] }
  - Response body: empty on success, or { "errors": [...] } on failure
  - Codes: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `422 Unprocessable Entity`, `500 Internal Server Error`

- **DELETE `/api/orders/:id`** (Authenticated, 2FA required): Deletes an order of the logged-in user; refunds 90% of the amount paid.
  - Response body: empty on success, or { "errors": [...] } on failure
  - Codes: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`, `500 Internal Server Error`

### Authentication APIs

- **POST `/api/session`**: Authenticates the user with email and password.
  - Request body:
    { "username": "u1@p.it", "password": "password" }
  - Response body:
    { "email": "u1@p.it", "name": "Alice Rossi", "credit": 41.90, "canDoTotp": true, "isTotp": false }
  - Codes: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `500 Internal Server Error`

- **POST `/api/login-totp`** (Authenticated): Completes TOTP 2FA for an already logged-in user.
  - Request body:
    { "code": "123456" }
  - Response body:
    { "otp": "authorized" } on success, or { "errors": [...] } on failure
  - Codes: `200 OK`, `400 Bad Request`, `401 Unauthorized`, `500 Internal Server Error`

- **DELETE `/api/session`** (Authenticated): Logs out the current user.
  - Codes: `200 OK`, `401 Unauthorized`

- **GET `/api/session/current`** (Authenticated): Returns info on the currently logged-in user.
  - Response body:
    { "email": "u1@p.it", "name": "Alice Rossi", "credit": 41.90, "canDoTotp": true, "isTotp": false }
  - Codes: `200 OK`, `401 Unauthorized`, `500 Internal Server Error`

## Database Tables

- Table `sandwich_sizes`: _size_ (PK), _price_, _daily_limit_, _max_ingredients_, _max_dressings_. One row per size (S, M, L) with base price, daily availability limit and ingredient/dressing constraints.
- Table `main_ingredients`: _id_ (PK), _name_ (unique). List of main ingredients (roast beef, ham, bacon).
- Table `bread_types`: _id_ (PK), _name_ (unique). List of bread types (wheat, brown).
- Table `ingredients`: _id_ (PK), _name_ (unique). List of optional ingredients.
- Table `dressings`: _id_ (PK), _name_ (unique). List of dressings.
- Table `users`: _id_ (PK), _email_ (unique), _name_, _hash_, _salt_, _credit_, _secret_, _lastTotpStep_. _hash_ and _salt_ store the hashed password; _credit_ is the user's balance; _secret_ is the TOTP secret; _lastTotpStep_ prevents replay attacks.
- Table `orders`: _id_ (PK), _user_id_, _total_price_. One row per confirmed order; _total_price_ stored for refund calculation.
- Table `order_sandwiches`: _id_ (PK), _order_id_, _size_, _main_ingredient_id_, _bread_id_, _quantity_, _unit_price_. One row per sandwich type in an order (an order can contain multiple different sandwiches); _unit_price_ stored at confirmation time.
- Table `sandwich_ingredients`: _sandwich_id_, _ingredient_id_ (composite PK). One row per optional ingredient chosen for a sandwich.
- Table `sandwich_dressings`: _sandwich_id_, _dressing_id_ (composite PK). One row per dressing chosen for a sandwich.

## Main React Components

- `App` (in `App.jsx`): Root component. Holds all global state (user, catalog, availability, orders, errors) and defines the callbacks for login, logout, order creation and deletion passed down to child components.
- `Layout` (in `App.jsx`): Persistent shell rendered on every page. Contains `MyNavbar`, `ErrorsAlert` and `<Outlet/>` where the active route is rendered.
- `AppProviders` (in `App.jsx`): Wraps child routes with the four React Contexts (catalog, availability, user, waiting) so any nested component can access shared data directly.
- `LoginWithTotp` (in `App.jsx`): Shown at the `/login` route. Renders `LoginForm` if the user is not logged in, `TotpForm` if logged in but 2FA not yet completed, or redirects to `/` if already fully authenticated.
- `MyNavbar` (in `Miscellaneous.jsx`): Top navigation bar. Shows the app brand, navigation links (New Order and My Orders, visible only when logged in), the user's name, a 2FA status badge, a credit balance badge and the logout button.
- `ErrorsAlert` (in `Miscellaneous.jsx`): Dismissible red alert rendered at the top of the page when the server returns an error or validation fails on the client.
- `CatalogPage` (in `CatalogPage.jsx`): Shows the daily remaining availability per size (S/M/L) and the full catalog of main ingredients, bread types, optional ingredients and dressings. Accessible to unauthenticated users.
- `ConfiguratorPage` (in `ConfiguratorPage.jsx`): Two-panel order creation page. Initialises the draft from `location.state` when coming from a Duplicate action.
- `SandwichForm` (in `ConfiguratorPage.jsx`): Left panel of the configurator. Manages all form state (size, main ingredient, bread, optional ingredients, dressings, quantity), computes effective availability (global availability minus sandwiches already in the draft) and validates the selection before adding to the draft.
- `DraftOrderPanel` (in `ConfiguratorPage.jsx`): Right panel of the configurator. Shows the list of sandwiches in the draft, the running total (with 20% discount when ≥4 sandwiches) and the Confirm/Cancel buttons.
- `LoginForm` (in `LoginForm.jsx`): Email/password login form with client-side validation (`validator.js`) and pre-filled credentials.
- `TotpForm` (in `LoginForm.jsx`): 6-digit TOTP code entry form with a Skip button to proceed without 2FA (the user will not be able to delete orders).
- `OrdersPage` (in `OrdersPage.jsx`): Lists all confirmed orders of the logged-in user in a Bootstrap Accordion.
- `OrderItem` (in `OrdersPage.jsx`): Single order inside the accordion. Shows full sandwich details, a Duplicate button (navigates to `/configure` passing the order's sandwiches via `location.state`) and a Delete button (enabled only after 2FA, shows a confirmation popover with the 90% refund amount).

## Screenshots

### Configurator — empty draft
![Configurator with empty draft](img/image2.png)

### Configurator — order in progress with 20% discount
![Configurator with 4 sandwiches and discount](img/image.png)

## Users Credentials

| email | password | name | notes |
|-------|----------|------|-------|
| u1@p.it | password | Alice Rossi | 2FA enabled, 3 preloaded orders |
| u2@p.it | password | Bob Verdi | 2FA enabled, 3 preloaded orders |
| u3@p.it | password | Carol Bianchi | 2FA enabled, no orders, credit €100 |
| u4@p.it | password | Dave Neri | 2FA enabled, no orders, credit €100 |
