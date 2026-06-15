export interface ParticipantInput {
  userId: string;
  shareValue?: number; // Stores amount (unequal), percentage (percentage), or shares (share)
}

export interface SplitResult {
  userId: string;
  amount: number;
  shareValue?: number;
}

export const calculateSplits = (
  totalAmount: number,
  splitType: string,
  participants: ParticipantInput[]
): SplitResult[] => {
  if (!participants || participants.length === 0) {
    return [];
  }

  const count = participants.length;
  let results: SplitResult[] = [];

  // Helper to round to 2 decimal places
  const round2 = (num: number) => Math.round(num * 100) / 100;

  if (splitType === 'equal') {
    const baseShare = Math.floor((totalAmount / count) * 100) / 100;
    const baseSum = baseShare * count;
    let diff = round2(totalAmount - baseSum);

    results = participants.map((p, idx) => {
      // Distribute remaining cents/paisa to the first participants
      let adjustment = 0;
      if (diff > 0.001) {
        adjustment = 0.01;
        diff = round2(diff - 0.01);
      } else if (diff < -0.001) {
        adjustment = -0.01;
        diff = round2(diff + 0.01);
      }

      return {
        userId: p.userId,
        amount: round2(baseShare + adjustment),
        shareValue: 1,
      };
    });
  } else if (splitType === 'unequal') {
    // Check total sum of entered amounts
    const sumOfValues = participants.reduce((sum, p) => sum + (p.shareValue || 0), 0);
    
    // If sum is roughly equal to totalAmount, use them directly (with minor rounding correction)
    let roundedSum = 0;
    results = participants.map((p) => {
      const amt = round2(p.shareValue || 0);
      roundedSum += amt;
      return {
        userId: p.userId,
        amount: amt,
        shareValue: p.shareValue,
      };
    });

    const diff = round2(totalAmount - roundedSum);
    if (Math.abs(diff) > 0.001 && results.length > 0) {
      results[0].amount = round2(results[0].amount + diff);
    }
  } else if (splitType === 'percentage') {
    // In case percentages don't sum to 100, we normalize them
    const sumOfPercentages = participants.reduce((sum, p) => sum + (p.shareValue || 0), 0);
    const targetSum = sumOfPercentages > 0 ? sumOfPercentages : 100;

    let roundedSum = 0;
    results = participants.map((p) => {
      const pct = p.shareValue || 0;
      // Normalize to 100%
      const normalizedPct = sumOfPercentages === 100 ? pct : (pct / targetSum) * 100;
      const amt = round2((normalizedPct / 100) * totalAmount);
      roundedSum += amt;
      return {
        userId: p.userId,
        amount: amt,
        shareValue: pct,
      };
    });

    // Adjust rounding difference
    const diff = round2(totalAmount - roundedSum);
    if (Math.abs(diff) > 0.001 && results.length > 0) {
      results[0].amount = round2(results[0].amount + diff);
    }
  } else if (splitType === 'share') {
    const totalShares = participants.reduce((sum, p) => sum + (p.shareValue || 0), 0);
    
    if (totalShares <= 0) {
      // Fallback to equal split if total shares is 0 or negative
      return calculateSplits(totalAmount, 'equal', participants);
    }

    let roundedSum = 0;
    results = participants.map((p) => {
      const shares = p.shareValue || 0;
      const amt = round2((shares / totalShares) * totalAmount);
      roundedSum += amt;
      return {
        userId: p.userId,
        amount: amt,
        shareValue: shares,
      };
    });

    // Adjust rounding difference
    const diff = round2(totalAmount - roundedSum);
    if (Math.abs(diff) > 0.001 && results.length > 0) {
      results[0].amount = round2(results[0].amount + diff);
    }
  } else {
    // Default fallback to equal split
    return calculateSplits(totalAmount, 'equal', participants);
  }

  return results;
};
