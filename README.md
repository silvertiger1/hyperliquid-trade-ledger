# Hyperliquid Trade Ledger API

A dockerized service providing detailed trade history, reconstructed position timelines, and cumulative PnL calculations for Hyperliquid users.

## 🚀 Quick Start (One Command)

```bash
docker-compose up --build
```

The API will be available at `http://localhost:3000`

## 📋 Features

- **Trade History**: Normalized trade fills with filtering by coin and time range
- **Position History**: Time-ordered position states reconstructed from fills
- **PnL Calculations**: Realized PnL, relative returns (with capped normalization), and fee tracking
- **Leaderboard**: Ranked list by volume, PnL, or return percentage (bonus)
- **Datasource Abstraction**: Designed for easy swapping to Insilico-HL / HyperServe

## 🔗 API Endpoints

### GET /v1/trades

Returns normalized trade fills for a user.

**Parameters:**
| Parameter | Required | Description |
|-----------|----------|-------------|
| user | Yes | Wallet address (0x...) |
| coin | No | Filter by coin (e.g., "BTC", "ETH") |
| fromMs | No | Start time in milliseconds |
| toMs | No | End time in milliseconds |
| builderOnly | No | Filter by builder attribution (default: false) |

**Example:**
```bash
curl "http://localhost:3000/v1/trades?user=0x5078c2fbea2b2ad61bc840bc023e35fce56bedb6&coin=ETH"
```

**Response:**
```json
[
  {
    "timeMs": 1681222254710,
    "coin": "ETH",
    "side": "buy",
    "px": 1850.25,
    "sz": 1.5,
    "fee": 0.92,
    "closedPnl": 0,
    "builder": null
  }
]
```

### GET /v1/positions/history

Returns time-ordered position states reconstructed from trade fills.

**Parameters:**
| Parameter | Required | Description |
|-----------|----------|-------------|
| user | Yes | Wallet address (0x...) |
| coin | No | Filter by coin |
| fromMs | No | Start time in milliseconds |
| toMs | No | End time in milliseconds |
| builderOnly | No | Include tainted flag (default: false) |

**Example:**
```bash
curl "http://localhost:3000/v1/positions/history?user=0x5078c2fbea2b2ad61bc840bc023e35fce56bedb6"
```

**Response:**
```json
[
  {
    "timeMs": 1681222254710,
    "coin": "ETH",
    "netSize": 1.5,
    "avgEntryPx": 1850.25
  },
  {
    "timeMs": 1681225000000,
    "coin": "ETH",
    "netSize": 0,
    "avgEntryPx": null
  }
]
```

### GET /v1/pnl

Returns PnL summary for a user.

**Parameters:**
| Parameter | Required | Description |
|-----------|----------|-------------|
| user | Yes | Wallet address (0x...) |
| coin | No | Filter by coin |
| fromMs | No | Start time in milliseconds |
| toMs | No | End time in milliseconds |
| builderOnly | No | Include tainted flag (default: false) |
| maxStartCapital | No | Cap for relative return calculation |

**Relative PnL Calculation:**
```
effectiveCapital = min(equityAtFromMs, maxStartCapital)
returnPct = realizedPnl / effectiveCapital * 100
```

**Example:**
```bash
curl "http://localhost:3000/v1/pnl?user=0x5078c2fbea2b2ad61bc840bc023e35fce56bedb6&maxStartCapital=1000"
```

**Response:**
```json
{
  "realizedPnl": 523.45,
  "returnPct": 52.35,
  "feesPaid": 12.34,
  "tradeCount": 47
}
```

### GET /v1/leaderboard (Bonus)

Returns ranked list of users by specified metric.

**Parameters:**
| Parameter | Required | Description |
|-----------|----------|-------------|
| users | Yes | Comma-separated wallet addresses |
| coin | No | Filter by coin |
| fromMs | No | Start time in milliseconds |
| toMs | No | End time in milliseconds |
| metric | No | 'volume' \| 'pnl' \| 'returnPct' (default: 'pnl') |
| builderOnly | No | Include tainted flag (default: true) |
| maxStartCapital | No | Cap for relative return calculation |

**Example:**
```bash
curl "http://localhost:3000/v1/leaderboard?users=0x1234...,0x5678...&metric=pnl&maxStartCapital=1000"
```

## 🐳 Running with Docker

### Using docker-compose (Recommended)

```bash
# Build and start
docker-compose up --build

# Run in background
docker-compose up -d --build

# Stop
docker-compose down
```

### Using Docker directly

```bash
# Build the image
docker build -t hyperliquid-trade-ledger .

# Run the container
docker run -p 3000:3000 hyperliquid-trade-ledger
```

## 🛠️ Local Development (Without Docker)

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start development server
npm run dev

# Or start production server
npm start
```

## ⚙️ Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| PORT | 3000 | Server port |
| NODE_ENV | production | Environment mode |
| DATASOURCE_TYPE | hyperliquid | Data source type |
| HYPERLIQUID_API_URL | https://api.hyperliquid.xyz | Hyperliquid API URL |
| TARGET_BUILDER | - | Builder address for builder-only mode |

## 📊 Builder-Only Mode Limitations

**Important:** The Hyperliquid public API does not expose builder addresses, only `builderFee` amounts. This means:

1. **True builder attribution is not possible** with the public API alone
2. When `builderOnly=true`, all data is conservatively marked as `tainted=true`
3. Full builder-only filtering requires integration with Insilico-HL or HyperServe

This limitation is acknowledged in the challenge guidelines:
> "If public API doesn't expose builder attribution, teams can implement builder-only as 'best effort' and must clearly document limitations"

### What's Implemented

- ✅ Detection of trades with `builderFee` (indicates builder was involved)
- ✅ `tainted` flag on all responses when `builderOnly=true`
- ✅ Warning messages explaining the limitation
- ❌ Filtering by specific builder address (not possible with public API)

### Future Implementation

The codebase includes a **datasource abstraction layer** (`src/datasources/`) that allows easy integration with Insilico-HL or HyperServe when builder attribution data becomes available:

```javascript
// Current: Hyperliquid public API
const dataSource = createDataSource('hyperliquid');

// Future: Insilico with full builder data
const dataSource = createDataSource('insilico', {
  apiKey: process.env.INSILICO_API_KEY
});
```

## 🧪 Test Wallet Addresses

For testing, you can use any active Hyperliquid wallet. Here are some known addresses:

```
0x5078c2fbea2b2ad61bc840bc023e35fce56bedb6
0x7B7b908c076B9784487180dE92E7161c2982734E
```

## 📁 Project Structure

```
hyperliquid-trade-ledger/
├── src/
│   ├── datasources/
│   │   ├── DataSource.js       # Abstract base class
│   │   ├── HyperliquidDataSource.js  # Hyperliquid API implementation
│   │   └── index.js            # Factory
│   ├── services/
│   │   ├── positionService.js  # Position reconstruction logic
│   │   └── pnlService.js       # PnL calculation logic
│   ├── routes/
│   │   ├── trades.js           # /v1/trades endpoint
│   │   ├── positions.js        # /v1/positions/history endpoint
│   │   ├── pnl.js              # /v1/pnl endpoint
│   │   └── leaderboard.js      # /v1/leaderboard endpoint
│   └── index.js                # Express app entry point
├── Dockerfile
├── docker-compose.yml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## 🔧 Datasource Abstraction

The application implements a datasource abstraction layer as required by the challenge. To add a new data source:

1. Create a new class extending `DataSource` in `src/datasources/`
2. Implement the required methods: `getFills()`, `getClearinghouseState()`, `getAllMids()`, `normalizeFill()`
3. Register it in `src/datasources/index.js`
4. Set `DATASOURCE_TYPE` environment variable

## 📝 Assumptions

1. **Average Cost Method**: Position `avgEntryPx` is calculated using the average cost method
2. **Time Filtering**: When `fromMs`/`toMs` are omitted, all-time data is returned (limited by API's 10,000 most recent fills)
3. **Pagination**: Currently returns up to 2,000 fills per request (API limit). For larger datasets, implement client-side pagination using time ranges
4. **Position Lifecycle**: A position lifecycle starts when `netSize` moves from 0 to non-zero and ends when it returns to 0

## 🎬 Video Demo

[Link to video demo will be added here]

## 📄 License

MIT

## 👤 Author

Andrew - Hyperliquid London Hackathon 2026
