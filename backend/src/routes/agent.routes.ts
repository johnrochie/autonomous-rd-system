import { Router } from 'express';
import { createLogger } from '../utils/logger';
import { agentScheduler } from '../agents/agentScheduler';
import { businessDiscoveryAgent } from '../agents/businessDiscovery.agent';
import { websiteAnalysisAgent } from '../agents/websiteAnalysis.agent';
import { leadScoringAgent } from '../agents/leadScoring.agent';
import { proposalGenerationAgent } from '../agents/proposalGeneration.agent';
import { AppError } from '../middleware/errorHandler';

const router = Router();
const logger = createLogger('agentRoutes');

// Get agent scheduler status
router.get('/status', async (req, res, next) => {
  try {
    const status = agentScheduler.getStatus();
    
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
});

// Start agent scheduler
router.post('/scheduler/start', async (req, res, next) => {
  try {
    await agentScheduler.start();
    
    logger.info('Agent scheduler started via API');
    
    res.json({
      success: true,
      message: 'Agent scheduler started successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Stop agent scheduler
router.post('/scheduler/stop', async (req, res, next) => {
  try {
    agentScheduler.stop();
    
    logger.info('Agent scheduler stopped via API');
    
    res.json({
      success: true,
      message: 'Agent scheduler stopped successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Run specific agent
router.post('/run/:agentType', async (req, res, next) => {
  try {
    const { agentType } = req.params;
    const { force } = req.body;
    
    let result;
    
    switch (agentType.toUpperCase()) {
      case 'DISCOVERY':
        if (force) {
          const { city, businessType, query } = req.body;
          result = await businessDiscoveryAgent.discoverSpecificBusiness(
            city,
            businessType,
            query
          );
        } else {
          result = await businessDiscoveryAgent.execute();
        }
        break;
        
      case 'ANALYSIS':
        if (force) {
          const { businessId } = req.body;
          if (!businessId) {
            throw new AppError(400, 'businessId is required for force analysis');
          }
          result = await websiteAnalysisAgent.analyzeSpecificWebsite(businessId);
        } else {
          result = await websiteAnalysisAgent.execute();
        }
        break;
        
      case 'SCORING':
        if (force) {
          const { leadId } = req.body;
          if (!leadId) {
            throw new AppError(400, 'leadId is required for force scoring');
          }
          result = await leadScoringAgent.rescoreLead(leadId);
        } else {
          result = await leadScoringAgent.execute();
        }
        break;
        
      case 'PROPOSAL':
        if (force) {
          const { leadId } = req.body;
          if (!leadId) {
            throw new AppError(400, 'leadId is required for force proposal generation');
          }
          result = await proposalGenerationAgent.generateSpecificProposal(leadId);
        } else {
          result = await proposalGenerationAgent.execute();
        }
        break;
        
      default:
        throw new AppError(400, `Unknown agent type: ${agentType}`);
    }
    
    logger.info(`Agent ${agentType} executed via API`, {
      success: result.success,
      itemsProcessed: result.itemsProcessed,
    });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

// Run all agents
router.post('/run-all', async (req, res, next) => {
  try {
    await agentScheduler.runAllAgents();
    
    logger.info('All agents executed via API');
    
    res.json({
      success: true,
      message: 'All agents executed successfully',
    });
  } catch (error) {
    next(error);
  }
});

// Get agent execution history
router.get('/executions', async (req, res, next) => {
  try {
    const { limit = 50, agentType, status } = req.query;
    
    const where: any = {};
    
    if (agentType) {
      where.agentType = agentType;
    }
    
    if (status) {
      where.status = status;
    }
    
    const executions = await prisma.agentExecution.findMany({
      where,
      orderBy: {
        startedAt: 'desc',
      },
      take: parseInt(limit as string),
    });
    
    res.json({
      success: true,
      data: executions,
    });
  } catch (error) {
    next(error);
  }
});

// Update agent schedule
router.put('/schedule/:agentType', async (req, res, next) => {
  try {
    const { agentType } = req.params;
    const { interval, enabled } = req.body;
    
    if (interval !== undefined) {
      agentScheduler.setAgentInterval(agentType, parseInt(interval));
    }
    
    if (enabled !== undefined) {
      if (enabled) {
        agentScheduler.enableAgent(agentType);
      } else {
        agentScheduler.disableAgent(agentType);
      }
    }
    
    const schedule = agentScheduler.getSchedule().find(s => s.agent === agentType);
    
    logger.info(`Updated schedule for agent ${agentType}`, { interval, enabled });
    
    res.json({
      success: true,
      data: schedule,
      message: `Schedule updated for ${agentType} agent`,
    });
  } catch (error) {
    next(error);
  }
});

export default router;