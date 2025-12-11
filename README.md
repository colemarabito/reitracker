# Real Estate Portfolio Tracker

**Professional real estate portfolio management** with live Zillow Zestimates, cash flow analysis, and comprehensive investment metrics.

## ✨ Features

### 📊 Dashboard
- Total portfolio value with historical trends
- Asset allocation by property type
- Key metrics at a glance

### 🏠 Property Management
- Add properties with automatic Zillow lookup
- Property images from Zillow
- Beds, baths, sqft auto-populated
- Track purchase price vs current value

### 💰 Financial Analysis
- **Zestimate** - Live property valuations
- **Rent Zestimate** - Rental income estimates
- **Cap Rate** - Capitalization rate calculation
- **Cash-on-Cash Return** - Annual cash flow / total investment
- **ROI** - Total return on investment
- **Monthly Cash Flow** - Rent - (Mortgage + Taxes + Insurance + HOA)

### 📈 Analytics
- Property comparison charts
- Top performers by cash flow, cap rate, ROI
- Portfolio-wide metrics

### 💵 Cash Flow View
- Complete breakdown by property
- Income vs expenses analysis
- Mortgage calculator built-in

## 🚀 Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 🌐 Deploy to Vercel

### Option 1: Vercel Dashboard
1. Go to [vercel.com/new](https://vercel.com/new)
2. Import this folder
3. Click Deploy

### Option 2: GitHub
1. Push to GitHub
2. Connect repo to Vercel
3. Auto-deploys on every push

## 🔑 API

The Zillow API (via RapidAPI) is pre-configured. Just add properties and click "Get Zestimate from Zillow"!

To use your own API key, set the environment variable:
```
RAPIDAPI_KEY=your_key_here
```

## 📱 How It Works

1. **Add a property** - Enter the address
2. **Get Zestimate** - Fetches current value, rent estimate, property details, and images from Zillow
3. **Enter financials** - Purchase price, mortgage details, expenses
4. **Track performance** - Monitor cash flow, equity, and ROI over time

## Tech Stack

- **Next.js 14** - React framework
- **Tailwind CSS** - Styling
- **Recharts** - Charts and visualizations
- **Lucide React** - Icons
- **Zillow API** - Property data via RapidAPI
