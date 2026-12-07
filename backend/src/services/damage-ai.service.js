const env = require('../config/environment');
const AppError = require('../utils/appError');
const { sanitizeSensitiveText } = require('../utils/sanitize');

const ALLOWED_CATEGORIES = new Set([
  'MIRROR',
  'HEADLIGHT',
  'BODY_PANEL',
  'MUDGUARD',
  'HANDLEBAR',
  'SEAT',
  'SILENCER',
  'TYRE',
  'SCRATCH',
  'OTHER',
]);

/**
 * Normalizes AI output items into validated structured findings.
 */
function normalizeFindings(items = []) {
  if (!Array.isArray(items)) return [];

  return items.map((item) => {
    const rawCat = String(item.damageCategory || 'OTHER').trim().toUpperCase();
    const damageCategory = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : 'OTHER';
    const rawSeverity = String(item.severity || 'MINOR').trim().toUpperCase();
    const severity = ['MINOR', 'MODERATE', 'MAJOR'].includes(rawSeverity) ? rawSeverity : 'MINOR';
    const isNewDamage = Boolean(item.isNewDamage);
    const confidenceNum = Number(item.confidence);
    const confidence = Number.isFinite(confidenceNum)
      ? Math.min(1, Math.max(0, Number(confidenceNum.toFixed(3))))
      : 0.5;

    return {
      damageCategory,
      severity,
      description: String(item.description || 'Potential surface difference observed').slice(0, 500),
      isNewDamage,
      confidence,
      estimatedRepairCost: 0, // Advisory only; never auto-deducted
    };
  });
}

/**
 * Compares BEFORE (pickup) and AFTER (return) vehicle inspection images
 * to suggest potential NEW damage for manual shopkeeper review.
 *
 * Never independently deducts money and never invents damage when evidence is insufficient.
 *
 * @param {{
 *   vehicle: { id: number, vehicleName: string, model: string, vehicleType: string },
 *   pickupNotes?: string | null,
 *   returnNotes?: string | null,
 *   beforeImages: Array<{ id: number, imageUrl: string, fileHash: string, imageCategory: string }>,
 *   afterImages: Array<{ id: number, imageUrl: string, fileHash: string, imageCategory: string }>,
 *   simulatedFindings?: Array<object>
 * }} params
 */
async function analyzeDamageComparison({
  vehicle,
  pickupNotes = '',
  returnNotes = '',
  beforeImages = [],
  afterImages = [],
  simulatedFindings,
}) {
  if (!Array.isArray(beforeImages) || beforeImages.length === 0) {
    return {
      success: false,
      insufficientEvidence: true,
      message: 'BEFORE (pickup) inspection images are missing. Cannot compare vehicle condition.',
      analysis: [],
      requiresManualReview: true,
    };
  }

  if (!Array.isArray(afterImages) || afterImages.length === 0) {
    return {
      success: false,
      insufficientEvidence: true,
      message: 'AFTER (return) inspection images are missing. Cannot compare vehicle condition.',
      analysis: [],
      requiresManualReview: true,
    };
  }

  // Check category correspondence (unless GENERAL category is used)
  const beforeCats = new Set(beforeImages.map((img) => String(img.imageCategory || 'GENERAL').toUpperCase()));
  const afterCats = new Set(afterImages.map((img) => String(img.imageCategory || 'GENERAL').toUpperCase()));
  const hasMatchingCategory =
    beforeCats.has('GENERAL') ||
    afterCats.has('GENERAL') ||
    [...afterCats].some((cat) => beforeCats.has(cat));

  if (!hasMatchingCategory) {
    return {
      success: false,
      insufficientEvidence: true,
      mismatchedImages: true,
      message:
        'Before and after images do not cover corresponding vehicle areas. Upload matching angles for comparison.',
      analysis: [],
      requiresManualReview: true,
    };
  }

  if (env.operations.aiDamageProvider === 'EXTERNAL_HTTP') {
    if (!env.operations.aiDamageApiUrl || !env.operations.aiDamageApiKey) {
      throw new AppError('External AI damage analysis provider credentials are not configured', 503);
    }

    try {
      const response = await fetch(env.operations.aiDamageApiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.operations.aiDamageApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          vehicle: {
            id: vehicle.id,
            vehicleName: vehicle.vehicleName,
            model: vehicle.model,
            vehicleType: vehicle.vehicleType,
          },
          pickupNotes,
          returnNotes,
          beforeImages: beforeImages.map((img) => ({
            imageUrl: img.imageUrl,
            category: img.imageCategory,
          })),
          afterImages: afterImages.map((img) => ({
            imageUrl: img.imageUrl,
            category: img.imageCategory,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error(`AI provider returned status ${response.status}`);
      }

      const payload = await response.json();
      return {
        success: true,
        isMockAnalysis: false,
        provider: 'EXTERNAL_HTTP',
        analysis: normalizeFindings(payload.analysis || []),
        requiresManualReview: true,
      };
    } catch (error) {
      console.error(`[AI Damage Error] ${sanitizeSensitiveText(error.message)}`);
      throw new AppError('AI damage comparison service is temporarily unavailable', 502);
    }
  }

  if (env.operations.aiDamageProvider === 'MOCK' && !env.isProduction) {
    // Development-mode mock adapter: compares hashes and notes safely; never claims real CV detection.
    const beforeHashes = new Set(beforeImages.map((img) => img.fileHash));
    const allAfterIdentical = afterImages.every((img) => beforeHashes.has(img.fileHash));

    if (allAfterIdentical && (!Array.isArray(simulatedFindings) || simulatedFindings.length === 0)) {
      return {
        success: true,
        isMockAnalysis: true,
        provider: 'DEV_MOCK_ADAPTER',
        notice:
          'Development-mode mock AI comparison used; identical before/after images showed no new damage.',
        analysis: [],
        requiresManualReview: true,
      };
    }

    const findings = [];
    if (Array.isArray(simulatedFindings) && simulatedFindings.length > 0) {
      findings.push(...normalizeFindings(simulatedFindings));
    } else {
      const combinedNotes = `${returnNotes || ''}`.toLowerCase();
      const pickupLower = `${pickupNotes || ''}`.toLowerCase();

      if (pickupLower.includes('scratch')) {
        findings.push({
          damageCategory: 'SCRATCH',
          severity: 'MINOR',
          description: 'Pre-existing minor scratch noted at pickup (no new deduction recommended)',
          isNewDamage: false,
          confidence: 0.91,
          estimatedRepairCost: 0,
        });
      }

      if (combinedNotes.includes('mirror')) {
        findings.push({
          damageCategory: 'MIRROR',
          severity: 'MAJOR',
          description: 'Possible newly damaged mirror observed in return comparison',
          isNewDamage: true,
          confidence: 0.89,
          estimatedRepairCost: 0,
        });
      } else if (combinedNotes.includes('dent') || combinedNotes.includes('broken') || combinedNotes.includes('crack')) {
        findings.push({
          damageCategory: 'BODY_PANEL',
          severity: 'MAJOR',
          description: 'Possible newly visible body damage requiring manual shopkeeper inspection',
          isNewDamage: true,
          confidence: 0.84,
          estimatedRepairCost: 0,
        });
      }
    }

    return {
      success: true,
      isMockAnalysis: true,
      provider: 'DEV_MOCK_ADAPTER',
      notice:
        'Development-mode mock AI adapter used (not real computer-vision detection). All findings require manual shopkeeper review.',
      analysis: normalizeFindings(findings),
      requiresManualReview: true,
    };
  }

  throw new AppError('AI damage analysis provider credentials are not configured on the server', 503);
}

module.exports = {
  analyzeDamageComparison,
};
