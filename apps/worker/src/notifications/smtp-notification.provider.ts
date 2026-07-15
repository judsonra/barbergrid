import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';
import { ISendNotification, INotificationProvider } from './notification-provider';

@Injectable()
export class SmtpNotificationProvider implements INotificationProvider {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASSWORD');
    this.from = config.get('SMTP_FROM', 'BarberHub <no-reply@barberhub.local>');
    this.transporter = nodemailer.createTransport({
      host: config.get('SMTP_HOST', 'mailpit'),
      port: Number(config.get('SMTP_PORT', '1025')),
      secure: config.get('SMTP_SECURE', 'false') === 'true',
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async send(message: ISendNotification): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}
