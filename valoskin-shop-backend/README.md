# ValoSkin Shop - WEB700 Project Part 2 Backend

## Course & Project Information
- **Course:** WEB700 - Web Programming
- **Team Members:** Yasmin and Sophia
- **Project Title:** ValoSkin Shop Express Backend

## Project Description
An Express.js backend for browsing and searching Valorant weapon skins. Every route reads from the prepared **local dataset** (`data/skins.json`). The server does not call any external API while running. It serves JSON API endpoints and EJS pages.

## Dataset
- File: `data/skins.json`
- Each record: `id`, `uuid`, `name`, `weapon`, `category`, `tier`, `collection`, `image`, `details` (chromasCount, levelsCount), `tags`.
- The dataset is generated once from the official Valorant API (valorant-api.com) with `npm run build-data`.
- `tier` comes from the API's content-tiers data (Select, Deluxe, Premium, Exclusive, Ultra), `collection` from the API's themes data, and `category` from the weapon's category (Rifle, Sidearm, Sniper, SMG, Shotgun, Heavy, Melee). Standard / "Random Favorite" skins and skins with no tier or collection are left out.
- Target size: 150-200 records.

## Folder Structure
```
valoskin-shop-backend/
├── data/skins.json
├── postman/ValoSkin-Part2.postman_collection.json
├── public/css/style.css
├── scripts/buildDataset.js
├── views/ (index.ejs, skins.ejs, search.ejs, 404.ejs)
├── package.json
├── server.js
└── README.md
```

## How to Run
1. `npm install`
2. (Only to regenerate the dataset) `npm run build-data`
3. `npm start`
4. Open `http://localhost:3000`

## Routes

### HTML / EJS
| Method | Route | Description |
|---|---|---|
| GET | `/` | Home page |
| GET | `/skins` | Catalog of all skins |
| GET | `/search` | Search form |
| POST | `/search` | Processes the form using `req.body.keyword`. Validates the keyword (required, 2-50 characters). Shows results or a "no skins found" message. Invalid input returns status 400 with an error message. |

### JSON API
| Method | Route | Description |
|---|---|---|
| GET | `/api/skins` | All skins |
| GET | `/api/skins/:id` | One skin by id, or 404 `{ success: false, message: "Skin not found" }` |
| GET | `/api/search?keyword=value` | Searches name, weapon, collection, tier, category and tags. Missing/invalid keyword returns 400. No matches returns 200 with `count: 0` and a message. |

Unknown routes return a 404 page (HTML) or a 404 JSON message (`/api/...`).

## Testing with Postman
1. Start the server with `npm start`.
2. In Postman, choose Import and select `postman/ValoSkin-Part2.postman_collection.json`.
3. The collection uses a `baseUrl` variable (`http://localhost:3000`). Run the whole collection with the Collection Runner. Every request has test scripts that check the status code and response.

## Next Step
Migrate the cleaned dataset into Neon PostgreSQL and add CRUD operations for weapon skins.
