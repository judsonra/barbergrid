import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

@Injectable()
export class AppointmentValidatorService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    this.pool = new Pool({
      connectionString: config.get(
        'DATABASE_URL',
        'postgresql://barbershop:barbershop@localhost:5432/barbershop',
      ),
    });
  }

  async isReminderCurrent(
    appointmentId: string,
    tenantId: string,
    expectedStartAt: string,
  ): Promise<boolean> {
    const result = await this.pool.query<{ status: string; start_at: Date }>(
      `SELECT status, start_at FROM appointments WHERE id = $1 AND tenant_id = $2`,
      [appointmentId, tenantId],
    );
    const appointment = result.rows[0];
    return (
      appointment !== undefined &&
      ['SCHEDULED', 'CONFIRMED'].includes(appointment.status) &&
      appointment.start_at.toISOString() === new Date(expectedStartAt).toISOString()
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
