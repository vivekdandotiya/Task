import { Response } from 'express';
import { prisma } from '../services/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';

export const createSettlement = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const { payerId, payeeId, amount, currency, date, notes } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!payerId || !payeeId || amount === undefined || !date) {
      return res.status(400).json({ error: 'Payer ID, Payee ID, amount, and date are required' });
    }

    const parsedDate = new Date(date);

    // Verify both users are members of the group
    const payerMembership = await prisma.groupMember.findFirst({
      where: { groupId, userId: payerId },
    });
    const payeeMembership = await prisma.groupMember.findFirst({
      where: { groupId, userId: payeeId },
    });

    if (!payerMembership || !payeeMembership) {
      return res.status(400).json({ error: 'Both payer and payee must be members of the group' });
    }

    const settlement = await prisma.settlement.create({
      data: {
        groupId,
        payerId,
        payeeId,
        amount: parseFloat(amount.toString()),
        currency: currency || 'INR',
        date: parsedDate,
        notes,
      },
      include: {
        payer: { select: { id: true, name: true, email: true } },
        payee: { select: { id: true, name: true, email: true } },
      },
    });

    res.status(201).json(settlement);
  } catch (error: any) {
    console.error('Create settlement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getSettlements = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const settlements = await prisma.settlement.findMany({
      where: { groupId },
      include: {
        payer: { select: { id: true, name: true, email: true } },
        payee: { select: { id: true, name: true, email: true } },
      },
      orderBy: { date: 'desc' },
    });

    res.json(settlements);
  } catch (error: any) {
    console.error('Get settlements error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteSettlement = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const settlement = await prisma.settlement.findUnique({
      where: { id },
    });

    if (!settlement) {
      return res.status(404).json({ error: 'Settlement record not found' });
    }

    await prisma.settlement.delete({
      where: { id },
    });

    res.json({ message: 'Settlement deleted successfully' });
  } catch (error: any) {
    console.error('Delete settlement error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
