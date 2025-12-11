import { NextRequest, NextResponse } from 'next/server';

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY || 'cd88c1fca1mshc8618bd180c8bcdp13f372jsnfaa1795e4526';
const RAPIDAPI_HOST = 'zillow-com1.p.rapidapi.com';

async function fetchFromZillow(endpoint: string, params: Record<string, string>) {
  const url = new URL(`https://${RAPIDAPI_HOST}${endpoint}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.append(key, value);
  });

  console.log('Fetching:', url.toString());

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'X-RapidAPI-Key': RAPIDAPI_KEY,
      'X-RapidAPI-Host': RAPIDAPI_HOST,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    console.error('API Error:', response.status, text);
    return null;
  }

  return response.json();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address, city, state, zipCode } = body;

    if (!address) {
      return NextResponse.json({ error: 'Address is required' }, { status: 400 });
    }

    // Build full address string
    const fullAddress = city && state 
      ? `${address}, ${city}, ${state}${zipCode ? ' ' + zipCode : ''}`
      : address;

    console.log('Looking up:', fullAddress);

    let propertyData = null;
    let zpid = null;

    // Strategy 1: Search by full address
    const searchResult = await fetchFromZillow('/propertyExtendedSearch', {
      location: fullAddress,
      status_type: 'ForSale',
    });

    if (searchResult?.props?.length > 0) {
      // Find exact match or closest match
      const exactMatch = searchResult.props.find((p: any) => {
        const propAddr = (p.streetAddress || p.address || '').toLowerCase();
        const searchAddr = address.toLowerCase();
        return propAddr.includes(searchAddr.split(' ')[0]) || searchAddr.includes(propAddr.split(' ')[0]);
      });
      propertyData = exactMatch || searchResult.props[0];
      zpid = propertyData?.zpid;
    }

    // Strategy 2: Try with just location (city, state)
    if (!zpid && city && state) {
      const citySearch = await fetchFromZillow('/propertyExtendedSearch', {
        location: `${city}, ${state}`,
        status_type: 'ForSale',
      });

      if (citySearch?.props?.length > 0) {
        const match = citySearch.props.find((p: any) => {
          const propAddr = (p.streetAddress || '').toLowerCase();
          return propAddr.includes(address.toLowerCase().split(' ')[0]);
        });
        if (match) {
          propertyData = match;
          zpid = match.zpid;
        }
      }
    }

    // Strategy 3: Try searching all status types
    if (!zpid) {
      for (const status of ['RecentlySold', 'ForRent']) {
        const result = await fetchFromZillow('/propertyExtendedSearch', {
          location: fullAddress,
          status_type: status,
        });

        if (result?.props?.length > 0) {
          propertyData = result.props[0];
          zpid = propertyData?.zpid;
          break;
        }
      }
    }

    // If we have a ZPID, get detailed property info
    if (zpid) {
      const detailResult = await fetchFromZillow('/property', { zpid: zpid.toString() });
      
      if (detailResult) {
        propertyData = { ...propertyData, ...detailResult };
      }
    }

    if (!propertyData || !zpid) {
      // Try one more approach - search without status filter
      const lastTry = await fetchFromZillow('/propertyExtendedSearch', {
        location: zipCode || city || fullAddress,
      });

      if (lastTry?.props?.length > 0) {
        const match = lastTry.props.find((p: any) => {
          const propAddr = (p.streetAddress || p.address || '').toLowerCase();
          const streetNum = address.match(/^\d+/)?.[0];
          return streetNum && propAddr.includes(streetNum);
        });

        if (match) {
          propertyData = match;
          zpid = match.zpid;

          // Get full details
          const detailResult = await fetchFromZillow('/property', { zpid: zpid.toString() });
          if (detailResult) {
            propertyData = { ...propertyData, ...detailResult };
          }
        }
      }
    }

    if (!propertyData) {
      return NextResponse.json({
        error: 'Property not found. Try formatting as: "123 Main St, City, ST 12345" or try a nearby address.',
        suggestions: [
          'Check the street number and name spelling',
          'Try without apartment/unit numbers',
          'Make sure city and state are correct',
        ]
      }, { status: 404 });
    }

    // Get price history if we have ZPID
    let priceHistory: any[] = [];
    let taxHistory: any[] = [];

    if (zpid) {
      const historyResult = await fetchFromZillow('/priceHistory', { zpid: zpid.toString() });
      if (historyResult && Array.isArray(historyResult)) {
        priceHistory = historyResult;
      }

      // Tax history is usually in the property details
      if (propertyData.taxHistory) {
        taxHistory = propertyData.taxHistory;
      }
    }

    // Extract and normalize property data
    const zestimate = propertyData.zestimate || propertyData.price || 0;
    const rentZestimate = propertyData.rentZestimate || Math.round(zestimate * 0.005); // Estimate ~0.5% of value as monthly rent

    // Determine property type
    let propertyType: string = 'single-family';
    const homeType = (propertyData.homeType || propertyData.propertyType || '').toLowerCase();
    if (homeType.includes('condo') || homeType.includes('apartment')) {
      propertyType = 'condo';
    } else if (homeType.includes('townhouse') || homeType.includes('townhome')) {
      propertyType = 'townhouse';
    } else if (homeType.includes('multi') || homeType.includes('duplex') || homeType.includes('triplex')) {
      propertyType = 'multi-family';
    }

    const result = {
      success: true,
      zpid: zpid?.toString(),
      
      // Address info
      address: propertyData.streetAddress || propertyData.address?.streetAddress || address,
      city: propertyData.city || propertyData.address?.city || city || '',
      state: propertyData.state || propertyData.address?.state || state || '',
      zipCode: propertyData.zipcode || propertyData.address?.zipcode || zipCode || '',
      
      // Values
      zestimate,
      rentZestimate,
      price: propertyData.price || zestimate,
      lastSoldPrice: propertyData.lastSoldPrice,
      lastSoldDate: propertyData.dateSold || propertyData.lastSoldDate,
      
      // Property details
      bedrooms: propertyData.bedrooms || propertyData.beds || 0,
      bathrooms: propertyData.bathrooms || propertyData.baths || 0,
      sqft: propertyData.livingArea || propertyData.livingAreaValue || 0,
      lotSize: propertyData.lotAreaValue || propertyData.lotSize || 0,
      yearBuilt: propertyData.yearBuilt || 0,
      propertyType,
      homeType: propertyData.homeType || propertyData.propertyType || 'Unknown',
      
      // Additional details
      description: propertyData.description || '',
      features: propertyData.resoFacts || {},
      
      // Images
      imageUrl: propertyData.imgSrc || propertyData.hiResImageLink || propertyData.streetViewTileImageUrlMediumAddress,
      images: propertyData.photos || propertyData.responsivePhotos || [],
      
      // History
      priceHistory: priceHistory.slice(0, 20), // Last 20 events
      taxHistory: taxHistory.slice(0, 10), // Last 10 years
      
      // Schools & neighborhood
      schools: propertyData.schools || [],
      nearbyHomes: propertyData.nearbyHomes || [],
      
      // Financials from Zillow
      monthlyHoaFee: propertyData.monthlyHoaFee || 0,
      annualHomeownersInsurance: propertyData.annualHomeownersInsurance || Math.round(zestimate * 0.003),
      propertyTaxRate: propertyData.propertyTaxRate || 0.012, // Default 1.2%
      
      // Raw data for debugging
      _raw: process.env.NODE_ENV === 'development' ? propertyData : undefined,
    };

    return NextResponse.json(result);

  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json({
      error: 'An error occurred while fetching property data. Please try again.',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
