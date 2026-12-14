# ProCRM

ProCRM is a CRM application with a React/Vite frontend and an Express/Mongoose backend.

## Backend foundation

Requirements: Node.js 20 or newer and an accessible MongoDB Atlas cluster.

1. Open a terminal in `backend`.
2. Install backend dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI` to your Atlas connection string. Keep the real `.env` private; it is ignored by Git.
4. Start the API with `npm run dev` (or `npm start`).
5. Check `http://localhost:5000/api/health`.

The backend exits with an explicit startup error if `MONGODB_URI` is missing or MongoDB cannot be reached. The health endpoint reports the current database connection state. The API is not connected to the frontend.

## Backend structure

```text
backend/
├── config/
│   └── database.js
├── controllers/        # Reserved for API controllers
├── middleware/
│   ├── errorHandler.js
│   └── notFound.js
├── models/
│   ├── Customer.js
│   └── Lead.js
├── routes/
│   └── health.routes.js
├── services/           # Reserved for business logic
├── tests/
│   └── foundation.test.js
├── utils/              # Reserved for shared backend utilities
├── app.js
├── server.js
├── package.json
├── package-lock.json
└── .env.example
```

Run backend checks with `npm test`. Run frontend checks separately from `frontend` with `npm run build` and `npm run lint`.