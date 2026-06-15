import { prisma } from './db.js';

export const DEFAULT_RATES: Record<string, number> = {
  'USD_INR': 83.0,
  'INR_USD': 1 / 83.0,
  'INR_INR': 1.0,
  'USD_USD': 1.0,
};

export const getExchangeRate = async (from: string, to: string): Promise<number> => {
  const fromUpper = from.toUpperCase();
  const toUpper = to.toUpperCase();

  if (fromUpper === toUpper) {
    return 1.0;
  }

  const key = `${fromUpper}_${toUpper}`;

  try {
    const rateRecord = await prisma.currencyRate.findUnique({
      where: {
        fromCurrency_toCurrency: {
          fromCurrency: fromUpper,
          toCurrency: toUpper,
        },
      },
    });

    if (rateRecord) {
      return rateRecord.rate;
    }
  } catch (error) {
    console.error('Error fetching rate from database, using fallback:', error);
  }

  // Fallback to defaults
  if (DEFAULT_RATES[key] !== undefined) {
    return DEFAULT_RATES[key];
  }

  // Double fallback
  if (fromUpper === 'USD' && toUpper === 'INR') return 83.0;
  if (fromUpper === 'INR' && toUpper === 'USD') return 1 / 83.0;

  return 1.0;
};

export const setExchangeRate = async (from: string, to: string, rate: number): Promise<void> => {
  const fromUpper = from.toUpperCase();
  const toUpper = to.toUpperCase();

  await prisma.currencyRate.upsert({
    where: {
      fromCurrency_toCurrency: {
        fromCurrency: fromUpper,
        toCurrency: toUpper,
      },
    },
    update: { rate },
    create: {
      fromCurrency: fromUpper,
      toCurrency: toUpper,
      rate,
    },
  });

  // Also upsert reverse rate for consistency
  if (rate > 0) {
    await prisma.currencyRate.upsert({
      where: {
        fromCurrency_toCurrency: {
          fromCurrency: toUpper,
          toCurrency: fromUpper,
        },
      },
      update: { rate: 1 / rate },
      create: {
        fromCurrency: toUpper,
        toCurrency: fromUpper,
        rate: 1 / rate,
      },
    });
  }
};
