# CropFit – Agricultural Marketplace Platform

CropFit is a web-based agricultural marketplace platform that connects crop sellers and buyers. It allows sellers to publish crop listings and buyers to submit crop requests, discover suitable listings, and connect with potential sellers through a matching system.

**Live Application:** https://crop-fit-ten.vercel.app/.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Main Features](#main-features)
3. [Technology Stack](#technology-stack)
4. [System Requirements](#system-requirements)
5. [Installation and Setup](#installation-and-setup)
6. [Environment Configuration](#environment-configuration)
7. [Running the Application](#running-the-application)
8. [Database Documentation](#database-documentation)
9. [REST API Documentation](#rest-api-documentation)
10. [Postman API Testing](#postman-api-testing)
11. [User Manual](#user-manual)
12. [Deployment](#deployment)
13. [Project Structure](#project-structure)

---

## Project Overview

CropFit aims to improve the connection between agricultural producers and crop buyers by providing an online platform for managing crop listings, submitting crop requests, and identifying potential matches.

The platform supports two main user roles:

- **Seller:** Creates, manages, and publishes crop listings.
- **Buyer:** Browses available crops, submits crop requests, and views recommended matches.

The system uses a matching mechanism that evaluates crop quantity, price, and location compatibility to help buyers find suitable sellers.

## Main Features

### User Authentication and Account Management
- User registration and login.
- Support for buyer and seller roles.
- Account status checking.
- Role-based application interfaces.

### Seller Features
- Create and manage crop listings.
- Save listings as drafts.
- Edit existing listings.
- Publish, withdraw, and manage listing status.
- Specify crop quantity, price, minimum order, and availability dates.
- View buyer requests and matching information.

### Buyer Features
- Browse available crop listings.
- Filter marketplace listings.
- Submit crop requests with quantity, budget, location, and preferred date.
- View and manage submitted crop requests.
- Cancel open requests.
- View recommended crop matches.
- View match scores and compatibility breakdowns.
- Connect with sellers.

### Crop Matching
The matching system evaluates three main compatibility factors:

| Matching Factor | Weight |
|---|---:|
| Quantity compatibility | 35% |
| Price compatibility | 35% |
| Location compatibility | 30% |
| **Total** | **100%** |

The system also considers listing eligibility, availability dates, minimum order requirements, buyer budget, and distance restrictions.

### Additional Features
- Location selection for agricultural listings and requests.
- Listing availability date display.
- Expired listing filtering in the buyer marketplace.
- Three-day weather forecast for listing pickup locations.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16.4.2 | Web application framework |
| React 19.3.1 | User interface |
| TypeScript 6.0.3 | Type-safe development |
| Supabase | Database and authentication services |
| PostgreSQL | Relational database |
| Tailwind CSS 4 | Styling |
| Vercel | Application deployment |
| Postman | REST API testing |
| Open-Meteo | Weather forecast data |

## System Requirements

Before running the project locally, make sure the following are installed:

- Node.js 20.9.0 or later
- npm
- Git
- Visual Studio Code or another code editor
- A configured Supabase project

## Installation and Setup

### 1. Clone or Download the Repository

Download and extract the CropFit project repository, or clone it using the repository's actual Git URL.

Open the extracted project folder in Visual Studio Code.

If the project folder is already available on your computer, open that folder directly.

### 2. Install Dependencies

Run:

```bash
npm install
```

This installs the dependencies listed in `package.json`.

### 3. Configure Environment Variables

Copy `.env.example` and create a `.env.local` file in the project root.

Add your own Supabase project credentials to `.env.local`.

See [Environment Configuration](#environment-configuration).

### 4. Configure the Database

The application requires a Supabase project with the CropFit database schema, authentication configuration, and required database objects already configured.

See [Database Documentation](#database-documentation) for the available SQL reference files.

## Environment Configuration

The project uses the following environment variables:

| Variable | Requirement | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Required | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required | Supabase publishable key. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Website base URL used for metadata. Defaults to `http://localhost:3000` if not configured. |

Example `.env.local` configuration:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLISHABLE-KEY
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Replace the placeholder values with your own Supabase project credentials.

For production deployment, set `NEXT_PUBLIC_SITE_URL` to the production application URL.

**Important:**
- Never commit `.env.local` to the repository.
- Do not share private credentials or authentication cookies.
- Use `.env.example` as the template for configuring the environment.

### Development Mode

Start the development server:

```bash
npm run dev
```

Open the application at:

http://localhost:3000

### Production Build

Create a production build:

```bash
npm run build
```

### Start the Production Server

After successfully building the application:

```bash
npm run start
```

### TypeScript Type Checking

Run:

```bash
npm run typecheck
```

### Code Formatting

Run:

```bash
npm run format
```

## Database Documentation

The `sql/` directory contains four SQL documentation files describing the existing CropFit database structure and security configuration.

| File | Description |
|---|---|
| `01_tables.sql` | Documents the existing public table structures. |
| `02_constraints.sql` | Documents existing primary keys, foreign keys, and unique constraints. |
| `03_indexes.sql` | Documents existing database indexes. |
| `04_rls_policies.sql` | Documents existing Row Level Security policies. |

**Important Database Notice:**

These SQL files are reference documentation extracted from the existing Supabase database. They are comment-only documentation files and are not database installation or migration scripts.

Do not execute these files to recreate the production database.

The actual database configuration must be available in the connected Supabase project.

## REST API Documentation

CropFit provides eight REST API endpoints.

The complete API documentation, including request parameters, sample request bodies, response formats, authentication requirements, and error responses, is available in:

`docs/API.md`

### API Endpoint Summary

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/session` | Checks the current authentication session. |
| GET | `/api/weather?listingId=` | Retrieves a three-day weather forecast. |
| GET | `/api/listings` | Retrieves available marketplace listings. |
| GET | `/api/listings/{id}` | Retrieves a specific listing. |
| PATCH | `/api/listings/{id}` | Updates a listing's status. |
| GET | `/api/requests` | Retrieves the buyer's crop requests. |
| POST | `/api/requests` | Creates a new crop request. |
| GET | `/api/matches` | Retrieves matching listings for a buyer. |

### Authentication

Protected API endpoints require an authenticated Supabase session cookie.

Users should sign in through the CropFit application before testing protected endpoints.

For complete API details, refer to `docs/API.md`.

## Postman API Testing

The Postman collection is available at:

`docs/CropFit.postman_collection.json`

### Importing the Collection

1. Open Postman.
2. Select **Import**.
3. Choose the `CropFit.postman_collection.json` file.
4. Import the collection named **CropFit REST API**.
5. Configure the collection variables before testing the endpoints.

### Collection Variables

| Variable | Description |
|---|---|
| `baseUrl` | Base URL of the application. Default: `http://localhost:3000` |
| `cookie` | Supabase authentication session cookie. |
| `listingId` | ID of an existing crop listing. |
| `listingStatus` | Listing status used by the update request. |
| `cropTypeId` | ID of an existing crop type. |
| `unitId` | ID of an existing measurement unit. |
| `locationId` | ID of an existing location. |

Use valid test records from your configured database.

For authenticated requests, provide your own valid session cookie in the `cookie` variable. Never share or commit authentication cookies.

Requests that create or modify records should use appropriate test accounts and test data.

## User Manual

The complete user guide for the CropFit Agricultural Marketplace Platform is available in:

`docs/USER_MANUAL.md`

The manual explains how Buyers and Sellers can access and use the main system features, including browsing crop listings, submitting crop requests, viewing recommended matches, and managing seller listings.

## Deployment

CropFit is deployed using Vercel.

**Production Application:**

[https://crop-dgwxshpbj-crop-fit.vercel.app/](https://crop-dgwxshpbj-crop-fit.vercel.app/)

The application requires the appropriate Supabase environment variables to be configured in the Vercel project settings.

For local development, use the installation and setup instructions above.
## Project Structure

```text
Agricultural Marketplace Platform/
│
├── .figma/
│   └── README.md
│
├── docs/
│   ├── API.md
│   └── CropFit.postman_collection.json
│
├── sql/
│   ├── 01_tables.sql
│   ├── 02_constraints.sql
│   ├── 03_indexes.sql
│   └── 04_rls_policies.sql
│
├── src/
│   └── app/
│       └── (frontend)/
│           └── api/
│               ├── listings/
│               │   └── [id]/
│               ├── matches/
│               ├── requests/
│               ├── session/
│               └── weather/
│
├── public/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── next.config.ts
├── tsconfig.json
└── README.md
```
## Project Information

**Project Name:** CropFit – Agricultural Marketplace Platform

**Application Type:** Web-Based Agricultural Marketplace

**Database:** Supabase PostgreSQL

**Deployment Platform:** Vercel

**API Testing Tool:** Postman