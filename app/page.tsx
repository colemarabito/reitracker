'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, ComposedChart,
} from 'recharts';
import {
  Home, Plus, TrendingUp, DollarSign, Building2, X, Search, Loader2,
  ChevronRight, Trash2, RefreshCw, MapPin, Bed, Bath, Maximize2,
  Calendar, Percent, PiggyBank, Calculator, FileText, Download,
  ChevronDown, ExternalLink, Image as ImageIcon, History, AlertCircle,
  CheckCircle2, Clock, ArrowUpRight, ArrowDownRight, Wallet, Target,
  TrendingDown, BarChart3, Activity,
} from 'lucide-react';

// Types
interface PriceHistoryEvent {
  date: string;
  price: number;
  event: string;
}

interface Property {
  id: string;
  zpid?: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  
  // Purchase info
  purchasePrice: number;
  purchaseDate: string;
  
  // Current values
  currentValue: number;
  zestimate?: number;
  rentZestimate?: number;
  
  // Property details
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  lotSize?: number;
  yearBuilt?: number;
  propertyType: 'single-family' | 'condo' | 'townhouse' | 'multi-family';
  homeType?: string;
  
  // Financials
  monthlyRent?: number;
  monthlyMortgage?: number;
  monthlyTaxes?: number;
  monthlyInsurance?: number;
  monthlyHOA?: number;
  otherExpenses?: number;
  
  // Loan info
  loanAmount?: number;
  interestRate?: number;
  loanTerm?: number; // years
  downPayment?: number;
  
  // History
  priceHistory?: PriceHistoryEvent[];
  historicalData: { year: number; value: number }[];
  
  // Images
  imageUrl?: string;
  images?: string[];
  
  // Meta
  notes?: string;
  lastUpdated?: string;
}

// Constants
const PROPERTY_TYPES = [
  { value: 'single-family', label: 'Single Family', icon: '🏠' },
  { value: 'condo', label: 'Condo', icon: '🏢' },
  { value: 'townhouse', label: 'Townhouse', icon: '🏘️' },
  { value: 'multi-family', label: 'Multi-Family', icon: '🏗️' },
];

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

const COLORS = {
  emerald: '#10b981',
  teal: '#14b8a6',
  cyan: '#06b6d4',
  violet: '#8b5cf6',
  amber: '#f59e0b',
  rose: '#f43f5e',
  blue: '#3b82f6',
};

const CHART_COLORS = [COLORS.emerald, COLORS.teal, COLORS.cyan, COLORS.violet, COLORS.amber];

// Utility functions
const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
};

const formatCompact = (value: number): string => {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(0)}K`;
  return formatCurrency(value);
};

const formatPercent = (value: number): string => {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
};

const formatNumber = (value: number): string => {
  return new Intl.NumberFormat('en-US').format(value);
};

// Generate historical data based on current value
const generateHistoricalData = (
  currentValue: number,
  purchaseDate: string,
  purchasePrice: number,
  priceHistory?: PriceHistoryEvent[]
): { year: number; value: number }[] => {
  const currentYear = new Date().getFullYear();
  const purchaseYear = new Date(purchaseDate).getFullYear();
  const startYear = Math.max(currentYear - 10, purchaseYear);
  const years: number[] = [];

  for (let year = startYear; year <= currentYear; year++) {
    years.push(year);
  }

  // If we have price history, use it
  if (priceHistory && priceHistory.length > 0) {
    const historyByYear: Record<number, number> = {};
    priceHistory.forEach(event => {
      const year = new Date(event.date).getFullYear();
      if (event.price > 0) {
        historyByYear[year] = event.price;
      }
    });

    return years.map(year => ({
      year,
      value: historyByYear[year] || 
             (year === currentYear ? currentValue : 
              year === purchaseYear ? purchasePrice : 
              Math.round(purchasePrice * Math.pow(1.04, year - purchaseYear)))
    }));
  }

  // Generate estimated history
  const totalYears = currentYear - startYear || 1;
  const startValue = startYear === purchaseYear ? purchasePrice : purchasePrice * Math.pow(1.04, startYear - purchaseYear);

  return years.map((year, index) => {
    if (year === currentYear) return { year, value: currentValue };
    const progress = index / totalYears;
    const baseValue = startValue + (currentValue - startValue) * progress;
    const variation = baseValue * (Math.random() * 0.03 - 0.015);
    return { year, value: Math.round(baseValue + variation) };
  });
};

// Calculate mortgage payment
const calculateMortgage = (principal: number, annualRate: number, years: number): number => {
  if (principal <= 0 || annualRate <= 0 || years <= 0) return 0;
  const monthlyRate = annualRate / 100 / 12;
  const numPayments = years * 12;
  return principal * (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / (Math.pow(1 + monthlyRate, numPayments) - 1);
};

// Calculate investment metrics
const calculateMetrics = (property: Property) => {
  const monthlyRent = property.monthlyRent || 0;
  const annualRent = monthlyRent * 12;
  
  const monthlyMortgage = property.monthlyMortgage || 
    (property.loanAmount && property.interestRate && property.loanTerm
      ? calculateMortgage(property.loanAmount, property.interestRate, property.loanTerm)
      : 0);
  
  const monthlyTaxes = property.monthlyTaxes || Math.round(property.currentValue * 0.012 / 12);
  const monthlyInsurance = property.monthlyInsurance || Math.round(property.currentValue * 0.003 / 12);
  const monthlyHOA = property.monthlyHOA || 0;
  const otherExpenses = property.otherExpenses || 0;
  
  const totalMonthlyExpenses = monthlyMortgage + monthlyTaxes + monthlyInsurance + monthlyHOA + otherExpenses;
  const monthlyCashFlow = monthlyRent - totalMonthlyExpenses;
  const annualCashFlow = monthlyCashFlow * 12;
  
  const totalInvestment = property.downPayment || (property.purchasePrice * 0.2);
  const equity = property.currentValue - (property.loanAmount || property.purchasePrice * 0.8);
  
  const capRate = property.currentValue > 0 ? (annualRent - (totalMonthlyExpenses - monthlyMortgage) * 12) / property.currentValue * 100 : 0;
  const cashOnCash = totalInvestment > 0 ? annualCashFlow / totalInvestment * 100 : 0;
  const roi = property.purchasePrice > 0 ? ((property.currentValue - property.purchasePrice) / property.purchasePrice) * 100 : 0;
  const appreciation = roi;
  
  const grossYield = property.currentValue > 0 ? (annualRent / property.currentValue) * 100 : 0;
  const pricePerSqft = property.sqft > 0 ? property.currentValue / property.sqft : 0;
  
  return {
    monthlyRent,
    annualRent,
    monthlyMortgage,
    monthlyTaxes,
    monthlyInsurance,
    monthlyHOA,
    otherExpenses,
    totalMonthlyExpenses,
    monthlyCashFlow,
    annualCashFlow,
    totalInvestment,
    equity,
    capRate,
    cashOnCash,
    roi,
    appreciation,
    grossYield,
    pricePerSqft,
  };
};

// Custom tooltip component
const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-zinc-900/95 border border-zinc-700 rounded-xl px-4 py-3 shadow-xl backdrop-blur-sm">
        <p className="text-zinc-400 text-sm mb-1">{label}</p>
        <p className="text-white font-bold text-lg font-mono">
          {formatCurrency(payload[0].value)}
        </p>
      </div>
    );
  }
  return null;
};

// ============================================
// MAIN COMPONENT
// ============================================
export default function RealEstatePortfolio() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'properties' | 'analytics' | 'cashflow'>('dashboard');
  const [isLoading, setIsLoading] = useState(true);

  // Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('real-estate-portfolio-v2');
    if (saved) {
      try {
        setProperties(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load properties:', e);
      }
    }
    setIsLoading(false);
  }, []);

  // Save to localStorage
  useEffect(() => {
    if (!isLoading) {
      localStorage.setItem('real-estate-portfolio-v2', JSON.stringify(properties));
    }
  }, [properties, isLoading]);

  // Portfolio calculations
  const portfolio = useMemo(() => {
    const totalValue = properties.reduce((sum, p) => sum + p.currentValue, 0);
    const totalPurchase = properties.reduce((sum, p) => sum + p.purchasePrice, 0);
    const totalEquity = properties.reduce((sum, p) => sum + calculateMetrics(p).equity, 0);
    const totalMonthlyRent = properties.reduce((sum, p) => sum + (p.monthlyRent || 0), 0);
    const totalMonthlyCashFlow = properties.reduce((sum, p) => sum + calculateMetrics(p).monthlyCashFlow, 0);
    const avgCapRate = properties.length > 0 
      ? properties.reduce((sum, p) => sum + calculateMetrics(p).capRate, 0) / properties.length 
      : 0;
    const totalAppreciation = totalPurchase > 0 ? ((totalValue - totalPurchase) / totalPurchase) * 100 : 0;
    
    // Portfolio history (aggregate)
    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 11 }, (_, i) => currentYear - 10 + i);
    const portfolioHistory = years.map(year => {
      const total = properties.reduce((sum, p) => {
        const yearData = p.historicalData.find(d => d.year === year);
        return sum + (yearData?.value || 0);
      }, 0);
      return { year: year.toString(), value: total };
    }).filter(d => d.value > 0);

    // Property type distribution
    const typeDistribution = PROPERTY_TYPES.map(type => ({
      name: type.label,
      value: properties
        .filter(p => p.propertyType === type.value)
        .reduce((sum, p) => sum + p.currentValue, 0)
    })).filter(d => d.value > 0);

    return {
      totalValue,
      totalPurchase,
      totalEquity,
      totalMonthlyRent,
      totalAnnualRent: totalMonthlyRent * 12,
      totalMonthlyCashFlow,
      totalAnnualCashFlow: totalMonthlyCashFlow * 12,
      avgCapRate,
      totalAppreciation,
      portfolioHistory,
      typeDistribution,
      propertyCount: properties.length,
    };
  }, [properties]);

  // CRUD operations
  const addProperty = (property: Omit<Property, 'id' | 'historicalData'>) => {
    const newProperty: Property = {
      ...property,
      id: crypto.randomUUID(),
      historicalData: generateHistoricalData(
        property.currentValue,
        property.purchaseDate,
        property.purchasePrice,
        property.priceHistory
      ),
      lastUpdated: new Date().toISOString(),
    };
    setProperties(prev => [...prev, newProperty]);
    setShowAddModal(false);
  };

  const updateProperty = (id: string, updates: Partial<Property>) => {
    setProperties(prev => prev.map(p => {
      if (p.id === id) {
        const updated = { ...p, ...updates, lastUpdated: new Date().toISOString() };
        if (updates.currentValue || updates.purchaseDate || updates.purchasePrice) {
          updated.historicalData = generateHistoricalData(
            updates.currentValue || p.currentValue,
            updates.purchaseDate || p.purchaseDate,
            updates.purchasePrice || p.purchasePrice,
            updated.priceHistory
          );
        }
        return updated;
      }
      return p;
    }));
  };

  const deleteProperty = (id: string) => {
    setProperties(prev => prev.filter(p => p.id !== id));
    setSelectedProperty(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#050507] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050507]">
      {/* Background */}
      <div className="fixed inset-0 bg-gradient-to-br from-emerald-950/20 via-transparent to-cyan-950/20 pointer-events-none" />
      
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/50 bg-[#050507]/80 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Building2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Portfolio Tracker</h1>
                <p className="text-xs text-zinc-500">Real Estate Investment Analytics</p>
              </div>
            </div>

            <nav className="flex items-center gap-1 bg-zinc-900/50 rounded-2xl p-1.5 border border-zinc-800/50">
              {[
                { key: 'dashboard', label: 'Dashboard', icon: BarChart3 },
                { key: 'properties', label: 'Properties', icon: Home },
                { key: 'analytics', label: 'Analytics', icon: Activity },
                { key: 'cashflow', label: 'Cash Flow', icon: Wallet },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    activeTab === tab.key
                      ? 'bg-zinc-800 text-white shadow-lg'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              ))}
            </nav>

            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-medium transition-all hover:scale-105 hover:shadow-lg hover:shadow-emerald-500/25"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Property</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1600px] mx-auto px-6 py-8 relative">
        {activeTab === 'dashboard' && (
          <DashboardView 
            portfolio={portfolio} 
            properties={properties}
            onSelectProperty={setSelectedProperty}
            onAddProperty={() => setShowAddModal(true)}
          />
        )}

        {activeTab === 'properties' && (
          <PropertiesView 
            properties={properties}
            onSelectProperty={setSelectedProperty}
            onAddProperty={() => setShowAddModal(true)}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView 
            portfolio={portfolio}
            properties={properties}
          />
        )}

        {activeTab === 'cashflow' && (
          <CashFlowView 
            properties={properties}
            portfolio={portfolio}
          />
        )}
      </main>

      {/* Modals */}
      {showAddModal && (
        <AddPropertyModal
          onClose={() => setShowAddModal(false)}
          onAdd={addProperty}
        />
      )}

      {selectedProperty && (
        <PropertyDetailModal
          property={selectedProperty}
          onClose={() => setSelectedProperty(null)}
          onUpdate={updateProperty}
          onDelete={deleteProperty}
        />
      )}
    </div>
  );
}

// ============================================
// DASHBOARD VIEW
// ============================================
function DashboardView({ 
  portfolio, 
  properties, 
  onSelectProperty,
  onAddProperty 
}: { 
  portfolio: any;
  properties: Property[];
  onSelectProperty: (p: Property) => void;
  onAddProperty: () => void;
}) {
  if (properties.length === 0) {
    return <EmptyState onAdd={onAddProperty} />;
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Portfolio Value"
          value={formatCompact(portfolio.totalValue)}
          subValue={`${properties.length} properties`}
          icon={<Building2 className="w-5 h-5" />}
          color="emerald"
        />
        <StatCard
          label="Total Equity"
          value={formatCompact(portfolio.totalEquity)}
          subValue={formatPercent(portfolio.totalAppreciation)}
          icon={<TrendingUp className="w-5 h-5" />}
          color="teal"
          trend={portfolio.totalAppreciation >= 0 ? 'up' : 'down'}
        />
        <StatCard
          label="Monthly Cash Flow"
          value={formatCurrency(portfolio.totalMonthlyCashFlow)}
          subValue={`${formatCurrency(portfolio.totalAnnualCashFlow)}/year`}
          icon={<Wallet className="w-5 h-5" />}
          color="cyan"
          trend={portfolio.totalMonthlyCashFlow >= 0 ? 'up' : 'down'}
        />
        <StatCard
          label="Avg Cap Rate"
          value={`${portfolio.avgCapRate.toFixed(2)}%`}
          subValue={`${formatCurrency(portfolio.totalMonthlyRent)}/mo rent`}
          icon={<Target className="w-5 h-5" />}
          color="violet"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Portfolio Value Chart */}
        <div className="lg:col-span-2 bg-zinc-900/50 rounded-3xl p-6 border border-zinc-800/50">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold">Portfolio Value</h3>
              <p className="text-sm text-zinc-500">10-year historical trend</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold gradient-text font-mono">{formatCompact(portfolio.totalValue)}</p>
              <p className={`text-sm flex items-center gap-1 justify-end ${portfolio.totalAppreciation >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {portfolio.totalAppreciation >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                {formatPercent(portfolio.totalAppreciation)} all time
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={portfolio.portfolioHistory}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.emerald} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={COLORS.emerald} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} tickFormatter={formatCompact} width={70} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="value" stroke={COLORS.emerald} strokeWidth={2} fill="url(#colorValue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Asset Allocation */}
        <div className="bg-zinc-900/50 rounded-3xl p-6 border border-zinc-800/50">
          <h3 className="text-lg font-semibold mb-2">Asset Allocation</h3>
          <p className="text-sm text-zinc-500 mb-6">By property type</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={portfolio.typeDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {portfolio.typeDistribution.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatCurrency(value)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-4">
            {portfolio.typeDistribution.map((item: any, index: number) => (
              <div key={item.name} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                  <span className="text-zinc-400">{item.name}</span>
                </div>
                <span className="font-medium font-mono">{formatCompact(item.value)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Properties Preview */}
      <div className="bg-zinc-900/50 rounded-3xl p-6 border border-zinc-800/50">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold">Properties</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {properties.slice(0, 6).map(property => (
            <PropertyCard key={property.id} property={property} onClick={() => onSelectProperty(property)} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================
// PROPERTIES VIEW
// ============================================
function PropertiesView({ 
  properties, 
  onSelectProperty,
  onAddProperty 
}: { 
  properties: Property[];
  onSelectProperty: (p: Property) => void;
  onAddProperty: () => void;
}) {
  const [sortBy, setSortBy] = useState<'value' | 'cashflow' | 'caprate' | 'date'>('value');
  
  const sortedProperties = useMemo(() => {
    return [...properties].sort((a, b) => {
      switch (sortBy) {
        case 'value':
          return b.currentValue - a.currentValue;
        case 'cashflow':
          return calculateMetrics(b).monthlyCashFlow - calculateMetrics(a).monthlyCashFlow;
        case 'caprate':
          return calculateMetrics(b).capRate - calculateMetrics(a).capRate;
        case 'date':
          return new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime();
        default:
          return 0;
      }
    });
  }, [properties, sortBy]);

  if (properties.length === 0) {
    return <EmptyState onAdd={onAddProperty} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">All Properties</h2>
          <p className="text-zinc-500">{properties.length} total holdings</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-zinc-500">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm"
          >
            <option value="value">Value</option>
            <option value="cashflow">Cash Flow</option>
            <option value="caprate">Cap Rate</option>
            <option value="date">Purchase Date</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sortedProperties.map(property => (
          <PropertyCard key={property.id} property={property} onClick={() => onSelectProperty(property)} showMetrics />
        ))}
      </div>
    </div>
  );
}

// ============================================
// ANALYTICS VIEW  
// ============================================
function AnalyticsView({ portfolio, properties }: { portfolio: any; properties: Property[] }) {
  const metrics = useMemo(() => {
    if (properties.length === 0) return null;

    const allMetrics = properties.map(p => ({ property: p, metrics: calculateMetrics(p) }));
    const totalSqft = properties.reduce((sum, p) => sum + p.sqft, 0);
    const avgPricePerSqft = totalSqft > 0 ? portfolio.totalValue / totalSqft : 0;
    
    const bestCashFlow = allMetrics.reduce((best, curr) => 
      curr.metrics.monthlyCashFlow > (best?.metrics.monthlyCashFlow || -Infinity) ? curr : best, allMetrics[0]);
    const bestCapRate = allMetrics.reduce((best, curr) => 
      curr.metrics.capRate > (best?.metrics.capRate || -Infinity) ? curr : best, allMetrics[0]);
    const bestROI = allMetrics.reduce((best, curr) => 
      curr.metrics.roi > (best?.metrics.roi || -Infinity) ? curr : best, allMetrics[0]);

    return {
      totalSqft,
      avgPricePerSqft,
      avgBeds: properties.reduce((sum, p) => sum + p.bedrooms, 0) / properties.length,
      avgBaths: properties.reduce((sum, p) => sum + p.bathrooms, 0) / properties.length,
      avgAge: properties.reduce((sum, p) => sum + (new Date().getFullYear() - (p.yearBuilt || 2000)), 0) / properties.length,
      bestCashFlow,
      bestCapRate,
      bestROI,
      allMetrics,
    };
  }, [properties, portfolio]);

  if (!metrics) {
    return <EmptyState onAdd={() => {}} />;
  }

  // Bar chart data
  const propertyComparison = properties.map(p => {
    const m = calculateMetrics(p);
    return {
      name: p.address.split(' ').slice(0, 2).join(' '),
      value: p.currentValue,
      cashflow: m.monthlyCashFlow * 12,
      equity: m.equity,
    };
  });

  return (
    <div className="space-y-8 animate-fade-in">
      <h2 className="text-2xl font-bold">Portfolio Analytics</h2>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total Sq. Footage" value={formatNumber(metrics.totalSqft)} unit="sqft" />
        <MetricCard label="Avg Price/Sqft" value={formatCurrency(metrics.avgPricePerSqft)} />
        <MetricCard label="Avg Beds/Baths" value={`${metrics.avgBeds.toFixed(1)} / ${metrics.avgBaths.toFixed(1)}`} />
        <MetricCard label="Avg Property Age" value={`${Math.round(metrics.avgAge)} years`} />
      </div>

      {/* Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <TopPerformerCard
          title="Best Cash Flow"
          property={metrics.bestCashFlow.property}
          metric={formatCurrency(metrics.bestCashFlow.metrics.monthlyCashFlow)}
          metricLabel="Monthly"
          color="emerald"
        />
        <TopPerformerCard
          title="Best Cap Rate"
          property={metrics.bestCapRate.property}
          metric={`${metrics.bestCapRate.metrics.capRate.toFixed(2)}%`}
          metricLabel="Cap Rate"
          color="teal"
        />
        <TopPerformerCard
          title="Best ROI"
          property={metrics.bestROI.property}
          metric={formatPercent(metrics.bestROI.metrics.roi)}
          metricLabel="Return"
          color="cyan"
        />
      </div>

      {/* Comparison Chart */}
      <div className="bg-zinc-900/50 rounded-3xl p-6 border border-zinc-800/50">
        <h3 className="text-lg font-semibold mb-6">Property Comparison</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={propertyComparison}>
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 11 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} tickFormatter={formatCompact} />
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
              <Bar dataKey="value" fill={COLORS.emerald} radius={[6, 6, 0, 0]} name="Value" />
              <Bar dataKey="equity" fill={COLORS.teal} radius={[6, 6, 0, 0]} name="Equity" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ============================================
// CASH FLOW VIEW
// ============================================
function CashFlowView({ properties, portfolio }: { properties: Property[]; portfolio: any }) {
  const cashFlowData = useMemo(() => {
    return properties.map(p => {
      const m = calculateMetrics(p);
      return {
        property: p,
        metrics: m,
      };
    }).sort((a, b) => b.metrics.monthlyCashFlow - a.metrics.monthlyCashFlow);
  }, [properties]);

  const totals = useMemo(() => {
    return cashFlowData.reduce((acc, { metrics }) => ({
      rent: acc.rent + metrics.monthlyRent,
      mortgage: acc.mortgage + metrics.monthlyMortgage,
      taxes: acc.taxes + metrics.monthlyTaxes,
      insurance: acc.insurance + metrics.monthlyInsurance,
      hoa: acc.hoa + metrics.monthlyHOA,
      other: acc.other + metrics.otherExpenses,
      expenses: acc.expenses + metrics.totalMonthlyExpenses,
      cashflow: acc.cashflow + metrics.monthlyCashFlow,
    }), { rent: 0, mortgage: 0, taxes: 0, insurance: 0, hoa: 0, other: 0, expenses: 0, cashflow: 0 });
  }, [cashFlowData]);

  if (properties.length === 0) {
    return <EmptyState onAdd={() => {}} />;
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <h2 className="text-2xl font-bold">Cash Flow Analysis</h2>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Monthly Income"
          value={formatCurrency(totals.rent)}
          icon={<TrendingUp className="w-5 h-5" />}
          color="emerald"
        />
        <StatCard
          label="Total Monthly Expenses"
          value={formatCurrency(totals.expenses)}
          icon={<TrendingDown className="w-5 h-5" />}
          color="rose"
        />
        <StatCard
          label="Net Monthly Cash Flow"
          value={formatCurrency(totals.cashflow)}
          subValue={`${formatCurrency(totals.cashflow * 12)}/year`}
          icon={<Wallet className="w-5 h-5" />}
          color={totals.cashflow >= 0 ? 'teal' : 'rose'}
          trend={totals.cashflow >= 0 ? 'up' : 'down'}
        />
        <StatCard
          label="Cash-on-Cash Return"
          value={`${portfolio.avgCapRate.toFixed(2)}%`}
          icon={<Percent className="w-5 h-5" />}
          color="violet"
        />
      </div>

      {/* Cash Flow Table */}
      <div className="bg-zinc-900/50 rounded-3xl border border-zinc-800/50 overflow-hidden">
        <div className="p-6 border-b border-zinc-800/50">
          <h3 className="text-lg font-semibold">Monthly Cash Flow Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-zinc-800/50">
              <tr>
                <th className="text-left px-6 py-4 text-sm font-medium text-zinc-400">Property</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">Rent</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">Mortgage</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">Taxes</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">Insurance</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">HOA</th>
                <th className="text-right px-4 py-4 text-sm font-medium text-zinc-400">Cash Flow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {cashFlowData.map(({ property, metrics }) => (
                <tr key={property.id} className="hover:bg-zinc-800/30">
                  <td className="px-6 py-4">
                    <div className="font-medium">{property.address}</div>
                    <div className="text-sm text-zinc-500">{property.city}, {property.state}</div>
                  </td>
                  <td className="text-right px-4 py-4 font-mono text-emerald-400">{formatCurrency(metrics.monthlyRent)}</td>
                  <td className="text-right px-4 py-4 font-mono text-zinc-400">{formatCurrency(metrics.monthlyMortgage)}</td>
                  <td className="text-right px-4 py-4 font-mono text-zinc-400">{formatCurrency(metrics.monthlyTaxes)}</td>
                  <td className="text-right px-4 py-4 font-mono text-zinc-400">{formatCurrency(metrics.monthlyInsurance)}</td>
                  <td className="text-right px-4 py-4 font-mono text-zinc-400">{formatCurrency(metrics.monthlyHOA)}</td>
                  <td className={`text-right px-4 py-4 font-mono font-semibold ${metrics.monthlyCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatCurrency(metrics.monthlyCashFlow)}
                  </td>
                </tr>
              ))}
              <tr className="bg-zinc-800/50 font-semibold">
                <td className="px-6 py-4">Total</td>
                <td className="text-right px-4 py-4 font-mono text-emerald-400">{formatCurrency(totals.rent)}</td>
                <td className="text-right px-4 py-4 font-mono">{formatCurrency(totals.mortgage)}</td>
                <td className="text-right px-4 py-4 font-mono">{formatCurrency(totals.taxes)}</td>
                <td className="text-right px-4 py-4 font-mono">{formatCurrency(totals.insurance)}</td>
                <td className="text-right px-4 py-4 font-mono">{formatCurrency(totals.hoa)}</td>
                <td className={`text-right px-4 py-4 font-mono ${totals.cashflow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {formatCurrency(totals.cashflow)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================
// COMPONENTS
// ============================================

function StatCard({ 
  label, 
  value, 
  subValue, 
  icon, 
  color, 
  trend 
}: { 
  label: string; 
  value: string; 
  subValue?: string; 
  icon: React.ReactNode; 
  color: 'emerald' | 'teal' | 'cyan' | 'violet' | 'rose';
  trend?: 'up' | 'down';
}) {
  const colorClasses = {
    emerald: 'from-emerald-500/20 to-emerald-600/5 border-emerald-500/20 text-emerald-400',
    teal: 'from-teal-500/20 to-teal-600/5 border-teal-500/20 text-teal-400',
    cyan: 'from-cyan-500/20 to-cyan-600/5 border-cyan-500/20 text-cyan-400',
    violet: 'from-violet-500/20 to-violet-600/5 border-violet-500/20 text-violet-400',
    rose: 'from-rose-500/20 to-rose-600/5 border-rose-500/20 text-rose-400',
  };

  return (
    <div className={`bg-gradient-to-br ${colorClasses[color]} rounded-2xl p-5 border`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-zinc-400">{label}</span>
        <div className={colorClasses[color].split(' ').pop()}>{icon}</div>
      </div>
      <p className="text-2xl font-bold font-mono mb-1">{value}</p>
      {subValue && (
        <p className={`text-sm flex items-center gap-1 ${
          trend === 'up' ? 'text-emerald-400' : trend === 'down' ? 'text-rose-400' : 'text-zinc-500'
        }`}>
          {trend === 'up' && <ArrowUpRight className="w-3 h-3" />}
          {trend === 'down' && <ArrowDownRight className="w-3 h-3" />}
          {subValue}
        </p>
      )}
    </div>
  );
}

function MetricCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="bg-zinc-900/50 rounded-2xl p-5 border border-zinc-800/50">
      <p className="text-sm text-zinc-400 mb-2">{label}</p>
      <p className="text-xl font-bold font-mono">
        {value}
        {unit && <span className="text-sm text-zinc-500 ml-1">{unit}</span>}
      </p>
    </div>
  );
}

function TopPerformerCard({ 
  title, 
  property, 
  metric, 
  metricLabel,
  color 
}: { 
  title: string;
  property: Property;
  metric: string;
  metricLabel: string;
  color: 'emerald' | 'teal' | 'cyan';
}) {
  const colors = {
    emerald: 'border-emerald-500/30 bg-emerald-500/10',
    teal: 'border-teal-500/30 bg-teal-500/10',
    cyan: 'border-cyan-500/30 bg-cyan-500/10',
  };

  return (
    <div className={`rounded-2xl p-5 border ${colors[color]}`}>
      <p className="text-sm text-zinc-400 mb-3">{title}</p>
      <p className="font-semibold mb-1">{property.address}</p>
      <p className="text-sm text-zinc-500 mb-3">{property.city}, {property.state}</p>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-2xl font-bold font-mono gradient-text">{metric}</p>
          <p className="text-xs text-zinc-500">{metricLabel}</p>
        </div>
        <p className="text-sm text-zinc-400">{formatCompact(property.currentValue)}</p>
      </div>
    </div>
  );
}

function PropertyCard({ 
  property, 
  onClick,
  showMetrics = false 
}: { 
  property: Property; 
  onClick: () => void;
  showMetrics?: boolean;
}) {
  const metrics = calculateMetrics(property);
  const gain = property.currentValue - property.purchasePrice;
  const gainPercent = property.purchasePrice > 0 ? (gain / property.purchasePrice) * 100 : 0;

  return (
    <button
      onClick={onClick}
      className="text-left bg-zinc-900/50 hover:bg-zinc-800/50 rounded-2xl p-5 border border-zinc-800/50 hover:border-zinc-700/50 transition-all group card-hover"
    >
      {/* Image */}
      {property.imageUrl && (
        <div className="relative h-32 -mx-5 -mt-5 mb-4 rounded-t-2xl overflow-hidden bg-zinc-800">
          <img src={property.imageUrl} alt={property.address} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        </div>
      )}

      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-xl bg-zinc-800 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
          <Home className="w-5 h-5 text-zinc-400 group-hover:text-emerald-400 transition-colors" />
        </div>
        <span className={`text-sm font-medium font-mono ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          {gain >= 0 ? '+' : ''}{gainPercent.toFixed(1)}%
        </span>
      </div>

      <h4 className="font-semibold mb-1 truncate">{property.address}</h4>
      <p className="text-sm text-zinc-500 mb-3">{property.city}, {property.state} {property.zipCode}</p>

      <div className="flex items-center gap-3 text-xs text-zinc-400 mb-3">
        <span className="flex items-center gap-1"><Bed className="w-3 h-3" /> {property.bedrooms}</span>
        <span className="flex items-center gap-1"><Bath className="w-3 h-3" /> {property.bathrooms}</span>
        <span className="flex items-center gap-1"><Maximize2 className="w-3 h-3" /> {formatNumber(property.sqft)}</span>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-lg font-bold font-mono">{formatCurrency(property.currentValue)}</span>
        {showMetrics && metrics.monthlyCashFlow !== 0 && (
          <span className={`text-xs font-mono ${metrics.monthlyCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatCurrency(metrics.monthlyCashFlow)}/mo
          </span>
        )}
      </div>
    </button>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="w-24 h-24 rounded-3xl bg-zinc-900 flex items-center justify-center mb-8">
        <Building2 className="w-12 h-12 text-zinc-600" />
      </div>
      <h3 className="text-2xl font-bold mb-3">Start Building Your Portfolio</h3>
      <p className="text-zinc-500 mb-8 max-w-md">
        Add your first property to start tracking values, analyzing cash flow, and monitoring your real estate investments.
      </p>
      <button
        onClick={onAdd}
        className="flex items-center gap-2 px-8 py-4 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-medium transition-all hover:scale-105 hover:shadow-lg hover:shadow-emerald-500/25"
      >
        <Plus className="w-5 h-5" />
        Add Your First Property
      </button>
    </div>
  );
}

// ============================================
// ADD PROPERTY MODAL
// ============================================
function AddPropertyModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (property: Omit<Property, 'id' | 'historicalData'>) => void;
}) {
  const [step, setStep] = useState<'address' | 'details' | 'financials'>('address');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    address: '',
    city: '',
    state: 'OH',
    zipCode: '',
    purchasePrice: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    currentValue: '',
    bedrooms: '',
    bathrooms: '',
    sqft: '',
    yearBuilt: '',
    propertyType: 'single-family' as Property['propertyType'],
    monthlyRent: '',
    monthlyMortgage: '',
    monthlyTaxes: '',
    monthlyInsurance: '',
    monthlyHOA: '',
    loanAmount: '',
    interestRate: '',
    loanTerm: '30',
    downPayment: '',
    notes: '',
  });

  const lookupProperty = async () => {
    if (!form.address) {
      setError('Please enter a street address');
      return;
    }

    setIsLookingUp(true);
    setError('');
    setLookupResult(null);

    try {
      const response = await fetch('/api/property', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: form.address,
          city: form.city,
          state: form.state,
          zipCode: form.zipCode,
        }),
      });

      const data = await response.json();

      if (data.error) {
        setError(data.error);
        if (data.suggestions) {
          setError(data.error + '\n\n' + data.suggestions.join('\n'));
        }
      } else if (data.success || data.zestimate || data.zpid) {
        setLookupResult(data);
        setForm(prev => ({
          ...prev,
          address: data.address || prev.address,
          city: data.city || prev.city,
          state: data.state || prev.state,
          zipCode: data.zipCode || prev.zipCode,
          currentValue: (data.zestimate || data.currentValue || data.price)?.toString() || prev.currentValue,
          bedrooms: data.bedrooms?.toString() || prev.bedrooms,
          bathrooms: data.bathrooms?.toString() || prev.bathrooms,
          sqft: data.sqft?.toString() || prev.sqft,
          yearBuilt: data.yearBuilt?.toString() || prev.yearBuilt,
          propertyType: data.propertyType || prev.propertyType,
          monthlyRent: data.rentZestimate?.toString() || prev.monthlyRent,
          monthlyTaxes: data.propertyTaxRate ? Math.round((data.zestimate || 0) * data.propertyTaxRate / 12).toString() : prev.monthlyTaxes,
          monthlyInsurance: Math.round((data.annualHomeownersInsurance || 0) / 12).toString() || prev.monthlyInsurance,
          monthlyHOA: data.monthlyHoaFee?.toString() || prev.monthlyHOA,
        }));
        setStep('details');
      } else {
        setError('No property data found. Please check the address and try again.');
      }
    } catch (err) {
      setError('Failed to look up property. Please try again or enter details manually.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmit = () => {
    const property: Omit<Property, 'id' | 'historicalData'> = {
      zpid: lookupResult?.zpid,
      address: form.address,
      city: form.city,
      state: form.state,
      zipCode: form.zipCode,
      purchasePrice: parseFloat(form.purchasePrice) || parseFloat(form.currentValue) || 0,
      purchaseDate: form.purchaseDate,
      currentValue: parseFloat(form.currentValue) || 0,
      zestimate: lookupResult?.zestimate,
      rentZestimate: lookupResult?.rentZestimate,
      bedrooms: parseInt(form.bedrooms) || 0,
      bathrooms: parseFloat(form.bathrooms) || 0,
      sqft: parseInt(form.sqft) || 0,
      yearBuilt: parseInt(form.yearBuilt) || undefined,
      propertyType: form.propertyType,
      monthlyRent: parseFloat(form.monthlyRent) || undefined,
      monthlyMortgage: parseFloat(form.monthlyMortgage) || undefined,
      monthlyTaxes: parseFloat(form.monthlyTaxes) || undefined,
      monthlyInsurance: parseFloat(form.monthlyInsurance) || undefined,
      monthlyHOA: parseFloat(form.monthlyHOA) || undefined,
      loanAmount: parseFloat(form.loanAmount) || undefined,
      interestRate: parseFloat(form.interestRate) || undefined,
      loanTerm: parseInt(form.loanTerm) || undefined,
      downPayment: parseFloat(form.downPayment) || undefined,
      priceHistory: lookupResult?.priceHistory,
      imageUrl: lookupResult?.imageUrl,
      images: lookupResult?.images,
      notes: form.notes || undefined,
    };
    onAdd(property);
  };

  // Auto-calculate mortgage when loan details change
  useEffect(() => {
    if (form.loanAmount && form.interestRate && form.loanTerm) {
      const payment = calculateMortgage(
        parseFloat(form.loanAmount),
        parseFloat(form.interestRate),
        parseInt(form.loanTerm)
      );
      if (payment > 0) {
        setForm(prev => ({ ...prev, monthlyMortgage: Math.round(payment).toString() }));
      }
    }
  }, [form.loanAmount, form.interestRate, form.loanTerm]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-zinc-900 rounded-3xl border border-zinc-800 w-full max-w-2xl max-h-[90vh] overflow-hidden animate-slide-up">
        {/* Header */}
        <div className="sticky top-0 bg-zinc-900 px-6 py-4 border-b border-zinc-800 flex items-center justify-between z-10">
          <div>
            <h2 className="text-xl font-semibold">Add Property</h2>
            <p className="text-sm text-zinc-500">
              {step === 'address' && 'Enter the property address'}
              {step === 'details' && 'Confirm property details'}
              {step === 'financials' && 'Add financial information'}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-zinc-800 rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress */}
        <div className="px-6 py-3 border-b border-zinc-800/50 flex gap-2">
          {['address', 'details', 'financials'].map((s, i) => (
            <div key={s} className="flex-1">
              <div className={`h-1 rounded-full ${
                ['address', 'details', 'financials'].indexOf(step) >= i 
                  ? 'bg-emerald-500' 
                  : 'bg-zinc-800'
              }`} />
            </div>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {step === 'address' && (
            <div className="space-y-6">
              {/* Zillow Lookup Result Preview */}
              {lookupResult && lookupResult.imageUrl && (
                <div className="relative h-40 rounded-2xl overflow-hidden bg-zinc-800">
                  <img src={lookupResult.imageUrl} alt="Property" className="w-full h-full object-cover" />
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                    <p className="font-semibold">{lookupResult.address}</p>
                    <p className="text-sm text-zinc-300">{lookupResult.city}, {lookupResult.state} {lookupResult.zipCode}</p>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-2">Street Address</label>
                  <input
                    type="text"
                    placeholder="e.g., 233 North West Street"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 transition-colors text-lg"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <input
                    type="text"
                    placeholder="City"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                  <select
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  >
                    {US_STATES.map(state => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="ZIP Code"
                    value={form.zipCode}
                    onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                    className="px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>

                {/* Lookup Button */}
                <button
                  onClick={lookupProperty}
                  disabled={isLookingUp || !form.address}
                  className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 rounded-xl font-medium transition-all disabled:opacity-50 text-emerald-400"
                >
                  {isLookingUp ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Searching Zillow...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Get Zestimate from Zillow
                    </>
                  )}
                </button>

                {error && (
                  <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-amber-200 whitespace-pre-line">{error}</p>
                  </div>
                )}

                {lookupResult && (
                  <div className="flex items-start gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-emerald-300">Property found!</p>
                      <p className="text-sm text-emerald-200/80">
                        Zestimate: {formatCurrency(lookupResult.zestimate || 0)} • 
                        {lookupResult.bedrooms} bed • {lookupResult.bathrooms} bath • 
                        {formatNumber(lookupResult.sqft || 0)} sqft
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={onClose}
                  className="flex-1 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => setStep('details')}
                  disabled={!form.address}
                  className="flex-1 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-medium transition-all disabled:opacity-50"
                >
                  {lookupResult ? 'Continue' : 'Enter Manually'}
                </button>
              </div>
            </div>
          )}

          {step === 'details' && (
            <div className="space-y-6">
              {/* Property Image */}
              {lookupResult?.imageUrl && (
                <div className="relative h-40 rounded-2xl overflow-hidden bg-zinc-800">
                  <img src={lookupResult.imageUrl} alt="Property" className="w-full h-full object-cover" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Zestimate / Current Value</label>
                  <input
                    type="number"
                    value={form.currentValue}
                    onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                    placeholder="$0"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Purchase Price</label>
                  <input
                    type="number"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                    placeholder="$0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Beds</label>
                  <input
                    type="number"
                    value={form.bedrooms}
                    onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Baths</label>
                  <input
                    type="number"
                    step="0.5"
                    value={form.bathrooms}
                    onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Sq Ft</label>
                  <input
                    type="number"
                    value={form.sqft}
                    onChange={(e) => setForm({ ...form, sqft: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Year Built</label>
                  <input
                    type="number"
                    value={form.yearBuilt}
                    onChange={(e) => setForm({ ...form, yearBuilt: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Property Type</label>
                  <select
                    value={form.propertyType}
                    onChange={(e) => setForm({ ...form, propertyType: e.target.value as any })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  >
                    {PROPERTY_TYPES.map(type => (
                      <option key={type.value} value={type.value}>{type.icon} {type.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={form.purchaseDate}
                    onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setStep('address')}
                  className="flex-1 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep('financials')}
                  className="flex-1 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-medium transition-all"
                >
                  Continue to Financials
                </button>
              </div>
            </div>
          )}

          {step === 'financials' && (
            <div className="space-y-6">
              <div className="bg-zinc-800/30 rounded-xl p-4 border border-zinc-700/50">
                <h4 className="font-medium mb-1">{form.address}</h4>
                <p className="text-sm text-zinc-400">{form.city}, {form.state} {form.zipCode}</p>
                <p className="text-lg font-bold mt-2 font-mono gradient-text">{formatCurrency(parseFloat(form.currentValue) || 0)}</p>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-zinc-300">Monthly Income</h4>
                <div>
                  <label className="block text-sm text-zinc-500 mb-1">Monthly Rent {lookupResult?.rentZestimate && '(Rent Zestimate)'}</label>
                  <input
                    type="number"
                    value={form.monthlyRent}
                    onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                    className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                    placeholder="$0"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-zinc-300">Loan Details</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Loan Amount</label>
                    <input
                      type="number"
                      value={form.loanAmount}
                      onChange={(e) => setForm({ ...form, loanAmount: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="$0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Interest Rate %</label>
                    <input
                      type="number"
                      step="0.125"
                      value={form.interestRate}
                      onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="6.5"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Term (years)</label>
                    <select
                      value={form.loanTerm}
                      onChange={(e) => setForm({ ...form, loanTerm: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500"
                    >
                      <option value="15">15 years</option>
                      <option value="20">20 years</option>
                      <option value="30">30 years</option>
                    </select>
                  </div>
                </div>
                {form.monthlyMortgage && (
                  <p className="text-sm text-zinc-400">
                    Calculated payment: <span className="font-mono text-emerald-400">{formatCurrency(parseFloat(form.monthlyMortgage))}/mo</span>
                  </p>
                )}
              </div>

              <div className="space-y-4">
                <h4 className="font-medium text-zinc-300">Monthly Expenses</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Property Taxes</label>
                    <input
                      type="number"
                      value={form.monthlyTaxes}
                      onChange={(e) => setForm({ ...form, monthlyTaxes: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="$0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Insurance</label>
                    <input
                      type="number"
                      value={form.monthlyInsurance}
                      onChange={(e) => setForm({ ...form, monthlyInsurance: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="$0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">HOA Fees</label>
                    <input
                      type="number"
                      value={form.monthlyHOA}
                      onChange={(e) => setForm({ ...form, monthlyHOA: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="$0"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-zinc-500 mb-1">Down Payment</label>
                    <input
                      type="number"
                      value={form.downPayment}
                      onChange={(e) => setForm({ ...form, downPayment: e.target.value })}
                      className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 font-mono"
                      placeholder="$0"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm text-zinc-500 mb-1">Notes (optional)</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-emerald-500 resize-none"
                  rows={2}
                  placeholder="Any additional notes..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setStep('details')}
                  className="flex-1 px-6 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-xl font-medium transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  className="flex-1 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-medium transition-all hover:shadow-lg hover:shadow-emerald-500/25"
                >
                  Add Property
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// PROPERTY DETAIL MODAL
// ============================================
function PropertyDetailModal({
  property,
  onClose,
  onUpdate,
  onDelete,
}: {
  property: Property;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<Property>) => void;
  onDelete: (id: string) => void;
}) {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'financials' | 'history'>('overview');
  const metrics = calculateMetrics(property);

  const refreshZestimate = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/property', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: property.address,
          city: property.city,
          state: property.state,
          zipCode: property.zipCode,
        }),
      });
      const data = await response.json();
      if (data.zestimate || data.currentValue) {
        onUpdate(property.id, {
          currentValue: data.zestimate || data.currentValue,
          zestimate: data.zestimate,
          rentZestimate: data.rentZestimate,
          priceHistory: data.priceHistory,
          imageUrl: data.imageUrl || property.imageUrl,
        });
      }
    } catch (err) {
      console.error('Failed to refresh:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const gain = property.currentValue - property.purchasePrice;
  const gainPercent = property.purchasePrice > 0 ? (gain / property.purchasePrice) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-zinc-900 rounded-3xl border border-zinc-800 w-full max-w-4xl max-h-[90vh] overflow-hidden animate-slide-up">
        {/* Header with Image */}
        <div className="relative">
          {property.imageUrl ? (
            <div className="h-48 overflow-hidden">
              <img src={property.imageUrl} alt={property.address} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/50 to-transparent" />
            </div>
          ) : (
            <div className="h-32 bg-gradient-to-br from-zinc-800 to-zinc-900" />
          )}
          
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-bold">{property.address}</h2>
                <p className="text-zinc-400">{property.city}, {property.state} {property.zipCode}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={refreshZestimate}
                  disabled={isRefreshing}
                  className="p-2 bg-zinc-800/80 hover:bg-zinc-700 rounded-xl transition-colors disabled:opacity-50"
                  title="Refresh Zestimate"
                >
                  <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  onClick={() => {
                    if (confirm('Delete this property?')) {
                      onDelete(property.id);
                    }
                  }}
                  className="p-2 bg-zinc-800/80 hover:bg-rose-500/20 text-rose-400 rounded-xl transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                <button onClick={onClose} className="p-2 bg-zinc-800/80 hover:bg-zinc-700 rounded-xl transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 py-3 border-b border-zinc-800/50">
          {['overview', 'financials', 'history'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-280px)]">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Value Cards */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-zinc-800/50 rounded-2xl p-4">
                  <p className="text-sm text-zinc-500 mb-1">Current Value</p>
                  <p className="text-2xl font-bold font-mono">{formatCurrency(property.currentValue)}</p>
                </div>
                <div className="bg-zinc-800/50 rounded-2xl p-4">
                  <p className="text-sm text-zinc-500 mb-1">Purchase Price</p>
                  <p className="text-2xl font-bold font-mono">{formatCurrency(property.purchasePrice)}</p>
                </div>
                <div className="bg-zinc-800/50 rounded-2xl p-4">
                  <p className="text-sm text-zinc-500 mb-1">Total Gain</p>
                  <p className={`text-2xl font-bold font-mono ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatCurrency(gain)}
                  </p>
                  <p className={`text-sm ${gain >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formatPercent(gainPercent)}
                  </p>
                </div>
              </div>

              {/* Property Details */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="font-medium text-zinc-300">Property Details</h4>
                  <div className="space-y-2">
                    <DetailRow label="Bedrooms" value={property.bedrooms.toString()} />
                    <DetailRow label="Bathrooms" value={property.bathrooms.toString()} />
                    <DetailRow label="Square Feet" value={formatNumber(property.sqft)} />
                    <DetailRow label="Year Built" value={property.yearBuilt?.toString() || 'N/A'} />
                    <DetailRow label="Type" value={PROPERTY_TYPES.find(t => t.value === property.propertyType)?.label || property.propertyType} />
                    <DetailRow label="Price/Sqft" value={formatCurrency(property.sqft > 0 ? property.currentValue / property.sqft : 0)} />
                  </div>
                </div>
                <div className="space-y-3">
                  <h4 className="font-medium text-zinc-300">Investment Metrics</h4>
                  <div className="space-y-2">
                    <DetailRow label="Monthly Cash Flow" value={formatCurrency(metrics.monthlyCashFlow)} highlight={metrics.monthlyCashFlow >= 0} />
                    <DetailRow label="Cap Rate" value={`${metrics.capRate.toFixed(2)}%`} />
                    <DetailRow label="Cash-on-Cash" value={`${metrics.cashOnCash.toFixed(2)}%`} />
                    <DetailRow label="Gross Yield" value={`${metrics.grossYield.toFixed(2)}%`} />
                    <DetailRow label="Equity" value={formatCurrency(metrics.equity)} />
                    <DetailRow label="ROI" value={formatPercent(metrics.roi)} highlight={metrics.roi >= 0} />
                  </div>
                </div>
              </div>

              {/* Value History Chart */}
              <div>
                <h4 className="font-medium text-zinc-300 mb-4">Value History</h4>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={property.historicalData.map(d => ({ year: d.year.toString(), value: d.value }))}>
                      <defs>
                        <linearGradient id="colorValue2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS.emerald} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={COLORS.emerald} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 12 }} tickFormatter={formatCompact} width={60} />
                      <Tooltip content={<CustomTooltip />} />
                      <Area type="monotone" dataKey="value" stroke={COLORS.emerald} strokeWidth={2} fill="url(#colorValue2)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'financials' && (
            <div className="space-y-6">
              {/* Income vs Expenses */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5">
                  <h4 className="font-medium text-emerald-300 mb-4">Monthly Income</h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Rental Income</span>
                      <span className="font-mono font-medium">{formatCurrency(metrics.monthlyRent)}</span>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-emerald-500/30">
                    <div className="flex justify-between">
                      <span className="font-medium">Total Income</span>
                      <span className="font-mono font-bold text-emerald-400">{formatCurrency(metrics.monthlyRent)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-5">
                  <h4 className="font-medium text-rose-300 mb-4">Monthly Expenses</h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Mortgage</span>
                      <span className="font-mono">{formatCurrency(metrics.monthlyMortgage)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Property Taxes</span>
                      <span className="font-mono">{formatCurrency(metrics.monthlyTaxes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Insurance</span>
                      <span className="font-mono">{formatCurrency(metrics.monthlyInsurance)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-400">HOA</span>
                      <span className="font-mono">{formatCurrency(metrics.monthlyHOA)}</span>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-rose-500/30">
                    <div className="flex justify-between">
                      <span className="font-medium">Total Expenses</span>
                      <span className="font-mono font-bold text-rose-400">{formatCurrency(metrics.totalMonthlyExpenses)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Cash Flow */}
              <div className={`rounded-2xl p-6 ${metrics.monthlyCashFlow >= 0 ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-rose-500/10 border border-rose-500/30'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-400">Net Monthly Cash Flow</p>
                    <p className={`text-3xl font-bold font-mono ${metrics.monthlyCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatCurrency(metrics.monthlyCashFlow)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-zinc-400">Annual</p>
                    <p className="text-xl font-bold font-mono">{formatCurrency(metrics.annualCashFlow)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              {property.priceHistory && property.priceHistory.length > 0 ? (
                <div className="space-y-4">
                  <h4 className="font-medium text-zinc-300">Price History from Zillow</h4>
                  <div className="space-y-2">
                    {property.priceHistory.map((event, i) => (
                      <div key={i} className="flex items-center justify-between py-3 border-b border-zinc-800/50">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center">
                            <History className="w-4 h-4 text-zinc-400" />
                          </div>
                          <div>
                            <p className="font-medium">{event.event || 'Price Change'}</p>
                            <p className="text-sm text-zinc-500">{new Date(event.date).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <p className="font-mono font-medium">{formatCurrency(event.price)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-zinc-500">
                  <History className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No price history available</p>
                  <p className="text-sm">Try refreshing the Zestimate to fetch history</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex justify-between py-2 border-b border-zinc-800/50 last:border-0">
      <span className="text-zinc-500">{label}</span>
      <span className={`font-medium font-mono ${highlight === true ? 'text-emerald-400' : highlight === false ? 'text-rose-400' : ''}`}>
        {value}
      </span>
    </div>
  );
}
