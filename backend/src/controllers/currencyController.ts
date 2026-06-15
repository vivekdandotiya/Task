import { Request, Response } from 'express';
import { prisma } from '../services/db.js';
import { setExchangeRate, DEFAULT_RATES } from '../services/currencyService.js';

export const getRates = async (req: Request, res: Response) => {
  try {
    const dbRates = await prisma.currencyRate.findMany();
    
    // Merge database rates with defaults for display
    const mergedRates: Record<string, number> = { ...DEFAULT_RATES };
    
    dbRates.forEach((r) => {
      mergedRates[`${r.fromCurrency}_${r.toCurrency}`] = r.rate;
    });

    res.json(mergedRates);
  } catch (error: any) {
    console.error('Get rates error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateRate = async (req: Request, res: Response) => {
  try {
    const { fromCurrency, toCurrency, rate } = req.body;

    if (!fromCurrency || !toCurrency || rate === undefined || rate <= 0) {
      return res.status(400).json({ error: 'From, To, and a positive rate are required' });
    }

    await setExchangeRate(fromCurrency, toCurrency, parseFloat(rate.toString()));

    res.json({ message: 'Exchange rate updated successfully' });
  } catch (error: any) {
    console.error('Update rate error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
