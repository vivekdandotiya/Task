import { Response } from 'express';
import { prisma } from '../services/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';

export const uploadCSV = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const { csvContent, filename } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!csvContent) {
      return res.status(400).json({ error: 'CSV content is required' });
    }

    // Verify group exists
    const group = await prisma.group.findUnique({
      where: { id: groupId },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Create a new pending import log
    const importLog = await prisma.importLog.create({
      data: {
        groupId,
        filename: filename || 'expenses_export.csv',
        totalRows: 0,
        importedRows: 0,
        rejectedRows: 0,
        duplicatesCount: 0,
        currencyIssuesCount: 0,
        invalidRecordsCount: 0,
        status: 'PENDING',
      },
    });

    res.status(202).json({
      message: 'CSV uploaded successfully, pending parsing and import validation',
      importLogId: importLog.id,
    });
  } catch (error: any) {
    console.error('CSV upload error:', error);
    res.status(500).json({ error: 'Internal server error during CSV upload' });
  }
};
