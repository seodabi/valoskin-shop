# ValoSkin Shop - WEB700 Backend (Express + Sequelize + Neon PostgreSQL)

## Course & Project Information
- **Course:** WEB700 - Web Programming
- **Team Members:** Yasmin and Sophia
- **Project Title:** ValoSkin Shop Express Backend

## Project Description
An Express.js backend for browsing, searching and managing Valorant weapon skins. The cleaned local dataset (`data/skins.json`, 180 skins) is imported once into a **Neon PostgreSQL** `skins` table, and every route reads and writes that table. The server does not call the Valorant API while running. It serves JSON API endpoints and EJS pages.

## Dataset
- File: `data/skins.json`
- Each record: `id`, `uuid`, `name`, `weapon`, `category`, `tier`, `collection`, `image`, `details` (chromasCount, levelsCount), `tags`.
- The dataset is generated once from the official Valorant API (valorant-api.com) with `npm run build-data`.
- `tier` comes from the API's content-tiers data (Select, Deluxe, Premium, Exclusive, Ultra), `collection` from the API's themes data, and `category` from the weapon's category (Rifle, Sidearm, Sniper, SMG, Shotgun, Heavy, Melee). Standard / "Random Favorite" skins and skins with no tier or collection are left out.
- Target size: 150-200 records.

## Database (Neon PostgreSQL + Sequelize)
- The `Skin` Sequelize model (`models/Skin.js`) maps to the `skins` table (`chromasCount` -> `chromas_count`, `levelsCount` -> `levels_count`, `tags` is a text array, no timestamps). `models/skinModel.js` holds the functions the routes call (`findAll`, `findByPk`, `create`, `update`, `destroy`, and a search using `Op.iLike`). `db.js` creates the Sequelize connection from `DATABASE_URL`.
- Table `skins` (see `sql/schema.sql`): `id` (serial primary key), `uuid`, `name`, `weapon`, `category`, `tier`, `collection`, `image`, `chromas_count`, `levels_count`, `tags` (text array).
- `npm run import-data` creates the table and copies `data/skins.json` into it. It empties the table first, so running it twice never creates duplicates.
- The connection string is stored in `DATABASE_URL` (a local `.env` file, or Render's Environment settings). It is never committed to GitHub. See `.env.example`.

## Folder Structure
```
├── data/skins.json          (only used by the one-time import)
├── lib/                     (validation, prices, requireLogin)
├── models/                  (Skin, User, database functions)
├── sql/                     (schema.sql, auth.sql)
├── scripts/                 (buildDataset, importSkins, setupDb)
├── views/ and views/partials/
├── public/css/style.css
├── postman/ValoSkin-Part3.postman_collection.json
├── db.js
└── server.js
```

## Deployment
- **Live URL:** https://valoskin-shop.onrender.com
- Environment variables needed on the host: `DATABASE_URL`, `SESSION_SECRET`.

## How to Run
1. `npm install`
2. Copy `.env.example` to `.env` and fill in the four values.
3. `npm run setup-db` (adds prices, login tables and the admin user; keeps existing skins)
4. `npm start` and open `http://localhost:3000`

`npm run import-data` is only for filling an empty database. It deletes all skins before importing.

## Login and Prices
- Browsing and search are public. Creating, updating and deleting require a login.
- Passwords are stored as bcrypt hashes. Sessions are stored in PostgreSQL.
- Prices are in VP and default by category (`lib/pricing.js`): Sidearm 875, SMG/Shotgun/Heavy 1275, Rifle/Sniper 1775, Melee 3550.

## Routes

### HTML / EJS
| Method | Route | Description |
|---|---|---|
| GET | `/` | Home page |
| GET | `/skins` | Catalog; optional `?category=` and `?tier=` filters |
| GET, POST | `/login` | Log in |
| POST | `/logout` | Log out |
| GET | `/skins/new` | Create form (login) |
| POST | `/skins` | Insert from form (login) |
| GET, POST | `/skins/:id/edit` | Edit form (login) |
| GET, POST | `/skins/:id/delete` | Delete confirmation (login) |
| GET | `/search` | Search form |
| POST | `/search` | Processes the form using `req.body.keyword`. Validates the keyword (required, 2-50 characters). Shows results or a "no skins found" message. Invalid input returns status 400 with an error message. |

### JSON API
| Method | Route | Description |
|---|---|---|
| GET | `/api/skins` | All skins |
| GET | `/api/skins/:id` | One skin by numeric id. Invalid id returns 400, unknown id returns 404 `{ success: false, message: "Skin not found" }` |
| GET | `/api/search?keyword=value` | Searches name, weapon, collection, tier, category and tags. Missing/invalid keyword returns 400. No matches returns 200 with `count: 0` and a message. |
| POST | `/api/login`, `/api/logout` | Log in / out with a JSON body |
| POST | `/api/skins` | Login required. Creates a skin. Required: `name`, `weapon`, `category`, `tier` (Select, Deluxe, Premium, Exclusive or Ultra), `collection`. Optional: `price`, `image`, `details.chromasCount`, `details.levelsCount`, `tags`. Returns 201, or 400 with a list of errors. |
| PUT | `/api/skins/:id` | Updates a skin (same body and validation as POST; login required). Returns 404 if the id does not exist. |
| DELETE | `/api/skins/:id` | Login required. Deletes a skin. Returns 404 if the id does not exist. |

Unknown routes return a 404 page (HTML) or a 404 JSON message (`/api/...`).

## Testing with Postman
1. Import `postman/ValoSkin-Part3.postman_collection.json`.
2. In the collection variables set `baseUrl`, `adminUsername` and `adminPassword` (do not commit the password).
3. Run the collection in order. The CRUD folder logs in, creates, updates and deletes a test skin, then logs out.
