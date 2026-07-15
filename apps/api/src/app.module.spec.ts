import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { NotificationQueueService } from './infrastructure/notifications/notification-queue.service';

describe('AppModule', () => {
  it('should compile the module', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(NotificationQueueService)
      .useValue({ publish: jest.fn(), isHealthy: jest.fn().mockResolvedValue(true) })
      .compile();

    expect(moduleRef).toBeDefined();
    await moduleRef.close();
  });
});
