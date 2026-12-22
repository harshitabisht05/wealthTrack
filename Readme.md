# WealthTrack

WealthTrack is a full-stack personal investment tracker. It brings investment records and transaction history together with portfolio totals, returns, and product-wise allocation in one dashboard.

## Features

- Create an account and sign in with token-based authentication.
- Browse investment products and record investments.
- Update or remove investment records and review investment details.
- Record investments and withdrawals in a transaction ledger.
- View portfolio totals, profit or loss, returns, and asset allocation.
- Filter and paginate transaction history.
- View product-wise reports, optionally scoped to an investment date range.
- Update profile details.
- Responsive Next.js interface for desktop and mobile.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | Next.js 16, React 19, Tailwind CSS, Recharts, Lucide |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL with Sequelize 6 |
| Validation and auth | Joi, bcrypt, JSON Web Tokens |

## Project layout

```text
wealthTrack/
├── frontend/
│   ├── app/                 # Next.js entry point and global styles
│   ├── components/          # Layout, workspace, portfolio, and UI components
│   ├── lib/                 # API client, constants, and portfolio helpers
│   └── .env.example         # Frontend environment template
├── backend/
│   ├── src/
│   │   ├── config/          # Database configuration
│   │   ├── controllers/     # HTTP request handlers
│   │   ├── middleware/      # Auth and request validation
│   │   ├── migrations/      # Database schema migrations
│   │   ├── models/          # Sequelize models and associations
│   │   ├── routes/          # API route definitions
│   │   ├── seeders/         # Investment product seed data
│   │   ├── services/        # Application and portfolio logic
│   │   └── validators/      # Joi validation schemas
│   └── tests/               # Node test runner API and unit tests
├── ERD.pgerd.png            # Entity relationship diagram
└── Readme.md
```

## Requirements

- Node.js and npm
- PostgreSQL
- Git (optional, for cloning the repository)

Install and run the backend and frontend in separate terminals. Commands below assume you are in the repository root.

## Configuration

### Backend

Create `backend/.env` with values for your local PostgreSQL database:

```dotenv
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=wealthtrack
DB_USER=postgres
DB_PASSWORD=replace-with-your-local-password

# Use a long, random secret. Do not commit this file.
JWT_SECRET=replace-with-a-long-random-secret
```

Create the database named by `DB_NAME` before running migrations. Keep real credentials out of source control.

### Frontend

Copy the example environment file to `frontend/.env.local` and set the API base URL:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

The frontend defaults to this URL when the variable is omitted. If the backend uses another host or port, update the value and restart the frontend dev server.

## Run locally

### 1. Install backend dependencies and initialize the database

```bash
cd backend
npm install
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all
npm run dev
```

The API listens on `http://localhost:5000` by default. Its root health endpoint is `GET /`. Sequelize CLI reads database credentials from `backend/.env` through the project configuration.

### 2. Install and run the frontend

In a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Next.js (usually `http://localhost:3000`). For a production build, use `npm run build` followed by `npm start` in `frontend/`.

## API overview

The backend mounts its routes under `/api`. Authenticated requests use the header `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Purpose |
| --- | --- | :---: | --- |
| `POST` | `/api/register` | No | Register an account |
| `POST` | `/api/login` | No | Sign in and receive a token |
| `GET` | `/api/products` | No | List investment products |
| `GET` | `/api/profile` | Yes | Read the signed-in user's profile |
| `PUT` | `/api/profile` | Yes | Update profile details |
| `GET` | `/api/dashboard` | Yes | Read dashboard summary and allocation |
| `GET` | `/api/portfolio` | Yes | Read consolidated portfolio data |
| `POST` | `/api/investments` | Yes | Create an investment |
| `GET` | `/api/investments` | Yes | List investments (supports query options) |
| `GET` | `/api/investments/:id` | Yes | Read investment details |
| `PUT` | `/api/investments/:id` | Yes | Update an investment |
| `DELETE` | `/api/investments/:id` | Yes | Remove an investment |
| `POST` | `/api/transactions` | Yes | Record an investment or withdrawal transaction |
| `GET` | `/api/transactions` | Yes | List transactions with filters and pagination |
| `GET` | `/api/reports/products` | Yes | Read product-wise report (optional `from` and `to`) |
| `GET` | `/api/reports/product-summary` | Yes | Alias for the product-wise report |

Request bodies and query parameters are validated by the backend. Refer to the route validators in `backend/src/validators/` for accepted fields and constraints.

## Tests

Run backend tests with:

```bash
cd backend
npm test
```

API integration tests require a separate, migrated and seeded test database. Set `TEST_DB_NAME` to its name before running the suite. The harness skips integration tests when it is not configured and refuses to use the database configured as the main `DB_NAME`.

PowerShell example:

```powershell
$env:TEST_DB_NAME = "wealthtrack_test"
npm test
```

Create and migrate that test database before running integration tests. Never point `TEST_DB_NAME` at production or at a database containing data you need to keep.

## Data model

The main entities are users, investment products, investments, and transactions. See the [entity relationship diagram](ERD.pgerd.png). Investments belong to users and products; transactions record investment or withdrawal activity against an investment.

## Security notes

- Do not commit `backend/.env`, `frontend/.env.local`, database passwords, JWT secrets, or real user data.
- Use a strong, unique `JWT_SECRET` outside local development.
- Use a dedicated test database for integration tests.
- The API derives the authenticated user from the verified bearer token.

## Troubleshooting

- **Frontend cannot reach the API:** confirm the backend is running and `NEXT_PUBLIC_API_URL` includes `/api` and the correct port.
- **Database connection or migration fails:** check PostgreSQL is running, the database exists, and `backend/.env` credentials are correct.
- **A protected endpoint returns `401`:** sign in again and send the token as `Authorization: Bearer <token>`.
- **Product list is empty:** run the product seeder after migrations with `npx sequelize-cli db:seed:all` from `backend/`.

