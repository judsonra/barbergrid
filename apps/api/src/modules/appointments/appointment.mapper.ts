import type { IAppointment } from '@barbershop/contracts';
import type { Appointment } from '../../generated/prisma/client';

export type AppointmentWithRelations = Appointment & {
  operationalSchedule: { displayName: string };
  professional: { name: string } | null;
  customer: { name: string };
  service: { name: string };
};

export const APPOINTMENT_INCLUDE = {
  operationalSchedule: { select: { displayName: true } },
  professional: { select: { name: true } },
  customer: { select: { name: true } },
  service: { select: { name: true } },
} as const;

export function toAppointmentResponse(appointment: AppointmentWithRelations): IAppointment {
  return {
    id: appointment.id,
    unitId: appointment.unitId,
    operationalScheduleId: appointment.operationalScheduleId,
    operationalScheduleName: appointment.operationalSchedule.displayName,
    professionalId: appointment.professionalId,
    professionalName: appointment.professional?.name ?? null,
    customerId: appointment.customerId,
    customerName: appointment.customer.name,
    serviceId: appointment.serviceId,
    serviceName: appointment.service.name,
    startAt: appointment.startAt.toISOString(),
    endAt: appointment.endAt.toISOString(),
    status: appointment.status,
    notes: appointment.notes,
    createdAt: appointment.createdAt.toISOString(),
    updatedAt: appointment.updatedAt.toISOString(),
  };
}
