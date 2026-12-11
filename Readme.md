# Full Stack WealthTrack Application

A full-stack web application designed to manager your digital wealth in one place, where a user registers, records their investments, and sees their total wealth, profit/loss and asset allocation on one dashboard.

## Tech Stack

### Frontend
- Next.js
- JavaScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- JavaScript
- REST API

### Database
- PostgreSQL
- pgAdmin 4

<!-- ### Development Tools
- Visual Studio Code
- Git & GitHub
- Postman
- npm -->

## Project Structure
#### (For Now!)
```text
WealthTrack/
│
├── frontend/             # Next.js application
│
├── backend/              # Node.js backend
│   ├── src/
│   │   ├── config/       # Application configuration
│   │   ├── controllers/  # Request and response handling
│   │   ├── middleware/   # Authentication and request processing
│   │   ├── models/       # Database models
│   │   ├── routes/       # API endpoints
│   │   ├── services/     # Business logic
│   │   ├── utils/        # Reusable helper functions
│   │   ├── app.js        # Express application setup
│   │   └── server.js     # Server initialization
│   │
│   ├── .env              # Environment variables
│   ├── .gitignore
│   └── package.json
│
├── docs/                  # Project documentation
│
└── README.md
```

## Backend Architecture

The backend follows a modular, layered structure to separate responsibilities.

| Layer | Responsibility |
|---|---|
| Routes | Define API endpoints |
| Controllers | Handle HTTP requests and responses |
| Services | Implement business logic |
| Models | Handle database entities and operations |
| Middleware | Process and validate incoming requests |
| Config | Manage application configurations |
| Utils | Provide reusable helper functions |
| Validators | Validate request data |

<!-- ## Development Approach

Development is being carried out in stages:

1. Development environment setup.
2. Backend project initialization.
3. Backend architecture and folder organization.
4. Database configuration and integration.
5. API development.
6. Authentication and authorization.
7. Frontend development using Next.js.
8. Frontend and backend integration.
9. Testing and debugging.
10. Deployment. -->

## Project Status

**Current Phase:** Initial Backend Setup (Soon)
<!-- 
- [x] Development tools installation
- [x] Backend project initialization
- [x] Initial folder structure
- [ ] Database connection
- [ ] API development
- [ ] Authentication
- [ ] Frontend development
- [ ] Integration and testing
- [ ] Deployment -->

## Getting Started

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Git

### Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install dependencies:

```bash
npm install
npm install cors express dotenv
npm install nodemon
```

Start the backend development server (after configuring the start script):

```bash
npm run dev
```
### ONGOING WORK

- ✅ setup
- ✅ intalls
- ✅ Database setup
- ✅ Database connectivity
- ✅ setup sequelize
- ✅ 4 models creation `/src/models`
- ✅ 4 migration file creation `/src/migrations`
- ✅ 1 seeder file creation `/src/seeder`
- ✅ `/register`
- ✅ `/login`
- ✅ `/profile`

### ERD 
![alt text](ERD.pgerd.png)