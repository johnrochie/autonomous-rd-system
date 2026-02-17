import { createLogger } from '../utils/logger';
import { businessDiscoveryAgent } from './businessDiscovery.agent';
import { websiteAnalysisAgent } from './websiteAnalysis.agent';
import { leadScoringAgent } from './leadScoring.agent';
import { proposalGenerationAgent } from './proposalGeneration.agent';

const logger = createLogger('agentScheduler');

export interface AgentSchedule {
  agent: string;
  interval: number; // milliseconds
  lastRun?: Date;
  nextRun?: Date;
  enabled: boolean;
}

export class AgentScheduler {
  private schedules: AgentSchedule[] = [
    {
      agent: 'DISCOVERY',
      interval: 6 * 60 * 60 * 1000, // 6 hours
      enabled: true,
    },
    {
      agent: 'ANALYSIS',
      interval: 2 * 60 * 60 * 1000, // 2 hours
      enabled: true,
    },
    {
      agent: 'SCORING',
      interval: 60 * 60 * 1000, // 1 hour
      enabled: true,
    },
    {
      agent: 'PROPOSAL',
      interval: 4 * 60 * 60 * 1000, // 4 hours
      enabled: true,
    },
  ];

  private isRunning = false;
  private checkInterval = 60 * 1000; // Check every minute

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Agent scheduler is already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting agent scheduler');

    // Initial run of all agents
    await this.runAllAgents();

    // Start scheduled checks
    this.startScheduledChecks();
  }

  stop(): void {
    this.isRunning = false;
    logger.info('Agent scheduler stopped');
  }

  private startScheduledChecks(): void {
    const checkAndRun = async () => {
      if (!this.isRunning) return;

      try {
        const now = new Date();
        
        for (const schedule of this.schedules) {
          if (!schedule.enabled) continue;

          const shouldRun = !schedule.lastRun || 
            (schedule.nextRun && now >= schedule.nextRun);

          if (shouldRun) {
            logger.info(`Scheduled run for ${schedule.agent} agent`);
            await this.runAgent(schedule.agent);
            
            schedule.lastRun = now;
            schedule.nextRun = new Date(now.getTime() + schedule.interval);
          }
        }
      } catch (error) {
        logger.error('Error in scheduled agent check', { error });
      }

      // Schedule next check
      if (this.isRunning) {
        setTimeout(checkAndRun, this.checkInterval);
      }
    };

    // Start the first check
    setTimeout(checkAndRun, this.checkInterval);
  }

  async runAllAgents(): Promise<void> {
    logger.info('Running all agents');
    
    const agents = ['DISCOVERY', 'ANALYSIS', 'SCORING', 'PROPOSAL'];
    
    for (const agent of agents) {
      try {
        await this.runAgent(agent);
        // Small delay between agents
        await new Promise(resolve => setTimeout(resolve, 5000));
      } catch (error) {
        logger.error(`Failed to run agent ${agent}`, { error });
      }
    }
    
    logger.info('All agents completed');
  }

  async runAgent(agentType: string): Promise<any> {
    logger.info(`Running agent: ${agentType}`);
    
    try {
      let result;
      
      switch (agentType) {
        case 'DISCOVERY':
          result = await businessDiscoveryAgent.execute();
          break;
        case 'ANALYSIS':
          result = await websiteAnalysisAgent.execute();
          break;
        case 'SCORING':
          result = await leadScoringAgent.execute();
          break;
        case 'PROPOSAL':
          result = await proposalGenerationAgent.execute();
          break;
        default:
          throw new Error(`Unknown agent type: ${agentType}`);
      }
      
      logger.info(`Agent ${agentType} completed`, {
        success: result.success,
        itemsProcessed: result.itemsProcessed,
        itemsFailed: result.itemsFailed,
        duration: result.duration,
      });
      
      return result;
    } catch (error) {
      logger.error(`Agent ${agentType} failed`, { error });
      throw error;
    }
  }

  getSchedule(): AgentSchedule[] {
    return [...this.schedules];
  }

  updateSchedule(agentType: string, updates: Partial<AgentSchedule>): void {
    const schedule = this.schedules.find(s => s.agent === agentType);
    if (schedule) {
      Object.assign(schedule, updates);
      logger.info(`Updated schedule for ${agentType}`, updates);
    } else {
      logger.warn(`Schedule not found for agent: ${agentType}`);
    }
  }

  enableAgent(agentType: string): void {
    this.updateSchedule(agentType, { enabled: true });
  }

  disableAgent(agentType: string): void {
    this.updateSchedule(agentType, { enabled: false });
  }

  setAgentInterval(agentType: string, intervalMs: number): void {
    this.updateSchedule(agentType, { interval: intervalMs });
  }

  getStatus(): {
    isRunning: boolean;
    schedules: AgentSchedule[];
    nextRun: Date | undefined;
  } {
    const nextRun = this.schedules
      .filter(s => s.enabled && s.nextRun)
      .map(s => s.nextRun!)
      .sort((a, b) => a.getTime() - b.getTime())[0];

    return {
      isRunning: this.isRunning,
      schedules: this.getSchedule(),
      nextRun,
    };
  }
}

export const agentScheduler = new AgentScheduler();