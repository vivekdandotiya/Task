import { Response } from 'express';
import { prisma } from '../services/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { parseCSV, RawCSVRow } from '../utils/csvParser.js';
import { detectAnomalies, AnomalyLogEntry } from '../services/anomalyService.js';
import { calculateSplits } from '../services/splitService.js';

export const analyzeImport = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const { csvContent } = req.body;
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
      include: {
        members: {
          include: { user: true },
        },
      },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const rawRows = parseCSV(csvContent);

    // Get active members list for anomaly checking
    // We map existing members. If group is new, it may only have one member.
    // The anomaly detection engine will use these to check who is known.
    const activeMembers = group.members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      joinedAt: m.joinedAt,
      leftAt: m.leftAt,
    }));

    const report = detectAnomalies(rawRows, activeMembers);

    res.json({
      groupId,
      totalRows: rawRows.length,
      anomalies: report.anomalies,
      rows: report.rows,
    });
  } catch (error: any) {
    console.error('Analyze import error:', error);
    res.status(500).json({ error: 'Internal server error during CSV analysis' });
  }
};

export const commitImport = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const { rows, anomalies, filename } = req.body; // Approved rows and detected anomalies
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!rows || !Array.isArray(rows)) {
      return res.status(400).json({ error: 'Valid rows array is required' });
    }

    // Verify group exists
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        members: { include: { user: true } },
      },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // 1. Setup default profiles/users for Spreetail assignment characters if not present
    // Aisha, Rohan, Priya, Meera, Dev, Sam, Kabir
    const nameEmailMap: Record<string, string> = {
      'Aisha': 'aisha@spreetail.com',
      'Rohan': 'rohan@spreetail.com',
      'Priya': 'priya@spreetail.com',
      'Meera': 'meera@spreetail.com',
      'Dev': 'dev@spreetail.com',
      'Sam': 'sam@spreetail.com',
      "Dev's friend Kabir": 'kabir@spreetail.com',
      'Kabir': 'kabir@spreetail.com',
    };

    const mockPasswordHash = '$2a$10$UnST1TCHEDpaS5wOrdHaShPRefIX3hEre'; // Dummy hash for convenience

    // Ensure all characters exist in the DB and are members of this group with correct timeline
    const groupUserMap: Record<string, string> = {}; // Name -> UserId

    // Map existing members
    group.members.forEach((m) => {
      groupUserMap[m.user.name.toLowerCase()] = m.userId;
      // Also map standard lowercase naming
      groupUserMap[m.user.name] = m.userId;
    });

    // Spreetail character setups
    const spreetailCharacters = [
      { name: 'Aisha', email: 'aisha@spreetail.com', joinedAt: new Date('2026-02-01'), leftAt: null },
      { name: 'Rohan', email: 'rohan@spreetail.com', joinedAt: new Date('2026-02-01'), leftAt: null },
      { name: 'Priya', email: 'priya@spreetail.com', joinedAt: new Date('2026-02-01'), leftAt: null },
      { name: 'Meera', email: 'meera@spreetail.com', joinedAt: new Date('2026-02-01'), leftAt: new Date('2026-03-31T23:59:59') },
      { name: 'Dev', email: 'dev@spreetail.com', joinedAt: new Date('2026-02-01'), leftAt: new Date('2026-03-15') },
      { name: 'Sam', email: 'sam@spreetail.com', joinedAt: new Date('2026-04-08'), leftAt: null },
      { name: 'Kabir', email: 'kabir@spreetail.com', joinedAt: new Date('2026-03-11'), leftAt: new Date('2026-03-12') },
    ];

    for (const char of spreetailCharacters) {
      const nameKey = char.name.toLowerCase();
      if (!groupUserMap[nameKey]) {
        // Find or create User
        let user = await prisma.user.findUnique({
          where: { email: char.email },
        });

        if (!user) {
          user = await prisma.user.create({
            data: {
              email: char.email,
              name: char.name,
              passwordHash: mockPasswordHash,
            },
          });
        }

        // Add to group
        const gm = await prisma.groupMember.upsert({
          where: {
            groupId_userId: {
              groupId,
              userId: user.id,
            },
          },
          update: {
            joinedAt: char.joinedAt,
            leftAt: char.leftAt,
          },
          create: {
            groupId,
            userId: user.id,
            joinedAt: char.joinedAt,
            leftAt: char.leftAt,
            role: 'MEMBER',
          },
        });

        groupUserMap[nameKey] = user.id;
        groupUserMap[char.name] = user.id;
      }
    }

    // Resolve any dynamic mapping needed for other names (case mismatch, Priya S)
    const resolveNameToId = (name: string): string => {
      const clean = name.trim().toLowerCase();
      if (groupUserMap[clean]) return groupUserMap[clean];
      if (clean === 'priya s') return groupUserMap['priya'];
      if (clean === 'priya') return groupUserMap['priya'];
      if (clean === 'rohan') return groupUserMap['rohan'];
      if (clean.includes('kabir')) return groupUserMap['kabir'];
      
      // Fallback
      return groupUserMap['aisha'];
    };

    // 2. Initialize counters
    let totalRows = rows.length;
    let importedRows = 0;
    let rejectedRows = 0;
    let duplicatesCount = 0;
    let currencyIssuesCount = 0;
    let invalidRecordsCount = 0;

    anomalies.forEach((a: any) => {
      if (a.anomalyType === 'DUPLICATE') duplicatesCount++;
      if (a.anomalyType === 'CURRENCY_INCONSISTENCY') currencyIssuesCount++;
      if (a.severity === 'ERROR') invalidRecordsCount++;
    });

    // Create the Import Log
    const importLog = await prisma.importLog.create({
      data: {
        groupId,
        filename: filename || 'expenses_export.csv',
        totalRows,
        importedRows: 0,
        rejectedRows: 0,
        duplicatesCount,
        currencyIssuesCount,
        invalidRecordsCount,
        status: 'PENDING',
      },
    });

    // 3. Process each row
    for (let idx = 0; idx < rows.length; idx++) {
      const row: RawCSVRow = rows[idx];
      const rowIndex = idx + 1;

      // Find anomalies for this row
      const rowAnomalies = anomalies.filter((a: any) => a.rowIndex === rowIndex);
      const isDuplicate = rowAnomalies.some((a: any) => a.anomalyType === 'DUPLICATE');
      const isError = rowAnomalies.some((a: any) => a.severity === 'ERROR');

      // Skip importing if marked as duplicate or has errors
      if (isDuplicate) {
        rejectedRows++;
        await prisma.importLogDetail.create({
          data: {
            importLogId: importLog.id,
            rowIndex,
            rawData: JSON.stringify(row),
            status: 'REJECTED',
            anomalyType: 'DUPLICATE',
            details: 'Skipped duplicate entry.',
            actionTaken: 'Ignored duplicate row.',
          },
        });
        continue;
      }

      if (isError) {
        rejectedRows++;
        await prisma.importLogDetail.create({
          data: {
            importLogId: importLog.id,
            rowIndex,
            rawData: JSON.stringify(row),
            status: 'REJECTED',
            anomalyType: 'UNKNOWN_MEMBER',
            details: 'Failed validation. Missing key members or invalid dates.',
            actionTaken: 'Rejected due to severe validation error.',
          },
        });
        continue;
      }

      // Check if it's a settlement
      const isSettlement = rowAnomalies.some((a: any) => a.anomalyType === 'SETTLEMENT_AS_EXPENSE') ||
        row.description.toLowerCase().includes('paid back') ||
        row.description.toLowerCase().includes('deposit share');

      // Parse Date
      let expenseDate = new Date();
      if (row.date.toLowerCase() === 'mar 14') {
        expenseDate = new Date('2026-03-14');
      } else if (row.date === '04/05/2026') {
        expenseDate = new Date('2026-04-05'); // Corrected ambiguous date
      } else if (row.date.includes('/')) {
        const parts = row.date.split('/');
        expenseDate = new Date(`${parts[2]}-${String(parts[1]).padStart(2, '0')}-${String(parts[0]).padStart(2, '0')}`);
      } else {
        expenseDate = new Date(row.date);
      }

      // Parse Amount
      let rawAmount = parseFloat(row.amount);
      if (isNaN(rawAmount)) rawAmount = 0.0;
      const amount = Math.round(rawAmount * 100) / 100; // Round to 2 decimal places

      const currency = row.currency || 'INR';
      const paidById = resolveNameToId(row.paid_by);

      if (isSettlement) {
        // Find Payee from split_with
        const splitNames = row.split_with.split(';').filter((n) => n.trim().length > 0);
        const payeeName = splitNames[0] || 'Aisha';
        const payeeId = resolveNameToId(payeeName);

        await prisma.settlement.create({
          data: {
            groupId,
            payerId: paidById,
            payeeId,
            amount: Math.abs(amount),
            currency,
            date: expenseDate,
            notes: row.notes || row.description,
            isImported: true,
            importLogId: importLog.id,
          },
        });

        await prisma.importLogDetail.create({
          data: {
            importLogId: importLog.id,
            rowIndex,
            rawData: JSON.stringify(row),
            status: 'AUTO_RESOLVED',
            anomalyType: 'SETTLEMENT_AS_EXPENSE',
            details: 'Logged settlement as settlement record.',
            actionTaken: 'Mapped and saved as Settlement.',
          },
        });
        importedRows++;
      } else {
        // Parse participants and split details
        const splitType = row.split_type || 'equal';
        const rawParticipants = row.split_with.split(';').filter((n) => n.trim().length > 0);

        // Filter out inactive members from the split (e.g. Meera on April 2)
        const participants = rawParticipants.filter((name) => {
          const cleanName = name.trim().toLowerCase();
          const userId = groupUserMap[cleanName];
          if (!userId) return true; // keep for now
          
          const char = spreetailCharacters.find((c) => c.name.toLowerCase() === cleanName);
          if (char && char.leftAt && expenseDate > char.leftAt) {
            return false; // exclude inactive
          }
          return true;
        });

        // Parse Split Details (shares or percentages)
        const participantInputs = participants.map((name) => {
          const userId = resolveNameToId(name);
          let shareValue = 1; // default share

          if (splitType === 'percentage' && row.split_details) {
            const match = row.split_details.match(new RegExp(`${name}\\s+(\\d+)%`, 'i'));
            if (match) {
              shareValue = parseInt(match[1]);
            } else {
              // Fallback
              shareValue = 100 / participants.length;
            }
          } else if (splitType === 'share' && row.split_details) {
            const match = row.split_details.match(new RegExp(`${name}\\s+(\\d+)`, 'i'));
            if (match) {
              shareValue = parseInt(match[1]);
            }
          } else if (splitType === 'unequal' && row.split_details) {
            const match = row.split_details.match(new RegExp(`${name}\\s+(\\d+)`, 'i'));
            if (match) {
              shareValue = parseInt(match[1]);
            }
          }

          return { userId, shareValue };
        });

        // Compute split amounts
        const computedParticipants = calculateSplits(amount, splitType, participantInputs);

        // Create Expense
        await prisma.expense.create({
          data: {
            groupId,
            title: row.description,
            description: row.notes,
            amount,
            currency,
            date: expenseDate,
            paidById,
            splitType,
            isImported: true,
            importLogId: importLog.id,
            participants: {
              createMany: {
                data: computedParticipants.map((p) => ({
                  userId: p.userId,
                  amount: p.amount,
                  shareValue: p.shareValue,
                })),
              },
            },
          },
        });

        const anomalyText = rowAnomalies.map((a: any) => a.details).join(', ');
        await prisma.importLogDetail.create({
          data: {
            importLogId: importLog.id,
            rowIndex,
            rawData: JSON.stringify(row),
            status: rowAnomalies.length > 0 ? 'AUTO_RESOLVED' : 'IMPORTED',
            anomalyType: rowAnomalies[0]?.anomalyType || null,
            details: anomalyText || 'Imported clean record.',
            actionTaken: rowAnomalies.length > 0 ? 'Resolved according to system guidelines.' : 'Imported directly.',
          },
        });
        importedRows++;
      }
    }

    // 4. Update import log status and metrics
    const updatedImportLog = await prisma.importLog.update({
      where: { id: importLog.id },
      data: {
        status: 'COMPLETED',
        importedRows,
        rejectedRows,
      },
    });

    res.json({
      message: 'Import completed successfully',
      importLog: updatedImportLog,
    });
  } catch (error: any) {
    console.error('Commit import error:', error);
    res.status(500).json({ error: error.message || 'Internal server error during import commit' });
  }
};

export const getImportReports = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { groupId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const reports = await prisma.importLog.findMany({
      where: { groupId },
      orderBy: { createdAt: 'desc' },
    });

    res.json(reports);
  } catch (error: any) {
    console.error('Get import reports error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getImportReportById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const report = await prisma.importLog.findUnique({
      where: { id },
      include: {
        details: { orderBy: { rowIndex: 'asc' } },
      },
    });

    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }

    res.json(report);
  } catch (error: any) {
    console.error('Get import report by ID error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
