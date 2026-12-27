# 🛒 DynaPricer — Full-Stack Dynamic Pricing Engine

[![Live Application](https://img.shields.io/badge/Live%20App-dynapricer.vercel.app-667744?style=for-the-badge&logo=vercel&logoColor=white)](https://dynapricer.vercel.app/)
[![API Status](https://img.shields.io/badge/Production%20API-Render-285C35?style=for-the-badge&logo=render&logoColor=white)](https://dynamic-pricing-engine-backend.onrender.com/api/health)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://cloud.mongodb.com/)
[![Test Suite](https://img.shields.io/badge/Tests-68%2F68%20Passed-22C55E?style=for-the-badge&logo=jest&logoColor=white)](#-testing)

A full-stack, multi-user **Dynamic Pricing Engine** with **Explainable AI (XAI)** and production-grade authentication (Email/Password + Google OAuth 2.0, HttpOnly JWT cookies, refresh token rotation, and strict per-user data isolation), inspired by algorithmic pricing platforms like **Amazon** and **Flipkart**.

- 🌐 **Live Web Application:** https://dynapricer.vercel.app
- ⚡ **Production API (Render):** https://dynamic-pricing-engine-backend.onrender.com/api
- 📦 **GitHub Repository:** https://github.com/shivambhardwaj70/Dynamic-Pricing-Engine

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Key Features](#2-key-features)
3. [Authentication Features](#3-authentication-features)
4. [Technology Stack](#4-technology-stack)
5. [System Architecture](#5-system-architecture)
6. [Authentication Architecture](#6-authentication-architecture)
7. [Email/Password Registration Flow](#7-emailpassword-registration-flow)
8. [Email/Password Login Flow](#8-emailpassword-login-flow)
9. [Google OAuth Flow](#9-google-oauth-flow)
10. [JWT Access and Refresh Token Lifecycle](#10-jwt-access-and-refresh-token-lifecycle)
11. [Protected API Routes](#11-protected-api-routes)
12. [Multi-User Data Isolation](#12-multi-user-data-isolation)
13. [Database Architecture](#13-database-architecture)
14. [API Endpoints](#14-api-endpoints)
15. [Project Folder Structure](#15-project-folder-structure)
16. [Environment Variable Configuration](#16-environment-variable-configuration)
17. [Local Installation and Setup](#17-local-installation-and-setup)
18. [Running Frontend and Backend](#18-running-frontend-and-backend)
19. [Testing](#19-testing)
20. [Deployment Architecture](#20-deployment-architecture)
21. [Security Considerations](#21-security-considerations)
22. [Future Improvements](#22-future-improvements)
23. [Author and Project Links](#23-author-and-project-links)

---

## 1. Project Overview

DynaPricer enables e-commerce sellers to manage their own product catalog, track warehouse inventory levels, monitor competitor prices, and run a deterministic **4-rule dynamic pricing engine** accompanied by plain-English AI explanations (Google Gemini / OpenAI, with a deterministic fallback).

### The 5 Frontend Screens

1. **Executive Dashboard (`/`):** KPI stat cards, product-specific Recharts pricing trend chart, inventory health distribution bar chart, and recent price recommendation audit table.
2. **Product Catalog (`/products`):** Full CRUD operations for user-owned products with instant search filtering.
3. **Inventory Management (`/inventory`):** Stock level monitoring with status badges (`LOW_STOCK`, `NORMAL_STOCK`, `HIGH_STOCK`).
4. **Competitor Pricing (`/competitors`):** Competitor price feeds (e.g., Amazon, Flipkart) and live comparison metrics.
5. **Pricing Recommendation Engine (`/pricing`):** Interactive product selector, demand selector (`HIGH`, `NORMAL`, `LOW`), optional what-if overrides, rule breakdown, and Explainable AI rationale.

### Authentication Pages

- **Sign In (`/login`):** Email/password login form and **Continue with Google** button.
- **Create Account (`/signup`):** Registration form with validation, password strength rules, confirmation check, and **Continue with Google** button.

---

## 2. Key Features

### The 4 Core Pricing Rules

Pricing is calculated **deterministically** using pure business logic in `backend/src/services/pricingEngine.service.js` (never by generative AI):

| Rule ID | Market Condition | Adjustment | Business Justification |
| :--- | :--- | :---: | :--- |
| **RULE_1** | **High Demand + Low Stock** (`<= 10` units) | **+10%** | **Scarcity Surge:** Maximizes gross margin when demand is high and stock is scarce. |
| **RULE_2** | **Low Demand + High Stock** (`>= 100` units) | **-10%** | **Inventory Clearance:** Encourages turnover when demand is sluggish and stock is surplus. |
| **RULE_3** | **Competitor is Cheaper** | **-5%** | **Price Defense:** Protects market share against lower-priced competitors. |
| **RULE_4** | **Competitor is More Expensive** | **+3%** | **Margin Expansion:** Captures extra margin while remaining below the competitor. |

> **Safety Guardrails:** Final recommended prices are clamped between **50% (floor)** and **200% (ceiling)** of `currentPrice` and rounded to 2 decimal places.

### Why Explainable AI (XAI)?

- **Deterministic Pricing:** Mathematical rules calculate the exact recommended price.
- **AI Explanation Only:** `aiExplanation.service.js` calls Google Gemini (`gemini-1.5-flash`) or OpenAI (`gpt-4o-mini`) to produce a concise 1–2 sentence explanation of the already-calculated numbers.
- **Graceful Fallback:** If no AI API key is configured or the upstream call fails, a deterministic fallback sentence is returned without failing the request.

---

## 3. Authentication Features

Verified directly against the backend and frontend source code:

- **Email & Password Registration (`POST /api/auth/register`):** Backend input validation, email normalization (trim + lowercase), password strength enforcement (`>= 8` characters, at least one letter and one number), duplicate email protection (`409 Conflict`), and mass-assignment prevention (only `{ name, email, password }` accepted; `role` forced to `'user'`).
- **Password Hashing (`bcryptjs`):** Automatic hashing with `BCRYPT_SALT_ROUNDS = 12` in a Mongoose `pre('save')` hook (`hashPasswordIfModified`), hidden from queries via `select: false` and stripped by `toJSON`.
- **Email & Password Login (`POST /api/auth/login`):** Explicit `.select('+password')`, constant-style generic `401` response (`"Invalid email or password"`), and `user.comparePassword()`.
- **JWT Session Handling (`backend/src/utils/jwt.js`):**
  - Short-lived **access token** (`JWT_ACCESS_EXPIRES_IN`, default `15m`) stored in an `HttpOnly` cookie (`accessToken`, `Path=/`).
  - Longer-lived **refresh token** (`JWT_REFRESH_EXPIRES_IN`, default `7d`) with a unique `jti` (`crypto.randomUUID()`), stored in an `HttpOnly` cookie (`refreshToken`, `Path=/api/auth`).
  - **Only SHA-256 hashes** of refresh tokens are saved in MongoDB (`RefreshToken` collection with a TTL index on `expiresAt`).
- **Refresh Token Rotation & Reuse Detection (`POST /api/auth/refresh`):** Every refresh revokes the old token (`revokedAt`, `replacedByTokenHash`) and issues a new pair. Replaying an already-revoked refresh token revokes **all** active refresh tokens for that user.
- **Logout (`POST /api/auth/logout`):** Marks the refresh token hash as revoked in MongoDB and clears both cookies.
- **Google OAuth 2.0 (`POST /api/auth/google`):** Uses Google Identity Services (GSI) on the frontend and `google-auth-library` (`OAuth2Client.verifyIdToken()`) on the backend to verify signature, `audience`, and `email_verified === true`. Issues the **exact same** HttpOnly cookie session as email/password login.
- **Safe Account Linking:** Looks up Google users by `googleId` (`sub`) first. If a local account already exists with the same email, returns **`409 Conflict`** instead of automatically linking solely by email string.
- **Authentication Middleware (`protect`):** Verifies the `accessToken` cookie, rejects expired/tampered/wrong-type tokens, checks user existence in MongoDB, and attaches `req.user` and `req.userId`.
- **Multi-User Data Isolation:** Every `Product`, `Inventory`, `CompetitorPrice`, and `PriceHistory` document stores `userId`, and all controllers filter reads/writes/deletes by `req.user._id`.
- **Frontend Auth Integration:** `AuthContext`, `ProtectedRoute`, `Login.jsx`, `Signup.jsx`, `GoogleSignInButton.jsx`, `Topbar.jsx` account menu with Logout, and Axios `withCredentials: true` with a **deduplicated 401 silent refresh interceptor**.
- **Security Hardening:** Explicit credentialed CORS allowlist (`CLIENT_URL`), `express-rate-limit` on auth endpoints, `createCsrfOriginGuard` checking `Origin`/`Referer` on state-changing requests, and `app.set('trust proxy', 1)` for Render.

---

## 4. Technology Stack

All packages below are verified from `frontend/package.json` and `backend/package.json`.

| Category | Technologies & Libraries |
| :--- | :--- |
| **Frontend** | React `18.3.1`, Vite `6.0.1`, React Router DOM `6.28.0`, Material UI (`@mui/material`, `@mui/icons-material`) `6.1.9`, Emotion (`@emotion/react`, `@emotion/styled`), Axios `1.7.7`, Recharts `2.13.3` |
| **Backend** | Node.js, Express `4.21.2`, Mongoose `9.11.4`, CORS `2.8.6`, `cookie-parser`, `dotenv` `16.4.7`, `morgan` `1.12.1` |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Authentication & Security** | `bcryptjs`, `jsonwebtoken`, `google-auth-library`, `express-rate-limit`, Google Identity Services (browser GSI script), Node.js `crypto` (SHA-256 hashing & UUID `jti`) |
| **AI Integration** | Google Gemini REST API (`gemini-1.5-flash`), optional OpenAI Chat Completions API (`gpt-4o-mini`) |
| **Deployment** | Vercel (Frontend SPA with `vercel.json` rewrites), Render (Backend Node.js Web Service) |
| **Testing & Tooling** | Jest `29.7.0`, Supertest `7.0.0`, Nodemon `3.1.9`, ESLint `9.13.0` |

---

## 5. System Architecture

### Diagram 1: Complete System Architecture

```mermaid
flowchart TD
    User["User Browser"] --> FE["React 18 Frontend (Vercel)"]

    FE -->|"GSI Sign-In"| GSI["Google Identity Services"]
    GSI -->|"Signed Google ID Token"| FE

    FE -->|"HTTPS + HttpOnly Cookies (withCredentials: true)"| BE["Express.js API (Render)"]

    subgraph Backend ["Express Backend Middleware & Modules"]
        CORS["CORS Allowlist + cookie-parser + CSRF Origin Guard"]
        AUTH["Auth Module (/api/auth/* + Rate Limiters)"]
        MW["protect Middleware (jwt.verify)"]
        GVERIFY["google-auth-library (verifyIdToken)"]
        JWT["JWT & Session Service (utils/jwt.js)"]
        PRODS["Product, Inventory & Competitor APIs"]
        ENGINE["4-Rule Dynamic Pricing Engine"]
        XAI["AI Explanation Service (Gemini / OpenAI / Fallback)"]
    end

    BE --> CORS
    CORS --> AUTH
    CORS --> MW
    AUTH --> GVERIFY
    AUTH --> JWT
    MW --> PRODS
    MW --> ENGINE
    ENGINE --> XAI

    AUTH --> DB[("MongoDB Atlas (Users, RefreshTokens, Products, Inventory, CompetitorPrices, PriceHistory)")]
    PRODS --> DB
    ENGINE --> DB
    JWT --> DB
```

---

## 6. Authentication Architecture

Both Email/Password and Google OAuth share the **same `User` Mongoose model**, the **same `issueSessionTokens()` helper**, and the **same `protect` middleware**.

- **No JWTs in `localStorage`:** Tokens live strictly in `HttpOnly` cookies so client-side JavaScript cannot read them (mitigating XSS token theft).
- **Cookie Flags (`getCookieOptions()`):**
  - `httpOnly: true`
  - `secure: true` in production (`NODE_ENV === 'production'`), `false` on local HTTP
  - `sameSite: 'none'` in production (required for cross-origin Vercel ↔ Render cookies), `'lax'` in local dev
  - `path: '/'` for `accessToken` and `path: '/api/auth'` for `refreshToken`
- **Session Bootstrap:** When the React app loads, `AuthContext` calls `GET /api/auth/me`. The browser sends the `HttpOnly` cookie automatically, and the backend returns the sanitized user object.

---

## 7. Email/Password Registration Flow

> **Implementation detail:** `POST /api/auth/register` creates the user account and returns `201 Created` **without** issuing JWT cookies. On the frontend, `AuthContext.register()` immediately follows registration with `POST /api/auth/login` to establish the HttpOnly cookie session.

### Diagram 2: Email/Password Registration Sequence

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend (Signup.jsx / AuthContext)
    participant BE as Express Backend (/api/auth)
    participant AC as auth.controller.js
    participant BC as bcryptjs (12 rounds)
    participant DB as MongoDB Atlas (User & RefreshToken)
    participant JWT as utils/jwt.js

    User->>FE: Submit name, email, password, confirmPassword
    FE->>FE: Client-side validation
    FE->>BE: POST /api/auth/register { name, email, password }
    BE->>AC: register(req, res, next)
    AC->>AC: Validate fields & normalize email (lowercase, trim)
    AC->>DB: User.findOne({ email })
    alt Email already exists
        DB-->>AC: Existing user document
        AC-->>FE: 409 Conflict ("An account with this email already exists")
    else Email is available
        DB-->>AC: null
        AC->>DB: User.create({ name, email, password, authProvider: "local", role: "user" })
        DB->>BC: pre('save') hook: genSalt(12) + hash(password, salt)
        BC-->>DB: Salted bcrypt hash
        DB-->>AC: Saved User document (password excluded)
        AC-->>FE: 201 Created { user }
        FE->>BE: POST /api/auth/login { email, password }
        BE->>DB: User.findOne({ email }).select('+password')
        BE->>BC: user.comparePassword(password)
        BC-->>BE: true
        BE->>JWT: issueSessionTokens(res, user)
        JWT->>DB: RefreshToken.create({ userId, sha256(refreshToken), expiresAt })
        JWT-->>FE: 200 OK + Set-Cookie (HttpOnly accessToken & refreshToken)
        FE-->>User: Redirect to Dashboard (/)
    end
```

---

## 8. Email/Password Login Flow

### Diagram 3: Email/Password Login Sequence

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend (Login.jsx)
    participant BE as Express Backend (/api/auth/login)
    participant AC as auth.controller.js
    participant DB as MongoDB Atlas
    participant BC as bcryptjs
    participant JWT as utils/jwt.js

    User->>FE: Enter email and password
    FE->>BE: POST /api/auth/login { email, password } (withCredentials: true)
    BE->>AC: login(req, res, next)
    AC->>AC: Validate non-empty strings & normalize email
    AC->>DB: User.findOne({ email }).select('+password')
    alt User not found
        DB-->>AC: null
        AC-->>FE: 401 Unauthorized ("Invalid email or password")
    else Google-only account (no local password)
        DB-->>AC: User (authProvider: "google", password: undefined)
        AC-->>FE: 401 Unauthorized ("Please continue with Google")
    else Local account found
        DB-->>AC: User document with password hash
        AC->>BC: user.comparePassword(password)
        alt Password mismatch
            BC-->>AC: false
            AC-->>FE: 401 Unauthorized ("Invalid email or password")
        else Password valid
            BC-->>AC: true
            AC->>JWT: issueSessionTokens(res, user)
            JWT->>JWT: Sign accessToken (15m) & refreshToken (7d, uuid jti)
            JWT->>DB: Save SHA-256 tokenHash in RefreshToken collection
            JWT-->>FE: 200 OK { user } + HttpOnly Set-Cookie headers
            FE-->>User: Navigate to original route or Dashboard (/)
        end
    end
```

---

## 9. Google OAuth Flow

DynaPricer uses **Google Identity Services (GSI)** with backend ID token verification. It does **not** use `GOOGLE_CLIENT_SECRET` or a server-side OAuth redirect URI — instead, Google issues a signed **Google ID Token** to the browser, which the backend verifies using `google-auth-library` before issuing **DynaPricer's own JWT cookies**.

- **Google ID Token:** Signed by Google; used *once* to prove identity to `POST /api/auth/google`.
- **DynaPricer JWT Cookies:** Signed by DynaPricer (`JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`); used for all subsequent API requests.

### Diagram 4: Google OAuth 2.0 Authentication Sequence

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend (GoogleSignInButton.jsx)
    participant GSI as Google Identity Services
    participant BE as Express Backend (/api/auth/google)
    participant GAL as google-auth-library (OAuth2Client)
    participant DB as MongoDB Atlas
    participant JWT as utils/jwt.js

    User->>FE: Click "Continue with Google"
    FE->>GSI: Authenticate user (client_id = VITE_GOOGLE_CLIENT_ID)
    GSI-->>FE: Signed Google ID Token (response.credential)
    FE->>BE: POST /api/auth/google { credential }
    BE->>GAL: verifyIdToken({ idToken: credential, audience: GOOGLE_CLIENT_ID })
    alt Invalid token or audience mismatch
        GAL-->>BE: Throws verification error
        BE-->>FE: 401 Unauthorized ("Invalid or expired Google authentication token")
    else Valid Google ID Token
        GAL-->>BE: Verified payload { sub, email, email_verified, name, picture }
        alt email_verified !== true
            BE-->>FE: 401 Unauthorized ("Google account email must be verified")
        else Email verified
            BE->>DB: User.findOne({ googleId: sub })
            alt Existing Google user
                DB-->>BE: User document
                BE->>JWT: issueSessionTokens(res, user)
                JWT->>DB: Save hashed refreshToken
                JWT-->>FE: 200 OK { user } + HttpOnly DynaPricer JWT cookies
            else No googleId match
                BE->>DB: User.findOne({ email: normalizedEmail })
                alt Existing local email/password account
                    DB-->>BE: Local User document
                    BE-->>FE: 409 Conflict (no automatic linking; sign in with password)
                else Brand-new user
                    BE->>DB: User.create({ name, email, authProvider: "google", googleId: sub, emailVerified: true })
                    DB-->>BE: Created User document
                    BE->>JWT: issueSessionTokens(res, user)
                    JWT->>DB: Save hashed refreshToken
                    JWT-->>FE: 201 Created { user } + HttpOnly DynaPricer JWT cookies
                end
            end
        end
    end
```

---

## 10. JWT Access and Refresh Token Lifecycle

Both **refresh token rotation** and **server-side revocation with reuse detection** are implemented in `backend/src/controllers/auth.controller.js` and `backend/src/models/RefreshToken.js`.

### Diagram 5: JWT Access & Refresh Token Lifecycle

```mermaid
flowchart LR
    Login["Login / Google Auth"] --> Issue["issueSessionTokens()"]
    Issue --> Access["accessToken Cookie (15m, Path=/)"]
    Issue --> Refresh["refreshToken Cookie (7d, Path=/api/auth, unique jti)"]
    Issue --> DBStore["MongoDB RefreshToken (SHA-256 tokenHash + TTL expiresAt)"]

    Access --> Validate{"protect middleware (jwt.verify)"}
    Validate -->|"Valid & type=access"| Allowed["Allow API Request"]
    Validate -->|"Expired (401)"| Silent["Axios Silent Refresh (deduplicated refreshPromise)"]

    Silent --> CallRefresh["POST /api/auth/refresh"]
    Refresh --> CallRefresh
    CallRefresh --> CheckDB{"tokenHash in DB?"}
    CheckDB -->|"Already revoked (reuse!)"| RevokeAll["Revoke ALL user sessions + Clear Cookies -> 401"]
    CheckDB -->|"Active & unexpired"| Rotate["Issue New Pair + Mark Old revokedAt & replacedByTokenHash"]
    Rotate --> Access
    Rotate --> Refresh

    Logout["POST /api/auth/logout"] --> RevokeOne["Mark tokenHash revokedAt in DB + Clear Cookies"]
```

---

## 11. Protected API Routes

All business API routes (`/api/products`, `/api/inventory`, `/api/competitor-prices`, `/api/pricing`, and `/api/auth/me`) require the `protect` middleware. Only `/api/health` and the auth entry routes (`/register`, `/login`, `/google`, `/refresh`, `/logout`) are public.

> **Routing Note:** In `backend/src/routes/pricing.routes.js`, `protect` is attached **per route** (rather than `router.use(protect)`) because `app.js` also mounts `pricingRoutes` at `/api` for compatibility aliases. This ensures unknown `/api/*` paths still return `404 Not Found` instead of `401 Unauthorized`.

### Diagram 6: Protected API Request Lifecycle

```mermaid
sequenceDiagram
    participant UI as React Page (e.g., Dashboard / Products)
    participant AX as Axios Client (withCredentials: true)
    participant RT as Express Route + protect Middleware
    participant CT as Controller
    participant DB as MongoDB Atlas

    UI->>AX: productsApi.getAll()
    AX->>RT: GET /api/products (Cookie: accessToken)
    RT->>RT: jwt.verify(accessToken, JWT_ACCESS_SECRET)
    alt Valid token & user exists
        RT->>DB: User.findById(decoded.sub)
        DB-->>RT: User document -> req.user
        RT->>CT: next() -> getAllProducts(req, res)
        CT->>DB: Product.find({ userId: req.user._id })
        DB-->>CT: User-owned products
        CT-->>AX: 200 OK { success, count, data }
        AX-->>UI: Render user's products
    else Missing / invalid token (401)
        RT-->>AX: 401 Unauthorized
        AX->>RT: POST /api/auth/refresh (deduplicated single promise)
        alt Refresh succeeds
            RT-->>AX: 200 OK + fresh HttpOnly cookies
            AX->>RT: Retry original GET /api/products
            RT-->>AX: 200 OK { data }
            AX-->>UI: Seamless data render
        else Refresh fails / session expired
            RT-->>AX: 401 Unauthorized
            AX->>UI: onAuthFailure() clears AuthContext -> redirect to /login
        end
    end
```

---

## 12. Multi-User Data Isolation

Every database query in `product.controller.js`, `inventory.controller.js`, `competitor.controller.js`, and `pricing.controller.js` derives the owner ID **strictly from `req.user._id`** (never from `req.body.userId`).

- **Create:** Overwrites/assigns `userId: req.user._id`.
- **Read:** Filters every listing by `{ userId: req.user._id }`.
- **Update / Delete (IDOR Prevention):** Combines `{ _id: id, userId: req.user._id }` inside a single MongoDB query. Accessing another user's ID returns `404 Not Found` without confirming the record exists.
- **Dual-ID Inventory Protection:** `PUT /api/inventory/:id` checks both `{ _id: id, userId: req.user._id }` and `{ productId: id, userId: req.user._id }`.
- **Cascade Delete:** `DELETE /api/products/:id` deletes the owner's `Inventory`, `CompetitorPrice`, and `PriceHistory` records tied to `{ productId: id, userId: req.user._id }`.
- **User-Specific Dashboard:** `Dashboard.jsx` aggregates KPIs and Recharts graphs from the four scoped endpoints, making all analytics automatically user-specific.

### Diagram 7: Multi-User Data Isolation

```mermaid
flowchart LR
    UA["User A (req.user._id = A)"] -->|"GET /api/products"| Q1["Product.find({ userId: A })"]
    UB["User B (req.user._id = B)"] -->|"GET /api/products"| Q2["Product.find({ userId: B })"]

    UA -->|"GET /api/pricing/history"| H1["PriceHistory.find({ userId: A })"]
    UB -->|"GET /api/pricing/history"| H2["PriceHistory.find({ userId: B })"]

    UA -->|"PUT / DELETE /api/products/:idOfB"| IDOR["findOne({ _id: idOfB, userId: A })"]
    IDOR -->|"No match"| Deny["404 Not Found (IDOR Blocked)"]

    Q1 --> DBA[("User A's Products & History")]
    H1 --> DBA
    Q2 --> DBB[("User B's Products & History")]
    H2 --> DBB
```

---

## 13. Database Architecture

### Diagram 8: Database ER Diagram

Fields and relationships reflect the actual Mongoose schemas in `backend/src/models/`:

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : "owns"
    USER ||--o{ PRODUCT : "owns"
    USER ||--o{ INVENTORY : "owns"
    USER ||--o{ COMPETITOR_PRICE : "owns"
    USER ||--o{ PRICE_HISTORY : "owns"

    PRODUCT ||--o| INVENTORY : "has stock record"
    PRODUCT ||--o{ COMPETITOR_PRICE : "tracked by"
    PRODUCT ||--o{ PRICE_HISTORY : "logs recommendations"

    USER {
        ObjectId _id PK
        String name
        String email UK
        String password "select:false, local only"
        String authProvider "local | google"
        String googleId "partial unique index"
        Boolean emailVerified
        String avatar
        String role "user | admin"
        Date createdAt
        Date updatedAt
    }

    REFRESH_TOKEN {
        ObjectId _id PK
        ObjectId userId FK
        String tokenHash UK "SHA-256 hash"
        Date expiresAt "TTL index"
        Date revokedAt
        String replacedByTokenHash
        Date createdAt
        Date updatedAt
    }

    PRODUCT {
        ObjectId _id PK
        ObjectId userId FK
        String productName
        String category
        Number currentPrice
        Date createdAt
        Date updatedAt
    }

    INVENTORY {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId productId FK "unique 1-to-1"
        Number availableQuantity
        Date createdAt
        Date updatedAt
    }

    COMPETITOR_PRICE {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId productId FK
        String competitorName
        Number competitorPrice
        Date createdAt
        Date updatedAt
    }

    PRICE_HISTORY {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId productId FK
        Number oldPrice
        Number recommendedPrice
        String reason
        String aiExplanation
        Array appliedRules "rule, name, adjustmentPercentage"
        Date createdAt
        Date updatedAt
    }
```

---

## 14. API Endpoints

**Local Base URL:** `http://localhost:5001/api`  
**Production Base URL:** `https://dynamic-pricing-engine-backend.onrender.com/api`

### Health & Authentication Routes

| Method | Endpoint | Auth | Purpose | Request Body / Params | Expected Response |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `GET` | `/health` | Public | Server health check | *None* | `200` `{ success, message }` |
| `POST` | `/auth/register` | Public *(rate-limited)* | Register local account | `{ name, email, password }` | `201` `{ success, message, data: { user } }` / `400` / `409` |
| `POST` | `/auth/login` | Public *(rate-limited)* | Email/password login | `{ email, password }` | `200` `{ user }` + HttpOnly cookies / `401` |
| `POST` | `/auth/google` | Public *(rate-limited)* | Google OAuth ID token login/signup | `{ credential }` | `200` or `201` `{ user }` + HttpOnly cookies / `401` / `409` |
| `POST` | `/auth/refresh` | Refresh cookie *(rate-limited)* | Rotate refresh token & issue new access token | Cookie: `refreshToken` | `200` `{ user }` + rotated cookies / `401` |
| `POST` | `/auth/logout` | Public | Revoke refresh token & clear auth cookies | Optional Cookie: `refreshToken` | `200` `{ success, message }` |
| `GET` | `/auth/me` | Required (`protect`) | Restore authenticated user session | Cookie: `accessToken` | `200` `{ success, data: { user } }` / `401` |

### Product, Inventory, Competitor & Pricing Routes

| Method | Endpoint | Auth | Purpose | Request Body / Params | Expected Response |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `POST` | `/products` | Required | Create user-owned product | `{ productName, category, currentPrice }` | `201` `{ success, message, data }` |
| `GET` | `/products` | Required | List user's products | *None* | `200` `{ success, count, data }` |
| `GET` | `/products/:id` | Required | Get single user-owned product | Path `:id` | `200` `{ success, data }` / `404` |
| `PUT` | `/products/:id` | Required | Update user-owned product | Path `:id`, `{ productName, category, currentPrice }` | `200` `{ success, message, data }` / `404` |
| `DELETE` | `/products/:id` | Required | Delete product & cascade delete inventory, competitors, history | Path `:id` | `200` `{ success, message, data }` / `404` |
| `POST` | `/inventory` | Required | Initialize inventory for user's product | `{ productId, availableQuantity }` | `201` `{ success, message, data }` / `400` / `404` |
| `GET` | `/inventory` | Required | List user's inventory with `stockStatus` | Optional `?status=low` or `?status=high` | `200` `{ success, count, data }` |
| `PUT` | `/inventory/:id` | Required | Update stock by inventory `_id` or `productId` | Path `:id`, `{ availableQuantity }` | `200` `{ success, message, data }` / `400` / `404` |
| `POST` | `/competitor-prices` | Required | Add or update competitor price | `{ productId, competitorName, competitorPrice }` | `201` `{ success, message, data }` / `404` |
| `GET` | `/competitor-prices` | Required | List user's competitor price feeds | Optional `?productId=...` | `200` `{ success, count, data }` |
| `PUT` | `/competitor-prices/:id` | Required | Update competitor record | Path `:id`, `{ competitorPrice, competitorName }` | `200` `{ success, message, data }` / `404` |
| `GET` | `/competitor-prices/compare/:productId` | Required | Compare product price vs competitors | Path `:productId` | `200` `{ success, data }` / `404` |
| `POST` | `/pricing/calculate-price` | Required | Calculate dynamic price, AI explanation & save history | `{ productId, demand, manualCompetitorPrice, manualStockQuantity }` | `200` `{ success, message, data }` / `400` / `404` |
| `GET` | `/pricing/history` | Required | List user's pricing audit history | Optional `?productId=...` | `200` `{ success, count, data }` |
| `GET` | `/pricing/history/:productId` | Required | Filter history by product ID | Path `:productId` | `200` `{ success, count, data }` |
| `GET` | `/pricing/pricing-history` | Required | Alias for pricing history | Optional `?productId=...` | `200` `{ success, count, data }` |

> Compatibility aliases mounted at `/api` also expose `POST /api/calculate-price`, `GET /api/history`, `GET /api/history/:productId`, and `GET /api/pricing-history`.

---

## 15. Project Folder Structure

```text
Dynamic-Pricing-Engine/
├── README.md
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── src/
│   │   ├── server.js                          # Loads env, connects MongoDB, starts HTTP server
│   │   ├── app.js                             # Trust proxy, CORS, cookies, CSRF guard, routes, error handlers
│   │   ├── config/
│   │   │   └── db.js                          # Mongoose Atlas connection
│   │   ├── models/
│   │   │   ├── User.js                        # Shared local + Google user schema + bcrypt hook
│   │   │   ├── RefreshToken.js                # Hashed refresh tokens + TTL index
│   │   │   ├── Product.js                     # User-owned product catalog
│   │   │   ├── Inventory.js                   # User-owned 1-to-1 stock records
│   │   │   ├── CompetitorPrice.js             # User-owned competitor feeds
│   │   │   └── PriceHistory.js                # User-owned pricing audit trail
│   │   ├── controllers/
│   │   │   ├── auth.controller.js             # register, login, refresh, logout, getMe, googleAuth
│   │   │   ├── health.controller.js
│   │   │   ├── product.controller.js          # User-scoped CRUD + cascade delete
│   │   │   ├── inventory.controller.js        # User-scoped stock management
│   │   │   ├── competitor.controller.js       # User-scoped feeds & comparisons
│   │   │   └── pricing.controller.js          # User-scoped pricing engine & history
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── health.routes.js
│   │   │   ├── product.routes.js
│   │   │   ├── inventory.routes.js
│   │   │   ├── competitor.routes.js
│   │   │   └── pricing.routes.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js             # protect() & restrictTo()
│   │   │   ├── csrf.middleware.js             # Origin/Referer CSRF protection
│   │   │   ├── rateLimit.middleware.js        # authLimiter & refreshLimiter
│   │   │   ├── notFound.js
│   │   │   └── errorHandler.js                # Validation, CastError, 11000, JWT errors
│   │   ├── services/
│   │   │   ├── pricingEngine.service.js       # Pure 4-rule pricing engine
│   │   │   └── aiExplanation.service.js       # Gemini / OpenAI XAI + fallback
│   │   └── utils/
│   │       ├── jwt.js                         # Signing, verifying, SHA-256 hash, cookie helpers
│   │       └── seed.js                        # Demo data seeder (linked to demo user)
│   └── tests/
│       ├── aiExplanation.test.js
│       ├── auth.test.js
│       ├── authMiddleware.test.js
│       ├── dataIsolation.test.js
│       ├── googleAuth.test.js
│       ├── health.test.js
│       ├── pricingEngine.test.js
│       └── security.test.js
└── frontend/
    ├── package.json
    ├── vite.config.js                         # Dev server (5173) + /api proxy to 5001
    ├── vercel.json                            # SPA fallback rewrite rules
    ├── .env.example
    └── src/
        ├── main.jsx                           # ThemeProvider, MotionProvider, ToastProvider, AuthProvider
        ├── App.jsx                            # Lazy-loaded public & protected routes
        ├── api/
        │   └── client.js                      # Axios withCredentials + deduplicated 401 refresh
        ├── context/
        │   └── AuthContext.jsx                # Auth state, login, register, googleLogin, logout
        ├── theme/
        │   └── index.js                       # Olive Green + White MUI theme tokens
        ├── components/
        │   ├── auth/
        │   │   ├── ProtectedRoute.jsx
        │   │   └── GoogleSignInButton.jsx     # Loads Google Identity Services (GSI)
        │   ├── layout/
        │   │   ├── AppShell.jsx
        │   │   ├── Topbar.jsx                 # Nav bar, API health, 3D toggle, user menu & Logout
        │   │   └── Sidebar.jsx                # Legacy unused component
        │   └── common/                        # Shared cards, loaders, badges, error boundary, toasts
        └── pages/
            ├── Login.jsx
            ├── Signup.jsx
            ├── Dashboard.jsx
            ├── Products.jsx
            ├── Inventory.jsx
            ├── Competitors.jsx
            └── Pricing.jsx
```

---

## 16. Environment Variable Configuration

> **Security Warning:** All `VITE_*` frontend variables are embedded directly into the public browser bundle. **Never** put JWT secrets, database URIs, or private API keys in `frontend/.env`.

### Backend (`backend/.env` / Render)

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `5000` (use `5001` locally to match Vite proxy) | Express server port |
| `NODE_ENV` | Production | *unset* | Set to `production` on Render (`secure: true`, `sameSite: 'none'`) |
| `MONGODB_URI` | **Yes** | — | MongoDB Atlas connection string |
| `CLIENT_URL` | **Yes** (prod) | `http://localhost:5173` | Allowed CORS/CSRF origin(s), comma-separated |
| `JWT_ACCESS_SECRET` | **Yes** | — | Secret key used to sign/verify access tokens |
| `JWT_REFRESH_SECRET` | **Yes** | — | Separate secret key used to sign/verify refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token lifetime |
| `GOOGLE_CLIENT_ID` | For Google OAuth | — | Google Web OAuth 2.0 Client ID (used as `audience` in `verifyIdToken`) |
| `AI_PROVIDER` | No | `gemini` | `gemini` or `openai` |
| `GEMINI_API_KEY` | No | — | Google Gemini API key (falls back to template if unset) |
| `OPENAI_API_KEY` | No | — | OpenAI API key when `AI_PROVIDER=openai` |
| `DEMO_USER_EMAIL` | No | `demo@dynapricer.com` | Optional owner email used by `npm run seed` |
| `DEMO_USER_PASSWORD` | No | random generated | Optional demo password used by `npm run seed` |

> **No `GOOGLE_CLIENT_SECRET` or redirect URI is required** because DynaPricer uses Google Identity Services with backend ID token verification.

### Frontend (`frontend/.env` / Vercel)

| Variable | Required | Default | Purpose |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | **Yes** (prod) | `http://localhost:5001/api` | Express backend API base URL |
| `VITE_GOOGLE_CLIENT_ID` | For Google OAuth | — | Same Google Web OAuth 2.0 Client ID as backend `GOOGLE_CLIENT_ID` |

Generate strong JWT secrets locally:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

## 17. Local Installation and Setup

### Prerequisites

- **Node.js** v18+
- **MongoDB Atlas** cluster (or local MongoDB instance)
- Optional: **Google Cloud OAuth 2.0 Web Client ID** (add `http://localhost:5173` and `https://dynapricer.vercel.app` under *Authorized JavaScript origins*)

### Clone & Install

```bash
git clone https://github.com/shivambhardwaj70/Dynamic-Pricing-Engine.git
cd Dynamic-Pricing-Engine

# Backend dependencies
cd backend && npm install

# Frontend dependencies
cd ../frontend && npm install
```

Create `backend/.env` and `frontend/.env` using the placeholders from [Environment Variable Configuration](#16-environment-variable-configuration). Both `.env` files are ignored by Git.

---

## 18. Running Frontend and Backend

### Terminal 1 — Backend

```bash
cd backend
npm run dev      # Starts Nodemon on PORT (e.g. http://localhost:5001)
```

Optional demo database seed (attaches sample catalog records to `DEMO_USER_EMAIL`):

```bash
cd backend
npm run seed
```

### Terminal 2 — Frontend

```bash
cd frontend
npm run dev      # Starts Vite on http://localhost:5173
```

Production build check:

```bash
cd frontend
npm run build
```

---

## 19. Testing

Run the automated Jest + Supertest suite from `backend/`:

```bash
cd backend
npm test
```

Latest verified result: **8/8 test suites passed, 68/68 tests passed**.

| Test Suite | Coverage |
| :--- | :--- |
| `tests/health.test.js` | Health check (`200`) and 404 JSON fallback |
| `tests/pricingEngine.test.js` | Rules 1–4, combined rules, 50%–200% safety guardrails |
| `tests/aiExplanation.test.js` | Deterministic AI fallback explanations |
| `tests/auth.test.js` | User schema, bcrypt hashing, `toJSON`, register validation, duplicate email (`409`), login cookies, refresh rotation, reuse detection, logout |
| `tests/authMiddleware.test.js` | Missing/tampered/expired/wrong-type tokens, deleted users, `GET /api/auth/me`, protected routes, `/api` 404 preservation |
| `tests/googleAuth.test.js` | Missing credential, missing config, invalid token, unverified email, existing Google user, `409` local email conflict, new Google user |
| `tests/dataIsolation.test.js` | Spoofed `userId` ignored, per-user filtering, IDOR blocking across products, inventory (dual-ID), competitors, and pricing |
| `tests/security.test.js` | `trust proxy`, untrusted `Origin`/`Referer` blocking (`403`), allowed origin, safe GET passthrough |

---

## 20. Deployment Architecture

### Diagram 9: Production Deployment Architecture

```mermaid
flowchart LR
    Browser["User Browser (HTTPS)"] -->|"SPA Load"| Vercel["Vercel (React 18 + Vite Build)"]
    Vercel -->|"VITE_API_BASE_URL + withCredentials: true"| Render["Render (Express.js Web Service, trust proxy=1)"]
    Browser <-->|"GSI Popup (VITE_GOOGLE_CLIENT_ID)"| GSI["Google Identity Services"]
    Render -->|"verifyIdToken(GOOGLE_CLIENT_ID)"| GoogleCerts["Google Public Keys / Auth"]
    Render -->|"MONGODB_URI (TLS)"| Atlas["MongoDB Atlas"]
    Render -.->|"Optional GEMINI_API_KEY / OPENAI_API_KEY"| AI["Gemini / OpenAI API"]
```

- **Vercel:** Uses `frontend/vercel.json` to rewrite SPA routes (`/login`, `/signup`, `/products`, etc.) to `index.html`.
- **Render:** Runs with `NODE_ENV=production` and `app.set('trust proxy', 1)` so cookies use `Secure; HttpOnly; SameSite=None` and `express-rate-limit` tracks real client IPs.
- **CORS & CSRF:** `CLIENT_URL` on Render must match `https://dynapricer.vercel.app` (no trailing slash).

---

## 21. Security Considerations

- **Password Security:** `bcryptjs` with salt factor `12`; plaintext passwords are never stored or returned.
- **Cookie-Based Sessions:** `HttpOnly` cookies prevent XSS JavaScript access to tokens; `refreshToken` is path-restricted to `/api/auth`.
- **Hashed Refresh Tokens & Rotation:** Only SHA-256 hashes are stored in MongoDB, with automatic TTL expiration and reuse-attack session revocation.
- **IDOR & Mass-Assignment Defense:** `userId` and `role` are never trusted from request payloads; every resource query scopes by `req.user._id`.
- **Google Token Verification:** ID tokens are verified cryptographically on the backend with explicit `audience` and `email_verified` checks; conflicting local email accounts are never silently auto-linked.
- **CSRF & CORS:** Explicit origin allowlist (`credentials: true`) paired with `Origin`/`Referer` verification on `POST`, `PUT`, `PATCH`, and `DELETE`.
- **Rate Limiting:** Brute-force protection via `express-rate-limit` on `/register`, `/login`, `/google`, and `/refresh`.
- **Secret Hygiene:** All secrets reside in ignored `.env` files / platform env vars and are never hardcoded.

---

## 22. Future Improvements

- Explicit, user-confirmed account linking flow (allow a signed-in local user to link Google after verifying ownership).
- Email verification and password-reset flow for local accounts.
- End-to-end (E2E) browser tests with Playwright or Cypress against a test MongoDB instance.
- Scheduled competitor price scraping / webhook ingestion for live market feeds.
- Role-based admin analytics dashboard utilizing the existing `restrictTo()` middleware.

---

## 23. Author and Project Links

- **Author:** Shivam Bhardwaj
- **GitHub Repository:** https://github.com/shivambhardwaj70/Dynamic-Pricing-Engine
- **Live Application:** https://dynapricer.vercel.app
- **Production API:** https://dynamic-pricing-engine-backend.onrender.com/api
