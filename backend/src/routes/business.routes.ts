import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger';
import { AppError } from '../middleware/errorHandler';
import { BusinessSearchParamsSchema } from '../../../shared/src/types/business';

const router = Router();
const prisma = new PrismaClient();
const logger = createLogger('businessRoutes');

// Get all businesses with pagination and filtering
router.get('/', async (req, res, next) => {
  try {
    const query = BusinessSearchParamsSchema.parse(req.query);
    
    const where: any = {};
    
    if (query.city) {
      where.city = query.city;
    }
    
    if (query.businessType) {
      where.businessType = query.businessType;
    }
    
    if (query.status) {
      where.status = query.status;
    }
    
    const [businesses, total] = await Promise.all([
      prisma.business.findMany({
        where,
        include: {
          websiteAnalysis: true,
          lead: true,
        },
        orderBy: {
          [query.sortBy]: query.sortOrder.toLowerCase(),
        },
        skip: query.offset,
        take: query.limit,
      }),
      prisma.business.count({ where }),
    ]);
    
    res.json({
      success: true,
      data: {
        businesses,
        total,
        limit: query.limit,
        offset: query.offset,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get business by ID
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const business = await prisma.business.findUnique({
      where: { id },
      include: {
        websiteAnalysis: true,
        lead: {
          include: {
            proposal: true,
          },
        },
      },
    });
    
    if (!business) {
      throw new AppError(404, 'Business not found');
    }
    
    res.json({
      success: true,
      data: business,
    });
  } catch (error) {
    next(error);
  }
});

// Create new business
router.post('/', async (req, res, next) => {
  try {
    const business = await prisma.business.create({
      data: req.body,
    });
    
    logger.info('Created new business', { businessId: business.id });
    
    res.status(201).json({
      success: true,
      data: business,
    });
  } catch (error) {
    next(error);
  }
});

// Update business
router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const business = await prisma.business.update({
      where: { id },
      data: req.body,
    });
    
    logger.info('Updated business', { businessId: id });
    
    res.json({
      success: true,
      data: business,
    });
  } catch (error) {
    next(error);
  }
});

// Delete business
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    await prisma.business.delete({
      where: { id },
    });
    
    logger.info('Deleted business', { businessId: id });
    
    res.json({
      success: true,
      message: 'Business deleted successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Get business statistics
router.get('/stats/summary', async (req, res, next) => {
  try {
    const [
      totalBusinesses,
      analyzedBusinesses,
      scoredBusinesses,
      byCity,
      byType,
    ] = await Promise.all([
      prisma.business.count(),
      prisma.business.count({ where: { status: 'ANALYZED' } }),
      prisma.business.count({ where: { status: 'SCORED' } }),
      prisma.business.groupBy({
        by: ['city'],
        _count: true,
        orderBy: {
          _count: {
            city: 'desc',
          },
        },
      }),
      prisma.business.groupBy({
        by: ['businessType'],
        _count: true,
        orderBy: {
          _count: {
            businessType: 'desc',
          },
        },
      }),
    ]);
    
    res.json({
      success: true,
      data: {
        total: totalBusinesses,
        analyzed: analyzedBusinesses,
        scored: scoredBusinesses,
        byCity,
        byType,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;