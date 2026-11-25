# CropFit REST API

This document describes the REST routes implemented in CropFit under `src/app/(frontend)/api/`. It also lists the server actions used by the application screens. Server actions are called by the application itself and are not REST endpoints.

## Basics

| Item | Value |
|---|---|
| Local base URL | `http://localhost:3000` |
| Format | JSON (`Content-Type: application/json` for request bodies) |
| Authentication | Supabase session cookie. Sign in through the CropFit login page first. There are no API keys. |
| Caching | API responses use `Cache-Control: private, no-store`, except `GET /api/session`, which does not explicitly set this header in its route implementation. |
| Authorization | Protected application actions require an active account where enforced by the relevant action. Buyer and seller actions require the appropriate profile. `GET /api/session` is public. `GET /api/weather` requires sign-in and relies on database access policies for listing access. |

### Status codes used

| Code | Meaning |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 400 | Input is missing or invalid |
| 401 | User is not signed in |
| 403 | User does not have the required role or profile |
| 404 | Requested resource not found or unavailable |
| 500 | Unexpected server or application error |
| 502 | Weather service unavailable or returned an invalid response |
| 504 | Weather service timed out |

For server-action errors, the shared helper `statusForError()` determines the HTTP status based on the error message:

- Messages containing `sign in` return 401.
- Messages beginning with `Only`, or containing `no seller profile` or `no buyer profile`, return 403.
- Messages beginning with `Invalid` return 400.
- Messages containing `not found` or `no longer available` return 404.
- Other messages return 500.

The weather route handles its own status codes.

### Error format

Error responses generally use this format:

```json
{
  "error": "Please sign in again."
}
```

Validation errors from `POST /api/requests` may also include a `fieldErrors` object.

## Endpoint summary

| Method | URL | Who can call it | Success |
|---|---|---|---|
| GET | `/api/session` | Anyone | 200 |
| GET | `/api/weather?listingId=` | Signed-in user | 200 |
| GET | `/api/listings` | Signed-in user | 200 |
| GET | `/api/listings/{id}` | Signed-in user | 200 |
| PATCH | `/api/listings/{id}` | Seller who owns the listing | 200 |
| GET | `/api/requests` | Buyer | 200 |
| POST | `/api/requests` | Buyer | 201 |
| GET | `/api/matches` | Buyer | 200 |

---

## GET /api/session

Tells the caller whether they are signed in. This route always returns HTTP 200. A visitor who is not signed in receives `authenticated: false`, not a 401 response.

**Parameters:** None.

**Response 200 — signed in**

```json
{
  "authenticated": true,
  "user": {
    "email": "buyer@example.com",
    "fullName": "Example Buyer",
    "roles": ["BUYER"],
    "accountStatus": "ACTIVE"
  }
}
```

**Response 200 — not signed in**

```json
{
  "authenticated": false
}
```

---

## GET /api/weather

Returns a three-day weather forecast for the pickup location of a listing. Weather data comes from Open-Meteo.com under the CC BY 4.0 license.

**Authentication:** Required.

| Query parameter | Required | Description |
|---|---|---|
| `listingId` | Yes | Positive whole number identifying the listing |

**Response 200**

```json
{
  "place": "San Vicente",
  "days": [
    {
      "date": "2026-11-24",
      "summary": "Partly cloudy",
      "minC": 25,
      "maxC": 32,
      "rainChance": 40
    }
  ],
  "source": "Weather data by Open-Meteo.com (CC BY 4.0)"
}
```

The actual `days` array contains three forecast days. Each day includes the date, weather summary, minimum and maximum temperatures in Celsius, and rain probability. The `rainChance` value may be `null`. The values shown are examples of the response format.

### Errors

| Status code | Description |
|---|---|
| 400 | `listingId` is missing or is not a positive whole number. |
| 401 | The user is not signed in. |
| 404 | The listing was not found, or its pickup location has no valid coordinates. |
| 502 | The weather service failed or returned unexpected data. |
| 504 | The weather service request timed out. |

---

## GET /api/listings

Returns active listings that are still available. The marketplace action supplies the listing data, and this route applies the optional crop and barangay filters.

The results are limited to the newest 200 listings, with no pagination.

**Authentication:** Required.

| Query parameter | Required | Description |
|---|---|---|
| `crop` | No | Keeps listings whose crop name contains the supplied text. The comparison is case-insensitive. |
| `barangay` | No | Keeps listings in the specified barangay. The comparison is exact and case-insensitive. |

**Response 200**

```json id="sgr8nd"
{
  "count": 1,
  "listings": [
    {
      "id": 29,
      "title": "sweet potato",
      "crop": "Sweet Potato",
      "category": "Root Crops",
      "price": 3,
      "unitCode": "kg",
      "unitName": "Kilogram",
      "quantity": 170,
      "minOrder": 20,
      "availableFrom": "2026-11-18",
      "availableUntil": null,
      "description": "",
      "status": "ACTIVE",
      "sellerName": "Verano Rice Farms",
      "sellerType": "FARMER",
      "barangay": "Taft",
      "city": "Surigao City",
      "province": "Surigao del Norte",
      "place": "Taft, Surigao City"
    }
  ]
}
```

If no listings match the filters, the response is:

```json id="ids75z"
{
  "count": 0,
  "listings": []
}
```

### Errors

| Status code | Error |
|---|---|
| 401 | The user is not signed in. |
| 500 | The listings could not be loaded. |



---

## GET /api/requests

Returns the signed-in buyer's own requests.

**Authentication:** Required. A buyer profile is required.

**Response 200**

```json
{
  "count": 1,
  "requests": [
    {
      "id": 12,
      "status": "OPEN"
    }
  ]
}
```

The `count` represents the number of requests returned. The `requests` array may be empty if the buyer has no requests. The values shown are examples of the response format.

### Errors

| Status code | Description |
|---|---|
| 401 | The user is not signed in. |
| 403 | The account does not have a buyer profile. |
| 500 | The requests could not be loaded. |

---

## POST /api/requests

Allows an authenticated buyer to create a request for crops. After the request is saved, the system runs the matching process to find suitable listings.

**Authentication:** Required. A buyer profile is required.

**Request body**

| Field | Required | Description |
|---|---|---|
| `cropTypeId` | Yes | ID of the requested crop type. |
| `unitId` | Yes | ID of the measurement unit. |
| `locationId` | Yes | ID of the buyer's preferred location. |
| `quantity` | Yes | Requested crop quantity. |
| `budget` | Yes | Buyer's budget. |
| `minQuantity` | No | Minimum acceptable quantity. |
| `neededBy` | No | Requested date in `YYYY-MM-DD` format. |
| `maxDistance` | No | Maximum acceptable distance in kilometers. |
| `notes` | No | Additional information about the request. |

**Example request**

```json
{
  "cropTypeId": "3",
  "unitId": "1",
  "locationId": "5",
  "quantity": "100",
  "budget": "5000",
  "minQuantity": "20",
  "neededBy": "2026-12-01",
  "maxDistance": "50",
  "notes": "Prefer freshly harvested crops."
}
```

**Response 201**

```json
{
  "requestId": 12,
  "matchCount": 3
}
```

The `requestId` identifies the newly created request. The `matchCount` indicates how many listings matched the request. It may be `null` if the matching process fails, even though the request was successfully saved.

### Errors

| Status code | Description |
|---|---|
| 400 | The request body is missing, invalid, or contains fields that failed validation. Field-specific errors may be returned in `fieldErrors`. |
| 401 | The user is not signed in. |
| 403 | The account does not have a buyer profile. |
| 500 | The request could not be saved. |

---

## GET /api/matches

Returns matching listings for the buyer's open crop request, ordered by match score.

**Authentication:** Required. The user must have a buyer profile.

| Query parameter | Required | Description |
|---|---|---|
| `requestId` | No | Positive whole number identifying one of the buyer's open requests. If omitted, the newest open request is selected. If the supplied ID does not match one of the buyer's open requests, the application falls back to the newest open request. |

**Response 200**

```json
{
  "requests": [
    {
      "id": 5,
      "label": "Request #5: 100 kg of Tomato in Ampayon, Butuan City — max ₱60.00"
    }
  ],
  "selectedId": 5,
  "matches": [
    {
      "matchId": 31,
      "score": 87.5,
      "quantityScore": 90,
      "priceScore": 85,
      "locationScore": 88,
      "distanceKm": 4.2,
      "status": "NEW",
      "listing": {
        "id": 23,
        "title": "Tomatoes",
        "crop": "Tomato"
      }
    }
  ]
}
```

The example is abbreviated. In the actual response, the `listing` object contains the marketplace listing fields.

If the buyer has no open requests, the response is:

```json
{
  "requests": [],
  "selectedId": null,
  "matches": []
}
```

### Notes

- Matching is recalculated whenever this route is called, so newly available listings can be considered.
- Because matching is recalculated, a GET request can also update stored match records.
- The matching algorithm uses a weighted score:
  - Quantity compatibility: 35%
  - Price compatibility: 35%
  - Location compatibility: 30%
- Matching considers listing eligibility, including active status, availability dates, quantity requirements, minimum order quantity, budget, and distance restrictions.
- When location coordinates are unavailable, the matching logic uses the location-based fallback defined by the matching function.

### Errors

| Code | Error |
|---|---|
| 400 | `requestId must be a positive whole number.` |
| 401 | `Please sign in again.` |
| 403 | `This account has no buyer profile.` |
| 500 | `Could not load your matches.` |

---

## Not REST endpoints: server actions

These functions are used by CropFit screens. They are called by the application itself, not through REST URLs. They are therefore not REST endpoints and are not included as separate requests in the Postman collection.

| Server action | File | Also exposed as |
|---|---|---|
| `loginAction`, `signupAction`, `logoutAction` | `auth-actions.ts` | None |
| `getMarketplaceAction` | `data-actions.ts` | `GET /api/listings` and `GET /api/listings/{id}` |
| `getSellerContactAction` | `data-actions.ts` | None |
| `getMyListingsAction` | `data-actions.ts` | None |
| `createListingAction` | `listing-actions.ts` | None |
| `setListingStatusAction` | `data-actions.ts` | `PATCH /api/listings/{id}` |
| `getBuyerRequestsAction`, `getSellerFitAction` | `data-actions.ts` | None |
| `createRequestAction` | `data-actions.ts` | `POST /api/requests` |
| `getMyRequestsAction` | `data-actions.ts` | `GET /api/requests` |
| `cancelRequestAction`, `getMyOpenRequestsAction` | `data-actions.ts` | None |
| `getMatchDashboardAction` | `data-actions.ts` | `GET /api/matches` |
| `setMatchStatusAction`, `requestMatchAction` | `data-actions.ts` | None |

Signing in and out happen through the application's authentication actions. REST requests that require authentication must use the appropriate Supabase session cookie.

## Known limits

- The marketplace listing results are limited to the newest 200 listings, with no pagination.
- There is currently no REST route for creating listings, cancelling buyer requests, or retrieving a seller's own listing list. These operations are handled through server actions.
- `GET /api/matches` recalculates matching results whenever it is called. It accepts an optional `requestId` query parameter to identify the buyer's open request. If omitted, the newest open request is selected. If the supplied ID does not match one of the buyer's open requests, the newest open request is used instead.