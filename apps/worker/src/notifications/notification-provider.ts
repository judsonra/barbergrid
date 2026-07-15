export interface ISendNotification {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface INotificationProvider {
  send(message: ISendNotification): Promise<void>;
}

export const NOTIFICATION_PROVIDER = Symbol('NOTIFICATION_PROVIDER');
