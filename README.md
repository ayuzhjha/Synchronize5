# Synchronize5

React + Vite application.

## Author
AJ

## Getting Started

### Install Dependencies
```bash
npm install
```

### Development
```bash
npm run dev
```

### Campus Ambassador Backend

1. Copy `backend/.env.example` to `backend/.env`.
2. Set `ADMIN_PASSWORD` and a long random `SESSION_SECRET` in that file. Keep it private; it is ignored by Git.
3. Ensure MongoDB is running at the `MONGODB_URI` in the environment file, or set that value to your MongoDB connection string.
4. In one terminal, start the API:

   ```bash
   npm --prefix backend run dev
   ```

5. In another terminal, start the website with `npm run dev`. The Vite server proxies `/api` requests to the backend.

Open `/admin` to sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`. The admin route has no public navigation link. For production, run `npm run build` and `npm --prefix backend start`; the backend serves the built website and API from the same origin.

### Production Build
```bash
npm run build
```
