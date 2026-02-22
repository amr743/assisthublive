import * as z from 'zod';

export const TICKET_TYPE_VALUES = [
  'escalation',
  'agent_request',
  'customer_request',
  'department_consultation',
] as const;

export const TICKET_PRIORITY_VALUES = ['low', 'medium', 'high', 'urgent'] as const;

export const ticketTypeLabels: Record<(typeof TICKET_TYPE_VALUES)[number], string> = {
  escalation: 'Escalation',
  agent_request: 'Agent Request',
  customer_request: 'Customer Request',
  department_consultation: 'Department Consultation',
};

const optionalUrlField = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url('Screenshot URL must be a valid URL').optional(),
);

const optionalCustomerRefField = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z.string().min(1, 'Customer reference is required').optional(),
);

export const createTicketFormSchema = (requireCustomerReference = true) =>
  z
    .object({
      ticket_type: z.enum(TICKET_TYPE_VALUES, { required_error: 'Ticket type is required' }),
      priority: z.enum(TICKET_PRIORITY_VALUES, { required_error: 'Priority is required' }),
      subject: z.string().trim().min(1, 'Subject is required'),
      description: z.string().trim().min(1, 'Concern description is required'),
      screenshot_url: optionalUrlField,
      customer_id: z.string().uuid().optional().nullable(),
      customer_reference: optionalCustomerRefField,
    })
    .superRefine((data, ctx) => {
      if (requireCustomerReference && !data.customer_id && !data.customer_reference) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['customer_reference'],
          message: 'Customer reference is required',
        });
      }
    });

export type TicketFormValues = z.infer<ReturnType<typeof createTicketFormSchema>>;
