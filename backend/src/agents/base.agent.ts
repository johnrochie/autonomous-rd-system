import { createLogger } from '../utils/logger';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface AgentExecutionResult {
  success: boolean;
  itemsProcessed: number;
  itemsFailed: number;
  details?: any;
  error?: string;
  duration: number;
}

export abstract class BaseAgent {
  protected logger;
  protected agentType: string;

  constructor(agentType: string) {
    this.agentType = agentType;
    this.logger = createLogger(`agent:${agentType}`);
  }

  abstract execute(): Promise<AgentExecutionResult>;

  protected async logExecution(
    status: 'SUCCESS' | 'FAILED' | 'PARTIAL_SUCCESS',
    itemsProcessed: number = 0,
    itemsFailed: number = 0,
    details?: any,
    error?: string
  ): Promise<void> {
    try {
      await prisma.agentExecution.create({
        data: {
          agentType: this.agentType as any,
          status: status as any,
          itemsProcessed,
          itemsFailed,
          details: details ? JSON.stringify(details) : null,
          errorMessage: error,
          completedAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.error('Failed to log agent execution', { error });
    }
  }

  protected calculateDuration(startTime: number): number {
    return Date.now() - startTime;
  }

  protected async withErrorHandling<T>(
    operation: () => Promise<T>,
    errorContext: string
  ): Promise<T | null> {
    try {
      return await operation();
    } catch (error) {
      this.logger.error(`Error in ${errorContext}`, { error });
      return null;
    }
  }

  protected async batchProcess<T, R>(
    items: T[],
    processor: (item: T) => Promise<R>,
    batchSize: number = 10,
    delayBetweenBatches: number = 1000
  ): Promise<{ processed: R[]; failed: T[] }> {
    const processed: R[] = [];
    const failed: T[] = [];

    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      
      const batchResults = await Promise.allSettled(
        batch.map(item => processor(item))
      );

      batchResults.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          processed.push(result.value);
        } else {
          failed.push(batch[index]);
          this.logger.error('Failed to process item', {
            error: result.reason,
            item: batch[index],
          });
        }
      });

      // Delay between batches to avoid rate limiting
      if (i + batchSize < items.length) {
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
      }
    }

    return { processed, failed };
  }
}