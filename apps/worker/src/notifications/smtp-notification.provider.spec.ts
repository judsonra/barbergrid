import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { SmtpNotificationProvider } from './smtp-notification.provider';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: { createTransport: jest.fn() },
}));

describe('SmtpNotificationProvider', () => {
  it('sends through the configured transport', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: '1' });
    jest.mocked(nodemailer.createTransport).mockReturnValue({ sendMail } as never);
    const config = new ConfigService({
      SMTP_HOST: 'mailpit',
      SMTP_PORT: '1025',
      SMTP_FROM: 'BarberHub <test@example.com>',
    });
    const provider = new SmtpNotificationProvider(config);

    await provider.send({ to: 'a@b.com', subject: 'Teste', text: 'texto', html: '<p>texto</p>' });

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: 'BarberHub <test@example.com>', to: 'a@b.com' }),
    );
  });
});
